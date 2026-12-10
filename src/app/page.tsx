"use client";

import type { FormEvent } from "react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { CheckCircle2 } from "lucide-react";
import type { ExistingIncidentSummary, TriageCard } from "@/agents/types";
import CommandHeader from "@/components/CommandHeader";
import IntakeComposer from "@/components/IntakeComposer";
import PriorityQueue from "@/components/PriorityQueue";
import TacticalRadarMap, { resolveWestBengalCoordinates } from "@/components/TacticalRadarMap";
import TrustEvalModal from "@/components/TrustEvalModal";
import type { ControlRoomCard, EditCardPayload, QueueFilter } from "@/components/types";
import { UI_TRANSLATIONS, type UiLanguage } from "@/lib/i18n";
import { SIMULATE_NIGHT_STREAM } from "@/lib/mockStream";
import {
  buildIncidentSummaries,
  exportConfirmedSitrep,
  QUICK_INTAKE_SAMPLES,
  type SpeechRecognitionInstanceLike,
  startSpeechDictation,
  toControlRoomCard,
} from "@/lib/sitrep";

const subscribeClock = (cb: () => void) => { const id = window.setInterval(cb, 1000); return () => window.clearInterval(id); };
const getIstSnapshot = () => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date());
const getIstServerSnapshot = () => "--:--:--";

