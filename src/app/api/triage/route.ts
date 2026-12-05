import { NextResponse } from "next/server";
import {
  PIPELINE_PROMPT_VERSIONS,
  runTriageOrchestrator,
  toIncidentSummary,
} from "@/agents/orchestrator";
import type { ExistingIncidentSummary, TriageCard } from "@/agents/types";
import { runFallbackTriage } from "@/lib/fallback";
import { maskPii, stripHtmlTags, wrapCitizenInput } from "@/lib/sanitizer";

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

export async function POST(request: Request): Promise<NextResponse> {
  let body: TriageRequestBody;
  try {
    body = (await request.json()) as TriageRequestBody;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const rawMessages = parseRawMessages(body);
  if (!rawMessages) {
    return NextResponse.json(
      {
        error:
          "Request must provide a non-empty `message` string or `messages` string array.",
      },
      { status: 400 }
    );
  }

  const rollingIncidents = parseExistingIncidents(body.existingIncidents).map(
    (item) => ({ ...item })
  );
  const cards: TriageCard[] = [];

  for (const rawMessage of rawMessages) {
    const sanitizedMessage = maskPii(stripHtmlTags(rawMessage));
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
