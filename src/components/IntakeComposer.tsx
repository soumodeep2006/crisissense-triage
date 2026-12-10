"use client";

import type { FormEvent } from "react";
import { Activity, Mic, MicOff, Send } from "lucide-react";
import type { UiDictionary } from "@/lib/i18n";
import type { SimulationProgress } from "./CommandHeader";

/** Quick-fill sample citizen distress report definition. */
export interface QuickIntakeSample {
  id: string;
  label: string;
  langTag: string;
  text: string;
}

/** Props for the {@link IntakeComposer} component. */
export interface IntakeComposerProps {
  t: UiDictionary;
  inputMode: "single" | "bulk";
  onInputModeChange: (mode: "single" | "bulk") => void;
  messageInput: string;
  onMessageInputChange: (value: string) => void;
  samples: ReadonlyArray<QuickIntakeSample>;
  onFillSample: (sampleText: string) => void;
  errorBanner: string | null;
  isListening: boolean;
  onToggleVoice: () => void;
  isSubmitting: boolean;
  isSimulating: boolean;
  simProgress: SimulationProgress;
  onSubmit: (event?: FormEvent<HTMLFormElement>) => void;
}

/**
 * Citizen distress intake console supporting single/bulk text entry,
 * quick-fill multilingual samples, and Web Speech API voice dictation.
 *
 * @param props - {@link IntakeComposerProps} for input state and submission handlers.
 * @returns Semantic `<section>` containing the distress intake form.
 */
export default function IntakeComposer({
  t,
  inputMode,
  onInputModeChange,
  messageInput,
  onMessageInputChange,
  samples,
  onFillSample,
  errorBanner,
  isListening,
  onToggleVoice,
  isSubmitting,
  isSimulating,
  simProgress,
  onSubmit,
}: IntakeComposerProps) {
  return (
    <section
      aria-label={t.intakeTitle}
      className="command-panel shrink-0 rounded-xl p-3.5 shadow-2xl"
    >
      <div className="mb-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-bold tracking-wide text-slate-100">
            {t.intakeTitle}
          </h2>
          <p className="text-[11px] text-slate-400">{t.intakeSubtitle}</p>
        </div>

        <div
          role="group"
          aria-label="Intake submission mode"
          className="inline-flex self-start rounded-md border border-slate-800 bg-[#060A12] p-0.5 font-mono text-[11px]"
        >
          <button
            type="button"
            aria-label={t.singleMode}
            aria-pressed={inputMode === "single"}
            onClick={() => onInputModeChange("single")}
            className={`rounded px-2.5 py-1 font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
              inputMode === "single"
                ? "bg-sky-500 text-slate-950"
                : "text-slate-300 hover:bg-slate-800"
            }`}
          >
            {t.singleMode}
          </button>
          <button
            type="button"
            aria-label={t.bulkMode}
            aria-pressed={inputMode === "bulk"}
            onClick={() => onInputModeChange("bulk")}
            className={`rounded px-2.5 py-1 font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
              inputMode === "bulk"
                ? "bg-sky-500 text-slate-950"
                : "text-slate-300 hover:bg-slate-800"
            }`}
          >
            {t.bulkMode}
          </button>
        </div>
      </div>

      <div
        role="group"
        aria-label={t.quickSamplesLabel}
        className="mb-2 flex flex-wrap items-center gap-1.5"
      >
        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          {t.quickSamplesLabel}:
        </span>
        {samples.map((sample) => (
          <button
            key={sample.id}
            type="button"
            aria-label={`Fill ${sample.langTag} sample: ${sample.label}`}
            onClick={() => onFillSample(sample.text)}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-[#060A12] px-2.5 py-0.5 text-[11px] text-slate-300 transition-colors hover:border-sky-500/50 hover:bg-sky-500/10 hover:text-sky-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <span className="font-mono text-[9px] font-bold text-sky-400">
              {sample.langTag}
            </span>
            <span>{sample.label}</span>
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-2">
        <textarea
          rows={inputMode === "bulk" ? 3 : 2}
          value={messageInput}
          onChange={(e) => onMessageInputChange(e.target.value)}
          placeholder={
            inputMode === "bulk"
              ? t.inputPlaceholderBulk
              : t.inputPlaceholderSingle
          }
          aria-label={t.intakeTitle}
          className="w-full rounded-lg border border-slate-800 bg-[#060A12] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:border-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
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
            aria-label={isListening ? t.voiceStop : t.voiceStart}
            aria-pressed={isListening}
            onClick={onToggleVoice}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
              isListening
                ? "border-rose-500 bg-rose-600 text-white"
                : "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
            }`}
          >
            {isListening ? (
              <>
                <MicOff className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" />
                {t.voiceStop}
              </>
            ) : (
              <>
                <Mic className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                {t.voiceStart}
              </>
            )}
          </button>

          <div className="flex items-center gap-2">
            {isSimulating && (
              <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-amber-300"
              >
                <Activity className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                {t.simulatingProgress}: {simProgress.current}/{simProgress.total}
              </span>
            )}

            <button
              type="submit"
              aria-label={isSubmitting ? t.submittingTriage : t.submitTriage}
              disabled={isSubmitting || isSimulating || !messageInput.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-1.5 font-mono text-[11px] font-bold text-slate-950 shadow-[0_0_14px_rgba(14,165,233,0.3)] transition-colors hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Activity className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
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
  );
}
