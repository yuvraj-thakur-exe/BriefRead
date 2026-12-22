# BriefReady

Evidence-linked, zero-assumption project scoping & specification platform built by **Team We Code Coders** for **Unity Code**.

- **Team Members:** Yuvraj Thakur (Backend & API), Tanvi Neelam (Frontend), Tushar Pawar (AI & Validation), Devesh Dhamale (Templates, QA & Docs)
- **Category:** Productivity & Workflow Tool
- **Repository:** [`https://github.com/yuvraj-thakur-exe/BriefRead`](https://github.com/yuvraj-thakur-exe/BriefRead)
- **Live Frontend (Firebase Spark):** [`https://briefready-unitycodes.web.app`](https://briefready-unitycodes.web.app) (project `briefready-6356c`, default site `briefready-6356c.web.app`)
- **Live Server API (Vercel):** [`https://briefread-api.vercel.app`](https://briefread-api.vercel.app)
- **Docs:** [Architecture](ARCHITECTURE.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md) · [Hackathon Rubric & Problem](docs/04-quality/DEMO_AND_HACKATHON.md) · [Three Improvements](docs/04-quality/THREE_IMPROVEMENTS.md) · [Planned vs Built](docs/04-quality/PLANNED_VS_BUILT.md) · [Eval Report](docs/04-quality/EVAL_REPORT.md) · [Disclosures & Contributions](docs/04-quality/DISCLOSURE_AND_CONTRIBUTIONS.md) · [Accessibility & Responsible Design](docs/04-quality/ACCESSIBILITY_AND_RESPONSIBLE_DESIGN.md) · [User Testing Log](docs/04-quality/USER_TESTING_LOG.md)

## Key Capabilities

- **Multimodal & Document Intake:** Paste raw client text or attach up to 5 transient files (10 MB each, 20 MB total): PDF (`unpdf` text layer + multimodal fallback for scanned PDFs), DOCX (`mammoth`), TXT/MD/CSV/JSON, images (`PNG`/`JPG`/`WEBP`), and audio (`MP3`/`WAV`/`M4A`/`OGG`/`WEBM`).
- **Interactive Split-Screen Studio (`AnalyzingStudioView`):** Opens immediately on `Analyze Request` with live pipeline stages, a **loading-only** BriefReady workflow tips carousel, `Preview` (Desktop/Mobile toggle), `Analytics` (SVG charts & token estimates), `Files`, `Code` (syntax-highlighted artifacts + copy/download), inline title rename, and follow-up thread.
- **Calibrated Decision Gate (`gemini-decision-2` + `/api/ai/decision`):** Non-blocking `noul` + `choice` probabilities for budget, deadline, audience, deliverables, vague phrasing, prompt-injection risk, and project type.
- **Dedicated Decision Gate & 30-Section Prompt Generator (`/briefs/[briefId]/{decisions,generate,prompt}`):** Conflict resolution, missing decision cards, unclear-term clarification, custom user-added requirements, explicit bulk approval, 5 generation modes, 10-check validator, immutable prompt versions, invalidation on decision edit, Markdown download, and print-to-PDF.
- **17-File IDE Agent Blueprint Pack (`/api/ai/generate-prompt`):** Compiles verified scope into `README.md`, `MEMORY.md`, `AGENTS.md`, `DECISIONS.md`, `TASKS.md`, `TESTING.md`, `.env.example` (placeholders only), `MASTER_IDE_PROMPT.md`, and `docs/01-AGENT-CONTRACT.md` through `docs/11-LOGGING-SECURITY-PLAN.md` — all downloadable as a client-side `fflate` `.zip`.
- **Universal Freelancer Studio V2/V2.1 (`/freelancer`):** 10+ dynamic service categories (video/thumbnails, graphic design, web/software, social/marketing, branding, 3D/animation, audio/podcast, writing/docs, AI/data/automation, consulting/other), multi-workstream detection, Quote Readiness 2.0 anti-inflation, Scope Change-Order comparator, 9×4 draft-only client messages, LLM-backed unified analysis with honest `heuristic_fallback`, and zero-dependency R2/S3/Firebase Storage signed-URL adapters with magic-byte checks.
- **Deterministic Quote Verifier & DoD Traceability:** Exact and normalized substring matching with verbatim source highlights, strict `\b` word-boundary budget/timeline checks, DoD pruning from confirmed IDs, Evidence Search/Filter bar, and human audit trail.
- **Free DuckDuckGo Web Research (`/api/research`):** Zero-API-key industry checklist lookup with PII/budget sanitization and external-reference quarantine.
- **Hybrid Auth & Workspaces (Opt-in):** Transient guest sandbox by default; optional Firebase Google Sign-In or Supabase Email Auth backed by Supabase Postgres RLS (`001`–`008`) + MongoDB briefs/snapshots.

## Routes & API Surface

| Surface | Endpoints / Pages | Purpose |
|---|---|---|
| Pages | `/`, `/freelancer`, `/cms`, `/briefs/[briefId]/{decisions,generate,prompt}` | Main Studio + Intake, Universal Freelancer Studio, Private Key Vault CMS, Decision Gate, Prompt Generator, and 30-Section Editor. |
| Core & AI | `GET /api/health`, `POST /api/decide`, `POST /api/ai/decision`, `POST /api/extract`, `POST /api/change-order`, `POST /api/plan`, `POST /api/questionnaire`, `POST /api/questionnaire/apply-reply`, `POST /api/ai/generate-prompt`, `POST /api/research`, `POST /api/studio` | Health diagnostics (`+ ?deep=1`), Decisions API v2.0, brief extraction (`exclusions` + boundary clauses), change orders (3-tone pushback scripts), Option A/B planner, 3-format questionnaire & quote-verified reply matcher, 17-file IDE Blueprint pack, DuckDuckGo research (`40/40` routes rate-limited). |
| Private CMS Vault | `GET/POST /api/cms/keys`, `POST /api/cms/keys/{bulk,rotate,test}`, `PATCH/DELETE /api/cms/keys/[keyId]` | Owner-only AES-256-GCM encrypted key vault (3 Decision / 5 LLM slots, HMAC dedup, bulk import, parallel pool probes, `no-store`/`noindex`). |
| Decision Workflow | `GET/PUT /api/briefs/[briefId]/decisions`, `POST /api/briefs/[briefId]/requirements`, `GET/PATCH /api/briefs/[briefId]/prompts`, `POST /api/briefs/[briefId]/prompts/generate` | Persistent Decision Gate, custom requirements, explicit approvals, prompt versions & validation. |
| Universal V2/V2.1 | `POST /api/universal/{analyze,change-order,communication,prompt}`, `GET /api/universal/assets`, `POST /api/universal/assets/{upload-intent,complete,[assetId]/analyze}`, `GET/DELETE /api/universal/assets/[assetId]` | Multi-workstream LLM analysis, creative change-orders, drafts, and direct signed asset lifecycle. |
| Auth & Teams | `POST /api/auth/{bootstrap,account-delete}`, `GET/POST /api/workspaces`, `GET/POST/PATCH/DELETE /api/workspaces/[workspaceId]/members`, `POST /api/workspaces/[workspaceId]/transfer-ownership` | Firebase + Supabase identity sync, workspace RBAC (`owner`/`admin`/`editor`/`viewer`), invites, ownership transfer, cascade delete. |
| Saved Briefs | `GET/POST /api/briefs`, `GET/PATCH/DELETE /api/briefs/[briefId]`, `POST /api/briefs/[briefId]/baseline`, `GET /api/briefs/[briefId]/gate-events`, `GET/POST /api/briefs/[briefId]/change-orders`, `PATCH /api/briefs/[briefId]/change-orders/[changeOrderId]` | Persisted workspace briefs with OCC locking, baseline lock/unlock, change-order workflow, and hashed telemetry. |

## Local Development & Verification

```bash
git clone https://github.com/yuvraj-thakur-exe/BriefRead.git
cd BriefRead
npm install
cp .env.example .env.local   # Add GEMINI_API_KEY (and optional cloud DB/storage vars)
npm run dev
```

Open `http://127.0.0.1:3000`. Project memory, decisions, architecture notes, and handoff docs live inside `memory/obsidian-vault/` (read `00-dashboard/PROJECT_MEMORY.md`, `CURRENT_STATE.md`, `SESSION_HANDOFF.md`, and `01-decisions/DECISION_LOG.md` before coding).

```bash
npm run check           # security:scan + lint + typecheck + test (21 suites, 122 tests)
npm run eval:corpus     # Deterministic 12-case guardrail evaluation harness
npm run test:e2e        # Zero-dependency headless Chrome E2E & security-header smoke check
npm run build           # Next.js production server build
npm run build:firebase  # Static Firebase Spark export (out/)
```

GitHub Actions CI (`.github/workflows/ci.yml`) runs the same full verification pipeline on every push and pull request. Reference Nginx/Docker and Cloudflare Worker load-balancer templates live in `infra/load-balancer/` and `infra/edge-lb/`.

## Deployment

- **Firebase Spark Hosting (`https://briefready-unitycodes.web.app`):** Static export built via `NEXT_PUBLIC_API_BASE_URL=https://briefread-api.vercel.app npm run build:firebase && npx firebase deploy --only hosting`. Zero API keys ship in `out/`.
- **Vercel API (`https://briefread-api.vercel.app`):** Hosts server-only routes and dynamic `/briefs/[briefId]/*` pages with origin-locked CORS (`src/lib/http/cors.ts`).

## Privacy & Limits

- Drafts on `/` remain transient in memory unless explicitly saved; BriefReady never auto-saves on sign-in or sends emails/messages automatically.
- Substring quote validation proves quoted phrases exist verbatim in the source text — it does **not** guarantee full semantic entailment. Human review remains mandatory.
