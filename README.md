# CrisisSense: AI Emergency Triage Command Center

**CrisisSense** is a multi-agent AI emergency triage decision-support prototype designed to help disaster response operators process noisy, multilingual citizen distress reports (mixed **English**, **Banglish / Bengali**, and **Hindi / Hinglish** with typos and emojis) into verified, prioritized triage cards and a human-gated incident map.

> **Prototype Disclaimer:** Decision-support prototype only — not a real emergency service. Do not rely on this tool for live emergency dispatch. All suggested teams and relief resources are advisory recommendations requiring explicit human operator review and confirmation.

---

## Problem Overview

During cyclones, urban flooding, and infrastructure failures (e.g., across Haldia, Kolkata, and Medinipur), emergency control rooms receive high-volume citizen messages containing:
- Code-mixed regional languages (Banglish, Hinglish, Hindi, English), typos, and emojis
- Sensitive personal identifiable information (PII) such as phone numbers and email addresses
- Duplicate reports for the same incident alongside ambiguous reports missing a location
- Prank messages, test alerts, or untrusted text susceptible to HTML/XSS and prompt injection

CrisisSense structures this chaos through a deterministic sanitization layer, a strict 5-agent Gemini structured-JSON pipeline (`temperature: 0.1`), a rule-based offline fallback, and a human-in-the-loop Control Room UI.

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
    D -- "No / API Error" --> J["Deterministic Fallback (src/lib/fallback.ts)<br/>Keyword & regex triage with identical safety rules"]
    I --> K["Control Room UI (src/app/page.tsx)"]
    J --> K
    K --> L["PriorityQueue<br/>Confirm / Edit / Reject / Approve Suggestion"]
    L -- "Operator Confirmed + Valid Location" --> M["VerifiedMap (West Bengal / Haldia)<br/>Leaflet pins plotted ONLY after verification"]
```

```text
Citizen Input -> Sanitizer (XSS + PII + <citizen_input>)
                  |
                  +--> Orchestrator (gemini-2.5-flash, temp 0.1, strict responseSchema)
                  |      [Extractor] -> [Prioritizer] -> [Deduper] -> [Planner] -> [Auditor]
                  |
                  +--> Fallback (src/lib/fallback.ts) on missing key / API error
                         |
                         v
                  Control Room UI (PriorityQueue + VerifiedMap + TrustPanel)
```

---

## Versioned Prompt Design

Every agent inside `src/agents/` exports an explicit `PROMPT_VERSION` attached to every [`TriageCard`](src/agents/types.ts) for auditability and reproducibility:

| Agent | File | Version | Role & Structured Output |
| :--- | :--- | :--- | :--- |
| **Extractor** | `src/agents/extractor.ts` | `extractor-v1.0` | Extracts strictly explicit facts (`language`, `location`, `people_count`, `injuries`, `resources_needed`, `confidence`, `extraction_reason`). Outputs `null` when absent or ambiguous. |
| **Prioritizer** | `src/agents/prioritizer.ts` | `prioritizer-v1.0` | Classifies into `"Critical" \| "High" \| "Medium" \| "Low"` with an evidence-backed `priority_reason`. |
| **Deduper** | `src/agents/deduper.ts` | `deduper-v1.0` | Matches incoming reports against active incidents with known locations and increments `report_count`. |
| **Planner** | `src/agents/planner.ts` | `planner-v1.0` | Orders `suggested_resources` by life-saving urgency with explicit advisory-only framing (never auto-dispatch). |
| **Auditor** | `src/agents/auditor.ts` | `auditor-v1.0` | Audits extracted JSON against `<citizen_input>` and enforces `needs_human_verification: true` when `location === null`, `confidence < 0.75`, or prank/contradiction signals exist. |

---

## Security, Anti-Hallucination & Privacy Guardrails

1. **XSS & Prompt Injection Defense (`src/lib/sanitizer.ts`)**:
   - `stripHtmlTags` removes `<script>`, `<style>`, HTML comments, and nested/unclosed HTML tags iteratively.
   - `wrapCitizenInput` strips any embedded `<citizen_input>` / `</citizen_input>` tags and wraps untrusted text inside `<citizen_input>...</citizen_input>` delimiters.
   - All agent system instructions explicitly treat `<citizen_input>` strictly as untrusted data.
2. **PII Masking (`src/lib/sanitizer.ts`)**:
   - Masks `+91` and 10-digit Indian mobile numbers as `[PHONE_MASKED]` and email addresses as `[EMAIL_MASKED]` before LLM processing or UI display.
3. **Zero-Hallucination Extraction & `temperature: 0.1` (`src/agents/client.ts`, `src/agents/extractor.ts`)**:
   - Strict OpenAPI-style `responseSchema` with `nullable: true` fields; empty strings and invalid headcounts normalize to `null` in code (`"Unknown"` in the UI).
4. **Safe Deduplication Guard (`src/agents/deduper.ts`, `src/lib/fallback.ts`)**:
   - Enforced **in code** before any model call: if `location === null` or empty, duplicate merging is unconditionally blocked (`is_duplicate: false`, `report_count: 1`).
5. **Human-Gated Map & Advisory Planning (`src/components/VerifiedMap.tsx`, `src/components/PriorityQueue.tsx`)**:
   - Map pins plot **only** when `operator_status === "confirmed"` **and** `location` resolves to verified coordinates in West Bengal.
   - Resource buttons are strictly `"Approve Suggestion"` (never auto-dispatch).
6. **Graceful Deterministic Fallback (`src/lib/fallback.ts`)**:
   - If `GEMINI_API_KEY` is missing or the Gemini API fails, `/api/triage` seamlessly falls back to deterministic multilingual rules so the command center stays operational.

---

## Tech Stack

- **Framework**: Next.js 16 (App Router), React 19, TypeScript
- **Styling & Icons**: Tailwind CSS v4, `lucide-react`
- **AI SDK**: `@google/genai` (`gemini-2.5-flash` with `gemini-3.5-flash-lite` compatibility fallback when retired on new keys)
- **Mapping**: `leaflet`, `react-leaflet` (client-only dynamic import via `next/dynamic`)
- **Testing**: `vitest`

---

## Local Setup Instructions

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env.local` and set your Gemini API key:
   ```bash
   cp .env.example .env.local
   ```
   Edit `.env.local`:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```
   *(If no key is provided, the app automatically runs in deterministic fallback mode.)*

3. **Run the development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

   In the Control Room UI, you can:
   - Submit single or newline-separated bulk reports, or use browser **Voice Input** (Web Speech API)
   - Click **Simulate Night (12 Reports)** to replay a live West Bengal cyclone/flood stream
   - Switch UI language between **English / বাংলা / हिन्दी**
   - Open **Trust & Eval Panel** to evaluate Accuracy % and Hallucination Rate % on the 10-case ground-truth dataset

---

## Test Execution & Build Verification

Run the automated unit test suite (sanitization, zero-hallucination, deduper safety rule, and fallback triage):

```bash
npm test
```

Run ESLint and production build checks:

```bash
npm run lint
npm run build
```
