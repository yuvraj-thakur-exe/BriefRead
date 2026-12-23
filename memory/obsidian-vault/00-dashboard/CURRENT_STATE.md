# Current State

**Last updated:** 2026-12-23  
**Branch:** `docs/align-official-rubric-100pt` (base `main` @ `56f49ef`; previous pushed commit `f5e8138`)  
**GitHub:** `https://github.com/yuvraj-thakur-exe/BriefRead`  
**Live Firebase Spark URL:** `https://briefready-unitycodes.web.app` (project `BriefReady` / `briefready-6356c` on `yuvraj4thakur@gmail.com`; Google Auth enabled with public name `BriefReady` and all authorized domains saved)  
**Server API Backend:** `https://briefread-api.vercel.app` (Vercel Production `yuvraj-e948/briefread-api`)  
**Vercel Preview:** `https://briefread-kht2s68vi-yuvraj-e948.vercel.app` (Deployment Protection enabled; Preview env vars do not inherit Production-only `GEMINI_API_KEY`)  
**Status:** **Split Studio Structural Redesign (`a7`) + Complete UX Polish Live (`51` API routes, `26/26` Vitest suites / `146/146` tests, `31/31` live route×7-viewport E2E + `10/10` workflows, `0` failures)** — Redesigned `#studio` workspace hierarchy: locked `.split-studio` to `100dvh` with `Workspace / <Title>` breadcrumb, added collapsible & drag-resizable AI panel (`300–480px`), fixed double-boxed copper user bubble, auto-collapsed completed `<details class="chat-checklist">`, added `smartWordCase()` acronym preservation (`B2B`, `SaaS`), replaced 4 oversized KPI cards with compact 4-column `.sp-kpi-strip`, removed redundant 2nd edge-chip row from non-edit Pipeline and made all 5 stages clickable navigation buttons, and upgraded Requirements & Source Evidence with `Pending review`/`Approved`/`Rejected`/`Modified` pills, `Approve` + `Reject` + `Ask AI` buttons, compact `.sp-quote` bar, and clean completed states for Open Decisions/Questions. Verified visually (`a7-studio-obsidian-1440.png`, `a7-studio-atelier-1440.png`, `a7-studio-mobile-390.png`). Remaining external cloud setup: Resume MongoDB Atlas `Cluster0`, run `ALL_001_to_008_bundle.sql` in Supabase, add DB/Redis/storage creds in Vercel Production, and rotate chat-shared Gemini/OpenRouter keys.

## Implemented & Verified

- **Hybrid Auth + Database Architecture (Firebase Google Login + Supabase + MongoDB):**
  - `supabase/migrations/001_core.sql`, `002_transfer_ownership.sql`, & `003_firebase_auth_bridge.sql`: 5 RLS tables, `private.outbox_events`, `transfer_workspace_ownership` RPC, `accept_workspace_invites_for_user` RPC, and `profiles.firebase_uid` + `upsert_profile_for_firebase` bridge.
  - `src/lib/firebase-client.ts`, `src/lib/auth/firebase-admin.ts`, & `src/lib/auth/request-auth.ts`: Google Sign-In (`signInWithPopup` + `signInWithRedirect` fallback) + server `verifyIdToken(..., true)` (`checkRevoked = true`) alongside backward-compatible Supabase JWT auth.
- **Distributed Rate Limiting, API Key Rotation, Circuit Breakers & Load Balancing:**
  - `src/lib/rate-limit.ts` (`@upstash/ratelimit` + `@upstash/redis` with memory fallback), `src/lib/ai/key-rotator.ts` (`DECISION_API_KEYS`, `EXTRACTION_API_KEYS`, `PROMPT_GEN_API_KEYS`, `GEMINI_API_KEYS` fallback, LRU, backoff/quarantine, masked fingerprints), `src/lib/ai/circuit-breaker.ts`, `src/lib/http/guard.ts` (`X-Request-Id`, `512 KB` body cap, `429` headers), and `src/lib/logger.ts` (recursive secret/raw-text redactor).
  - `infra/load-balancer/*` (Nginx + Docker Compose + `healthcheck.sh`) & `infra/edge-lb/*` (Cloudflare Worker proxy).
- **3 Separated AI APIs & 11-Section IDE Blueprint Compiler:**
  - `POST /api/ai/decision`, `POST /api/extract` & `POST /api/change-order`, and `POST /api/ai/generate-prompt` (`src/lib/schemas/blueprint-prompt.ts` + `src/lib/ai/blueprint-service.ts`).
  - `src/components/AgentPromptView.tsx`: 11-section PRD/Architecture/Workflows/API/DB/LB/Frontend/Cloud/Security pack with 1-Click Copy, `MASTER_IDE_PROMPT.md`, and `fflate` multi-file `.zip` download.
- **Freelancer & Client UX Polish:**
  - Labelled `Analyze Request` CTA, visible inline attachment limits, `Session Drafts (Memory)` clarity, `BriefSummary` honest Quote Readiness explanation, Evidence Search/Filter bar, mobile responsive drawer/grids, and live `429` cooldown banner in `Workspace.tsx`.
