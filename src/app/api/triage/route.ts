import { NextResponse } from "next/server";
import {
  PIPELINE_PROMPT_VERSIONS,
  runTriageOrchestrator,
  toIncidentSummary,
} from "@/agents/orchestrator";
import type { ExistingIncidentSummary, TriageCard } from "@/agents/types";
import { runFallbackTriage } from "@/lib/fallback";
import { maskPii, stripHtmlTags, wrapCitizenInput } from "@/lib/sanitizer";

/** Maximum allowed raw JSON request body size in bytes (64 KiB). */
export const MAX_TRIAGE_BODY_BYTES = 64 * 1024;
/** Maximum allowed number of messages in a single batch request. */
export const MAX_TRIAGE_BATCH_SIZE = 25;
/** Maximum allowed character length per individual citizen message. */
export const MAX_MESSAGE_CHARS = 4000;

interface TriageRequestBody {
  message?: unknown;
  messages?: unknown;
  existingIncidents?: unknown;
}

function parseRawMessages(body: TriageRequestBody): string[] | null {
  if (typeof body.message === "string" && body.message.trim().length > 0) {
    return [body.message];
  }

  if (Array.isArray(body.messages)) {
    const validMessages = body.messages.filter(
      (item): item is string =>
        typeof item === "string" && item.trim().length > 0
    );
    return validMessages.length > 0 ? validMessages : null;
  }

  return null;
}

function parseExistingIncidents(raw: unknown): ExistingIncidentSummary[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  return raw.filter((item): item is ExistingIncidentSummary => {
    return (
      typeof item === "object" &&
      item !== null &&
      typeof (item as ExistingIncidentSummary).id === "string" &&
      typeof (item as ExistingIncidentSummary).report_count === "number"
    );
  });
}

function updateRollingIncidents(
  incidents: ExistingIncidentSummary[],
  card: TriageCard
): void {
  if (card.is_duplicate && card.matched_incident_id) {
    const target = incidents.find(
      (item) => item.id === card.matched_incident_id
    );
    if (target) {
      target.report_count = card.report_count;
      return;
    }
  }

  incidents.push(toIncidentSummary(card));
}

type ParsedTriagePayload =
  | {
      ok: true;
      sanitizedMessages: string[];
      existingIncidents: ExistingIncidentSummary[];
    }
  | { ok: false; response: NextResponse };

async function validateAndSanitizeRequest(
  request: Request
): Promise<ParsedTriagePayload> {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredLength = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_TRIAGE_BODY_BYTES) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: `Request body exceeds ${MAX_TRIAGE_BODY_BYTES} byte limit.` },
          { status: 413 }
        ),
      };
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Unable to read request body." },
        { status: 400 }
      ),
    };
  }

  if (new TextEncoder().encode(rawText).byteLength > MAX_TRIAGE_BODY_BYTES) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: `Request body exceeds ${MAX_TRIAGE_BODY_BYTES} byte limit.` },
        { status: 413 }
      ),
    };
  }

  let body: TriageRequestBody;
  try {
    body = JSON.parse(rawText) as TriageRequestBody;
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      ),
    };
  }

  const rawMessages =
    typeof body === "object" && body !== null ? parseRawMessages(body) : null;
  if (!rawMessages) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            "Request must provide a non-empty `message` string or `messages` string array.",
        },
        { status: 400 }
      ),
    };
  }

  if (rawMessages.length > MAX_TRIAGE_BATCH_SIZE) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: `Batch size exceeds maximum of ${MAX_TRIAGE_BATCH_SIZE} messages.` },
        { status: 413 }
      ),
    };
  }

  if (rawMessages.some((msg) => msg.length > MAX_MESSAGE_CHARS)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: `Individual message exceeds ${MAX_MESSAGE_CHARS} character limit.` },
        { status: 413 }
      ),
    };
  }

  const sanitizedMessages = rawMessages
    .map((msg) => maskPii(stripHtmlTags(msg)))
    .filter((msg) => msg.length > 0);

  if (sanitizedMessages.length === 0) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Message content is empty after XSS and HTML sanitization." },
        { status: 400 }
      ),
    };
  }

  return {
    ok: true,
    sanitizedMessages,
    existingIncidents: parseExistingIncidents(body.existingIncidents).map(
      (item) => ({ ...item })
    ),
  };
}

/**
 * Handles `POST /api/triage` requests by enforcing payload size limits,
 * sanitizing citizen reports at the API boundary, and executing the 5-agent
 * Gemini triage pipeline with deterministic fallback on unavailability.
 *
 * @param request - Incoming HTTP Request containing `message` or `messages` and optional `existingIncidents`.
 * @returns JSON response with triaged `cards` and pipeline `meta` telemetry.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const parsed = await validateAndSanitizeRequest(request);
  if (!parsed.ok) {
    return parsed.response;
  }

  const { sanitizedMessages, existingIncidents: rollingIncidents } = parsed;
  const cards: TriageCard[] = [];

  for (const sanitizedMessage of sanitizedMessages) {
    const wrappedMessage = wrapCitizenInput(sanitizedMessage);

    let card: TriageCard;
    try {
      card = await runTriageOrchestrator({
        sanitizedMessage,
        wrappedMessage,
        existingIncidents: rollingIncidents,
      });
    } catch (error) {
      const reason =
        error instanceof Error ? error.message : "Unexpected Gemini pipeline error.";
      console.warn(
        `[CrisisSense Triage] Falling back to deterministic rules: ${reason}`
      );
      card = runFallbackTriage({
        sanitizedMessage,
        existingIncidents: rollingIncidents,
        fallbackReason: reason,
      });
    }

    updateRollingIncidents(rollingIncidents, card);
    cards.push(card);
  }

  const geminiCount = cards.filter((c) => c.mode === "gemini").length;
  const fallbackCount = cards.length - geminiCount;

  return NextResponse.json({
    cards,
    meta: {
      total: cards.length,
      gemini_count: geminiCount,
      fallback_count: fallbackCount,
      prompt_versions: PIPELINE_PROMPT_VERSIONS,
      disclaimer:
        "Decision-support prototype only — recommendations require human operator verification before dispatch.",
    },
  });
}
