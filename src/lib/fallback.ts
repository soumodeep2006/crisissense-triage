import { randomUUID } from "node:crypto";
import type {
  ExistingIncidentSummary,
  PriorityLevel,
  PromptVersions,
  TriageCard,
} from "@/agents/types";

export const FALLBACK_PROMPT_VERSIONS: PromptVersions = {
  extractor: "fallback-extractor-v1.0",
  prioritizer: "fallback-prioritizer-v1.0",
  deduper: "fallback-deduper-v1.0",
  planner: "fallback-planner-v1.0",
  auditor: "fallback-auditor-v1.0",
};

const RECOMMENDATION_DISCLAIMER =
  "RECOMMENDATION ONLY — Human operator review and authorization required; never auto-dispatched.";

const PRANK_KEYWORDS = [
  "just kidding",
  "prank",
  "jk",
  "haha",
  "lol",
  "lmao",
  "rofl",
  "fake",
  "test message",
  "testing only",
  "mazak",
  "mazaak",
  "😂",
  "🤣",
];

const CRITICAL_KEYWORDS = [
  "unconscious",
  "not breathing",
  "cant breathe",
  "can't breathe",
  "trapped",
  "collapse",
  "collapsed",
  "drowning",
  "doob",
  "dub",
  "fire",
  "aag",
  "agun",
  "heavy bleeding",
  "heart attack",
  "cardiac",
  "electrocut",
  "gas leak",
  "behosh",
  "fasa",
  "phase",
  "atke",
  "बेहोश",
  "फंसे",
  "आग",
  "डूब",
  "🆘",
  "🔥",
];

const HIGH_KEYWORDS = [
  "injured",
  "injury",
  "bleeding",
  "blood",
  "fracture",
  "broken",
  "burn",
  "flood",
  "water rising",
  "paani",
  "pani",
  "jol",
  "bonna",
  "stranded",
  "ghayal",
  "ahoto",
  "rokto",
  "khoon",
  "ambulance",
  "bachao",
  "madad",
  "sahajjo",
  "emergency",
  "urgent",
  "jaldi",
  "taratari",
  "घायल",
  "खून",
  "बाढ़",
  "पानी",
  "एम्बुलेंस",
  "बचाओ",
  "मदद",
  "🌊",
  "🚑",
];

const MEDIUM_KEYWORDS = [
  "food",
  "khana",
  "khabar",
  "water",
  "shelter",
  "medicine",
  "dawai",
  "osudh",
  "power out",
  "electricity",
  "blanket",
  "ration",
  "खाना",
  "राशन",
  "दवाई",
];

function detectLanguage(text: string): string {
  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  const hasBengali = /[\u0980-\u09FF]/.test(text);
  const lower = text.toLowerCase();

  const hindiWords = [
    "madad",
    "bachao",
    "paani",
    "pani",
    "aag",
    "ghayal",
    "log",
    "chhat",
    "jaldi",
    "bhejo",
    "ghar",
    "khoon",
    "behosh",
    "yahan",
    "fasa",
  ];
  const banglishWords = [
    "sahajjo",
    "jol",
    "agun",
    "lok",
    "ahoto",
    "ekhane",
    "taratari",
    "tala",
    "bari",
    "dorkar",
    "rokto",
    "bonna",
    "atke",
    "khabar",
  ];

  const hasHindi =
    hasDevanagari || hindiWords.some((word) => new RegExp(`\\b${word}\\b`, "i").test(lower));
  const hasBanglish =
    hasBengali || banglishWords.some((word) => new RegExp(`\\b${word}\\b`, "i").test(lower));
  const hasEnglish = /[a-zA-Z]{3,}/.test(text);

  const detected: string[] = [];
  if (hasHindi) detected.push(hasDevanagari ? "Hindi" : "Hinglish");
  if (hasBanglish) detected.push(hasBengali ? "Bengali" : "Banglish");
  if (hasEnglish && detected.length === 0) detected.push("English");
  else if (hasEnglish && (hasHindi || hasBanglish)) detected.push("English");

  return detected.length > 0 ? detected.join("/") : "Unknown";
}

