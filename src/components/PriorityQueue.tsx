"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Layers,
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
  Critical: "border-red-500/40 bg-red-600 text-white",
  High: "border-orange-500/40 bg-orange-500 text-neutral-950",
  Medium: "border-amber-400/50 bg-amber-300 text-neutral-950",
  Low: "border-slate-500/40 bg-slate-700 text-slate-100",
};

const PRIORITY_BORDER_STYLES: Record<PriorityLevel, string> = {
  Critical: "border-l-4 border-l-red-500",
  High: "border-l-4 border-l-orange-500",
  Medium: "border-l-4 border-l-amber-400",
  Low: "border-l-4 border-l-slate-500",
};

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
        return card.needs_human_verification || card.operator_status === "pending";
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

  return (
    <section
      aria-label={t.queueTitle}
      className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-900/80 p-4 shadow-lg"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-100">
          <Layers className="h-5 w-5 text-sky-400" aria-hidden="true" />
          {t.queueTitle}
        </h2>

        <div
          role="tablist"
          aria-label="Queue filters"
          className="flex flex-wrap gap-1.5"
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
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-sky-400 ${
                  active
                    ? "bg-sky-500 text-slate-950"
                    : "border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                {tab.label} ({counts[tab.key]})
              </button>
            );
          })}
        </div>
      </div>

      {filteredCards.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-700 bg-slate-950/60 p-8 text-center text-sm text-slate-400">
          {t.queueEmpty}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredCards.map((card) => {
            const isEditing = editingId === card.id;
            const isRejected = card.operator_status === "rejected";
            const isConfirmed = card.operator_status === "confirmed";

            return (
              <article
                key={card.id}
                className={`rounded-xl border border-slate-800 bg-slate-950/90 p-4 transition-opacity ${
                  PRIORITY_BORDER_STYLES[card.priority]
                } ${isRejected ? "opacity-55" : ""}`}
              >
                {/* Top Badges */}
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wider ${
                        PRIORITY_BADGE_STYLES[card.priority]
                      }`}
                    >
                      {card.priority}
                    </span>

                    {(card.needs_human_verification ||
                      card.operator_status === "pending") &&
                      !isConfirmed &&
                      !isRejected && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/50 bg-amber-400/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                          <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                          {t.needsHumanVerification}
                        </span>
                      )}

                    {isConfirmed && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {t.operatorVerified}
                      </span>
                    )}

                    {isRejected && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/15 px-2.5 py-0.5 text-xs font-semibold text-rose-300">
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        {t.operatorRejected}
                      </span>
                    )}

                    {(card.report_count > 1 || card.is_duplicate) && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-purple-400/40 bg-purple-500/15 px-2.5 py-0.5 text-xs font-semibold text-purple-200">
                        {t.mergedReports}: ×{card.report_count}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1 rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                      <Sparkles className="h-3 w-3 text-sky-400" aria-hidden="true" />
                      {card.mode === "gemini" ? t.modeGemini : t.modeFallback}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {t.confidenceLabel}:{" "}
                      <strong className="text-slate-200">
                        {Math.round(card.confidence * 100)}%
                      </strong>
                    </span>
                  </div>
                </div>

                {/* Sanitized Citizen Message */}
                <p className="mb-3 rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-2 text-sm text-slate-100">
                  {card.sanitized_message}
                </p>

                {/* Priority Reason */}
                <p className="mb-3 text-xs text-slate-300">
                  <span className="font-semibold text-slate-200">
                    {t.priorityReasonLabel}:{" "}
                  </span>
                  {card.priority_reason}
                </p>

                {/* Extracted Facts Grid */}
                <div className="mb-3 grid grid-cols-2 gap-2 rounded-lg border border-slate-800/80 bg-slate-900/50 p-3 text-xs sm:grid-cols-4">
                  <div>
                    <div className="flex items-center gap-1 text-slate-400">
                      <MapPin className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                      {t.locationLabel}
                    </div>
                    <div
                      className={`mt-0.5 font-semibold ${
                        card.location ? "text-slate-100" : "text-amber-300"
                      }`}
                    >
                      {card.location ?? t.unknown}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center gap-1 text-slate-400">
                      <Users className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                      {t.peopleLabel}
                    </div>
                    <div
                      className={`mt-0.5 font-semibold ${
                        card.people_count !== null
                          ? "text-slate-100"
                          : "text-amber-300"
                      }`}
                    >
                      {card.people_count !== null ? card.people_count : t.unknown}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center gap-1 text-slate-400">
                      <AlertTriangle
                        className="h-3.5 w-3.5 text-rose-400"
                        aria-hidden="true"
                      />
                      {t.injuriesLabel}
                    </div>
                    <div
                      className={`mt-0.5 font-semibold ${
                        card.injuries ? "text-slate-100" : "text-slate-400"
                      }`}
                    >
                      {card.injuries ?? t.unknown}
                    </div>
                  </div>

                  <div>
                    <div className="text-slate-400">{t.languageLabel}</div>
                    <div className="mt-0.5 font-semibold text-slate-100">
                      {card.language}
                    </div>
                  </div>
                </div>

                {/* Inline Edit Form */}
                {isEditing && (
                  <div className="mb-3 rounded-lg border border-sky-500/40 bg-slate-900 p-3">
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <label className="flex flex-col gap-1 text-xs text-slate-300">
                        {t.locationLabel}
                        <input
                          type="text"
                          value={editLocation}
                          onChange={(e) => setEditLocation(e.target.value)}
                          placeholder="e.g. Haldia Durgachak"
                          className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
                        />
                      </label>

                      <label className="flex flex-col gap-1 text-xs text-slate-300">
                        {t.peopleLabel}
                        <input
                          type="number"
                          min={1}
                          value={editPeopleCount}
                          onChange={(e) => setEditPeopleCount(e.target.value)}
                          placeholder="Leave blank if unknown"
                          className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
                        />
                      </label>

                      <label className="flex flex-col gap-1 text-xs text-slate-300">
                        Priority
                        <select
                          value={editPriority}
                          onChange={(e) =>
                            setEditPriority(e.target.value as PriorityLevel)
                          }
                          className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
                        >
                          <option value="Critical">Critical</option>
                          <option value="High">High</option>
                          <option value="Medium">Medium</option>
                          <option value="Low">Low</option>
                        </select>
                      </label>

                      <label className="flex flex-col gap-1 text-xs text-slate-300">
                        {t.injuriesLabel}
                        <input
                          type="text"
                          value={editInjuries}
                          onChange={(e) => setEditInjuries(e.target.value)}
                          placeholder="Leave blank if none/unknown"
                          className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
                        />
                      </label>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(card.id)}
                        className="rounded-md bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                      >
                        {t.saveAndConfirmBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                      >
                        {t.cancelBtn}
                      </button>
                    </div>
                  </div>
                )}

                {/* Suggested Resources (Advisory Only) */}
                <div className="mb-3 rounded-lg border border-slate-800 bg-slate-900/40 p-3">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-200">
                      {t.suggestedResourcesLabel}
                    </span>
                    <span className="text-[11px] font-medium text-amber-300">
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
                          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-xs"
                        >
                          <span className="text-slate-200">{suggestion}</span>
                          <button
                            type="button"
                            disabled={isRejected}
                            onClick={() =>
                              onToggleApproveSuggestion(card.id, suggestion)
                            }
                            className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                              approved
                                ? "bg-emerald-500 text-slate-950"
                                : "border border-sky-500/50 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25"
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

                {/* Audit Trail & Operator Verification Controls */}
                <div className="flex flex-col gap-3 border-t border-slate-800 pt-3 sm:flex-row sm:items-end sm:justify-between">
                  <div className="text-[11px] text-slate-400">
                    <span className="font-semibold text-slate-300">
                      {t.auditTrailLabel}:{" "}
                    </span>
                    {card.audit_reasons.join(" • ")}
                    <div className="mt-1 font-mono text-[10px] text-slate-500">
                      {card.prompt_versions.extractor} |{" "}
                      {card.prompt_versions.prioritizer} |{" "}
                      {card.prompt_versions.deduper} |{" "}
                      {card.prompt_versions.planner} |{" "}
                      {card.prompt_versions.auditor}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isConfirmed}
                      onClick={() => onConfirm(card.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.confirmBtn}
                    </button>

                    <button
                      type="button"
                      onClick={() => beginEdit(card)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.editBtn}
                    </button>

                    <button
                      type="button"
                      disabled={isRejected}
                      onClick={() => onReject(card.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-300 transition-colors hover:bg-rose-500/25 disabled:cursor-not-allowed disabled:opacity-45"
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
