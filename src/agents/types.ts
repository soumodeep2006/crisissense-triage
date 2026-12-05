export type PriorityLevel = "Critical" | "High" | "Medium" | "Low";

export interface ExtractedReport {
  language: string;
  location: string | null;
  people_count: number | null;
  injuries: string | null;
  resources_needed: string[];
  confidence: number;
  extraction_reason: string;
}

export interface PrioritizedResult {
  priority: PriorityLevel;
  priority_reason: string;
}

export interface DeduperResult {
  is_duplicate: boolean;
  matched_incident_id: string | null;
  report_count: number;
  dedupe_reason: string;
}

export interface PlannerResult {
  suggested_resources: string[];
  recommendation_note: string;
}

export interface AuditorResult {
  needs_human_verification: boolean;
  audit_reasons: string[];
  is_suspicious_or_prank: boolean;
}

export interface PromptVersions {
  extractor: string;
  prioritizer: string;
  deduper: string;
  planner: string;
  auditor: string;
}

export interface ExistingIncidentSummary {
  id: string;
  location: string | null;
  injuries: string | null;
  resources_needed: string[];
  priority: PriorityLevel;
  report_count: number;
  sanitized_message?: string;
}

export interface TriageCard
  extends ExtractedReport,
    PrioritizedResult,
    DeduperResult,
    PlannerResult,
    AuditorResult {
  id: string;
  sanitized_message: string;
  mode: "gemini" | "fallback";
  fallback_reason?: string;
  prompt_versions: PromptVersions;
  created_at: string;
}
