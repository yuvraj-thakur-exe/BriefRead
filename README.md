# BriefReady

Evidence-linked, zero-assumption **Requirement Intelligence**, decision-gate, AI tool routing, and project handoff platform built by **Team We Code Coders** for **Unity Code**.

- **Team Members:** Yuvraj Thakur (Backend & API), Tanvi Neelam (Frontend), Tushar Pawar (AI & Validation), Devesh Dhamale (Templates, QA & Docs)
- **Category:** Productivity & Workflow Tool
- **Repository:** [`https://github.com/yuvraj-thakur-exe/BriefRead`](https://github.com/yuvraj-thakur-exe/BriefRead)
- **Live Frontend (Firebase Spark):** [`https://briefready-unitycodes.web.app`](https://briefready-unitycodes.web.app) (project `BriefReady` / `briefready-6356c`)
- **Live Server API (Vercel):** [`https://briefread-api.vercel.app`](https://briefread-api.vercel.app)
- **Core Docs:** [Architecture](ARCHITECTURE.md) · [API Spec](docs/02-technical/API_SPECIFICATION.md) · [MCP Guide](docs/MCP.md) · [Security](SECURITY.md) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) · [Environment & Setup](docs/06-delivery/ENVIRONMENT_AND_SETUP.md) · [Round 2 QA Report](TEST_REPORT.md) · [Hackathon Rubric & Problem](docs/04-quality/DEMO_AND_HACKATHON.md)

## Why BriefReady

General AI chat tools summarize loosely and fill unstated gaps with silent assumptions. BriefReady enforces a strict invariant across every stage:

> **Every word is accounted for. Every Confirmed requirement traces verbatim to a source quote. Every uncertainty stays an open question.**

## Key Capabilities

- **Evidence-Based Requirement Intelligence (`POST /api/analyze`, `src/lib/requirement-analysis/`, `studio-frontend/requirement-intelligence.js`):** Analyzes requests clause-by-clause into **Confirmed** (exact substring verified), **Unclear** (ambiguous, subjective, conditional, or approximate wording), and **Missing** (unstated project decisions with zero fabricated quotations). Supports interactive **bidirectional click-to-source tracing** between green/amber highlighted client quotes and editable Review Board cards.
- **Multimodal & Any-Language Intake (`attachments.ts`, `normalize.ts`, `reference-ui.js`):** Accepts client messages in **any language** (English, Hindi/Hinglish, Spanish, French, German, Arabic, Japanese, Chinese & more) with automatic locale detection on voice dictation, same-language/same-script AI replies without manual toggles, and up to 5 transient attachments (`10 MB` each, `20 MB` total: TXT/MD/CSV/JSON, PDF via `unpdf`, DOCX via `mammoth`, images, and audio) with magic-byte validation. Original client quotes remain verbatim in their source language.
- **6-Tab Split Studio Workspace (`/workspace.html`, `studio-frontend/studio-preview.js`, `experience.js`):**
  1. **`Preview`**: Scrollable unified workspace combining KPI filters, Project Snapshot (`Timeline & Deadline`, `Budget Cap`, `Platform & Output`, `Source Language & Tasks`), Readiness Breakdown bars, bidirectional Client Message + Review Board, interactive Open Decisions (`Mark resolved` / notes / questions), Client Questions, Clarity & Risks, Exclusions, Definition of Done checklist, Option A vs Option B comparison, Scope Matrix table, Review Notes, and **Step-by-Step Plan & Reference Site Study**.
  2. **`AI Tools (12)` (`studio-frontend/planner.js`, `src/lib/domain/ai-advisor.ts`)**: Highlighted dedicated tab ranking the best specialist AI tools per project (`Gemini`, `Claude`, `ChatGPT`, `Perplexity`, `Cursor/Codex`, `Google Flow`, `Canva`, `Stable Diffusion`, `ElevenLabs`, `Figma AI`, `Playwright`, `Groq`) with category filters, "Great for / Skip when" guidance, and one-click tailored prompts.
  3. **`Tasks`**: Prompt-driven auto-populated Kanban board (`To Do`, `In Progress`, `In Review`, `Done`, `Backlog`) traced back to verified item IDs and open decisions.
  4. **`Questionnaire`**: Dedicated 3-format (`Short Top 5`, `Standard`, `Detailed`) Client Questionnaire builder with live editing and one-click copy.
  5. **`Docs`**: Zero-assumption **Project Prompt** & **AI README** with safe Markdown preview, live editing, undo/redo, and AI sync diff review (`/api/ai/sync-edit`).
  6. **`Code / ZIP`**: Discipline-aware file tree (`Project Files` explorer, syntax highlighting, JSON formatter, and byte-for-byte client-side `fflate` `.zip` download with sensitive values omitted).
- **Pre-Start Reference Website Study (`POST /api/reference-study`, `src/lib/domain/reference-study.ts`, `planner.js`):** Analyzes public website/repo links (with SSRF protections) or offline project blueprints into structured, plain-language breakdowns (`Design & Pages`, `Core Features & Flows`, `Accounts, Files & Hosting`, and `Things to Confirm Early`) plus actionable Option A -> Option B milestones.
- **Problem-Aware Tailored Packaging (`POST /api/pack`, `project-packager.ts`):** Classifies briefs across **12 disciplines** (`thumbnail`, `image_design`, `branding`, `video`, `voice_audio`, `copywriting`, `social_marketing`, `ai_automation`, `static_web`, `fullstack_web`, `mobile_app`, `consulting`), generating only relevant markdown specs while marking unconfirmed fields `To be confirmed`.
- **Dynamic Work Checklists (`experience.js`, `/api/ai/chat`):** Chat responses render real elapsed execution timing (`Worked for Xs`) with dynamically tailored step-by-step checklists matched to the request's language, domain, ambiguities, and missing decisions.
- **1-Click Demo Tester Login & Auth Bridge (`firebase-auth-bridge.js`, `onboarding.js`):** Consent-gated Google Sign-In alongside an isolated 1-click **Demo Tester Login** (`demo@briefready.app`, available on Sign-In, Sign-Up, and the Welcome Back screen) with preloaded sample briefs and full Studio access without requiring a Google account.
- **Accessible Dual-Theme System (`atelier-themes.css`, `workspace-redesign.css`, `requirement-intelligence.css`):** Warm cream-yellowish **`Atelier`** light theme (`#FAF6E8` / `#F4EED9`) as default plus crisp high-contrast dark themes (**`Obsidian`** `#0D0F13` / `#171B22` and **`Midnight`** `#0E1521`), audited for WCAG AA contrast across all views.
- **Calibrated Decision Gate & Adaptive 4-Tier Intelligence Router:** `gemini-decision-2` (`noul`, `choice`, linear `score` rubrics, zero output tokens) paired with `/api/ai/route-intent` (`adaptive-router.ts`) to route between deterministic rules, Decision Gate, LLM extraction, or Hybrid verification.
- **Dedicated Decision Gate, 30-Section Generator & Universal Freelancer Studio V2/V2.1 (`/briefs/[briefId]/*`, `/freelancer`):** Conflict resolution, bulk approval gating, 30-section prompt validator, immutable versions, Scope Change-Order comparator (`3`-tone pushback drafts, zero invented pricing), `9×4` client communication templates, and signed R2/S3/GCS asset lifecycle.
- **Google Calendar, Official SDK MCP Server & Owner Key Vault CMS (`/cms`):** Google Calendar OAuth event API (`/api/calendar/events(/[eventId])` + `.ics` fallback), stateless Streamable HTTP MCP server (`@modelcontextprotocol/sdk`, OAuth 2.1 + PKCE S256, `28` tools incl. aliases, SHA-256 hashed scoped tokens `brmcp_*`, and `human_confirmed: true` write guards; see [`docs/MCP.md`](docs/MCP.md)), Workspace Operations CRUD (`/api/ops/*`), Free DuckDuckGo web research (`/api/research`), and owner-only AES-256-GCM encrypted API Key Vault CMS.

## Routes & API Surface (`src/app/api/**` — 73 API Route Handlers + 2 `.well-known` Routes)

| Surface | Endpoints / Pages | Purpose |
|---|---|---|
| Pages | `/`, `/workspace.html`, `/freelancer`, `/cms`, `/signin`, `/policies`, `/welcome`, `/briefs/[briefId]/{decisions,generate,prompt}` | Public landing & interactive Bento demo, 6-Tab Scoping Studio SPA, Universal Freelancer Studio, Owner Key Vault CMS, Sign-In + Demo Login, Decision Gate, and 30-Section Prompt Editor. |
| Core, Intelligence & Packaging | `GET /api/health`, `POST /api/analyze`, `POST /api/decide`, `POST /api/ai/{decision,route-intent,chat,sync-edit,generate-prompt}`, `POST /api/extract`, `POST /api/pack`, `POST /api/reference-study`, `POST /api/change-order`, `POST /api/estimate/change-order`, `POST /api/boundaries`, `POST /api/plan`, `POST /api/questionnaire`, `POST /api/questionnaire/apply-reply`, `POST /api/research`, `POST /api/studio`, `POST /api/chat/command`, `POST /api/freelance/delivery-check` | Health diagnostics (`?deep=1`), Evidence-Based Requirement Intelligence, Decisions v2.0, Adaptive Router, Tailored Packager (`/api/pack`), Reference Site Analyzer (`/api/reference-study`), Change-Orders, Planner, 3-format Questionnaire + Reply Matcher, Tailored/ZIP Blueprints, and DuckDuckGo research. |
| Private Key Vault CMS | `GET/POST /api/cms/keys`, `POST /api/cms/keys/{bulk,rotate,test}`, `PATCH/DELETE /api/cms/keys/[keyId]` | Owner-only AES-256-GCM encrypted key vault (Decision / LLM / Prompt-Gen slots, HMAC dedup, parallel pool probes, `no-store`/`noindex`). |
| Decision Workflow & Briefs | `GET/POST /api/briefs`, `GET/PATCH/DELETE /api/briefs/[briefId]`, `POST /api/briefs/[briefId]/baseline`, `GET/POST /api/briefs/[briefId]/change-orders`, `PATCH /api/briefs/[briefId]/change-orders/[changeOrderId]`, `GET /api/briefs/[briefId]/gate-events`, `GET/PUT /api/briefs/[briefId]/decisions`, `POST /api/briefs/[briefId]/requirements`, `GET/PATCH /api/briefs/[briefId]/prompts`, `POST /api/briefs/[briefId]/prompts/generate`, `POST/GET /api/share`, `GET/DELETE /api/share/[token]`, `POST /api/reports` | Persisted workspace briefs with OCC locking, baseline lock/unlock, change-order workflows, Decision Gate state, Share links, and Issue Reports. |
| Universal V2/V2.1 | `POST /api/universal/{analyze,change-order,communication,prompt}`, `GET /api/universal/assets`, `POST /api/universal/assets/{upload-intent,complete,[assetId]/analyze}`, `GET/DELETE /api/universal/assets/[assetId]` | Multi-workstream LLM analysis, creative change-orders, communication drafts, and signed asset upload lifecycle. |
| Calendar, MCP, OAuth & Ops | `GET /.well-known/oauth-{authorization-server,protected-resource}`, `GET/POST /api/oauth/{authorize,token,revoke}`, `GET/POST/DELETE /api/mcp`, `GET/POST /api/mcp/tokens`, `POST/DELETE /api/mcp/tokens/[jti]`, `GET/POST/DELETE /api/calendar/events(/[eventId])`, `/api/client-plugins/{inbox,validate-contact}`, `/api/ops/{clients,documents,overview,projects,recordings,tasks,time-entries}` | Official `@modelcontextprotocol/sdk` stateless MCP server (`docs/MCP.md`), token lifecycle API, OAuth 2.1 + PKCE S256, Google Calendar OAuth sync, Client Tools inbox, and Operations CRUD. |
| Auth & Teams | `POST /api/auth/{bootstrap,account-delete}`, `GET/POST /api/workspaces`, `GET/POST/PATCH/DELETE /api/workspaces/[workspaceId]/members`, `POST /api/workspaces/[workspaceId]/transfer-ownership` | Firebase + Supabase identity sync, workspace RBAC (`owner`/`admin`/`editor`/`viewer`), invites, ownership transfer, and cascade delete. |

## Local Development & Verification

```bash
git clone https://github.com/yuvraj-thakur-exe/BriefRead.git
cd BriefRead
npm install
cp .env.example .env.local   # Add GEMINI_API_KEY (and optional cloud DB/storage vars)
npm run dev
```

Open `http://127.0.0.1:3000`. Project memory, architectural decisions, and handoff logs live inside [`memory/obsidian-vault/`](memory/obsidian-vault/00-dashboard/PROJECT_MEMORY.md).

```bash
npm run check           # security:scan + eslint + typecheck + vitest (35 suites, 218 tests)
npm run eval:corpus     # Deterministic 12-case guardrail evaluation harness
npm run test:e2e        # Zero-dependency headless Chrome E2E & security-header smoke check
npm run build           # Sync studio-frontend -> public/ + Next.js production server build
npm run build:firebase  # Static Firebase Spark export (9 static routes + bundled out/)
```

GitHub Actions CI (`.github/workflows/ci.yml`) runs checks on every push and pull request. Reference Nginx/Docker and Cloudflare Worker load-balancer templates live in `infra/load-balancer/` and `infra/edge-lb/`.

## Deployment & Cloud State

- **Firebase Spark Hosting (`https://briefready-unitycodes.web.app`):** Static export built via `NEXT_PUBLIC_API_BASE_URL=https://briefread-api.vercel.app npm run build:firebase && npx firebase-tools deploy --only hosting`. Zero API keys ship in `out/`.
- **Vercel API (`https://briefread-api.vercel.app`):** Hosts all server-only API routes (`src/app/api/**`) and dynamic routes with origin-locked CORS (`src/lib/http/cors.ts`).
- **Storage Status:** Core brief analysis, Demo Login sandbox, Decision Gate, AI Tools (12), Questionnaire, Change-Order, and guest workspaces run transiently in browser storage / runtime memory without requiring cloud databases. Supabase (`001`–`010`), MongoDB Atlas, Upstash Redis, and R2/S3/GCS storage adapters are ready when credentials are provisioned in server env vars.

## Privacy & Limits

- Drafts and Demo Tester sessions remain local/transient in your browser unless explicitly saved; BriefReady never auto-saves on sign-in or sends emails/messages automatically.
- Deterministic substring quote validation proves cited phrases exist verbatim in the original client request — it does **not** replace human review for semantic nuance or final sign-off.
