"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Cpu,
  Edit3,
  GitBranch,
  Languages,
  Layers,
  Lock,
  MapPin,
  ShieldAlert,
  Sparkles,
  Users,
  XCircle,
} from "lucide-react";
import type { PriorityLevel } from "@/agents/types";
import type { UiDictionary } from "@/lib/i18n";
import type {
  ControlRoomCard,
  EditCardPayload,
  QueueFilter,
} from "./types";

interface PriorityQueueProps {
  cards: ControlRoomCard[];
  filter: QueueFilter;
  onFilterChange: (filter: QueueFilter) => void;
  onConfirm: (id: string) => void;
  onReject: (id: string) => void;
  onEditSave: (id: string, payload: EditCardPayload) => void;
  onToggleApproveSuggestion: (id: string, suggestion: string) => void;
  t: UiDictionary;
}

const PRIORITY_RANK: Record<PriorityLevel, number> = {
  Critical: 0,
  High: 1,
  Medium: 2,
  Low: 3,
};

const PRIORITY_BADGE_STYLES: Record<PriorityLevel, string> = {
  Critical:
    "border-red-500/50 bg-red-500/20 text-red-300 shadow-[0_0_12px_rgba(239,68,68,0.2)]",
  High: "border-orange-500/50 bg-orange-500/20 text-orange-300",
  Medium: "border-blue-500/50 bg-blue-500/20 text-blue-300",
  Low: "border-slate-500/40 bg-slate-700/60 text-slate-300",
};

const PRIORITY_ACCENT_STYLES: Record<PriorityLevel, string> = {
  Critical: "border-l-[3px] border-l-red-500",
  High: "border-l-[3px] border-l-orange-500",
  Medium: "border-l-[3px] border-l-blue-500",
  Low: "border-l-[3px] border-l-slate-500",
};

function getConfidenceBarColor(confidence: number): string {
  if (confidence >= 0.75) return "bg-emerald-400";
  if (confidence >= 0.5) return "bg-amber-400";
  return "bg-rose-400";
}

function hasMaskedPii(message: string): boolean {
  return (
    message.includes("[PHONE_MASKED]") || message.includes("[EMAIL_MASKED]")
  );
}

