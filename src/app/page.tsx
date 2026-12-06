"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Clock,
  FileDown,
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

interface ToastState {
  message: string;
  tone: "emerald" | "amber" | "sky";
}

const SPEECH_LOCALE: Record<UiLanguage, string> = {
  en: "en-IN",
  bn: "bn-IN",
  hi: "hi-IN",
};

const QUICK_INTAKE_SAMPLES: Array<{
  id: string;
  label: string;
  langTag: string;
  text: string;
}> = [
  {
    id: "sample-bn",
    label: "Haldia Flood",
    langTag: "BANGLISH",
    text: "SOS! Durgachak Haldia te khub jol jome geche, 6 jon chhat er opor atke ache. 1 elderly unconscious. Call +91 9830123456",
  },
  {
    id: "sample-hi",
    label: "Medinipur Fire",
    langTag: "HINDI",
    text: "Medinipur Station Road par dukaan mein aag lag gayi hai, 3 log ghayal hain, fire brigade aur ambulance bhejo!",
  },
  {
    id: "sample-en",
    label: "Salt Lake Blast",
    langTag: "ENGLISH",
    text: "Transformer blast and fire near Sector V Salt Lake Kolkata after cyclone rain! 3 people injured with burns, need ambulance.",
  },
];

function formatIstClock(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

function subscribeIstClock(callback: () => void): () => void {
  const interval = window.setInterval(callback, 1000);
  return () => window.clearInterval(interval);
}

function getIstClockSnapshot(): string {
  return formatIstClock(new Date());
}

function getIstClockServerSnapshot(): string {
  return "--:--:--";
}

function formatSitrepReport(cards: ControlRoomCard[]): string {
  const confirmed = cards.filter((c) => c.operator_status === "confirmed");
  const generatedIst = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "medium",
    hour12: false,
  }).format(new Date());

  const lines: string[] = [
    "==================================================================",
    "SEOC-WB // CRISISSENSE VERIFIED SITUATION REPORT (SITREP)",
    `GENERATED (IST): ${generatedIst}`,
    `CONFIRMED INCIDENTS: ${confirmed.length}`,
    "SCOPE: Operator-Confirmed Incidents Only (Decision-Support Prototype)",
    "==================================================================",
    "",
  ];

  confirmed.forEach((card, index) => {
    const coords = resolveWestBengalCoordinates(card.location);
    const coordStr = coords
      ? `${coords.label} (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`
      : "Unresolved Coordinates";

    lines.push(
      `[${index + 1}] PRIORITY: ${card.priority.toUpperCase()} | REPORTS: x${card.report_count} | CONFIDENCE: ${Math.round(card.confidence * 100)}%`
    );
    lines.push(`    LOCATION : ${card.location ?? "Unknown"} [${coordStr}]`);
    lines.push(
      `    HEADCOUNT: ${card.people_count ?? "Unknown"} | INJURIES: ${card.injuries ?? "None/Unknown"}`
    );
    lines.push(`    SUMMARY  : ${card.sanitized_message}`);
    lines.push(
      `    APPROVED : ${card.approved_suggestions.length > 0 ? card.approved_suggestions.join("; ") : "None marked"}`
    );
    lines.push(
      `    ADVISORY : ${card.suggested_resources.join("; ")}`
    );
    lines.push("");
  });

  return lines.join("\n");
}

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
  const [toast, setToast] = useState<ToastState | null>(null);

  const istClock = useSyncExternalStore(
    subscribeIstClock,
    getIstClockSnapshot,
    getIstClockServerSnapshot
  );

  const stopSimulationRef = useRef(false);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const t = UI_TRANSLATIONS[uiLang];

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = (message: string, tone: ToastState["tone"]) => {
    setToast({ message, tone });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3600);
  };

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
    const confirmedCount = cards.filter(
      (c) => c.operator_status === "confirmed"
    ).length;

    return {
      total: cards.length,
      critical,
      needsVerification,
      verifiedOnMap,
      confirmedCount,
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
    const target = cards.find((c) => c.id === id);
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
    if (target && resolveWestBengalCoordinates(target.location) !== null) {
      showToast(t.confirmedMappedToast, "emerald");
    } else {
      showToast(t.confirmedUnmappedToast, "amber");
    }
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
    if (resolveWestBengalCoordinates(payload.location) !== null) {
      showToast(t.confirmedMappedToast, "emerald");
    } else {
      showToast(t.confirmedUnmappedToast, "amber");
    }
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

  const handleExportSitrep = async () => {
    const confirmed = cards.filter((c) => c.operator_status === "confirmed");
    if (confirmed.length === 0) {
      showToast(t.sitrepEmptyToast, "amber");
      return;
    }

    const reportText = formatSitrepReport(cards);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(reportText);
      }
    } catch {
      // Clipboard may be blocked in headless/unfocused contexts; download still proceeds.
    }

    const blob = new Blob([reportText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `seoc-wb-sitrep-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);

    showToast(t.sitrepCopiedToast, "sky");
  };

  const handleFillSample = (sampleText: string) => {
    setErrorBanner(null);
    if (inputMode === "bulk" && messageInput.trim()) {
      setMessageInput((prev) => `${prev.trim()}\n${sampleText}`);
    } else {
      setMessageInput(sampleText);
    }
  };

  return (
    <div className="tactical-grid-bg flex-1 text-slate-100 lg:h-[calc(100vh-44px)] lg:overflow-hidden">
      <div className="mx-auto flex h-full w-full max-w-[1600px] flex-col gap-3 px-3 py-3 sm:px-5">
        {/* Top Command Header */}
        <header className="command-panel flex shrink-0 flex-col gap-2.5 rounded-xl px-4 py-2.5 shadow-2xl xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
              </span>
              <span className="rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-bold tracking-widest text-emerald-300">
                SEOC-WB // 5-AGENT PIPELINE ONLINE
              </span>
            </div>

            <div className="flex items-center gap-2">
              <ShieldAlert
                className="h-4 w-4 text-red-500"
                aria-hidden="true"
              />
              <h1 className="text-sm font-extrabold tracking-tight text-white sm:text-base">
                {t.appTitle}
              </h1>
            </div>

            <div className="flex items-center gap-1.5 rounded border border-slate-800 bg-[#060A12] px-2.5 py-1 font-mono text-[11px] font-semibold text-sky-300 tabular-nums">
              <Clock className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              <span>{istClock} IST</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Language Switcher */}
            <div
              role="group"
              aria-label="UI Language Toggle"
              className="inline-flex items-center rounded-lg border border-slate-800 bg-[#060A12] p-0.5"
            >
              <Globe
                className="mx-1.5 h-3.5 w-3.5 text-slate-400"
                aria-hidden="true"
              />
              {(
                [
                  { code: "en", label: "EN" },
                  { code: "bn", label: "বাংলা" },
                  { code: "hi", label: "हिन्दी" },
                ] as const
              ).map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => setUiLang(lang.code)}
                  className={`rounded-md px-2 py-1 font-mono text-[11px] font-semibold transition-colors ${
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
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 font-mono text-[11px] font-bold text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.25)] transition-colors hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                {t.simulateNightBtn}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStopSimulation}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 font-mono text-[11px] font-bold text-white transition-colors hover:bg-rose-500"
              >
                <Square className="h-3 w-3" aria-hidden="true" />
                {t.stopSimulationBtn} ({simProgress.current}/{simProgress.total})
              </button>
            )}

            {/* Trust & Eval */}
            <button
              type="button"
              onClick={() => setIsTrustOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 font-mono text-[11px] font-bold text-emerald-300 transition-colors hover:bg-emerald-500/25"
            >
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              {t.trustPanelBtn}
            </button>

            {/* Export SITREP (Operator-Confirmed Only) */}
            <button
              type="button"
              onClick={handleExportSitrep}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-[11px] font-bold transition-colors ${
                stats.confirmedCount > 0
                  ? "border-sky-400/50 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30"
                  : "border-slate-700/80 bg-slate-900/90 text-slate-400 hover:border-slate-600 hover:text-slate-200"
              }`}
            >
              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              {t.exportSitrepBtn} ({stats.confirmedCount})
            </button>

            {/* Clear Queue */}
            {cards.length > 0 && (
              <button
                type="button"
                onClick={() => setCards([])}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-slate-300 transition-colors hover:bg-slate-800"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                {t.clearQueueBtn}
              </button>
            )}
          </div>
        </header>

        {/* Split-Screen Mission Control Grid (56% Left / 44% Right on lg+) */}
        <div className="grid grid-cols-1 gap-3.5 lg:min-h-0 lg:flex-1 lg:grid-cols-[56fr_44fr]">
          {/* LEFT PANE (56%): Compact Intake Console + Scrollable Triage Queue */}
          <div className="flex flex-col gap-3 lg:min-h-0">
            {/* Compact Citizen Distress Intake Console */}
            <section
              aria-label={t.intakeTitle}
              className="command-panel shrink-0 rounded-xl p-3.5 shadow-2xl"
            >
              <div className="mb-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-sm font-bold tracking-wide text-slate-100">
                    {t.intakeTitle}
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    {t.intakeSubtitle}
                  </p>
                </div>

                <div className="inline-flex self-start rounded-md border border-slate-800 bg-[#060A12] p-0.5 font-mono text-[11px]">
                  <button
                    type="button"
                    onClick={() => setInputMode("single")}
                    className={`rounded px-2.5 py-1 font-semibold transition-colors ${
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
                    className={`rounded px-2.5 py-1 font-semibold transition-colors ${
                      inputMode === "bulk"
                        ? "bg-sky-500 text-slate-950"
                        : "text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    {t.bulkMode}
                  </button>
                </div>
              </div>

              {/* Quick-Fill Sample Pills (Banglish / Hindi / English) */}
              <div className="mb-2 flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {t.quickSamplesLabel}:
                </span>
                {QUICK_INTAKE_SAMPLES.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => handleFillSample(sample.text)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-[#060A12] px-2.5 py-0.5 text-[11px] text-slate-300 transition-colors hover:border-sky-500/50 hover:bg-sky-500/10 hover:text-sky-200"
                  >
                    <span className="font-mono text-[9px] font-bold text-sky-400">
                      {sample.langTag}
                    </span>
                    <span>{sample.label}</span>
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmit} className="flex flex-col gap-2">
                <textarea
                  rows={inputMode === "bulk" ? 3 : 2}
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  placeholder={
                    inputMode === "bulk"
                      ? t.inputPlaceholderBulk
                      : t.inputPlaceholderSingle
                  }
                  aria-label={t.intakeTitle}
                  className="w-full rounded-lg border border-slate-800 bg-[#060A12] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none focus:ring-1 focus:ring-sky-400"
                />

                {errorBanner && (
                  <div
                    role="alert"
                    className="rounded-md border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 font-mono text-xs text-rose-200"
                  >
                    {errorBanner}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={toggleVoiceInput}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-[11px] font-semibold transition-colors ${
                      isListening
                        ? "border-rose-500 bg-rose-600 text-white"
                        : "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                    }`}
                  >
                    {isListening ? (
                      <>
                        <MicOff
                          className="h-3.5 w-3.5 animate-pulse"
                          aria-hidden="true"
                        />
                        {t.voiceStop}
                      </>
                    ) : (
                      <>
                        <Mic
                          className="h-3.5 w-3.5 text-sky-400"
                          aria-hidden="true"
                        />
                        {t.voiceStart}
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-2">
                    {isSimulating && (
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-amber-300">
                        <Activity
                          className="h-3.5 w-3.5 animate-spin"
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
                      className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-1.5 font-mono text-[11px] font-bold text-slate-950 shadow-[0_0_14px_rgba(14,165,233,0.3)] transition-colors hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isSubmitting ? (
                        <>
                          <Activity
                            className="h-3.5 w-3.5 animate-spin"
                            aria-hidden="true"
                          />
                          {t.submittingTriage}
                        </>
                      ) : (
                        <>
                          <Send className="h-3.5 w-3.5" aria-hidden="true" />
                          {t.submitTriage}
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            </section>

            {/* Scrollable Prioritized Triage Queue */}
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

          {/* RIGHT PANE (44%, sticky/locked): 4-Card Telemetry HUD + Tall Dark Tactical Map */}
          <div className="flex flex-col gap-3 lg:min-h-0">
            {/* Live 4-Card Telemetry HUD */}
            <div className="grid shrink-0 grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="command-panel rounded-xl px-3 py-2.5">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {t.statsTotal}
                </div>
                <div className="mt-0.5 font-mono text-2xl font-extrabold text-white tabular-nums">
                  {stats.total}
                </div>
              </div>

              <div className="command-panel rounded-xl border-red-500/30 bg-red-950/20 px-3 py-2.5">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-red-300">
                  {t.statsCritical}
                </div>
                <div className="mt-0.5 font-mono text-2xl font-extrabold text-red-400 tabular-nums">
                  {stats.critical}
                </div>
              </div>

              <div className="command-panel rounded-xl border-amber-500/30 bg-amber-950/20 px-3 py-2.5">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-200">
                  {t.statsNeedsVerification}
                </div>
                <div className="mt-0.5 font-mono text-2xl font-extrabold text-amber-300 tabular-nums">
                  {stats.needsVerification}
                </div>
              </div>

              <div className="command-panel rounded-xl border-emerald-500/30 bg-emerald-950/20 px-3 py-2.5">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-200">
                  {t.statsVerifiedOnMap}
                </div>
                <div className="mt-0.5 font-mono text-2xl font-extrabold text-emerald-400 tabular-nums">
                  {stats.verifiedOnMap}
                </div>
              </div>
            </div>

            {/* Tall Dark Tactical Map */}
            <div className="lg:min-h-0 lg:flex-1">
              <VerifiedMap cards={cards} t={t} />
            </div>
          </div>
        </div>
      </div>

      {/* Tactical Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-lg border px-3.5 py-2.5 font-mono text-xs font-semibold shadow-2xl backdrop-blur-md ${
            toast.tone === "emerald"
              ? "border-emerald-500/50 bg-[#0D1320]/95 text-emerald-300"
              : toast.tone === "amber"
              ? "border-amber-500/50 bg-[#0D1320]/95 text-amber-200"
              : "border-sky-500/50 bg-[#0D1320]/95 text-sky-200"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{toast.message}</span>
        </div>
      )}

      <TrustPanel
        isOpen={isTrustOpen}
        onClose={() => setIsTrustOpen(false)}
        t={t}
      />
    </div>
  );
}
