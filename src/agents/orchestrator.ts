import { randomUUID } from "node:crypto";
import {
  PROMPT_VERSION as AUDITOR_PROMPT_VERSION,
  runAuditor,
} from "./auditor";
import {
  PROMPT_VERSION as DEDUPER_PROMPT_VERSION,
  runDeduper,
} from "./deduper";
import {
  PROMPT_VERSION as EXTRACTOR_PROMPT_VERSION,
  runExtractor,
} from "./extractor";
import {
  PROMPT_VERSION as PLANNER_PROMPT_VERSION,
  runPlanner,
} from "./planner";
import {
  PROMPT_VERSION as PRIORITIZER_PROMPT_VERSION,
  runPrioritizer,
} from "./prioritizer";
import type {
  ExistingIncidentSummary,
  PromptVersions,
  TriageCard,
} from "./types";

export const PIPELINE_PROMPT_VERSIONS: PromptVersions = {
  extractor: EXTRACTOR_PROMPT_VERSION,
  prioritizer: PRIORITIZER_PROMPT_VERSION,
  deduper: DEDUPER_PROMPT_VERSION,
  planner: PLANNER_PROMPT_VERSION,
  auditor: AUDITOR_PROMPT_VERSION,
};

export interface OrchestratorInput {
  sanitizedMessage: string;
  wrappedMessage: string;
  existingIncidents?: ExistingIncidentSummary[];
  id?: string;
}

/**
 * Converts a full triage card into a compact summary for downstream deduplication.
 *
 * @param card - Full {@link TriageCard} to summarize.
 * @returns Compact {@link ExistingIncidentSummary} for Deduper comparison.
 */
export function toIncidentSummary(card: TriageCard): ExistingIncidentSummary {
  return {
    id: card.id,
    location: card.location,
    injuries: card.injuries,
    resources_needed: card.resources_needed,
    priority: card.priority,
    report_count: card.report_count,
    sanitized_message: card.sanitized_message,
  };
}

/**
 * Runs the sequential 5-agent Gemini triage pipeline:
 * Extractor -> Prioritizer -> Deduper -> Planner -> Auditor.
 *
 * @param input - Sanitized and wrapped citizen input plus existing incident context.
 * @returns Complete {@link TriageCard} with mode `"gemini"` and prompt versions.
 */
export async function runTriageOrchestrator({
  sanitizedMessage,
  wrappedMessage,
  existingIncidents = [],
  id = randomUUID(),
}: OrchestratorInput): Promise<TriageCard> {
  const extracted = await runExtractor(wrappedMessage);
  const prioritized = await runPrioritizer(extracted, wrappedMessage);
  const deduped = await runDeduper(extracted, existingIncidents);
  const planned = await runPlanner(extracted, prioritized);
  const audited = await runAuditor(wrappedMessage, extracted, prioritized);

  return {
    id,
    sanitized_message: sanitizedMessage,
    ...extracted,
    ...prioritized,
    ...deduped,
    ...planned,
    ...audited,
    mode: "gemini",
    prompt_versions: PIPELINE_PROMPT_VERSIONS,
    created_at: new Date().toISOString(),
  };
}