- **Phase 6 Decision Gate + 30-Section LLM Prompt Generator (`ANALYZE → DECIDE → APPROVE → GENERATE → VALIDATE → EXPORT`):**
  - Dedicated routes `/briefs/[briefId]/decisions`, `/briefs/[briefId]/generate`, and `/briefs/[briefId]/prompt` with 5-step `WorkflowHeader`, conflict resolution, missing decision cards, unclear-term clarification, custom user-added requirements, explicit bulk approval (blocking items with unresolved linked decisions), prompt invalidation on decision change, 5 prompt generation modes, second-stage 10-check validator, version comparison, single-section regeneration, Markdown download, and print-to-PDF.
  - Persistent backend service (`src/services/decision-workflow.service.ts`), 4 REST APIs (`/api/briefs/[briefId]/{decisions,requirements,prompts,prompts/generate}`), Supabase migration `004_decision_workflow.sql`, and MongoDB schema/index specs for all 7 collections (`scripts/mongo/indexes.ts`).
- **BriefReady V2 — Universal Freelancer Project Intelligence Engine (`/freelancer`):**
  - Service Category Registry (`src/lib/domain/service-registry.ts`): 10 primary categories + dynamic runtime registration (`registerServiceCategory`), structured domain fields, weighted Quote Readiness 2.0 anti-inflation scoring, production workflow templates, and category-adapted prompt schemas.
  - Universal Engine (`src/lib/domain/universal-engine.ts`): multi-workstream classification + cross-workstream dependencies, verbatim deliverable extraction (`To be confirmed` when unstated), creative/software Scope Change-Order comparator (zero invented pricing), 9×4 draft-only client communication generator, and 9-class separated production prompt spec.
  - 5 API routes (`/api/universal/{analyze,change-order,communication,prompt,assets}`) + interactive dashboard (`src/components/universal/UniversalWorkspace.tsx`) linked from the main sidebar.
- **BriefReady V2.1 — Permanent Storage Adapters & Unified LLM Analysis:**
  - Storage layer (`src/lib/storage/{adapter.ts,media-validator.ts}`): pure Node `crypto` SigV4 R2/S3 & Firebase Storage GCS V4 signed URL adapters, magic-byte sniffing, SVG XSS / executable blocking, safe UUID object keys, configurable size limits.
  - Persistent asset & analysis service (`src/services/universal-persistence.service.ts`, `supabase/migrations/005_universal_v21.sql`, MongoDB `project_assets` & `universal_analyses` validators/indexes): `/api/universal/assets/{upload-intent,complete,[assetId],[assetId]/analyze}` with honest `analysis_status` (`uploaded`, `pending_analysis`, `analyzing`, `analyzed`, `failed`, `skipped`).
  - Unified LLM analysis pipeline (`src/lib/ai/universal-analysis-service.ts`): reuses `routeStructuredGeneration`, exact quote verification, clamps LLM away from `human_approved`, caches by `source_sha256`, invalidates on source edit, and clearly labels `heuristic_fallback` when LLM is unavailable.
- **Verification:** `npm run check` (`security:scan` `281` tracked files + `out/`, `eslint` `0` errors/warnings, `tsc` `0` errors, Vitest **21 test files, 122/122 passing**; `phase2` passed standalone `8/8` after 1 cold-worker flake), `npm run eval:corpus` (**12/12 PASS** → `docs/04-quality/EVAL_REPORT.md`), live Vercel deploy (`https://briefread-api.vercel.app`, `dpl_3su9y8zgq4imzEbBVFCVQmD4GnrX`), live Firebase deploy (`https://briefready-unitycodes.web.app`), and live headless Chrome E2E (`npm run test:e2e`: `0` errors, `0` overflow at `1440x900`/`390x844`, `0` emojis on `/`, `/cms`, `/freelancer`; CSP-RO, HSTS, `/cms` `noindex`/`no-store`, CORS `204`, `/api/cms/keys` `401` fail-closed verified). GitHub Actions CI passed on `a7dee53` (`51160823169`, `1m26s`).

## Deployment Notes

- **Firebase Spark Hosting (`https://briefready-unitycodes.web.app`):** Target configured in `.firebaserc` (`briefready-6356c` → `briefready-unitycodes`). Static export built via `npm run build:firebase` (`scripts/build-firebase-static.mjs`) with `NEXT_PUBLIC_API_BASE_URL=https://briefread-api.vercel.app`. Zero server API keys exist in `out/`.
- **Server-Side API (`https://briefread-api.vercel.app`):** Hosts all **40** rate-limited API route handlers (core AI/Decisions v2.0, Change-Order, Option A/B Plan, 3-Format Questionnaire, Blueprint Pack, Universal V2/V2.1, Decision Gate persistence, Auth/Workspaces, and Owner-Locked CMS Vault) with multi-origin allowlisted CORS (`src/lib/http/cors.ts`) and encrypted server env vars.
- **Security:** Rotate both the Gemini and OpenRouter API keys previously shared in chat before public demo/submission.

## Local continuation — 2026-12-23

- Integrated keyboard navigation in the command palette and browser-local recently viewed tracking for saved briefs.
- Local Chrome smoke checks passed for the home theme, palette, showcase, documentation and saved-brief controls. TypeScript and 146 tests passed. ESLint reported 37 warnings and no errors.
- Changes remain local. Next milestone is visual review of the redesigned screens at desktop and mobile sizes before release.

- Visual review completed for the desktop and mobile showcase and desktop documentation portal. Release remains pending.

## Voice input stabilization

- Replaced cumulative transcript appending with per-session transcript reconciliation.
- Added listening status, a stop control and automatic resume after browser-ended sessions.
- Improved chat composer sizing and message scroll retention.
- Browser simulation verified cumulative results and automatic resume. Physical microphone testing remains pending.