/**
 * CrisisSense SEOC-WB Emergency Triage Command Center page.
 * Orchestrates citizen intake, live night simulation, priority queue,
 * telemetry HUD, human-gated tactical radar map, and trust evaluation modal.
 *
 * @returns Full-viewport accessible command center UI.
 */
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
  const [toast, setToast] = useState<{ message: string; tone: "emerald" | "amber" | "sky" } | null>(null);

  const istClock = useSyncExternalStore(subscribeClock, getIstSnapshot, getIstServerSnapshot);
  const stopSimulationRef = useRef(false);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const t = UI_TRANSLATIONS[uiLang];

  useEffect(() => () => { if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current); }, []);

  const showToast = (message: string, tone: "emerald" | "amber" | "sky") => {
    setToast({ message, tone });
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3600);
  };

  const stats = useMemo(() => ({
    total: cards.length,
    critical: cards.filter((c) => c.priority === "Critical" && c.operator_status !== "rejected").length,
    needsVerification: cards.filter((c) => c.needs_human_verification || c.operator_status === "pending").length,
    verifiedOnMap: cards.filter((c) => c.operator_status === "confirmed" && resolveWestBengalCoordinates(c.location) !== null).length,
    confirmedCount: cards.filter((c) => c.operator_status === "confirmed").length,
  }), [cards]);

  const mergeIncomingCards = (incoming: TriageCard[]) => {
    setCards((prev) => {
      const next = [...prev];
      for (const raw of incoming) {
        const idx = raw.is_duplicate && raw.matched_incident_id ? next.findIndex((e) => e.id === raw.matched_incident_id) : -1;
        if (idx !== -1) {
          const parent = next[idx];
          next[idx] = { ...parent, report_count: raw.report_count, is_duplicate: true, dedupe_reason: raw.dedupe_reason, resources_needed: Array.from(new Set([...parent.resources_needed, ...raw.resources_needed])) };
          continue;
        }
        next.unshift(toControlRoomCard(raw));
      }
      return next;
    });
  };

  const dispatchMessages = async (messages: string[], existingIncidents: ExistingIncidentSummary[]): Promise<TriageCard[]> => {
    const res = await fetch("/api/triage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages, existingIncidents }) });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(err.error || `Triage request failed with HTTP ${res.status}.`);
    }
    return ((await res.json()) as { cards: TriageCard[] }).cards;
  };

  const handleSubmit = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    setErrorBanner(null);
    const trimmed = messageInput.trim();
    if (!trimmed || isSubmitting) return;
    const messages = inputMode === "bulk" ? trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean) : [trimmed];
    if (messages.length === 0) return;
    setIsSubmitting(true);
    try {
      mergeIncomingCards(await dispatchMessages(messages, buildIncidentSummaries(cards)));
      setMessageInput("");
    } catch (error) {
      setErrorBanner(error instanceof Error ? error.message : "Failed to triage message.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSimulateNight = async () => {
    if (isSimulating || isSubmitting) return;
    setErrorBanner(null);
    stopSimulationRef.current = false;
    setIsSimulating(true);
    setSimProgress({ current: 0, total: SIMULATE_NIGHT_STREAM.length });
    const rolling = buildIncidentSummaries(cards);
    try {
      for (let i = 0; i < SIMULATE_NIGHT_STREAM.length; i += 2) {
        if (stopSimulationRef.current) break;
        const chunk = SIMULATE_NIGHT_STREAM.slice(i, i + 2).map((item) => item.rawMessage);
        const incoming = await dispatchMessages(chunk, rolling);
        for (const card of incoming) {
          const existing = card.is_duplicate && card.matched_incident_id ? rolling.find((r) => r.id === card.matched_incident_id) : undefined;
          if (existing) existing.report_count = card.report_count;
          else rolling.push({ id: card.id, location: card.location, injuries: card.injuries, resources_needed: card.resources_needed, priority: card.priority, report_count: card.report_count, sanitized_message: card.sanitized_message });
        }
        mergeIncomingCards(incoming);
        setSimProgress({ current: Math.min(i + chunk.length, SIMULATE_NIGHT_STREAM.length), total: SIMULATE_NIGHT_STREAM.length });
      }
    } catch (error) {
      setErrorBanner(error instanceof Error ? error.message : "Night simulation failed.");
    } finally {
      setIsSimulating(false);
    }
  };

  const toggleVoiceInput = () => {
    setErrorBanner(null);
    if (isListening && recognitionRef.current) { recognitionRef.current.stop(); setIsListening(false); return; }
    const rec = startSpeechDictation(uiLang, (spoken) => setMessageInput((p) => (p.trim() ? `${p}\n${spoken}` : spoken)), () => setIsListening(false));
    if (!rec) { setErrorBanner(t.voiceUnsupported); return; }
    recognitionRef.current = rec;
    setIsListening(true);
  };

  const handleConfirmCard = (id: string) => {
    const target = cards.find((c) => c.id === id);
    setCards((prev) => prev.map((c) => (c.id === id ? { ...c, operator_status: "confirmed", needs_human_verification: false } : c)));
    const mapped = Boolean(target && resolveWestBengalCoordinates(target.location) !== null);
    showToast(mapped ? t.confirmedMappedToast : t.confirmedUnmappedToast, mapped ? "emerald" : "amber");
  };

  const handleEditSaveCard = (id: string, p: EditCardPayload) => {
    setCards((prev) => prev.map((c) => (c.id === id ? { ...c, ...p, operator_status: "confirmed", needs_human_verification: false, operator_edited: true, audit_reasons: [...c.audit_reasons, "Operator reviewed, edited, and confirmed."] } : c)));
    const mapped = resolveWestBengalCoordinates(p.location) !== null;
    showToast(mapped ? t.confirmedMappedToast : t.confirmedUnmappedToast, mapped ? "emerald" : "amber");
  };

  const handleExportSitrep = async () => {
    const exported = await exportConfirmedSitrep(cards);
    showToast(exported ? t.sitrepCopiedToast : t.sitrepEmptyToast, exported ? "sky" : "amber");
  };

  return (
    <div className="tactical-grid-bg flex-1 text-slate-100 lg:h-[calc(100vh-44px)] lg:overflow-hidden">
      <a href="#main-triage-feed" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-sky-500 focus:px-3 focus:py-2 focus:font-mono focus:text-xs focus:font-bold focus:text-slate-950 focus:outline-none focus:ring-2 focus:ring-white">
        Skip to main triage feed
      </a>
      <div className="mx-auto flex h-full w-full max-w-[1600px] flex-col gap-3 px-3 py-3 sm:px-5">
        <CommandHeader t={t} istClock={istClock} uiLang={uiLang} onLanguageChange={setUiLang} isSimulating={isSimulating} isSubmitting={isSubmitting} simProgress={simProgress} onSimulateNight={handleSimulateNight} onStopSimulation={() => { stopSimulationRef.current = true; }} isTrustOpen={isTrustOpen} onOpenTrustModal={() => setIsTrustOpen(true)} confirmedCount={stats.confirmedCount} onExportSitrep={handleExportSitrep} hasCards={cards.length > 0} onClearQueue={() => setCards([])} />
        <main className="grid grid-cols-1 gap-3.5 lg:min-h-0 lg:flex-1 lg:grid-cols-[56fr_44fr]">
          <div className="flex flex-col gap-3 lg:min-h-0">
            <IntakeComposer t={t} inputMode={inputMode} onInputModeChange={setInputMode} messageInput={messageInput} onMessageInputChange={setMessageInput} samples={QUICK_INTAKE_SAMPLES} onFillSample={(txt) => { setErrorBanner(null); setMessageInput((p) => (inputMode === "bulk" && p.trim() ? `${p.trim()}\n${txt}` : txt)); }} errorBanner={errorBanner} isListening={isListening} onToggleVoice={toggleVoiceInput} isSubmitting={isSubmitting} isSimulating={isSimulating} simProgress={simProgress} onSubmit={handleSubmit} />
            <PriorityQueue cards={cards} filter={filter} onFilterChange={setFilter} onConfirm={handleConfirmCard} onReject={(id) => setCards((p) => p.map((c) => (c.id === id ? { ...c, operator_status: "rejected", needs_human_verification: false } : c)))} onEditSave={handleEditSaveCard} onToggleApproveSuggestion={(id, s) => setCards((p) => p.map((c) => (c.id !== id ? c : { ...c, approved_suggestions: c.approved_suggestions.includes(s) ? c.approved_suggestions.filter((x) => x !== s) : [...c.approved_suggestions, s] })))} t={t} />
          </div>
          <aside aria-label="Telemetry HUD and Tactical Radar Map" className="flex flex-col gap-3 lg:min-h-0">
            <section aria-label="Live Telemetry Summary" className="grid shrink-0 grid-cols-2 gap-2.5 sm:grid-cols-4">
              {[
                { label: t.statsTotal, value: stats.total, box: "", title: "text-slate-400", num: "text-white" },
                { label: t.statsCritical, value: stats.critical, box: "border-red-500/30 bg-red-950/20", title: "text-red-300", num: "text-red-400" },
                { label: t.statsNeedsVerification, value: stats.needsVerification, box: "border-amber-500/30 bg-amber-950/20", title: "text-amber-200", num: "text-amber-300" },
                { label: t.statsVerifiedOnMap, value: stats.verifiedOnMap, box: "border-emerald-500/30 bg-emerald-950/20", title: "text-emerald-200", num: "text-emerald-400" },
              ].map((m) => (
                <div key={m.label} className={`command-panel rounded-xl px-3 py-2.5 ${m.box}`}>
                  <div className={`font-mono text-[10px] font-semibold uppercase tracking-wider ${m.title}`}>{m.label}</div>
                  <div className={`mt-0.5 font-mono text-2xl font-extrabold tabular-nums ${m.num}`}>{m.value}</div>
                </div>
              ))}
            </section>
            <div className="lg:min-h-0 lg:flex-1"><TacticalRadarMap cards={cards} t={t} /></div>
          </aside>
        </main>
      </div>
      {toast && (
        <div role="status" aria-live="polite" className={`fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-lg border px-3.5 py-2.5 font-mono text-xs font-semibold shadow-2xl backdrop-blur-md ${toast.tone === "emerald" ? "border-emerald-500/50 bg-[#0D1320]/95 text-emerald-300" : toast.tone === "amber" ? "border-amber-500/50 bg-[#0D1320]/95 text-amber-200" : "border-sky-500/50 bg-[#0D1320]/95 text-sky-200"}`}>
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{toast.message}</span>
        </div>
      )}
      <TrustEvalModal isOpen={isTrustOpen} onClose={() => setIsTrustOpen(false)} t={t} />
    </div>
  );
}
