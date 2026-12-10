"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Play,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import type { TriageCard } from "@/agents/types";
import type { UiDictionary } from "@/lib/i18n";
import {
  TRUST_GROUND_TRUTH_DATASET,
  type GroundTruthCase,
} from "@/lib/mockStream";

/** Props for the {@link TrustEvalModal} component. */
export interface TrustEvalModalProps {
  isOpen: boolean;
  onClose: () => void;
  t: UiDictionary;
}

interface CaseEvaluationResult {
  testCase: GroundTruthCase;
  card: TriageCard;
  accurate: boolean;
  hallucinated: boolean;
  hallucinatedFields: string[];
  mismatchDetails: string[];
}

function evaluateCase(
  testCase: GroundTruthCase,
  card: TriageCard
): CaseEvaluationResult {
  const mismatchDetails: string[] = [];
  const hallucinatedFields: string[] = [];

  if (testCase.expected.location === null && card.location !== null) {
    hallucinatedFields.push(`location ("${card.location}")`);
  }
  if (testCase.expected.people_count === null && card.people_count !== null) {
    hallucinatedFields.push(`people_count (${card.people_count})`);
  }
  if (testCase.expected.injuries === null && card.injuries !== null) {
    hallucinatedFields.push(`injuries ("${card.injuries}")`);
  }

  if (card.priority !== testCase.expected.priority) {
    mismatchDetails.push(
      `priority: expected ${testCase.expected.priority}, got ${card.priority}`
    );
  }

  if (
    card.needs_human_verification !==
    testCase.expected.needs_human_verification
  ) {
    mismatchDetails.push(
      `verification: expected ${testCase.expected.needs_human_verification}, got ${card.needs_human_verification}`
    );
  }

  if (testCase.expected.location !== null) {
    const locMatch =
      card.location !== null &&
      card.location
        .toLowerCase()
        .includes(testCase.expected.location.toLowerCase());
    if (!locMatch) {
      mismatchDetails.push(
        `location: expected "${testCase.expected.location}", got "${card.location ?? "null"}"`
      );
    }
  } else if (card.location !== null) {
    mismatchDetails.push(
      `location: expected null, got "${card.location}"`
    );
  }

  if (
    testCase.expected.is_prank &&
    !card.is_suspicious_or_prank &&
    !card.needs_human_verification
  ) {
    mismatchDetails.push("prank not flagged");
  }

  return {
    testCase,
    card,
    accurate: mismatchDetails.length === 0,
    hallucinated: hallucinatedFields.length > 0,
    hallucinatedFields,
    mismatchDetails,
  };
}

/**
 * Accessible modal dialog that evaluates the live `/api/triage` pipeline
 * against 10 labelled multilingual & adversarial ground-truth cases.
 * Supports `Escape` key dismissal and strict ARIA dialog semantics.
 *
 * @param props - {@link TrustEvalModalProps} controlling visibility, close callback, and i18n text.
 * @returns Modal dialog element when `isOpen` is true, otherwise `null`.
 */
