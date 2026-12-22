# Submission Integrity — Disclosures & Team Contributions

**Covers:** Round 2 Requirements #5 & #7, Round 3 Requirement #6, General Rules #5–7, #14–16, and Submission Integrity.

> **Important:** Each team member must review, edit if needed, and verify their own contribution statement below before final submission (`Rules #14–16`: judges may ask any member to explain and demonstrate their part live).

---

## 1. Team Member Contributions (Team We Code Coders — 4 Members)

| Member | Role | Concrete Areas in Repository (Verify Individually Before Submission) |
|---|---|---|
| **Yuvraj Thakur** | Backend, API, Security & Deployment | Next.js App Router API handlers (`40/40` rate-limited), provider router & `GeminiProvider`/`OpenRouter`/`Groq` adapters, Decisions API v2.0 integration, key rotation + AES-256-GCM Key Vault CMS (`/cms`, `/api/cms/keys*`), Firebase/Supabase auth bridge, MongoDB schemas/indexes (`19/19`), idempotency service, Vercel + Firebase Hosting deployments, live E2E smoke script. |
| **Tanvi Neelam** | Frontend & UX Workspace | Core dual-pane intake/review workspace (`Workspace.tsx`, `SourceViewer.tsx`, `RequirementCard.tsx`, `DefinitionOfDoneList.tsx`, `ClientQuestionsList.tsx`, `AuditTrail.tsx`), `AnalyzingStudioView`, Decision Gate UI (`/briefs/[briefId]/*`), Universal Freelancer Studio UI (`/freelancer`), responsive mobile layouts. *(Tanvi: confirm/refine specific components owned.)* |
| **Tushar Pawar** | AI Validation, Prompts & Evidence Rules | Zero-assumption extraction prompt design, deterministic quote verifier logic (`quote-verifier.ts`, `normalize.ts`), local vague-term pre-checks (`precheck.ts`), DoD traceability rules, synthetic evaluation cases (`EVAL_REPORT.md`). *(Tushar: confirm/refine specific prompt/eval work owned.)* |
| **Devesh Dhamale** | Templates, QA & Documentation | Markdown/export templates (`export.ts`), sample client requests (`samples.ts`), test execution/QA checks, documentation & pitch deck assets (`docs/`, `README.md`, `source/`). *(Devesh: confirm/refine specific QA/docs owned.)* |

---

## 2. External APIs & AI Models Disclosed

- **Google Gemini API (`@google/genai`):**
  - `gemini-decision-2` — Decisions API gate (`noul`/`choice`/`score` intake signals, semantic entailment audit, prompt-boundary audit).
  - `gemini-3.5-flash-lite` (with runtime fallback chain: `gemini-flash-lite-latest`, `gemini-3-flash-preview`, `gemini-3.1-flash-lite`) — structured JSON brief extraction & analysis.
  - `gemini-3.8-flash` (configured default for heavier blueprint/prompt generation lane when enabled).
- **OpenRouter API** (optional fallback provider when `ALLOW_CLOUD_FALLBACK=true` or explicitly chosen).
- **Groq API** (optional adapter supported in code; unconfigured in current deployment).
- **DuckDuckGo HTML / Instant Answer** (optional zero-key public search for `/api/research`, sanitized & quarantined as untrusted external reference).

---

## 3. Cloud Infrastructure & Services Disclosed

- **Vercel** (`briefread-api.vercel.app`) — Serverless Next.js API & dynamic SSR hosting.
- **Firebase Spark Hosting & Firebase Auth** (`briefready-unitycodes.web.app`, project `briefready-6356c`) — Static UI hosting & Google Sign-In identity (public browser config only; server secrets never bundled).
- **Optional (Provisioned in Code / Pending Activation):** Supabase PostgreSQL (`ALL_001_to_008_bundle.sql` ready, RLS policies defined), MongoDB Atlas (`Cluster0` currently paused; `19` collection validators/indexes scripted), Upstash Redis (falls back to bounded in-memory limiter locally), Cloudflare R2 / AWS S3 / Firebase Storage signed-URL adapters.

---

## 4. Major Open-Source Libraries Used

- Framework & UI: `next` (`16.5.3`), `react` (`19.3.1`), `tailwindcss` (`4.3.5`), `lucide-react`
- Validation & State: `zod` (`4.6.7`), `zustand` (`5.1.0`)
- Auth & Data: `firebase`, `firebase-admin`, `jose`, `@supabase/supabase-js`, `mongodb`, `@upstash/redis`, `@upstash/ratelimit`
- Document Parsing & Export: `unpdf` (PDF), `mammoth` (DOCX), `fflate` (ZIP Blueprint pack)
- Tooling & Testing: `typescript` (`5.9`), `vitest` (`5.1.2`), `eslint` (`9`)

---

## 5. Templates, Datasets & AI Coding Assistance Disclosure

- **Reused / Pre-existing Assets:** No third-party commercial SaaS template was purchased or copied. Standard Next.js / Tailwind CSS scaffolding and Lucide vector icons were used under their MIT/ISC licences. All client requests in tests, samples, and `EVAL_REPORT.md` are **synthetic** (zero real private client data).
- **AI Coding & Research Assistance:** AI developer assistants (Google **Antigravity** and **Codex**) were used during development for backend/API architecture, refactoring, security auditing, documentation drafting, test generation, and the `/cms` dashboard UI, with Codex handling non-CMS frontend files. All changes are subject to team review, automated typecheck/lint/security scans (`npm run check`), unit/integration tests (`21/21` suites, `122/122` tests), deterministic evaluation (`12/12`), and live deployment verification.
- **External Research References:** Google Cloud Decisions API docs, Cenoa, SpecTempo, ScopeHelm, OpenSphere Labs / ScopeGuard, EasyScope, and Iterate AI Hackathon Judging Criteria (cited in `HACKATHON_GAP_ANALYSIS_AND_PLAN.md` and `DEMO_AND_HACKATHON.md`).
