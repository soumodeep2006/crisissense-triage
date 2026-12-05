"use client";

import { useMemo, useRef, useState } from "react";
import {
  Activity,
  BarChart3,
  Globe,
  Mic,
  MicOff,
  Moon,
  Send,
  ShieldAlert,
  Square,
  Trash2,
} from "lucide-react";
import type { ExistingIncidentSummary, TriageCard } from "@/agents/types";
import PriorityQueue from "@/components/PriorityQueue";
import TrustPanel from "@/components/TrustPanel";
import type {
  ControlRoomCard,
  EditCardPayload,
  QueueFilter,
} from "@/components/types";
import VerifiedMap, {
  resolveWestBengalCoordinates,
} from "@/components/VerifiedMap";
import { UI_TRANSLATIONS, type UiLanguage } from "@/lib/i18n";
import { SIMULATE_NIGHT_STREAM } from "@/lib/mockStream";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstanceLike;

const SPEECH_LOCALE: Record<UiLanguage, string> = {
  en: "en-IN",
  bn: "bn-IN",
  hi: "hi-IN",
};

function toControlRoomCard(card: TriageCard): ControlRoomCard {
  return {
    ...card,
    operator_status: "pending",
    approved_suggestions: [],
    operator_edited: false,
  };
}

function buildIncidentSummaries(
  cards: ControlRoomCard[]
): ExistingIncidentSummary[] {
  return cards
    .filter((card) => card.operator_status !== "rejected")
    .map((card) => ({
      id: card.id,
      location: card.location,
      injuries: card.injuries,
      resources_needed: card.resources_needed,
      priority: card.priority,
      report_count: card.report_count,
      sanitized_message: card.sanitized_message,
    }));
}