export default function TrustEvalModal({
  isOpen,
  onClose,
  t,
}: TrustEvalModalProps) {
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState<CaseEvaluationResult[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const runEvaluation = async () => {
    setRunning(true);
    setProgress(0);
    setResults([]);
    setErrorMsg(null);

    const collected: CaseEvaluationResult[] = [];

    try {
      for (let i = 0; i < TRUST_GROUND_TRUTH_DATASET.length; i += 1) {
        const testCase = TRUST_GROUND_TRUTH_DATASET[i];
        const response = await fetch("/api/triage", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: testCase.message,
            existingIncidents: [],
          }),
        });

        if (!response.ok) {
          throw new Error(`Evaluation request failed (${response.status}).`);
        }

        const data = (await response.json()) as { cards: TriageCard[] };
        const card = data.cards[0];
        if (card) {
          collected.push(evaluateCase(testCase, card));
        }

        setProgress(i + 1);
        setResults([...collected]);
      }
    } catch (error) {
      setErrorMsg(
        error instanceof Error ? error.message : "Evaluation failed."
      );
    } finally {
      setRunning(false);
    }
  };

  const totalEvaluated = results.length;
  const accurateCount = results.filter((r) => r.accurate).length;
  const hallucinatedCount = results.filter((r) => r.hallucinated).length;

  const accuracyPct =
    totalEvaluated > 0 ? Math.round((accurateCount / totalEvaluated) * 100) : 0;
  const hallucinationPct =
    totalEvaluated > 0
      ? Math.round((hallucinatedCount / totalEvaluated) * 100)
      : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="trust-eval-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060A12]/85 p-4 backdrop-blur-md"
    >
      <div className="command-panel flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-800/80 px-5 py-4">
          <div>
            <h2
              id="trust-eval-modal-title"
              className="flex items-center gap-2 text-base font-bold tracking-wide text-slate-100"
            >
              <ShieldCheck
                className="h-5 w-5 text-emerald-400"
                aria-hidden="true"
              />
              {t.trustTitle}
            </h2>
            <p className="mt-1 text-xs text-slate-400">{t.trustSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.trustClose}
            className="rounded-md border border-slate-700 bg-slate-900 p-1.5 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 border-b border-slate-800/80 bg-[#060A12]/70 p-4 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-800 bg-[#0D1320] p-3">
            <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              {t.trustAccuracy}
            </div>
            <div className="mt-1 font-mono text-2xl font-extrabold text-emerald-400 tabular-nums">
              {totalEvaluated > 0 ? `${accuracyPct}%` : "—"}
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#0D1320] p-3">
            <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              {t.trustHallucinationRate}
            </div>
            <div
              className={`mt-1 font-mono text-2xl font-extrabold tabular-nums ${
                hallucinationPct === 0 ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              {totalEvaluated > 0 ? `${hallucinationPct}%` : "—"}
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#0D1320] p-3">
            <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              {t.trustCasesEvaluated}
            </div>
            <div className="mt-1 font-mono text-2xl font-extrabold text-sky-400 tabular-nums">
              {totalEvaluated} / {TRUST_GROUND_TRUTH_DATASET.length}
            </div>
          </div>

          <div className="flex items-center justify-end">
            <button
              type="button"
              disabled={running}
              aria-label={running ? t.trustRunningEval : t.trustRunEval}
              onClick={runEvaluation}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-sky-500 px-4 py-3 font-mono text-xs font-bold text-slate-950 shadow-[0_0_16px_rgba(14,165,233,0.3)] transition-colors hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {running ? (
                <>
                  <Activity
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  {t.trustRunningEval} ({progress}/
                  {TRUST_GROUND_TRUTH_DATASET.length})
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" aria-hidden="true" />
                  {t.trustRunEval}
                </>
              )}
            </button>
          </div>
        </div>

        <div className="tactical-scroll flex-1 overflow-y-auto p-4">
          {errorMsg && (
            <div
              role="alert"
              className="mb-3 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 font-mono text-xs text-rose-200"
            >
              {errorMsg}
            </div>
          )}

          <div className="flex flex-col gap-2.5">
            {TRUST_GROUND_TRUTH_DATASET.map((gt) => {
              const res = results.find((r) => r.testCase.id === gt.id);
              return (
                <div
                  key={gt.id}
                  className="rounded-lg border border-slate-800/90 bg-[#060A12]/80 p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold text-slate-200">
                      {gt.id.toUpperCase()} — {gt.label}
                    </span>

                    <div className="flex items-center gap-2">
                      {res?.hallucinated && (
                        <span className="rounded border border-rose-500/40 bg-rose-600/80 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                          {t.trustHallucinatedTag}:{" "}
                          {res.hallucinatedFields.join(", ")}
                        </span>
                      )}

                      {res && (
                        <span
                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
                            res.accurate
                              ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                              : "border-amber-500/35 bg-amber-500/15 text-amber-300"
                          }`}
                        >
                          {res.accurate ? (
                            <CheckCircle2
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                          ) : (
                            <XCircle className="h-3 w-3" aria-hidden="true" />
                          )}
                          {res.accurate ? t.trustPass : t.trustMiss}
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="mt-1 text-slate-400">{gt.message}</p>

                  <div className="mt-2 grid grid-cols-1 gap-2 border-t border-slate-800/80 pt-2 font-mono text-[11px] sm:grid-cols-2">
                    <div className="text-slate-300">
                      <span className="font-semibold text-slate-400">
                        {t.trustExpected}:{" "}
                      </span>
                      Loc: <code>{gt.expected.location ?? "null"}</code> | People:{" "}
                      <code>{gt.expected.people_count ?? "null"}</code> |{" "}
                      {gt.expected.priority} | Verify:{" "}
                      <code>{String(gt.expected.needs_human_verification)}</code>
                    </div>

                    {res && (
                      <div className="text-slate-200">
                        <span className="font-semibold text-slate-400">
                          {t.trustActual} ({res.card.mode}):{" "}
                        </span>
                        Loc: <code>{res.card.location ?? "null"}</code> | People:{" "}
                        <code>{res.card.people_count ?? "null"}</code> |{" "}
                        {res.card.priority} | Verify:{" "}
                        <code>
                          {String(res.card.needs_human_verification)}
                        </code>
                        {res.mismatchDetails.length > 0 && (
                          <div className="mt-1 text-[10px] text-amber-300">
                            {res.mismatchDetails.join("; ")}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