export default function PriorityQueue({
  cards,
  filter,
  onFilterChange,
  onConfirm,
  onReject,
  onEditSave,
  onToggleApproveSuggestion,
  t,
}: PriorityQueueProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expandedTraces, setExpandedTraces] = useState<Record<string, boolean>>(
    {}
  );
  const [editLocation, setEditLocation] = useState("");
  const [editPeopleCount, setEditPeopleCount] = useState("");
  const [editPriority, setEditPriority] = useState<PriorityLevel>("High");
  const [editInjuries, setEditInjuries] = useState("");

  const counts = useMemo(() => {
    return {
      All: cards.length,
      Critical: cards.filter((c) => c.priority === "Critical").length,
      High: cards.filter((c) => c.priority === "High").length,
      Medium: cards.filter((c) => c.priority === "Medium").length,
      Low: cards.filter((c) => c.priority === "Low").length,
      "Needs Verification": cards.filter(
        (c) => c.needs_human_verification || c.operator_status === "pending"
      ).length,
    };
  }, [cards]);

  const filteredCards = useMemo(() => {
    const visible = cards.filter((card) => {
      if (filter === "All") return true;
      if (filter === "Needs Verification") {
        return (
          card.needs_human_verification || card.operator_status === "pending"
        );
      }
      return card.priority === filter;
    });

    return [...visible].sort((a, b) => {
      if (a.operator_status === "rejected" && b.operator_status !== "rejected") {
        return 1;
      }
      if (b.operator_status === "rejected" && a.operator_status !== "rejected") {
        return -1;
      }
      return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    });
  }, [cards, filter]);

  const filterTabs: Array<{ key: QueueFilter; label: string }> = [
    { key: "All", label: t.filterAll },
    { key: "Critical", label: t.filterCritical },
    { key: "High", label: t.filterHigh },
    { key: "Medium", label: t.filterMedium },
    { key: "Low", label: t.filterLow },
    { key: "Needs Verification", label: t.filterNeedsVerification },
  ];

  const beginEdit = (card: ControlRoomCard) => {
    setEditingId(card.id);
    setEditLocation(card.location ?? "");
    setEditPeopleCount(
      card.people_count !== null ? String(card.people_count) : ""
    );
    setEditPriority(card.priority);
    setEditInjuries(card.injuries ?? "");
  };

  const handleSaveEdit = (id: string) => {
    const parsedPeople = Number.parseInt(editPeopleCount.trim(), 10);
    onEditSave(id, {
      location: editLocation.trim() ? editLocation.trim() : null,
      people_count:
        Number.isInteger(parsedPeople) && parsedPeople > 0 ? parsedPeople : null,
      priority: editPriority,
      injuries: editInjuries.trim() ? editInjuries.trim() : null,
    });
    setEditingId(null);
  };

  const toggleTrace = (id: string) => {
    setExpandedTraces((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <section
      aria-label={t.queueTitle}
      className="command-panel flex flex-col gap-3 rounded-xl p-3.5 shadow-2xl lg:min-h-0 lg:flex-1"
    >
      {/* Queue Header & Filter Tabs */}
      <div className="flex flex-col gap-2.5 border-b border-slate-800/80 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="flex items-center gap-2 text-sm font-bold tracking-wide text-slate-100">
          <Layers className="h-4 w-4 text-sky-400" aria-hidden="true" />
          <span>{t.queueTitle}</span>
          <span className="rounded border border-slate-700/80 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
            {filteredCards.length}/{cards.length}
          </span>
        </h2>

        <div
          role="tablist"
          aria-label="Queue filters"
          className="flex flex-wrap gap-1"
        >
          {filterTabs.map((tab) => {
            const active = filter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onFilterChange(tab.key)}
                className={`rounded-md px-2 py-1 font-mono text-[11px] font-semibold transition-all focus:outline-none focus:ring-1 focus:ring-sky-400 ${
                  active
                    ? "bg-sky-500 text-slate-950 shadow-[0_0_12px_rgba(14,165,233,0.35)]"
                    : "border border-slate-800 bg-[#060A12]/80 text-slate-300 hover:border-slate-700 hover:bg-slate-800/80"
                }`}
              >
                {tab.label} ({counts[tab.key]})
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Queue Body */}
      {filteredCards.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-slate-800 bg-[#060A12]/60 p-8 text-center font-mono text-xs text-slate-400">
          {t.queueEmpty}
        </div>
      ) : (
        <div className="tactical-scroll flex flex-col gap-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-1">
          {filteredCards.map((card) => {
            const isEditing = editingId === card.id;
            const isRejected = card.operator_status === "rejected";
            const isConfirmed = card.operator_status === "confirmed";
            const isTraceOpen = Boolean(expandedTraces[card.id]);
            const confidencePct = Math.round(card.confidence * 100);
            const piiMasked = hasMaskedPii(card.sanitized_message);

            return (
              <article
                key={card.id}
                className={`rounded-lg border border-slate-800/90 bg-[#060A12]/90 p-3.5 transition-all ${
                  PRIORITY_ACCENT_STYLES[card.priority]
                } ${
                  isConfirmed
                    ? "ring-1 ring-emerald-500/25"
                    : ""
                } ${isRejected ? "opacity-50" : ""}`}
              >
                {/* Top Status & Confidence Bar */}
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-extrabold uppercase tracking-wider ${
                        PRIORITY_BADGE_STYLES[card.priority]
                      }`}
                    >
                      {card.priority}
                    </span>

                    {(card.needs_human_verification ||
                      card.operator_status === "pending") &&
                      !isConfirmed &&
                      !isRejected && (
                        <span className="inline-flex items-center gap-1 rounded border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                          <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                          {t.needsHumanVerification}
                        </span>
                      )}

                    {isConfirmed && (
                      <span className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        {t.operatorVerified}
                      </span>
                    )}

                    {isRejected && (
                      <span className="inline-flex items-center gap-1 rounded border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-rose-300">
                        <XCircle className="h-3 w-3" aria-hidden="true" />
                        {t.operatorRejected}
                      </span>
                    )}

                    {(card.report_count > 1 || card.is_duplicate) && (
                      <span className="inline-flex items-center gap-1 rounded border border-purple-400/40 bg-purple-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-purple-200">
                        {t.mergedReports}: ×{card.report_count}
                      </span>
                    )}

                    {piiMasked && (
                      <span className="inline-flex items-center gap-1 rounded border border-cyan-500/35 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300">
                        <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                        PII MASKED
                      </span>
                    )}
                  </div>

                  {/* Mode + Visual Confidence Progress Bar */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1 rounded border border-slate-800 bg-slate-900/90 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                      <Sparkles
                        className="h-3 w-3 text-sky-400"
                        aria-hidden="true"
                      />
                      {card.mode === "gemini" ? t.modeGemini : t.modeFallback}
                    </span>

                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] uppercase text-slate-400">
                        {t.confidenceLabel}
                      </span>
                      <div
                        className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-800"
                        role="progressbar"
                        aria-valuenow={confidencePct}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={t.confidenceLabel}
                      >
                        <div
                          className={`h-full rounded-full transition-all ${getConfidenceBarColor(
                            card.confidence
                          )}`}
                          style={{ width: `${confidencePct}%` }}
                        />
                      </div>
                      <span className="font-mono text-[11px] font-bold text-slate-200 tabular-nums">
                        {confidencePct}%
                      </span>
                    </div>
                  </div>
                </div>

                {/* Sanitized Citizen Message */}
                <p className="mb-2.5 rounded-md border border-slate-800/90 bg-[#0D1320]/90 px-3 py-2 text-sm leading-relaxed text-slate-100">
                  {card.sanitized_message}
                </p>

                {/* Priority Rationale */}
                <p className="mb-2.5 text-xs text-slate-300">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    {t.priorityReasonLabel}:{" "}
                  </span>
                  {card.priority_reason}
                </p>

                {/* Extracted Facts Grid Badges */}
                <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div className="rounded-md border border-slate-800/80 bg-[#0D1320]/70 px-2.5 py-2">
                    <div className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                      <MapPin
                        className="h-3 w-3 text-sky-400"
                        aria-hidden="true"
                      />
                      {t.locationLabel}
                    </div>
                    <div
                      className={`mt-1 truncate text-xs font-semibold ${
                        card.location ? "text-slate-100" : "text-amber-300"
                      }`}
                      title={card.location ?? t.unknown}
                    >
                      {card.location ?? t.unknown}
                    </div>
                  </div>

                  <div className="rounded-md border border-slate-800/80 bg-[#0D1320]/70 px-2.5 py-2">
                    <div className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                      <Users
                        className="h-3 w-3 text-sky-400"
                        aria-hidden="true"
                      />
                      {t.peopleLabel}
                    </div>
                    <div
                      className={`mt-1 font-mono text-xs font-semibold ${
                        card.people_count !== null
                          ? "text-slate-100"
                          : "text-amber-300"
                      }`}
                    >
                      {card.people_count !== null ? card.people_count : t.unknown}
                    </div>
                  </div>

                  <div className="rounded-md border border-slate-800/80 bg-[#0D1320]/70 px-2.5 py-2">
                    <div className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                      <AlertTriangle
                        className="h-3 w-3 text-rose-400"
                        aria-hidden="true"
                      />
                      {t.injuriesLabel}
                    </div>
                    <div
                      className={`mt-1 truncate text-xs font-semibold ${
                        card.injuries ? "text-slate-100" : "text-slate-400"
                      }`}
                      title={card.injuries ?? t.unknown}
                    >
                      {card.injuries ?? t.unknown}
                    </div>
                  </div>

                  <div className="rounded-md border border-slate-800/80 bg-[#0D1320]/70 px-2.5 py-2">
                    <div className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                      <Languages
                        className="h-3 w-3 text-emerald-400"
                        aria-hidden="true"
                      />
                      {t.languageLabel}
                    </div>
                    <div className="mt-1 truncate text-xs font-semibold text-slate-100">
                      {card.language}
                    </div>
                  </div>
                </div>

                {/* Inline Edit Form */}
                {isEditing && (
                  <div className="mb-3 rounded-lg border border-sky-500/40 bg-[#0D1320] p-3">
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <label className="flex flex-col gap-1 font-mono text-[11px] text-slate-300">
                        {t.locationLabel}
                        <input
                          type="text"
                          value={editLocation}
                          onChange={(e) => setEditLocation(e.target.value)}
                          placeholder="e.g. Haldia Durgachak"
                          className="rounded border border-slate-700 bg-[#060A12] px-2.5 py-1.5 font-sans text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
                        />
                      </label>

                      <label className="flex flex-col gap-1 font-mono text-[11px] text-slate-300">
                        {t.peopleLabel}
                        <input
                          type="number"
                          min={1}
                          value={editPeopleCount}
                          onChange={(e) => setEditPeopleCount(e.target.value)}
                          placeholder="Leave blank if unknown"
                          className="rounded border border-slate-700 bg-[#060A12] px-2.5 py-1.5 font-sans text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
                        />
                      </label>

                      <label className="flex flex-col gap-1 font-mono text-[11px] text-slate-300">
                        Priority
                        <select
                          value={editPriority}
                          onChange={(e) =>
                            setEditPriority(e.target.value as PriorityLevel)
                          }
                          className="rounded border border-slate-700 bg-[#060A12] px-2.5 py-1.5 font-sans text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
                        >
                          <option value="Critical">Critical</option>
                          <option value="High">High</option>
                          <option value="Medium">Medium</option>
                          <option value="Low">Low</option>
                        </select>
                      </label>

                      <label className="flex flex-col gap-1 font-mono text-[11px] text-slate-300">
                        {t.injuriesLabel}
                        <input
                          type="text"
                          value={editInjuries}
                          onChange={(e) => setEditInjuries(e.target.value)}
                          placeholder="Leave blank if none/unknown"
                          className="rounded border border-slate-700 bg-[#060A12] px-2.5 py-1.5 font-sans text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
                        />
                      </label>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(card.id)}
                        className="rounded-md bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition-colors hover:bg-emerald-400"
                      >
                        {t.saveAndConfirmBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700"
                      >
                        {t.cancelBtn}
                      </button>
                    </div>
                  </div>
                )}

                {/* Suggested Resources (Advisory Only) */}
                <div className="mb-3 rounded-lg border border-slate-800/80 bg-[#0D1320]/60 p-2.5">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-200">
                      {t.suggestedResourcesLabel}
                    </span>
                    <span className="font-mono text-[10px] font-medium text-amber-300">
                      {t.advisoryOnlyNote}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    {card.suggested_resources.map((suggestion) => {
                      const approved =
                        card.approved_suggestions.includes(suggestion);
                      return (
                        <div
                          key={suggestion}
                          className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-800/90 bg-[#060A12]/80 px-2.5 py-1.5 text-xs"
                        >
                          <span className="text-slate-200">{suggestion}</span>
                          <button
                            type="button"
                            disabled={isRejected}
                            onClick={() =>
                              onToggleApproveSuggestion(card.id, suggestion)
                            }
                            className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-mono text-[11px] font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-40 ${
                              approved
                                ? "border border-emerald-400/50 bg-emerald-500/20 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.2)]"
                                : "border border-sky-500/40 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20"
                            }`}
                          >
                            <ClipboardCheck
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            {approved ? t.suggestionApproved : t.approveSuggestion}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Expandable 5-Agent Trace Drawer */}
                <div className="mb-3">
                  <button
                    type="button"
                    aria-expanded={isTraceOpen}
                    onClick={() => toggleTrace(card.id)}
                    className="flex w-full items-center justify-between rounded-md border border-slate-800 bg-[#0D1320]/80 px-3 py-1.5 font-mono text-[11px] font-semibold text-sky-300 transition-colors hover:border-sky-500/40 hover:bg-slate-900"
                  >
                    <span className="inline-flex items-center gap-2">
                      <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                      {isTraceOpen ? t.hideTraceBtn : t.inspectTraceBtn} (v1.0)
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[10px] text-slate-400">
                      <Cpu className="h-3 w-3" aria-hidden="true" />
                      5 STAGES
                      {isTraceOpen ? (
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </span>
                  </button>

                  {isTraceOpen && (
                    <div className="mt-2 rounded-lg border border-slate-800 bg-[#050810] p-3">
                      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-300">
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
                        {/* 1. Extractor */}
                        <div className="rounded border border-slate-800/80 bg-[#0D1320]/70 p-2">
                          <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[10px]">
                            <span className="font-bold text-sky-300">
                              {t.traceStageExtractor} •{" "}
                              {card.prompt_versions.extractor}
                            </span>
                            <span className="rounded border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 text-cyan-200">
                              {piiMasked
                                ? t.tracePiiMaskedNote
                                : t.tracePiiCleanNote}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-300">
                            {card.extraction_reason}
                          </p>
                        </div>

                        {/* 2. Prioritizer */}
                        <div className="rounded border border-slate-800/80 bg-[#0D1320]/70 p-2">
                          <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[10px]">
                            <span className="font-bold text-orange-300">
                              {t.traceStagePrioritizer} •{" "}
                              {card.prompt_versions.prioritizer}
                            </span>
                            <span className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-slate-200">
                              TIER: {card.priority.toUpperCase()}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-300">
                            {card.priority_reason}
                          </p>
                        </div>

                        {/* 3. Deduper */}
                        <div className="rounded border border-slate-800/80 bg-[#0D1320]/70 p-2">
                          <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[10px]">
                            <span className="font-bold text-purple-300">
                              {t.traceStageDeduper} •{" "}
                              {card.prompt_versions.deduper}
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

                        {/* 4. Planner */}
                        <div className="rounded border border-slate-800/80 bg-[#0D1320]/70 p-2">
                          <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[10px]">
                            <span className="font-bold text-cyan-300">
                              {t.traceStagePlanner} •{" "}
                              {card.prompt_versions.planner}
                            </span>
                            <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-amber-200">
                              ADVISORY ONLY ({card.suggested_resources.length}{" "}
                              UNITS)
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-300">
                            {card.recommendation_note}
                          </p>
                        </div>

                        {/* 5. Auditor */}
                        <div className="rounded border border-slate-800/80 bg-[#0D1320]/70 p-2">
                          <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[10px]">
                            <span className="font-bold text-emerald-300">
                              {t.traceStageAuditor} •{" "}
                              {card.prompt_versions.auditor}
                            </span>
                            <span
                              className={`rounded border px-1.5 py-0.5 ${
                                card.needs_human_verification ||
                                card.is_suspicious_or_prank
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

                {/* Operator Verification Controls */}
                <div className="flex flex-col gap-2.5 border-t border-slate-800/80 pt-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="truncate font-mono text-[10px] text-slate-400">
                    <span className="font-semibold text-slate-300">
                      {t.auditTrailLabel}:{" "}
                    </span>
                    {card.audit_reasons[0] ?? "Verified"}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isConfirmed}
                      onClick={() => onConfirm(card.id)}
                      className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 font-mono text-[11px] font-bold transition-all disabled:cursor-not-allowed ${
                        isConfirmed
                          ? "border border-emerald-500/40 bg-emerald-500/20 text-emerald-300 opacity-80"
                          : "bg-emerald-500 text-slate-950 shadow-[0_0_12px_rgba(16,185,129,0.25)] hover:bg-emerald-400"
                      }`}
                    >
                      <CheckCircle2
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                      {t.confirmBtn}
                    </button>

                    <button
                      type="button"
                      onClick={() => beginEdit(card)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono text-[11px] font-semibold text-slate-200 transition-colors hover:border-sky-500/40 hover:bg-slate-800"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.editBtn}
                    </button>

                    <button
                      type="button"
                      disabled={isRejected}
                      onClick={() => onReject(card.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 font-mono text-[11px] font-semibold text-rose-300 transition-colors hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.rejectBtn}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
