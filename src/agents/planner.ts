import { Type, type Schema } from "@google/genai";
import { generateStructuredJson } from "./client";
import type {
  ExtractedReport,
  PlannerResult,
  PrioritizedResult,
} from "./types";

export const PROMPT_VERSION = "planner-v1.0";

const RECOMMENDATION_DISCLAIMER =
  "RECOMMENDATION ONLY — Human operator review and authorization required; never auto-dispatched.";

const PLANNER_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    suggested_resources: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        "Ordered list of recommended rescue teams and relief resources in priority order (highest urgency first). Prefix or phrase strictly as recommendations.",
    },
    recommendation_note: {
      type: Type.STRING,
      description:
        "Concise advisory note explaining the resource ordering and explicitly noting these are recommendations only, not auto-dispatch orders.",
    },
  },
  required: ["suggested_resources", "recommendation_note"],
};

const SYSTEM_INSTRUCTION = `You are CrisisSense Planner Agent (${PROMPT_VERSION}).
Given the extracted crisis facts and assigned priority, suggest rescue teams and relief resources in priority order (most critical life-saving units first).

CRITICAL SAFETY RULE:
- Output strictly as decision-support RECOMMENDATIONS only.
- NEVER state or imply that units have been dispatched or auto-dispatched.
- Explicitly keep recommendations proportionate to the stated facts.`;

/**
 * Runs the Planner agent to produce prioritized, advisory-only resource recommendations.
 *
 * @param extracted - Structured facts extracted from the citizen report.
 * @param prioritized - Severity tier and rationale from the Prioritizer agent.
 * @returns {@link PlannerResult} with ordered advisory resources and non-dispatch disclaimer.
 */
export async function runPlanner(
  extracted: ExtractedReport,
  prioritized: PrioritizedResult
): Promise<PlannerResult> {
  const raw = await generateStructuredJson<PlannerResult>({
    systemInstruction: SYSTEM_INSTRUCTION,
    userPrompt: `Extracted facts:\n${JSON.stringify(extracted, null, 2)}\n\nPriority assessment:\n${JSON.stringify(prioritized, null, 2)}`,
    responseSchema: PLANNER_SCHEMA,
  });

  const resources = Array.isArray(raw.suggested_resources)
    ? raw.suggested_resources
        .map((item) => String(item).trim())
        .filter(Boolean)
    : [];

  const note = raw.recommendation_note?.trim()
    ? `${raw.recommendation_note.trim()} (${RECOMMENDATION_DISCLAIMER})`
    : RECOMMENDATION_DISCLAIMER;

  return {
    suggested_resources:
      resources.length > 0
        ? resources
        : ["Recommended: Duty Triage Officer Verification"],
    recommendation_note: note,
  };
}
