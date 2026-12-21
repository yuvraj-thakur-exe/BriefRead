# BriefReady

Evidence-linked, zero-assumption project scoping workspace built by **Team We Code Coders** for **Unity Code**.

- **Team Members:** Yuvraj Thakur (Backend & API), Tanvi Neelam (Frontend), Tushar Pawar (AI & Validation), Devesh Dhamale (Templates, QA & Docs)
- **Category:** Productivity & Workflow Tool
- **Repository:** [`https://github.com/yuvraj-thakur-exe/BriefRead`](https://github.com/yuvraj-thakur-exe/BriefRead)
- **Live Frontend (Firebase Spark):** [`https://briefready-unitycode.web.app`](https://briefready-unitycodes.web.app)
- **Live Server API (Vercel):** [`https://briefread-api.vercel.app`](https://briefread-api.vercel.app)

## Key Capabilities

- **Multimodal & Document Intake:** Paste raw client text or attach up to 5 transient files (10 MB each, 20 MB total): PDF (`unpdf` text layer + multimodal fallback for scanned PDFs), DOCX (`mammoth`), TXT/MD/CSV/JSON, images (`PNG`/`JPG`/`WEBP`), and audio (`MP3`/`WAV`/`M4A`/`OGG`/`WEBM`).
- **Calibrated Decision Gate (`gemini-decision-2` + `/api/ai/decision`):** Non-blocking `noul` + `choice` probabilities for budget, deadline, audience, deliverables, vague phrasing, prompt-injection risk, and project type.
- **Structured Extraction + Model Fallback (`gemini-3.5-flash-lite` + fallback chain / OpenRouter / Groq):** Native `responseJsonSchema`, role-isolated key pools, circuit breakers, automatic fallback models (`gemini-flash-lite-latest`, `gemini-3-flash-preview`, `gemini-3.1-flash-lite`), `<think>`/fence stripping, normalizer, and bounded repair retry.
- **Deterministic Quote Verifier & DoD Traceability:** Exact and normalized substring matching with verbatim source highlights, numeric overreach downgrade guard, automatic DoD pruning from verified Confirmed IDs, Evidence Search/Filter bar, and human audit trail.
- **11-Section IDE Agent Blueprint Compiler (`/api/ai/generate-prompt`):** Compiles verified scope into `01-AGENT-CONTRACT.md` through `11-LOGGING-SECURITY-PLAN.md` with `[OPEN DECISION — ASK BEFORE CODING]` tags, 1-click Copy Master Prompt, `MASTER_IDE_PROMPT.md`, and client-side `fflate` `.zip` download.
- **Free DuckDuckGo Web Research (`/api/research`):** Zero-API-key industry checklist lookup with PII/budget sanitization and external-reference quarantine.
- **Action Plan, Baseline Lock & Change-Order Mode:** Deterministic Discovery / Build / Acceptance task board, timestamp-locked baseline snapshots, and follow-up Change-Order delta tracking (`added`, `modified`, `removed`, `unclear_change`) with optimistic concurrency (`409`).
- **Hybrid Auth & Workspaces (Opt-in):** Transient guest sandbox by default; optional Firebase Google Sign-In or Supabase Email Auth backed by Supabase Postgres RLS (`001`–`003`) + MongoDB briefs/snapshots.

## API Routes

| Route Group | Endpoints | Purpose |
|---|---|---|
| Core & AI | `GET /api/health`, `POST /api/decide`, `POST /api/ai/decision`, `POST /api/extract`, `POST /api/change-order`, `POST /api/ai/generate-prompt`, `POST /api/research`, `POST /api/studio` | Health diagnostics, Decision Gate, brief extraction, change orders, 11-section IDE Blueprint pack, DuckDuckGo research. |
| Auth & Teams | `POST /api/auth/bootstrap`, `POST /api/auth/account-delete`, `GET/POST /api/workspaces`, `GET/POST/PATCH/DELETE /api/workspaces/[workspaceId]/members`, `POST /api/workspaces/[workspaceId]/transfer-ownership` | Firebase + Supabase identity sync, workspace RBAC (`owner`/`admin`/`editor`/`viewer`), invites, ownership transfer, cascade account deletion. |
| Saved Briefs | `GET/POST /api/briefs`, `GET/PATCH/DELETE /api/briefs/[briefId]`, `POST /api/briefs/[briefId]/baseline`, `GET /api/briefs/[briefId]/gate-events`, `GET/POST /api/briefs/[briefId]/change-orders`, `PATCH /api/briefs/[briefId]/change-orders/[changeOrderId]` | Persisted workspace briefs with OCC locking, baseline lock/unlock, change-order workflow, and hashed Decision Gate telemetry. |

## Teammate Onboarding & Local Development

```bash
git clone https://github.com/yuvraj-thakur-exe/BriefRead.git
cd BriefRead
npm install
cp .env.example .env.local   # Add GEMINI_API_KEY (and optional Firebase/Supabase/Mongo/Upstash vars)
npm run dev
```

Open `http://127.0.0.1:3000`. Project memory, decisions, architecture notes, and handoff docs live inside `memory/obsidian-vault/` (read `00-dashboard/PROJECT_MEMORY.md`, `CURRENT_STATE.md`, `SESSION_HANDOFF.md`, and `01-decisions/DECISION_LOG.md` before coding).

```bash
npm run lint       # ESLint 9 flat config
npm run typecheck  # TypeScript strict check
npm run test       # Vitest suite (13 files, 73 tests)
npm run build      # Next.js production build
```

Reference Nginx/Docker and Cloudflare Worker load-balancer templates are included in `infra/load-balancer/` and `infra/edge-lb/`.

## Firebase Spark Hosting & Vercel API Deployment

BriefReady runs live on **Firebase Hosting (Spark / No-Cost plan)** at **`https://briefready-unitycode.web.app`** (`npm run build:firebase` → static `out/`) paired with server-side API routes at **`https://briefread-api.vercel.app`** so all API keys remain strictly on the server with origin-locked CORS.

```bash
NEXT_PUBLIC_API_BASE_URL=https://briefread-api.vercel.app npm run build:firebase
npx firebase deploy --only hosting
```

## Privacy & Limits

- Drafts on `/` remain transient in memory unless explicitly saved; BriefReady never auto-saves on sign-in or sends emails/messages automatically.
- Substring quote validation proves quoted phrases exist verbatim in the source text — it does **not** guarantee full semantic entailment. Human review remains mandatory.
