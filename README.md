# BriefReady

Evidence-linked, zero-assumption project scoping workspace built by **Team We Code Coders** for **Unity Code**.

- **Team Members:** Yuvraj Thakur (Backend & API), Tanvi Neelam (Frontend), Tushar Pawar (AI & Validation), Devesh Dhamale (Templates, QA & Docs)
- **Category:** Productivity & Workflow Tool
- **Repository:** `BriefRead`

## Key Capabilities

- **Multimodal & Document Intake:** Paste raw client text or attach up to 5 transient files (10 MB each, 20 MB total): PDF (`unpdf` text layer + multimodal fallback for scanned PDFs), DOCX (`mammoth`), TXT/MD/CSV/JSON, images (`PNG`/`JPG`/`WEBP`), and audio (`MP3`/`WAV`/`M4A`/`OGG`/`WEBM`).
- **Calibrated Decision Gate (`gemini-decision-2`):** Non-blocking `noul` + `choice` probabilities for budget, deadline, audience, deliverables, vague phrasing, prompt-injection risk, and project type.
- **Structured Extraction + Schema Repair (`gemini-3.5-flash-lite` / OpenRouter / Groq):** Native `responseJsonSchema`, generous output token budgets (`8192` Gemini / `4096` OpenRouter & Groq), `<think>`/fence stripping, balanced JSON extractor, safe formatting normalizer, and bounded repair retry.
- **Deterministic Quote Verifier & DoD Traceability:** Exact and normalized substring matching with verbatim source highlights, numeric overreach downgrade guard, automatic DoD pruning so every DoD item derives only from verified Confirmed IDs, and timestamped human audit trail.
- **Free DuckDuckGo Web Research (`/api/research`):** Zero-API-key industry checklist lookup with privacy sanitizer (strips emails, phone numbers, URLs, and currency amounts before querying) and strict external-reference quarantine.
- **Action Plan & Dependencies:** Deterministic Discovery / Build / Acceptance task board with clickable provenance jumping directly to verified source quotes.
- **Frozen Baseline & Change-Order Mode (`/api/change-order`):** Timestamp-locked baseline snapshot protecting approved scope while classifying follow-up client messages as `added`, `modified`, `removed`, or `unclear_change`.
- **Client Questionnaire & Exports:** Short Message / Standard List / Detailed Intake formats, Copy Brief Prompt (with `To be confirmed` guardrails), Copy Markdown, Download `.md`, and light-mode `@media print` Save-as-PDF.

## API Routes

| Route | Method | Purpose |
|---|---|---|
| `/api/health` | `GET` | Safe readiness and provider configuration status (never exposes secrets). |
| `/api/decide` | `POST` | Offline deterministic pre-check hints + live `gemini-decision-2` signals. |
| `/api/extract` | `POST` | JSON or `multipart/form-data` extraction, normalization, repair retry, and quote verification. |
| `/api/research` | `POST` | Free privacy-sanitized DuckDuckGo industry reference search. |
| `/api/change-order` | `POST` | Baseline-locked Change-Order delta detector and draft note generator. |
| `/api/studio` | `POST` | Feature-flagged optional preview studio endpoint (`503 STUDIO_DISABLED`). |

## Local Development

```bash
npm install
cp .env.example .env.local   # Configure GEMINI_API_KEY (and optional OPENROUTER_API_KEY / GROQ_API_KEY)
npm run dev
```

Open `http://127.0.0.1:3000`.

```bash
npm run lint       # ESLint 9 flat config
npm run typecheck  # TypeScript strict check
npm run test       # Vitest unit + integration suite
npm run build      # Next.js production build
```

## Firebase Spark Hosting Deployment

BriefReady runs live on **Firebase Hosting (Spark / No-Cost plan)** at **`https://briefready-unitycode.web.app`** using a static Next.js export (`npm run build:firebase` → `out/`) paired with a server-side API backend (`NEXT_PUBLIC_API_BASE_URL`) so `GEMINI_API_KEY` and `OPENROUTER_API_KEY` remain strictly on the server with origin-locked CORS.

```bash
npm run build:firebase
firebase deploy --only hosting:briefready --project entrancearena
```

## Privacy & Limits

- Zero database, zero auth, zero persistent server storage; client requests and uploaded files remain transient in memory and are never logged.
- Verbatim substring matching proves the quoted words exist in the source text — it does **not** guarantee full semantic entailment. Human review remains mandatory.
- BriefReady never sends emails or messages to clients automatically.
