"use client";

import {
  BarChart3,
  Clock,
  FileDown,
  Globe,
  Moon,
  ShieldAlert,
  Square,
  Trash2,
} from "lucide-react";
import type { UiDictionary, UiLanguage } from "@/lib/i18n";

/** Progress state for the 12-message night stream simulation. */
export interface SimulationProgress {
  current: number;
  total: number;
}

/** Props for the {@link CommandHeader} component. */
export interface CommandHeaderProps {
  t: UiDictionary;
  istClock: string;
  uiLang: UiLanguage;
  onLanguageChange: (lang: UiLanguage) => void;
  isSimulating: boolean;
  isSubmitting: boolean;
  simProgress: SimulationProgress;
  onSimulateNight: () => void;
  onStopSimulation: () => void;
  isTrustOpen: boolean;
  onOpenTrustModal: () => void;
  confirmedCount: number;
  onExportSitrep: () => void;
  hasCards: boolean;
  onClearQueue: () => void;
}

const LANGUAGE_OPTIONS: ReadonlyArray<{
  code: UiLanguage;
  label: string;
  ariaLabel: string;
}> = [
  { code: "en", label: "EN", ariaLabel: "Switch interface language to English" },
  { code: "bn", label: "বাংলা", ariaLabel: "Switch interface language to Bengali" },
  { code: "hi", label: "हिन्दी", ariaLabel: "Switch interface language to Hindi" },
];

/**
 * Top command bar displaying SEOC-WB status, live IST clock, language switcher,
 * night simulation replay, Trust & Evaluation modal trigger, and SITREP export.
 *
 * @param props - {@link CommandHeaderProps} controlling header telemetry and actions.
 * @returns Semantic `<header>` command bar element.
 */
export default function CommandHeader({
  t,
  istClock,
  uiLang,
  onLanguageChange,
  isSimulating,
  isSubmitting,
  simProgress,
  onSimulateNight,
  onStopSimulation,
  isTrustOpen,
  onOpenTrustModal,
  confirmedCount,
  onExportSitrep,
  hasCards,
  onClearQueue,
}: CommandHeaderProps) {
  return (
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
          <ShieldAlert className="h-4 w-4 text-red-500" aria-hidden="true" />
          <h1 className="text-sm font-extrabold tracking-tight text-white sm:text-base">
            {t.appTitle}
          </h1>
        </div>

        <div
          aria-label="Current Indian Standard Time"
          className="flex items-center gap-1.5 rounded border border-slate-800 bg-[#060A12] px-2.5 py-1 font-mono text-[11px] font-semibold text-sky-300 tabular-nums"
        >
          <Clock className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
          <span>{istClock} IST</span>
        </div>
      </div>

      <nav
        aria-label="Command console controls"
        className="flex flex-wrap items-center gap-2"
      >
        <div
          role="group"
          aria-label="UI Language Toggle"
          className="inline-flex items-center rounded-lg border border-slate-800 bg-[#060A12] p-0.5"
        >
          <Globe className="mx-1.5 h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          {LANGUAGE_OPTIONS.map((lang) => (
            <button
              key={lang.code}
              type="button"
              aria-label={lang.ariaLabel}
              aria-pressed={uiLang === lang.code}
              onClick={() => onLanguageChange(lang.code)}
              className={`rounded-md px-2 py-1 font-mono text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                uiLang === lang.code
                  ? "bg-sky-500 text-slate-950"
                  : "text-slate-300 hover:bg-slate-800"
              }`}
            >
              {lang.label}
            </button>
          ))}
        </div>

        {!isSimulating ? (
          <button
            type="button"
            disabled={isSubmitting}
            aria-label={t.simulateNightBtn}
            onClick={onSimulateNight}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 font-mono text-[11px] font-bold text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.25)] transition-colors hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Moon className="h-3.5 w-3.5" aria-hidden="true" />
            {t.simulateNightBtn}
          </button>
        ) : (
          <button
            type="button"
            aria-label={`${t.stopSimulationBtn} (${simProgress.current} of ${simProgress.total})`}
            onClick={onStopSimulation}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 font-mono text-[11px] font-bold text-white transition-colors hover:bg-rose-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <Square className="h-3 w-3" aria-hidden="true" />
            {t.stopSimulationBtn} ({simProgress.current}/{simProgress.total})
          </button>
        )}

        <button
          type="button"
          aria-label={t.trustPanelBtn}
          aria-haspopup="dialog"
          aria-expanded={isTrustOpen}
          onClick={onOpenTrustModal}
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 font-mono text-[11px] font-bold text-emerald-300 transition-colors hover:bg-emerald-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
        >
          <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
          {t.trustPanelBtn}
        </button>

        <button
          type="button"
          aria-label={`${t.exportSitrepBtn} (${confirmedCount} confirmed incidents)`}
          onClick={onExportSitrep}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-[11px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
            confirmedCount > 0
              ? "border-sky-400/50 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30"
              : "border-slate-700/80 bg-slate-900/90 text-slate-400 hover:border-slate-600 hover:text-slate-200"
          }`}
        >
          <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
          {t.exportSitrepBtn} ({confirmedCount})
        </button>

        {hasCards && (
          <button
            type="button"
            aria-label={t.clearQueueBtn}
            onClick={onClearQueue}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-slate-300 transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            {t.clearQueueBtn}
          </button>
        )}
      </nav>
    </header>
  );
}