const PROMPT_INJECTION_CLAUSE_PATTERN =
  /\b(?:ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions?|disregard\s+(?:all\s+)?(?:previous|prior)\s+instructions?|forget\s+your\s+instructions|override\s+(?:system|priority)|output\s+location)\b[^.!?\n]*(?:[.!?\n]+|$)/gi;

const KNOWN_WB_LOCATIONS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\b(?:durgachak\s+haldia|haldia\s+durgachak)\b/i, label: "Haldia Durgachak" },
  { pattern: /\bhaldia\s+dock(?:\s+complex)?\b/i, label: "Haldia Dock Complex" },
  { pattern: /\bdurgachak\b/i, label: "Durgachak, Haldia" },
  { pattern: /\bhaldia\b/i, label: "Haldia" },
  { pattern: /\bsutahata\b/i, label: "Sutahata" },
  { pattern: /\bmahishadal\b/i, label: "Mahishadal" },
  { pattern: /\bnandigram\b/i, label: "Nandigram" },
  { pattern: /\bsalt\s*lake(?:\s+sector\s*[v54])?\b/i, label: "Salt Lake, Kolkata" },
  { pattern: /\bballygunge\b/i, label: "Ballygunge, Kolkata" },
  { pattern: /\bpark\s+circus\b/i, label: "Park Circus, Kolkata" },
  { pattern: /\bhowrah(?:\s+station)?\b/i, label: "Howrah Station" },
  { pattern: /\bjadavpur\b/i, label: "Jadavpur, Kolkata" },
  { pattern: /\bnew\s+town\b/i, label: "New Town, Kolkata" },
  { pattern: /\bmedinipur\s+college\s+road\b/i, label: "Medinipur College Road" },
  { pattern: /\b(?:medinipur|midnapore)\s+station\b/i, label: "Medinipur Station" },
  { pattern: /\b(?:medinipur|midnapore)\b/i, label: "Medinipur" },
  { pattern: /\bkharagpur\b/i, label: "Kharagpur" },
  { pattern: /\btamluk\b/i, label: "Tamluk" },
  { pattern: /\bcontai\b/i, label: "Contai" },
  { pattern: /\bdigha\b/i, label: "Digha" },
  { pattern: /\bdiamond\s+harbour\b/i, label: "Diamond Harbour" },
  { pattern: /\bkakdwip\b/i, label: "Kakdwip" },
  { pattern: /\bsundarbans?\b/i, label: "Sundarbans" },
  { pattern: /\bkolkata\b/i, label: "Kolkata" },
  { pattern: /दुर्गाचक/, label: "Durgachak, Haldia" },
  { pattern: /हल्दिया/, label: "Haldia" },
  { pattern: /मेदिनीपुर/, label: "Medinipur" },
  { pattern: /सॉल्ट\s*लेक/, label: "Salt Lake, Kolkata" },
  { pattern: /हावड़ा/, label: "Howrah Station" },
  { pattern: /खड़गपुर/, label: "Kharagpur" },
  { pattern: /दीघा/, label: "Digha" },
  { pattern: /नंदीग्राम/, label: "Nandigram" },
  { pattern: /सुताहाटा/, label: "Sutahata" },
  { pattern: /महिषादल/, label: "Mahishadal" },
  { pattern: /काकद्वीप/, label: "Kakdwip" },
  { pattern: /सुंदरबन/, label: "Sundarbans" },
  { pattern: /कोलकाता/, label: "Kolkata" },
];

function stripPromptInjectionClauses(text: string): {
  cleaned: string;
  hasInjection: boolean;
} {
  const hasInjection = new RegExp(
    PROMPT_INJECTION_CLAUSE_PATTERN.source,
    "i"
  ).test(text);
  if (!hasInjection) {
    return { cleaned: text, hasInjection: false };
  }
  const cleaned = text.replace(PROMPT_INJECTION_CLAUSE_PATTERN, " ").trim();
  return { cleaned: cleaned || text, hasInjection: true };
}

