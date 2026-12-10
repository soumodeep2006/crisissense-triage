import { Type, type Schema } from "@google/genai";
import { generateStructuredJson } from "./client";
import type {
  DeduperResult,
  ExistingIncidentSummary,
  ExtractedReport,
} from "./types";

export const PROMPT_VERSION = "deduper-v1.0";

const DEDUPER_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    is_duplicate: {
      type: Type.BOOLEAN,
      description:
        "True only if the incoming report clearly refers to the exact same physical incident as an existing report.",
    },
    matched_incident_id: {
      type: Type.STRING,
      nullable: true,
      description:
        "The ID of the matching existing incident if is_duplicate is true; otherwise null.",
    },
    dedupe_reason: {
      type: Type.STRING,
      description:
        "Clear explanation of why the report was merged or kept separate.",
    },
  },
  required: ["is_duplicate", "matched_incident_id", "dedupe_reason"],
};

const SYSTEM_INSTRUCTION = `You are CrisisSense Deduper Agent (${PROMPT_VERSION}).
Determine whether a new incoming crisis report describes the SAME physical emergency incident as any existing active incident.
Only mark is_duplicate = true when both reports share a matching specific location AND compatible incident nature (e.g., same fire, flood, or collapse at the same landmark/sector).
If uncertain or if locations differ, set is_duplicate = false and matched_incident_id = null.`;

interface RawDeduperResponse {
  is_duplicate: boolean;
  matched_incident_id: string | null;
  dedupe_reason: string;
}

/**
 * Runs the Deduper agent to merge duplicate incident reports.
 * Enforces in code that reports with `null` or empty locations are NEVER merged.
 *
 * @param extracted - Structured facts from the incoming report.
 * @param existingIncidents - Active non-rejected incident summaries to compare against.
 * @returns {@link DeduperResult} indicating whether the report was merged or kept unique.
 */
export async function runDeduper(
  extracted: ExtractedReport,
  existingIncidents: ExistingIncidentSummary[]
): Promise<DeduperResult> {
  // CRITICAL SAFETY RULE: Never merge reports with missing or empty locations.
  if (extracted.location === null || extracted.location.trim() === "") {
    return {
      is_duplicate: false,
      matched_incident_id: null,
      report_count: 1,
      dedupe_reason:
        "Location is null or empty; duplicate merging is blocked in code to prevent unsafe consolidation.",
    };
  }

  const eligibleCandidates = existingIncidents.filter(
    (item) => item.location !== null && item.location.trim() !== ""
  );

  if (eligibleCandidates.length === 0) {
    return {
      is_duplicate: false,
      matched_incident_id: null,
      report_count: 1,
      dedupe_reason: "No existing incidents with a known location to compare.",
    };
  }

  const raw = await generateStructuredJson<RawDeduperResponse>({
    systemInstruction: SYSTEM_INSTRUCTION,
    userPrompt: `Incoming report:\n${JSON.stringify(extracted, null, 2)}\n\nExisting incidents:\n${JSON.stringify(eligibleCandidates, null, 2)}`,
    responseSchema: DEDUPER_SCHEMA,
  });

  const matched = raw.is_duplicate
    ? eligibleCandidates.find((c) => c.id === raw.matched_incident_id)
    : undefined;

  if (!matched) {
    return {
      is_duplicate: false,
      matched_incident_id: null,
      report_count: 1,
      dedupe_reason:
        raw.dedupe_reason?.trim() ||
        "Treated as a distinct incident (no verified duplicate match).",
    };
  }

  return {
    is_duplicate: true,
    matched_incident_id: matched.id,
    report_count: matched.report_count + 1,
    dedupe_reason:
      raw.dedupe_reason?.trim() ||
      `Merged with existing incident ${matched.id} at ${matched.location}.`,
  };
}
