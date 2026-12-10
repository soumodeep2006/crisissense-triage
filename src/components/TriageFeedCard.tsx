"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Languages,
  Lock,
  MapPin,
  ShieldAlert,
  Sparkles,
  Users,
  XCircle,
} from "lucide-react";
import type { PriorityLevel } from "@/agents/types";
import type { UiDictionary } from "@/lib/i18n";
import AgentTraceDrawer from "./AgentTraceDrawer";
import type { ControlRoomCard, EditCardPayload } from "./types";

/** Props for the {@link TriageFeedCard} component. */
export interface TriageFeedCardProps {
  card: ControlRoomCard;
  isTraceOpen: boolean;
  onToggleTrace: () => void;
  onCloseTrace: () => void;
  onConfirm: (id: string) => void;
  onReject: (id: string) => void;
  onEditSave: (id: string, payload: EditCardPayload) => void;
  onToggleApproveSuggestion: (id: string, suggestion: string) => void;
  t: UiDictionary;
}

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
    message.includes("[PHONE_MASKED]") ||
    message.includes("[EMAIL_MASKED]") ||
    message.includes("[AADHAAR_MASKED]")
  );
}

/**
 * Individual triage incident card displaying priority badges, PII status,
 * extracted facts, inline operator edit form, advisory resource approvals,
 * expandable 5-agent trace drawer, and Confirm/Edit/Reject controls.
 *
 * @param props - {@link TriageFeedCardProps} for rendering and mutating a single card.
 * @returns Semantic `<article>` element representing one triage incident.
 */
