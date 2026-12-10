"use client";

import { useMemo, useState } from "react";
import { Layers } from "lucide-react";
import type { PriorityLevel } from "@/agents/types";
import type { UiDictionary } from "@/lib/i18n";
import TriageFeedCard from "./TriageFeedCard";
import type {
  ControlRoomCard,
  EditCardPayload,
  QueueFilter,
} from "./types";

/** Props for the {@link PriorityQueue} component. */
export interface PriorityQueueProps {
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

/**
 * Scrollable, filterable emergency triage queue sorted by severity
 * (`Critical` -> `High` -> `Medium` -> `Low`), with rejected items at the bottom.
 *
 * @param props - {@link PriorityQueueProps} containing cards, active filter, and operator handlers.
 * @returns Semantic `<section id="main-triage-feed">` with filter tabs and {@link TriageFeedCard} items.
 */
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
  const [expandedTraces, setExpandedTraces] = useState<Record<string, boolean>>(
    {}
  );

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

  const toggleTrace = (id: string) => {
    setExpandedTraces((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const closeTrace = (id: string) => {
    setExpandedTraces((prev) => ({ ...prev, [id]: false }));
  };

  return (
    <section
      id="main-triage-feed"
      tabIndex={-1}
      aria-label={t.queueTitle}
      className="command-panel flex flex-col gap-3 rounded-xl p-3.5 shadow-2xl focus:outline-none lg:min-h-0 lg:flex-1"
    >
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
                aria-label={`Filter queue by ${tab.label} (${counts[tab.key]})`}
                onClick={() => onFilterChange(tab.key)}
                className={`rounded-md px-2 py-1 font-mono text-[11px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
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

      {filteredCards.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-slate-800 bg-[#060A12]/60 p-8 text-center font-mono text-xs text-slate-400">
          {t.queueEmpty}
        </div>
      ) : (
        <div className="tactical-scroll flex flex-col gap-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-1">
          {filteredCards.map((card) => (
            <TriageFeedCard
              key={card.id}
              card={card}
              isTraceOpen={Boolean(expandedTraces[card.id])}
              onToggleTrace={() => toggleTrace(card.id)}
              onCloseTrace={() => closeTrace(card.id)}
              onConfirm={onConfirm}
              onReject={onReject}
              onEditSave={onEditSave}
              onToggleApproveSuggestion={onToggleApproveSuggestion}
              t={t}
            />
          ))}
        </div>
      )}
    </section>
  );
}
