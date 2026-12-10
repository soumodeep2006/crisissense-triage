import type { ExistingIncidentSummary, TriageCard } from "@/agents/types";
import type { QuickIntakeSample } from "@/components/IntakeComposer";
import { resolveWestBengalCoordinates } from "@/components/TacticalRadarMap";
import type { ControlRoomCard } from "@/components/types";

import type { UiLanguage } from "@/lib/i18n";

/** Minimal Web Speech API instance contract for multilingual voice dictation. */
export interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

/** BCP-47 speech recognition locale mapping for each UI language. */
export const SPEECH_LOCALE: Record<UiLanguage, string> = {
  en: "en-IN",
  bn: "bn-IN",
  hi: "hi-IN",
};

/** Curated multilingual quick-fill distress samples for operator testing. */
export const QUICK_INTAKE_SAMPLES: ReadonlyArray<QuickIntakeSample> = [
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

/**
 * Formats a plain-text Situation Report (SITREP) containing only operator-confirmed incidents.
 *
 * @param cards - Full list of control-room triage cards.
 * @returns Formatted SEOC-WB SITREP text for clipboard copy and `.txt` download.
 */
export function formatSitrepReport(cards: ControlRoomCard[]): string {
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
    lines.push(`    ADVISORY : ${card.suggested_resources.join("; ")}`, "");
  });

  return lines.join("\n");
}

/**
 * Copies the confirmed-only SITREP to clipboard (when permitted) and downloads it as a `.txt` file.
 *
 * @param cards - Full list of control-room triage cards.
 * @returns `true` if at least one confirmed incident was exported, otherwise `false`.
 */
export async function exportConfirmedSitrep(
  cards: ControlRoomCard[]
): Promise<boolean> {
  if (!cards.some((c) => c.operator_status === "confirmed")) {
    return false;
  }
  const text = formatSitrepReport(cards);
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    }
  } catch {
    // Clipboard may be blocked in headless/unfocused contexts; download still proceeds.
  }
  const url = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" })
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `seoc-wb-sitrep-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.txt`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  return true;
}

/**
 * Starts browser Web Speech API dictation for the selected UI language.
 *
 * @param lang - Active UI language (`en`, `bn`, or `hi`).
 * @param onTranscript - Callback invoked with recognized final transcript text.
 * @param onStop - Callback invoked when dictation ends or errors.
 * @returns Active speech recognition instance, or `null` if unsupported.
 */
export function startSpeechDictation(
  lang: UiLanguage,
  onTranscript: (text: string) => void,
  onStop: () => void
): SpeechRecognitionInstanceLike | null {
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
  };
  const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
  if (!Ctor) {
    return null;
  }
  const rec = new Ctor();
  rec.lang = SPEECH_LOCALE[lang];
  rec.interimResults = false;
  rec.continuous = false;
  rec.onresult = (ev) => {
    const parts: string[] = [];
    for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
      if (ev.results[i]?.isFinal && ev.results[i][0]?.transcript) {
        parts.push(ev.results[i][0].transcript.trim());
      }
    }
    if (parts.length > 0) {
      onTranscript(parts.join(" "));
    }
  };
  rec.onerror = onStop;
  rec.onend = onStop;
  rec.start();
  return rec;
}

/**
 * Wraps an API `TriageCard` with default operator verification state.
 *
 * @param card - Raw `TriageCard` returned by `/api/triage`.
 * @returns {@link ControlRoomCard} initialized with `"pending"` operator status.
 */
export function toControlRoomCard(card: TriageCard): ControlRoomCard {
  return {
    ...card,
    operator_status: "pending",
    approved_suggestions: [],
    operator_edited: false,
  };
}

/**
 * Builds compact active incident summaries for downstream deduplication.
 *
 * @param cards - Current control-room triage cards.
 * @returns Array of {@link ExistingIncidentSummary} excluding rejected incidents.
 */
export function buildIncidentSummaries(
  cards: ControlRoomCard[]
): ExistingIncidentSummary[] {
  return cards
    .filter((c) => c.operator_status !== "rejected")
    .map((c) => ({
      id: c.id,
      location: c.location,
      injuries: c.injuries,
      resources_needed: c.resources_needed,
      priority: c.priority,
      report_count: c.report_count,
      sanitized_message: c.sanitized_message,
    }));
}
