"use client";

import type { KeyboardEvent } from "react";
import { ArrowRight, ChevronDown, ChevronUp, Cpu, GitBranch } from "lucide-react";
import type { UiDictionary } from "@/lib/i18n";
import type { ControlRoomCard } from "./types";

/** Props for the {@link AgentTraceDrawer} component. */
export interface AgentTraceDrawerProps {
  card: ControlRoomCard;
  isOpen: boolean;
  piiMasked: boolean;
  onToggle: () => void;
  onClose: () => void;
  t: UiDictionary;
}

/**
 * Expandable 5-agent audit trace drawer showing prompt versions,
 * PII masking status, deduplication state, advisory framing, and audit findings.
 * Supports `Escape` key dismissal when focused.
 *
 * @param props - {@link AgentTraceDrawerProps} for the target triage card.
 * @returns Toggle button and collapsible 5-stage trace region.
 */
export default function AgentTraceDrawer({
  card,
  isOpen,
  piiMasked,
  onToggle,
  onClose,
  t,
}: AgentTraceDrawerProps) {
  const drawerId = `agent-trace-${card.id}`;
  const titleId = `agent-trace-title-${card.id}`;

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape" && isOpen) {
      event.stopPropagation();
      onClose();
    }
  };

  return (
    <div className="mb-3" onKeyDown={handleKeyDown}>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={drawerId}
        aria-label={`${isOpen ? t.hideTraceBtn : t.inspectTraceBtn} for incident ${card.location ?? t.unknown}`}
        onClick={onToggle}
        className="flex w-full items-center justify-between rounded-md border border-slate-800 bg-[#0D1320]/80 px-3 py-1.5 font-mono text-[11px] font-semibold text-sky-300 transition-colors hover:border-sky-500/40 hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
      >
        <span className="inline-flex items-center gap-2">
          <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
          {isOpen ? t.hideTraceBtn : t.inspectTraceBtn} (v1.0)
        </span>
        <span className="inline-flex items-center gap-1.5 text-[10px] text-slate-400">
          <Cpu className="h-3 w-3" aria-hidden="true" />
          5 STAGES
          {isOpen ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </span>
      </button>

      {isOpen && (
        <div
          id={drawerId}
          role="region"
          aria-labelledby={titleId}
          className="mt-2 rounded-lg border border-slate-800 bg-[#050810] p-3"
        >
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
            <span
              id={titleId}
              className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-300"
            >
              {t.tracePipelineTitle}
            </span>
            <div className="flex flex-wrap items-center gap-1 font-mono text-[10px] text-slate-400">
              <span className="rounded bg-slate-900 px-1.5 py-0.5 text-sky-300">
                {t.traceStageExtractor}
              </span>
              <ArrowRight className="h-2.5 w-2.5" aria-hidden="true" />
              <span className="rounded bg-slate-900 px-1.5 py-0.5 text-orange-300">
                {t.traceStagePrioritizer}
              </span>
              <ArrowRight className="h-2.5 w-2.5" aria-hidden="true" />
              <span className="rounded bg-slate-900 px-1.5 py-0.5 text-purple-300">
                {t.traceStageDeduper}
              </span>
              <ArrowRight className="h-2.5 w-2.5" aria-hidden="true" />
              <span className="rounded bg-slate-900 px-1.5 py-0.5 text-cyan-300">
                {t.traceStagePlanner}
              </span>
              <ArrowRight className="h-2.5 w-2.5" aria-hidden="true" />
              <span className="rounded bg-slate-900 px-1.5 py-0.5 text-emerald-300">
                {t.traceStageAuditor}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-2 text-xs">
            <div className="rounded border border-slate-800/80 bg-[#0D1320]/70 p-2">
              <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[10px]">
                <span className="font-bold text-sky-300">
                  {t.traceStageExtractor} • {card.prompt_versions.extractor}
                </span>
                <span className="rounded border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 text-cyan-200">
                  {piiMasked ? t.tracePiiMaskedNote : t.tracePiiCleanNote}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-300">
                {card.extraction_reason}
              </p>
            </div>

            <div className="rounded border border-slate-800/80 bg-[#0D1320]/70 p-2">
              <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[10px]">
                <span className="font-bold text-orange-300">
                  {t.traceStagePrioritizer} • {card.prompt_versions.prioritizer}
                </span>
                <span className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-slate-200">
                  TIER: {card.priority.toUpperCase()}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-300">
                {card.priority_reason}
              </p>
            </div>

            <div className="rounded border border-slate-800/80 bg-[#0D1320]/70 p-2">
              <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[10px]">
                <span className="font-bold text-purple-300">
                  {t.traceStageDeduper} • {card.prompt_versions.deduper}
                </span>
                <span className="rounded border border-purple-500/30 bg-purple-500/10 px-1.5 py-0.5 text-purple-200">
                  {card.is_duplicate && card.matched_incident_id
                    ? `MERGED ×${card.report_count} (${card.matched_incident_id.slice(0, 8)})`
                    : `UNIQUE (×${card.report_count})`}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-300">
                {card.dedupe_reason}
              </p>
            </div>

            <div className="rounded border border-slate-800/80 bg-[#0D1320]/70 p-2">
              <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[10px]">
                <span className="font-bold text-cyan-300">
                  {t.traceStagePlanner} • {card.prompt_versions.planner}
                </span>
                <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-amber-200">
                  ADVISORY ONLY ({card.suggested_resources.length} UNITS)
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-300">
                {card.recommendation_note}
              </p>
            </div>

            <div className="rounded border border-slate-800/80 bg-[#0D1320]/70 p-2">
              <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[10px]">
                <span className="font-bold text-emerald-300">
                  {t.traceStageAuditor} • {card.prompt_versions.auditor}
                </span>
                <span
                  className={`rounded border px-1.5 py-0.5 ${
                    card.needs_human_verification || card.is_suspicious_or_prank
                      ? "border-amber-500/40 bg-amber-500/15 text-amber-200"
                      : "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                  }`}
                >
                  {card.is_suspicious_or_prank
                    ? "SUSPICIOUS / PRANK FLAG"
                    : card.needs_human_verification
                      ? "HUMAN VERIFICATION REQUIRED"
                      : "AUDIT CLEARED"}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-300">
                {card.audit_reasons.join(" • ")}
              </p>
              {card.mode === "fallback" && card.fallback_reason && (
                <p className="mt-1 font-mono text-[10px] text-amber-300">
                  FALLBACK TRIGGER: {card.fallback_reason}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