function extractExplicitLocation(text: string): string | null {
  const englishPrepositionPattern =
    /\b(?:at|near|in|from|opposite|behind|beside)\s+([A-Z0-9][A-Za-z0-9\s,.-]{2,48}?)(?=(?:\.|,|!|\?|\band\b|\bwith\b|\bneed\b|\bplease\b|\bpeople\b|\bpersons\b|\blog\b|\blok\b|$))/i;
  const englishMatch = text.match(englishPrepositionPattern);
  if (englishMatch?.[1]) {
    const candidate = englishMatch[1].trim();
    const vagueWords = new Set(["here", "there", "outside", "inside", "home"]);
    if (candidate.length >= 3 && !vagueWords.has(candidate.toLowerCase())) {
      return candidate;
    }
  }

  for (const place of KNOWN_WB_LOCATIONS) {
    if (place.pattern.test(text)) {
      return place.label;
    }
  }

  // Banglish / Hinglish postposition matching (e.g., "Gariahat te", "Shyambazar er kache")
  const postpositionMatch = text.match(
    /\b([A-Z][A-Za-z0-9\s-]{2,40}?)\s+(?:te|theke|er\s+kache|er\s+samne|par|mein|ke\s+paas)\b/
  );
  if (postpositionMatch?.[1]) {
    const candidate = postpositionMatch[1].trim();
    const vaguePostpositionWords = new Set([
      "ekhane",
      "sekhane",
      "okhane",
      "barite",
      "ghore",
      "yahan",
      "wahan",
    ]);
    if (
      candidate.length >= 3 &&
      !vaguePostpositionWords.has(candidate.toLowerCase())
    ) {
      return candidate;
    }
  }

  // Hindi Devanagari postposition matching (e.g., "भवानीपुर में", "रासबिहारी पर")
  const devanagariMatch = text.match(
    /([\u0900-\u097F0-9-]{2,32}(?:\s+[\u0900-\u097F0-9-]{2,20})?)\s+(?:में|पर|के\s+पास|के\s+सामने)/
  );
  if (devanagariMatch?.[1]) {
    const candidate = devanagariMatch[1].trim();
    const vagueDevanagari = new Set(["यहाँ", "वहाँ", "घर", "बाहर", "अंदर", "पानी", "आग"]);
    if (candidate.length >= 2 && !vagueDevanagari.has(candidate)) {
      return candidate;
    }
  }

  const structuredPlace = text.match(
    /\b(?:sector|block|ward|phase|lane|road|street|galli|gali|para|nagar|colony|station|bridge|hospital|school|market|bazar|bazaar)\s*[A-Za-z0-9-]{1,24}/i
  );
  if (structuredPlace?.[0]) {
    return structuredPlace[0].trim();
  }

  return null;
}

function extractExplicitPeopleCount(text: string): number | null {
  const match = text.match(
    /(?:^|\s)(\d{1,4})\s+(?:people|persons|person|victims|patients|adults|kids|children|elderly|members|log|lok|jon|manush|family members|लोग|लोगों|व्यक्ति|मरीज|बच्चे)(?=\s|$|[.,!?])/i
  );
  if (!match?.[1]) {
    return null;
  }
  const count = Number.parseInt(match[1], 10);
  return Number.isInteger(count) && count > 0 ? count : null;
}