export default function CommandCenterPage() {
  const [uiLang, setUiLang] = useState<UiLanguage>("en");
  const [cards, setCards] = useState<ControlRoomCard[]>([]);
  const [filter, setFilter] = useState<QueueFilter>("All");
  const [inputMode, setInputMode] = useState<"single" | "bulk">("single");
  const [messageInput, setMessageInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [simProgress, setSimProgress] = useState({ current: 0, total: 0 });
  const [isListening, setIsListening] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [isTrustOpen, setIsTrustOpen] = useState(false);

  const stopSimulationRef = useRef(false);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);

  const t = UI_TRANSLATIONS[uiLang];

  const stats = useMemo(() => {
    const critical = cards.filter(
      (c) => c.priority === "Critical" && c.operator_status !== "rejected"
    ).length;
    const needsVerification = cards.filter(
      (c) => c.needs_human_verification || c.operator_status === "pending"
    ).length;
    const verifiedOnMap = cards.filter(
      (c) =>
        c.operator_status === "confirmed" &&
        resolveWestBengalCoordinates(c.location) !== null
    ).length;

    return {
      total: cards.length,
      critical,
      needsVerification,
      verifiedOnMap,
    };
  }, [cards]);

  const mergeIncomingCards = (incoming: TriageCard[]) => {
    setCards((prev) => {
      const next = [...prev];
      for (const rawCard of incoming) {
        if (rawCard.is_duplicate && rawCard.matched_incident_id) {
          const idx = next.findIndex(
            (existing) => existing.id === rawCard.matched_incident_id
          );
          if (idx !== -1) {
            const parent = next[idx];
            next[idx] = {
              ...parent,
              report_count: rawCard.report_count,
              is_duplicate: true,
              dedupe_reason: rawCard.dedupe_reason,
              resources_needed: Array.from(
                new Set([
                  ...parent.resources_needed,
                  ...rawCard.resources_needed,
                ])
              ),
            };
            continue;
          }
        }
        next.unshift(toControlRoomCard(rawCard));
      }
      return next;
    });
  };

  const dispatchMessagesToTriage = async (
    messages: string[],
    existingIncidents: ExistingIncidentSummary[]
  ): Promise<TriageCard[]> => {
    const response = await fetch("/api/triage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages, existingIncidents }),
    });

    if (!response.ok) {
      const errData = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      throw new Error(
        errData.error || `Triage request failed with HTTP ${response.status}.`
      );
    }

    const data = (await response.json()) as { cards: TriageCard[] };
    return data.cards;
  };

  const handleSubmit = async (event?: React.FormEvent) => {
    event?.preventDefault();
    setErrorBanner(null);

    const trimmed = messageInput.trim();
    if (!trimmed || isSubmitting) {
      return;
    }

    const messages =
      inputMode === "bulk"
        ? trimmed
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean)
        : [trimmed];

    if (messages.length === 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      const incoming = await dispatchMessagesToTriage(
        messages,
        buildIncidentSummaries(cards)
      );
      mergeIncomingCards(incoming);
      setMessageInput("");
    } catch (error) {
      setErrorBanner(
        error instanceof Error ? error.message : "Failed to triage message."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSimulateNight = async () => {
    if (isSimulating || isSubmitting) {
      return;
    }

    setErrorBanner(null);
    stopSimulationRef.current = false;
    setIsSimulating(true);
    setSimProgress({ current: 0, total: SIMULATE_NIGHT_STREAM.length });

    const rollingIncidents = buildIncidentSummaries(cards);

    try {
      const batchSize = 2;
      for (let i = 0; i < SIMULATE_NIGHT_STREAM.length; i += batchSize) {
        if (stopSimulationRef.current) {
          break;
        }

        const chunk = SIMULATE_NIGHT_STREAM.slice(i, i + batchSize).map(
          (item) => item.rawMessage
        );

        const incoming = await dispatchMessagesToTriage(
          chunk,
          rollingIncidents
        );

        for (const card of incoming) {
          if (card.is_duplicate && card.matched_incident_id) {
            const existing = rollingIncidents.find(
              (item) => item.id === card.matched_incident_id
            );
            if (existing) {
              existing.report_count = card.report_count;
              continue;
            }
          }
          rollingIncidents.push({
            id: card.id,
            location: card.location,
            injuries: card.injuries,
            resources_needed: card.resources_needed,
            priority: card.priority,
            report_count: card.report_count,
            sanitized_message: card.sanitized_message,
          });
        }

        mergeIncomingCards(incoming);
        setSimProgress({
          current: Math.min(i + chunk.length, SIMULATE_NIGHT_STREAM.length),
          total: SIMULATE_NIGHT_STREAM.length,
        });
      }
    } catch (error) {
      setErrorBanner(
        error instanceof Error ? error.message : "Night simulation failed."
      );
    } finally {
      setIsSimulating(false);
    }
  };

  const handleStopSimulation = () => {
    stopSimulationRef.current = true;
  };

  const toggleVoiceInput = () => {
    setErrorBanner(null);

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };

    const SpeechRecognitionCtor =
      win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      setErrorBanner(t.voiceUnsupported);
      return;
    }

    const recognition = new SpeechRecognitionCtor();
    recognition.lang = SPEECH_LOCALE[uiLang];
    recognition.interimResults = false;
    recognition.continuous = false;

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      const parts: string[] = [];
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        if (event.results[i]?.isFinal && event.results[i][0]?.transcript) {
          parts.push(event.results[i][0].transcript.trim());
        }
      }
      if (parts.length > 0) {
        const spoken = parts.join(" ");
        setMessageInput((prev) => (prev.trim() ? `${prev}\n${spoken}` : spoken));
      }
    };

    recognition.onerror = () => {
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  const handleConfirmCard = (id: string) => {
    setCards((prev) =>
      prev.map((card) =>
        card.id === id
          ? {
              ...card,
              operator_status: "confirmed",
              needs_human_verification: false,
            }
          : card
      )
    );
  };

  const handleRejectCard = (id: string) => {
    setCards((prev) =>
      prev.map((card) =>
        card.id === id
          ? {
              ...card,
              operator_status: "rejected",
              needs_human_verification: false,
            }
          : card
      )
    );
  };

  const handleEditSaveCard = (id: string, payload: EditCardPayload) => {
    setCards((prev) =>
      prev.map((card) =>
        card.id === id
          ? {
              ...card,
              location: payload.location,
              people_count: payload.people_count,
              priority: payload.priority,
              injuries: payload.injuries,
              operator_status: "confirmed",
              needs_human_verification: false,
              operator_edited: true,
              audit_reasons: [
                ...card.audit_reasons,
                "Operator reviewed, edited, and confirmed.",
              ],
            }
          : card
      )
    );
  };

  const handleToggleApproveSuggestion = (id: string, suggestion: string) => {
    setCards((prev) =>
      prev.map((card) => {
        if (card.id !== id) return card;
        const alreadyApproved = card.approved_suggestions.includes(suggestion);
        return {
          ...card,
          approved_suggestions: alreadyApproved
            ? card.approved_suggestions.filter((item) => item !== suggestion)
            : [...card.approved_suggestions, suggestion],
        };
      })
    );
  };

  return (
    <div className="min-h-screen flex-1 bg-slate-950 text-slate-100">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 sm:px-6 lg:px-8">
        {/* Top Command Bar */}
        <header className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-lg lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <ShieldAlert className="h-6 w-6 text-red-500" aria-hidden="true" />
              <h1 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                {t.appTitle}
              </h1>
            </div>
            <p className="mt-1 text-xs text-slate-400 sm:text-sm">
              {t.appSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Language Toggle */}
            <div
              role="group"
              aria-label="UI Language Toggle"
              className="inline-flex items-center rounded-xl border border-slate-700 bg-slate-950 p-1"
            >
              <Globe
                className="mx-2 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              {(
                [
                  { code: "en", label: "English" },
                  { code: "bn", label: "বাংলা" },
                  { code: "hi", label: "हिन्दी" },
                ] as const
              ).map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => setUiLang(lang.code)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                    uiLang === lang.code
                      ? "bg-sky-500 text-slate-950"
                      : "text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>

            {/* Simulate Night Replay */}
            {!isSimulating ? (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleSimulateNight}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Moon className="h-4 w-4" aria-hidden="true" />
                {t.simulateNightBtn}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStopSimulation}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-rose-500"
              >
                <Square className="h-3.5 w-3.5" aria-hidden="true" />
                {t.stopSimulationBtn} ({simProgress.current}/{simProgress.total})
              </button>
            )}

            {/* Trust Panel */}
            <button
              type="button"
              onClick={() => setIsTrustOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-300 transition-colors hover:bg-emerald-500/25"
            >
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
              {t.trustPanelBtn}
            </button>

            {/* Clear Queue */}
            {cards.length > 0 && (
              <button
                type="button"
                onClick={() => setCards([])}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-700"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                {t.clearQueueBtn}
              </button>
            )}
          </div>
        </header>

        {/* Live Telemetry Summary */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
            <div className="text-xs text-slate-400">{t.statsTotal}</div>
            <div className="mt-1 text-2xl font-extrabold text-white">
              {stats.total}
            </div>
          </div>
          <div className="rounded-xl border border-red-500/30 bg-red-950/20 p-3.5">
            <div className="text-xs text-red-300">{t.statsCritical}</div>
            <div className="mt-1 text-2xl font-extrabold text-red-400">
              {stats.critical}
            </div>
          </div>
          <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-3.5">
            <div className="text-xs text-amber-200">
              {t.statsNeedsVerification}
            </div>
            <div className="mt-1 text-2xl font-extrabold text-amber-300">
              {stats.needsVerification}
            </div>
          </div>
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3.5">
            <div className="text-xs text-emerald-200">
              {t.statsVerifiedOnMap}
            </div>
            <div className="mt-1 text-2xl font-extrabold text-emerald-400">
              {stats.verifiedOnMap}
            </div>
          </div>
        </div>

        {/* Citizen Message Intake Form */}
        <section
          aria-label={t.intakeTitle}
          className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-lg"
        >
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-100">
                {t.intakeTitle}
              </h2>
              <p className="text-xs text-slate-400">{t.intakeSubtitle}</p>
            </div>

            <div className="inline-flex rounded-lg border border-slate-700 bg-slate-950 p-1 text-xs">
              <button
                type="button"
                onClick={() => setInputMode("single")}
                className={`rounded-md px-2.5 py-1 font-semibold ${
                  inputMode === "single"
                    ? "bg-sky-500 text-slate-950"
                    : "text-slate-300 hover:bg-slate-800"
                }`}
              >
                {t.singleMode}
              </button>
              <button
                type="button"
                onClick={() => setInputMode("bulk")}
                className={`rounded-md px-2.5 py-1 font-semibold ${
                  inputMode === "bulk"
                    ? "bg-sky-500 text-slate-950"
                    : "text-slate-300 hover:bg-slate-800"
                }`}
              >
                {t.bulkMode}
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <textarea
              rows={inputMode === "bulk" ? 4 : 2}
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              placeholder={
                inputMode === "bulk"
                  ? t.inputPlaceholderBulk
                  : t.inputPlaceholderSingle
              }
              aria-label={t.intakeTitle}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none focus:ring-1 focus:ring-sky-400"
            />

            {errorBanner && (
              <div
                role="alert"
                className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200"
              >
                {errorBanner}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={toggleVoiceInput}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                  isListening
                    ? "border-rose-500 bg-rose-600 text-white"
                    : "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                }`}
              >
                {isListening ? (
                  <>
                    <MicOff className="h-4 w-4 animate-pulse" aria-hidden="true" />
                    {t.voiceStop}
                  </>
                ) : (
                  <>
                    <Mic className="h-4 w-4 text-sky-400" aria-hidden="true" />
                    {t.voiceStart}
                  </>
                )}
              </button>

              <div className="flex items-center gap-2">
                {isSimulating && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                    <Activity
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    {t.simulatingProgress}: {simProgress.current}/
                    {simProgress.total}
                  </span>
                )}

                <button
                  type="submit"
                  disabled={
                    isSubmitting || isSimulating || !messageInput.trim()
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <Activity
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                      {t.submittingTriage}
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" aria-hidden="true" />
                      {t.submitTriage}
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </section>

        {/* Main Command Grid: Queue + Verified Map */}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <div className="xl:col-span-7">
            <PriorityQueue
              cards={cards}
              filter={filter}
              onFilterChange={setFilter}
              onConfirm={handleConfirmCard}
              onReject={handleRejectCard}
              onEditSave={handleEditSaveCard}
              onToggleApproveSuggestion={handleToggleApproveSuggestion}
              t={t}
            />
          </div>

          <div className="xl:col-span-5">
            <div className="xl:sticky xl:top-14">
              <VerifiedMap cards={cards} t={t} />
            </div>
          </div>
        </div>
      </div>

      <TrustPanel
        isOpen={isTrustOpen}
        onClose={() => setIsTrustOpen(false)}
        t={t}
      />
    </div>
  );
}
