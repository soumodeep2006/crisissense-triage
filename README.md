# CrisisSense: AI Emergency Triage Command Center

[![CI](https://github.com/soumodeep2006/crisissense-triage/actions/workflows/ci.yml/badge.svg)](https://github.com/soumodeep2006/crisissense-triage/actions/workflows/ci.yml)
[![Next.js 16](https://img.shields.io/badge/Next.js-16.5-black?logo=next.js)](https://nextjs.org/)
[![TypeScript Strict](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vitest](https://img.shields.io/badge/Vitest-28%20Tests-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev/)

- **Live Demo URL:** https://crisissense-triage.vercel.app
- **Chosen Vertical:** **CrisisSense (AI Emergency Triage & Disaster Response)**

> **Prototype Disclaimer:** Decision-support prototype only — not a real emergency service. Do not rely on this tool for live emergency dispatch. All suggested teams and relief resources are strictly advisory recommendations requiring explicit human operator review and confirmation.

**CrisisSense** is a multi-agent AI emergency triage command console designed for West Bengal State Emergency Operations Center (SEOC-WB) workflows. It converts noisy, code-mixed citizen distress messages (**English**, **Banglish / Bengali**, and **Hindi / Hinglish** with typos and emojis) into verified, prioritized triage cards, an inspectable 5-agent audit trace, and a human-gated tactical incident map.

> See [ARCHITECTURE.md](./ARCHITECTURE.md) for detailed data schemas, pipeline flow, deterministic fallback rules, and the human-in-the-loop safety model.

---

## Approach & 5-Agent Logic (`Extractor -> Prioritizer -> Deduper -> Planner -> Auditor`)

Every incoming message passes through a deterministic sanitization barrier (`src/lib/sanitizer.ts`) and then executes a sequential, structured-JSON 5-agent pipeline (`src/agents/orchestrator.ts`) running at `temperature: 0.1` with strict OpenAPI schemas:

1. **Extractor (`extractor-v1.0`, `src/agents/extractor.ts`)**: Extracts strictly explicit facts (`language`, `location`, `people_count`, `injuries`, `resources_needed`, `confidence`, `extraction_reason`). Any missing or ambiguous field is returned as `null` (`"Unknown"` in the UI)—never guessed.
2. **Prioritizer (`prioritizer-v1.0`, `src/agents/prioritizer.ts`)**: Assigns severity (`"Critical" | "High" | "Medium" | "Low"`) with a fact-grounded `priority_reason`.
3. **Deduper (`deduper-v1.0`, `src/agents/deduper.ts`)**: Consolidates duplicate reports describing the same physical incident and increments `report_count`. Enforced in code: if `location` is `null` or whitespace, duplicate merging is unconditionally blocked.
4. **Planner (`planner-v1.0`, `src/agents/planner.ts`)**: Orders `suggested_resources` by life-saving urgency with explicit non-dispatch advisory framing.
5. **Auditor (`auditor-v1.0`, `src/agents/auditor.ts`)**: Cross-checks extracted fields against `<citizen_input>` and enforces `needs_human_verification: true` whenever `location === null`, `confidence < 0.75`, or prank/contradiction/prompt-injection signals are present.

---

## How the Solution Works

1. **Multilingual Distress Intake & Stream Simulation (`src/components/IntakeComposer.tsx`, `src/components/CommandHeader.tsx`)**: Operators can submit single reports, paste newline-separated bulk messages, dictate via Web Speech API (`en-IN`, `bn-IN`, `hi-IN`), populate quick Banglish/Hindi/English samples, or click **Simulate Night (12)** to replay a realistic 12-message West Bengal flood/fire/cyclone stream. The entire UI switches live across **EN / বাংলা / हिन्दी** (`src/lib/i18n.ts`).
2. **Tactical Triage Queue & 5-Agent Trace (`src/components/PriorityQueue.tsx`, `TriageFeedCard.tsx`, `AgentTraceDrawer.tsx`)**: Cards sort by severity (`Critical` first), display a visual confidence bar, PII masking status, and an expandable **Inspect 5-Agent Trace (v1.0)** drawer showing each agent's prompt version and reasoning. Operators can **Approve Suggestion** (advisory-only), **Confirm**, **Edit**, or **Reject** cards.
3. **Human-in-the-Loop Tactical Map (`src/components/TacticalRadarMap.tsx`, `VerifiedMapCanvas.tsx`)**: Uses free OpenStreetMap tiles styled with a dark radar CSS filter and custom glowing markers (`#EF4444` pulsing red for Critical, `#F97316` amber for High, `#3B82F6` blue for Medium/Low). **Safety gate:** pins are plotted **only** when a card has both an explicit operator confirmation (`operator_status === "confirmed"`) and a valid resolved West Bengal coordinate.
4. **Confirmed-Only SITREP Export (`src/lib/sitrep.ts`)**: **Export SITREP** copies to clipboard and downloads a formatted Situation Report containing only operator-confirmed incidents.
5. **Deterministic Offline Fallback (`src/lib/fallback.ts`)**: If `GEMINI_API_KEY` is missing or the Gemini API rate-limits/fails, `/api/triage` automatically executes deterministic multilingual keyword/regex triage with prompt-injection neutralization and identical zero-hallucination and deduper rules.
6. **Trust & Ground-Truth Evaluation Panel (`src/components/TrustEvalModal.tsx`)**: Evaluates the live pipeline against 10 labelled multilingual & adversarial test cases (`src/lib/mockStream.ts`), reporting **Pipeline Accuracy %** and **Hallucination Rate %** in real time.

---

## Explicit Assumptions & Safety Guardrails

- **Decision-Support Prototype Only**: CrisisSense never auto-dispatches emergency units, never calls external dispatch APIs, and labels all resource recommendations as advisory-only requiring human sign-off.
- **Zero-Hallucination Policy**: Missing locations, vague headcounts (`"many people"`), and unstated injuries must remain `null` (`"Unknown"`). No coordinate interpolation or guessing is performed for unlocated reports.
- **PII Masking & XSS / Prompt-Injection Sanitization (`src/lib/sanitizer.ts`, `src/lib/fallback.ts`)**:
  - Strips `<script>`, `<style>`, comments, and nested/broken HTML tags iteratively before processing.
  - Masks Indian `+91` / 10-digit mobile numbers as `[PHONE_MASKED]` and email addresses as `[EMAIL_MASKED]`.
  - Strips embedded `<citizen_input>` delimiter tags and wraps untrusted text in `<citizen_input>...</citizen_input>` (and neutralizes prompt-injection instruction clauses in deterministic fallback mode).
- **Safe Deduplication**: Reports with `location: null` are never merged in either Gemini or fallback mode (`tests/pipeline.test.ts`).
- **Regional Scope Assumption**: Coordinate resolution (`resolveWestBengalCoordinates`) covers curated West Bengal / Haldia / Kolkata / Medinipur landmarks; unrecognized locations remain unplotted until edited and confirmed by an operator.

---

## System Architecture

```mermaid
flowchart TD
    A["Citizen Message(s)<br/>(Single / Bulk / Voice / Simulate Night)"] --> B["POST /api/triage"]
    B --> C["Sanitizer (src/lib/sanitizer.ts)<br/>1. Strip HTML/Script (XSS)<br/>2. Mask +91/10-digit Phones & Emails<br/>3. Wrap in &lt;citizen_input&gt;...&lt;/citizen_input&gt;"]
    C --> D{"Gemini API Available?"}
    D -- Yes --> E["1. Extractor (extractor-v1.0)<br/>Explicit facts only; null if absent"]
    E --> F["2. Prioritizer (prioritizer-v1.0)<br/>Critical / High / Medium / Low + rationale"]
    F --> G["3. Deduper (deduper-v1.0)<br/>Merge same incident; block if location is null"]
    G --> H["4. Planner (planner-v1.0)<br/>Prioritized advisory resource suggestions"]
    H --> I["5. Auditor (auditor-v1.0)<br/>Flag null location, conf &lt; 0.75, or pranks"]
    D -- "No / API Error" --> J["Deterministic Fallback (src/lib/fallback.ts)<br/>Multilingual rules + injection neutralization"]
    I --> K["Control Room UI (src/app/page.tsx)"]
    J --> K
    K --> L["PriorityQueue<br/>Confirm / Edit / Reject / Approve Suggestion"]
    L -- "Operator Confirmed + Valid Location" --> M["VerifiedMap (West Bengal / Haldia)<br/>Dark OSM radar pins plotted ONLY after verification"]
```

---

## Versioned Prompt Design

| Agent | File | Version | Role & Structured Output |
| :--- | :--- | :--- | :--- |
| **Extractor** | `src/agents/extractor.ts` | `extractor-v1.0` | Extracts strictly explicit facts (`language`, `location`, `people_count`, `injuries`, `resources_needed`, `confidence`, `extraction_reason`). Outputs `null` when absent or ambiguous. |
| **Prioritizer** | `src/agents/prioritizer.ts` | `prioritizer-v1.0` | Classifies into `"Critical" \| "High" \| "Medium" \| "Low"` with an evidence-backed `priority_reason`. |
| **Deduper** | `src/agents/deduper.ts` | `deduper-v1.0` | Matches incoming reports against active incidents with known locations and increments `report_count`. |
| **Planner** | `src/agents/planner.ts` | `planner-v1.0` | Orders `suggested_resources` by life-saving urgency with explicit advisory-only framing (never auto-dispatch). |
| **Auditor** | `src/agents/auditor.ts` | `auditor-v1.0` | Audits extracted JSON against `<citizen_input>` and enforces `needs_human_verification: true` when `location === null`, `confidence < 0.75`, or prank/contradiction signals exist. |

---

## Tech Stack

- **Framework**: Next.js 16 (App Router), React 19, TypeScript
- **Styling & Icons**: Tailwind CSS v4, `lucide-react`
- **AI SDK**: `@google/genai` (`gemini-2.5-flash` / `gemini-3.5-flash-lite` structured JSON output)
- **Mapping**: `leaflet`, `react-leaflet` (client-only dynamic import via `next/dynamic`, dark-filtered OpenStreetMap tiles)
- **Testing**: `vitest`

---

## Local Setup & Verification

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   ```bash
   cp .env.example .env.local
   ```
   Set `GEMINI_API_KEY=your_gemini_api_key_here` in `.env.local` *(optional — without a key, the app runs seamlessly in deterministic fallback mode)*.

3. **Run the development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

4. **Run tests, lint, and production build**:
   ```bash
   npm test
   npm run lint
   npm run build
   ```