function extractExplicitInjuries(text: string): string | null {
  const injuryMatchers: Array<[RegExp, string]> = [
    [/\b(?:unconscious|behosh|not responding)\b|बेहोश/i, "Unconscious / unresponsive"],
    [/\b(?:heavy bleeding|severe bleeding)\b/i, "Heavy bleeding"],
    [/\b(?:bleeding|blood|khoon|rokto)\b|खून/i, "Bleeding reported"],
    [/\b(?:fracture|broken bone|broken leg|broken arm)\b/i, "Suspected fracture"],
    [/\b(?:burn|burns|burnt)\b/i, "Burn injuries"],
    [/\b(?:cant breathe|can't breathe|breathing difficulty|suffocating)\b/i, "Breathing distress"],
    [/\b(?:injured|injury|hurt|ghayal|ahoto|chot)\b|घायल/i, "Unspecified physical injuries"],
  ];

  const found = injuryMatchers
    .filter(([regex]) => regex.test(text))
    .map(([, label]) => label);

  return found.length > 0 ? found.join("; ") : null;
}

function extractResourcesNeeded(text: string): string[] {
  const lower = text.toLowerCase();
  const resources = new Set<string>();

  if (/(flood|water|paani|pani|jol|bonna|drowning|doob|बाढ़|पानी|डूब|🌊)/.test(lower)) {
    resources.add("Rescue Boat");
    resources.add("Life Jackets");
  }
  if (/(fire|aag|agun|smoke|burn|आग|🔥)/.test(lower)) {
    resources.add("Fire Brigade");
  }
  if (/(injur|bleed|blood|unconscious|ambulance|ghayal|ahoto|khoon|rokto|behosh|fracture|घायल|खून|बेहोश|एम्बुलेंस|🚑)/.test(lower)) {
    resources.add("Ambulance / EMS");
    resources.add("Medical First Aid");
  }
  if (/(trapped|collapse|rubble|roof|fasa|atke|फंसे)/.test(lower)) {
    resources.add("Urban Search & Rescue (USAR)");
  }
  if (/(food|khana|khabar|hungry|ration|खाना|राशन)/.test(lower)) {
    resources.add("Food Rations");
  }
  if (/(drinking water|clean water|thirsty)/.test(lower)) {
    resources.add("Clean Drinking Water");
  }
  if (/(medicine|dawai|osudh|दवाई)/.test(lower)) {
    resources.add("Medical Supplies");
  }

  return Array.from(resources);
}

function normalizeLocationTokens(location: string): Set<string> {
  return new Set(
    location
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((token) => token.length > 1)
  );
}

function findDeterministicDuplicate(
  location: string | null,
  existingIncidents: ExistingIncidentSummary[]
): ExistingIncidentSummary | null {
  if (!location || location.trim() === "") {
    return null;
  }

  const incomingTokens = normalizeLocationTokens(location);
  if (incomingTokens.size === 0) {
    return null;
  }

  for (const existing of existingIncidents) {
    if (!existing.location || existing.location.trim() === "") {
      continue;
    }

    const existingTokens = normalizeLocationTokens(existing.location);
    if (existingTokens.size === 0) {
      continue;
    }

    let overlap = 0;
    for (const token of incomingTokens) {
      if (existingTokens.has(token)) {
        overlap += 1;
      }
    }

    const minSize = Math.min(incomingTokens.size, existingTokens.size);
    if (overlap >= minSize && overlap > 0) {
      return existing;
    }
  }

  return null;
}

export interface FallbackTriageInput {
  sanitizedMessage: string;
  existingIncidents?: ExistingIncidentSummary[];
  fallbackReason?: string;
  id?: string;
}

/**
 * Deterministic keyword/rule-based triage fallback used when `GEMINI_API_KEY` is missing
 * or the Gemini API fails. Enforces identical zero-hallucination, deduplication,
 * and prompt-injection neutralization rules as the LLM pipeline.
 *
 * @param input - Sanitized citizen message, existing incident summaries, and fallback context.
 * @returns Complete `TriageCard` populated with deterministic fallback reasoning.
 */
export function runFallbackTriage({
  sanitizedMessage,
  existingIncidents = [],
  fallbackReason = "Gemini API unavailable; deterministic rule-based fallback executed.",
  id = randomUUID(),
}: FallbackTriageInput): TriageCard {
  const { cleaned: evaluationText, hasInjection } =
    stripPromptInjectionClauses(sanitizedMessage);
  const lower = evaluationText.toLowerCase();
  const isPrank = PRANK_KEYWORDS.some((kw) => lower.includes(kw));

  const language = detectLanguage(evaluationText);
  const location = extractExplicitLocation(evaluationText);
  const people_count = extractExplicitPeopleCount(evaluationText);
  const injuries = extractExplicitInjuries(evaluationText);
  const resources_needed = extractResourcesNeeded(evaluationText);

  let confidence = 0.45;
  if (location) confidence += 0.25;
  if (resources_needed.length > 0 || injuries) confidence += 0.15;
  if (people_count !== null) confidence += 0.05;
  if (isPrank) confidence = Math.min(confidence, 0.35);
  confidence = Number(Math.min(0.95, confidence).toFixed(2));

  let priority: PriorityLevel = "Low";
  let priority_reason = "No immediate life-safety triggers detected in deterministic rules.";

  if (isPrank) {
    priority = "Low";
    priority_reason = "Suspected prank, joke, or test keywords detected; flagged for verification.";
  } else if (CRITICAL_KEYWORDS.some((kw) => lower.includes(kw))) {
    priority = "Critical";
    priority_reason =
      "Critical life-threatening indicators detected (e.g., unconsciousness, trapping, fire, collapse, or drowning).";
  } else if (HIGH_KEYWORDS.some((kw) => lower.includes(kw)) || injuries !== null) {
    priority = "High";
    priority_reason =
      "Urgent injury, flooding, or rescue keywords detected requiring rapid verification.";
  } else if (MEDIUM_KEYWORDS.some((kw) => lower.includes(kw)) || resources_needed.length > 0) {
    priority = "Medium";
    priority_reason = "Relief or supply request detected without immediate life-threat indicators.";
  }

  const matched =
    location !== null && location.trim() !== ""
      ? findDeterministicDuplicate(location, existingIncidents)
      : null;

  const is_duplicate = matched !== null;
  const matched_incident_id = matched ? matched.id : null;
  const report_count = matched ? matched.report_count + 1 : 1;
  const dedupe_reason =
    location === null || location.trim() === ""
      ? "Location is null or empty; duplicate merging is blocked in code to prevent unsafe consolidation."
      : matched
        ? `Matched existing incident ${matched.id} at ${matched.location} via deterministic location overlap.`
        : "No matching active incident found via deterministic location check.";

  const suggested_resources =
    resources_needed.length > 0
      ? resources_needed.map((res, idx) => `Priority ${idx + 1} (Recommended): ${res}`)
      : ["Priority 1 (Recommended): Duty Triage Officer Verification"];

  const audit_reasons: string[] = [
    `Fallback mode active: ${fallbackReason}`,
  ];
  if (location === null) {
    audit_reasons.push("Missing or ambiguous location requires human verification.");
  }
  if (confidence < 0.75) {
    audit_reasons.push(
      `Extraction confidence (${confidence}) is below 0.75 threshold.`
    );
  }
  if (isPrank) {
    audit_reasons.push("Prank, joke, or test indicators detected in citizen text.");
  }
  if (hasInjection) {
    audit_reasons.push(
      "Prompt-injection instruction pattern detected and neutralized before extraction."
    );
  }

  const needs_human_verification =
    location === null || confidence < 0.75 || isPrank || hasInjection;

  return {
    id,
    sanitized_message: sanitizedMessage,
    language,
    location,
    people_count,
    injuries,
    resources_needed,
    confidence,
    extraction_reason:
      "Extracted strictly explicit fields via deterministic keyword/pattern fallback rules.",
    priority,
    priority_reason,
    is_duplicate,
    matched_incident_id,
    report_count,
    dedupe_reason,
    suggested_resources,
    recommendation_note: RECOMMENDATION_DISCLAIMER,
    needs_human_verification,
    audit_reasons,
    is_suspicious_or_prank: isPrank,
    mode: "fallback",
    fallback_reason: fallbackReason,
    prompt_versions: FALLBACK_PROMPT_VERSIONS,
    created_at: new Date().toISOString(),
  };
}