export default function TriageFeedCard({
  card,
  isTraceOpen,
  onToggleTrace,
  onCloseTrace,
  onConfirm,
  onReject,
  onEditSave,
  onToggleApproveSuggestion,
  t,
}: TriageFeedCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editLocation, setEditLocation] = useState(card.location ?? "");
  const [editPeopleCount, setEditPeopleCount] = useState(
    card.people_count !== null ? String(card.people_count) : ""
  );
  const [editPriority, setEditPriority] = useState<PriorityLevel>(card.priority);
  const [editInjuries, setEditInjuries] = useState(card.injuries ?? "");

  const isRejected = card.operator_status === "rejected";
  const isConfirmed = card.operator_status === "confirmed";
  const confidencePct = Math.round(card.confidence * 100);
  const piiMasked = hasMaskedPii(card.sanitized_message);

  const beginEdit = () => {
    setEditLocation(card.location ?? "");
    setEditPeopleCount(
      card.people_count !== null ? String(card.people_count) : ""
    );
    setEditPriority(card.priority);
    setEditInjuries(card.injuries ?? "");
    setIsEditing(true);
  };

  const handleSaveEdit = () => {
    const parsedPeople = Number.parseInt(editPeopleCount.trim(), 10);
    onEditSave(card.id, {
      location: editLocation.trim() ? editLocation.trim() : null,
      people_count:
        Number.isInteger(parsedPeople) && parsedPeople > 0 ? parsedPeople : null,
      priority: editPriority,
      injuries: editInjuries.trim() ? editInjuries.trim() : null,
    });
    setIsEditing(false);
  };

  return (
    <article
      aria-label={`${card.priority} incident at ${card.location ?? t.unknown}`}
      className={`rounded-lg border border-slate-800/90 bg-[#060A12]/90 p-3.5 transition-all ${
        PRIORITY_ACCENT_STYLES[card.priority]
      } ${isConfirmed ? "ring-1 ring-emerald-500/25" : ""} ${
        isRejected ? "opacity-50" : ""
      }`}
    >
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

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1 rounded border border-slate-800 bg-slate-900/90 px-2 py-0.5 font-mono text-[10px] text-slate-300">
            <Sparkles className="h-3 w-3 text-sky-400" aria-hidden="true" />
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

      <p className="mb-2.5 rounded-md border border-slate-800/90 bg-[#0D1320]/90 px-3 py-2 text-sm leading-relaxed text-slate-100">
        {card.sanitized_message}
      </p>

      <p className="mb-2.5 text-xs text-slate-300">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-wide text-slate-400">
          {t.priorityReasonLabel}:{" "}
        </span>
        {card.priority_reason}
      </p>

      <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-md border border-slate-800/80 bg-[#0D1320]/70 px-2.5 py-2">
          <div className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-slate-400">
            <MapPin className="h-3 w-3 text-sky-400" aria-hidden="true" />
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
            <Users className="h-3 w-3 text-sky-400" aria-hidden="true" />
            {t.peopleLabel}
          </div>
          <div
            className={`mt-1 font-mono text-xs font-semibold ${
              card.people_count !== null ? "text-slate-100" : "text-amber-300"
            }`}
          >
            {card.people_count !== null ? card.people_count : t.unknown}
          </div>
        </div>

        <div className="rounded-md border border-slate-800/80 bg-[#0D1320]/70 px-2.5 py-2">
          <div className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-slate-400">
            <AlertTriangle className="h-3 w-3 text-rose-400" aria-hidden="true" />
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
            <Languages className="h-3 w-3 text-emerald-400" aria-hidden="true" />
            {t.languageLabel}
          </div>
          <div className="mt-1 truncate text-xs font-semibold text-slate-100">
            {card.language}
          </div>
        </div>
      </div>

      {isEditing && (
        <div
          role="region"
          aria-label="Edit incident fields"
          className="mb-3 rounded-lg border border-sky-500/40 bg-[#0D1320] p-3"
        >
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label className="flex flex-col gap-1 font-mono text-[11px] text-slate-300">
              {t.locationLabel}
              <input
                type="text"
                value={editLocation}
                onChange={(e) => setEditLocation(e.target.value)}
                placeholder="e.g. Haldia Durgachak"
                className="rounded border border-slate-700 bg-[#060A12] px-2.5 py-1.5 font-sans text-xs text-slate-100 focus-visible:border-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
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
                className="rounded border border-slate-700 bg-[#060A12] px-2.5 py-1.5 font-sans text-xs text-slate-100 focus-visible:border-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              />
            </label>

            <label className="flex flex-col gap-1 font-mono text-[11px] text-slate-300">
              Priority
              <select
                value={editPriority}
                onChange={(e) => setEditPriority(e.target.value as PriorityLevel)}
                className="rounded border border-slate-700 bg-[#060A12] px-2.5 py-1.5 font-sans text-xs text-slate-100 focus-visible:border-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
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
                className="rounded border border-slate-700 bg-[#060A12] px-2.5 py-1.5 font-sans text-xs text-slate-100 focus-visible:border-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              />
            </label>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              aria-label={t.saveAndConfirmBtn}
              onClick={handleSaveEdit}
              className="rounded-md bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition-colors hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              {t.saveAndConfirmBtn}
            </button>
            <button
              type="button"
              aria-label={t.cancelBtn}
              onClick={() => setIsEditing(false)}
              className="rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              {t.cancelBtn}
            </button>
          </div>
        </div>
      )}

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
            const approved = card.approved_suggestions.includes(suggestion);
            return (
              <div
                key={suggestion}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-800/90 bg-[#060A12]/80 px-2.5 py-1.5 text-xs"
              >
                <span className="text-slate-200">{suggestion}</span>
                <button
                  type="button"
                  disabled={isRejected}
                  aria-pressed={approved}
                  aria-label={`${approved ? t.suggestionApproved : t.approveSuggestion}: ${suggestion}`}
                  onClick={() => onToggleApproveSuggestion(card.id, suggestion)}
                  className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-mono text-[11px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:cursor-not-allowed disabled:opacity-40 ${
                    approved
                      ? "border border-emerald-400/50 bg-emerald-500/20 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.2)]"
                      : "border border-sky-500/40 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20"
                  }`}
                >
                  <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  {approved ? t.suggestionApproved : t.approveSuggestion}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <AgentTraceDrawer
        card={card}
        isOpen={isTraceOpen}
        piiMasked={piiMasked}
        onToggle={onToggleTrace}
        onClose={onCloseTrace}
        t={t}
      />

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
            aria-pressed={isConfirmed}
            aria-label={`${t.confirmBtn} incident at ${card.location ?? t.unknown}`}
            onClick={() => onConfirm(card.id)}
            className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 font-mono text-[11px] font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:cursor-not-allowed ${
              isConfirmed
                ? "border border-emerald-500/40 bg-emerald-500/20 text-emerald-300 opacity-80"
                : "bg-emerald-500 text-slate-950 shadow-[0_0_12px_rgba(16,185,129,0.25)] hover:bg-emerald-400"
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            {t.confirmBtn}
          </button>

          <button
            type="button"
            aria-expanded={isEditing}
            aria-label={`${t.editBtn} incident at ${card.location ?? t.unknown}`}
            onClick={beginEdit}
            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono text-[11px] font-semibold text-slate-200 transition-colors hover:border-sky-500/40 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            {t.editBtn}
          </button>

          <button
            type="button"
            disabled={isRejected}
            aria-pressed={isRejected}
            aria-label={`${t.rejectBtn} incident at ${card.location ?? t.unknown}`}
            onClick={() => onReject(card.id)}
            className="inline-flex items-center gap-1 rounded-md border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 font-mono text-[11px] font-semibold text-rose-300 transition-colors hover:bg-rose-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
            {t.rejectBtn}
          </button>
        </div>
      </div>
    </article>
  );
}
