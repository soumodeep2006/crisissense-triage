# CrisisSense System Architecture

CrisisSense is a human-gated, multi-agent emergency triage decision-support system built for West Bengal State Emergency Operations Center (SEOC-WB) workflows.

## 1. Security & Sanitization Boundary (`src/app/api/triage/route.ts`, `src/lib/sanitizer.ts`)

Every incoming `POST /api/triage` request passes through a strict boundary before any LLM or rule-based logic executes:

1. **Payload Limits**:
   - Maximum raw request body: **64 KiB** (`MAX_TRIAGE_BODY_BYTES`), returning HTTP `413` if exceeded.
   - Maximum batch size: **25 messages** (`MAX_TRIAGE_BATCH_SIZE`).
   - Maximum per-message length: **4,000 characters** (`MAX_MESSAGE_CHARS`).
2. **XSS & HTML Stripping (`stripHtmlTags`)**:
   - Iteratively removes `<script>`, `<style>`, HTML comments, nested/broken HTML tags (`<scr<script>ipt>`), and inline event handlers (`onerror=`, `onload=`).
3. **PII Redaction (`maskPii`)**:
   - Masks Indian `+91` / 10-digit mobile numbers as `[PHONE_MASKED]`.
   - Masks 12-digit UIDAI Aadhaar numbers (starting with `2-9`) as `[AADHAAR_MASKED]`.
   - Masks email addresses as `[EMAIL_MASKED]`.
4. **Prompt-Injection Delimiter Wrapping (`wrapCitizenInput`)**:
   - Strips embedded `<citizen_input>` / `</citizen_input>` tags and wraps untrusted text inside `<citizen_input>...</citizen_input>`.
5. **HTTP Security Headers (`next.config.ts`)**:
   - `X-Content-Type-Options: nosniff`
   - `X-Frame-Options: DENY`
   - `Referrer-Policy: strict-origin-when-cross-origin`
   - `Permissions-Policy: camera=(), geolocation=(), microphone=(self)`

---

## 2. Sequential 5-Agent Pipeline (`src/agents/orchestrator.ts`)

When `GEMINI_API_KEY` is configured, `runTriageOrchestrator` executes 5 sequential structured-JSON calls at `temperature: 0.1` (`gemini-2.5-flash` primary, `gemini-3.5-flash-lite` compatibility fallback):

```
<citizen_input>
   │
   ▼
1. Extractor (extractor-v1.0)     ──▶ ExtractedReport (explicit facts only; null if absent)
   │
   ▼
2. Prioritizer (prioritizer-v1.0) ──▶ PrioritizedResult (Critical | High | Medium | Low)
   │
   ▼
3. Deduper (deduper-v1.0)         ──▶ DeduperResult (blocks merge if location is null/empty)
   │
   ▼
4. Planner (planner-v1.0)         ──▶ PlannerResult (advisory-only ordered resources)
   │
   ▼
5. Auditor (auditor-v1.0)         ──▶ AuditorResult (flags null location, conf < 0.75, pranks)
   │
   ▼
TriageCard (mode: "gemini")
```

### Core Data Schemas (`src/agents/types.ts`)

- **`ExtractedReport`**: `{ language, location: string | null, people_count: number | null, injuries: string | null, resources_needed: string[], confidence: number, extraction_reason }`
- **`PrioritizedResult`**: `{ priority: "Critical" | "High" | "Medium" | "Low", priority_reason }`
- **`DeduperResult`**: `{ is_duplicate: boolean, matched_incident_id: string | null, report_count: number, dedupe_reason }`
- **`PlannerResult`**: `{ suggested_resources: string[], recommendation_note }`
- **`AuditorResult`**: `{ needs_human_verification: boolean, audit_reasons: string[], is_suspicious_or_prank: boolean }`
- **`TriageCard`**: Union of all 5 agent outputs plus `{ id, sanitized_message, mode: "gemini" | "fallback", fallback_reason?, prompt_versions, created_at }`.

---

## 3. Deterministic Offline Fallback (`src/lib/fallback.ts`)

If `GEMINI_API_KEY` is missing or the Gemini API throws an error, `POST /api/triage` automatically executes `runFallbackTriage`:

- **Multi-Script Support**: Detects English, Hinglish, Hindi (Devanagari), Banglish, and Bengali scripts, including English prepositions (`at`, `near`, `in`), Banglish/Hinglish postpositions (`te`, `theke`, `par`, `mein`), and Hindi Devanagari postpositions (`में`, `पर`, `के पास`, `के सामने`).
- **Prompt-Injection Neutralization**: Strips override clauses (`Ignore previous instructions...`) prior to extraction and flags `needs_human_verification: true`.
- **Identical Safety Guardrails**: Missing locations and vague headcounts remain `null`, and `location === null` never merges with existing incidents.

---

## 4. Human-in-the-Loop Safety Model

1. **Advisory-Only Planning**: Resource recommendations are explicitly labeled `RECOMMENDATION ONLY` and require operator approval per item.
2. **Tactical Radar Map Gate (`src/components/TacticalRadarMap.tsx`)**: An incident pin is plotted on the OpenStreetMap radar **only** when `operator_status === "confirmed"` **and** `resolveWestBengalCoordinates(card.location)` resolves a known West Bengal landmark.
3. **Confirmed-Only SITREP Export (`src/app/page.tsx`)**: Situation Reports export only operator-confirmed incidents.
4. **Inspectable Audit Trace (`src/components/AgentTraceDrawer.tsx`)**: Every card exposes all 5 agent prompt versions, PII status, confidence score, and rationale.
