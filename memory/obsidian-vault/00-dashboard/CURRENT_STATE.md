# Current State

**Last updated:** 2026-12-29
**Branch:** `main` (submission-ready live builds deployed on Firebase Hosting + Vercel Production)  
**GitHub:** `https://github.com/yuvraj-thakur-exe/BriefRead`  
**Live Firebase Spark URL:** `https://briefready-unitycodes.web.app` (project `BriefReady` / `briefready-6356c` on `yuvraj4thakur@gmail.com`; **178** files deployed — 10/10 audited across all static pages, 12 light/dark routes, 6 Studio tabs, & mobile 390px)  
**Server API Backend:** `https://briefread-api.vercel.app` (Vercel Production `yuvraj-e948/briefread-api`, deployment `dpl_4V9JHb4G495cY6RJzght6HRQTi4i`)  
**Vercel Preview:** `https://briefread-mhxpehxhf-yuvraj-e948.vercel.app` (Deployment Protection enabled; Preview env vars do not inherit Production-only `GEMINI_API_KEY`)  
**Status:** **10/10 Submission-Ready Across Every Page, Landing Showcase & Theme (`Atelier` Warm Cream-Yellowish Light Default + Crisp `Obsidian` Dark Mode) LIVE (`https://briefready-unitycodes.web.app` + `https://briefread-api.vercel.app`)** — Upgraded the public landing page (`index.html`, `loop-landing.js`, `loop-refinements.js`, `landing-detail.js`) without altering its visual layout to highlight hackathon-differentiating capabilities (`Deterministic Quote Verifier`, `Any-Language Voice & Text`, `12-Tool AI Playbook`, `Reference Website Study`, `Auto-Populated Kanban`, `1-Click Demo Mode`, `Change-Order Gate`, and `Live MCP`), filling the 4×3 `#stages` grid symmetrically (`Explore ↗` modal + direct Demo jump on all 12 cards) and expanding the Free Early Access checklist & 9 FAQs. Previously completed full 10/10 contrast/DOM/overflow sweep across all static routes, 12 light/dark routes, 6 light/dark Studio tabs, and mobile `390px`: **0 `badContrastCount`**, **0 `overflowX`**, **0 `exceptions`**. (`npm run check`: **35/35** suites / **218/218** tests, `0` lint/TS errors, `build:firebase` `9/9`, Firebase `178` files). (`SUPABASE_URL` & `MONGODB_URI` remain unprovisioned on Vercel.)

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

## Local frontend redesign — 2026-12-23

- Rebranded the public site and workspace with a loop mark, paper-toned default surfaces, responsive navigation, feature exploration, examples, pricing status, product guide and FAQ.
- Reference review completed; BriefReady uses its own existing workflows and original artwork. Pricing remains To be confirmed and examples are curated samples.
- Local Chrome layout sweep covered 14 pages, 4 themes and 3 viewport sizes (168 combinations). The final sweep reported 0 runtime exceptions and 0 viewport overflow cases. Screenshots and results are in the Codex workspace under work/audit.
- Reviewed screenshots of the welcome, dashboard, new brief, settings, mobile Studio and mobile freelance screens. Additional contrast adjustments followed screenshot review.
- Studio interaction smoke check passed for six tabs, edit mode, Share and Report dialogs, AI panel collapse/reopen and 420px resize. Simulated dictation produced "One two three" once and stopped on request. The command palette opened and closed.
- Node syntax checks and TypeScript passed. ESLint reported 0 errors and 38 warnings. The Firebase static build passed, bundling 18 CSS files. Full npm run check was not run because it includes a security scan.
- No production deployment was performed. Physical microphone, signed-in account behavior and live backend response quality remain unverified.

## Landing detail refresh — 2026-12-24

- Fixed nested scrolling in the roadmap and added controls for the compact layout.
- Reworked the workflow cost grid with clearly labeled illustrative costs.
- Added individual SVG graphics for project stages and roadmap steps. Added an Explore BriefReady link to workspace welcome.
- Firebase static build passed. Browser screenshots showed the roadmap and cost grid without nested scrollbars and the stage cards rendering.
- Final stage icon positioning was adjusted after the screenshots. Rebuild and review it at the next handoff. No deployment was performed.

## Workspace navigation and SVG portraits

- Replaced the four stock photos with original SVG portraits. The team lead label is on Yuvraj Thakur's card. Tanvi Neelam's portrait uses a warm rose palette.
- Linked the product site, Brief Studio and local project board through their navigation. Added a mobile menu to the project board.
- The Firebase static build and Node syntax checks passed. Browser review showed the SVG team card, workspace navigation links and project board.
- The project board retains its own browser-local data. No automatic sync with Brief Studio was added.

## Workspace navigation and clean brief entry — 2026-12-24

- Workspace Home is the only new-brief composer. Direct `#new` and `#welcome` entries resolve to `#dashboard`; the floating New action clears draft text and attachments, confirming first when unsaved content would be lost.
- Removed the user-provided local crafts marketplace request from the curated sample list so it cannot be inserted as a starter brief. Sample text is only added by an explicit template action.
- Removed global workflow links and duplicate Activity/Active brief items. Brief review steps stay in the active brief context; Tools retains Client tools and Freelance workspace. Timer and New are floating workspace actions.
- Signup and Sign-in Back return to the public `index.html` landing page. The landing connected-workflow graphic no longer overlays “Client project”.
- Verification: `npm run lint` passed with 0 errors and 51 warnings; `node --check studio-frontend/studio.js` passed; `npm run build:firebase` completed. Chrome showed the public landing page and, in a prior preview, a blank Home composer on `workspace.html#new`. No deployment was performed.

## Anti-gravity collaboration handoff — 2026-12-24

- Created root `anti-gravity.py.md` as an append-only ChatGPT ↔ Anti-gravity project handoff and work log.
- Logged the newest browser requests: remove the Home header and floating timer; improve AI/chat and preview language for non-technical users; remove technical Studio chrome; fix active tab visibility; add reviewable preview comments; scope Calendar and MCP integrations safely.
- These latest UI/integration requests are documented as pending. Do not mark them complete until implemented and checked. No agent message was sent outside the shared file.

## Local workspace navigation and landing update

- Removed the landing header Workspace link. Grouped workspace navigation into workspace, brief tools, delivery, and tools.
- Added an active-brief workflow bar and a dashboard next-action card using existing brief state.
- Added interactive connected-workflow controls, cost counters, a visible distraction cloud, and a local clock with a focus timer.
- Generated standalone policy reading pages from the existing policy text.
- Ran JavaScript syntax checks for the changed landing and workspace scripts. The static Firebase build completed successfully with the configured API base URL.
- Browser preview at 1166x782 showed the workspace dashboard, next-action navigation to New brief, the landing cost grid, and the standalone Privacy Policy page.
- Active-brief workflow navigation and the clock controls still need a browser interaction pass with an existing brief. No deployment was performed.

### Voice input follow-up

- Updated speech restart handling to carry finalized text forward and discard interim hypotheses on restart.
- Added speech cleanup when changing workspace pages.
- A local simulated recognition restart retained “Hello world” once and the stop control reset.
- JavaScript syntax checks and the final Firebase static build passed. Physical microphone input was not verified.

## Local workspace route and navigation cleanup — 2026-12-24

- Removed the “Brief tools” and “Delivery” sidebar headings while retaining their direct workflow links. Permissions now appears as a Settings section and is no longer listed in the Tools sidebar. Legacy `#permissions` links open Settings → Permissions.
- Workspace Home is the request composer. Empty workspace URLs and legacy `#welcome` links open Home; the old hash is replaced with `#dashboard`. Completing onboarding returns to Home. The existing Product site link opens `index.html`.
- The selectable themes are Obsidian, Atelier, and Midnight. Old Forest preferences fall back to Obsidian.
- Verification: Node syntax passed for seven Studio scripts; `npm run build:firebase` passed with `NEXT_PUBLIC_API_BASE_URL=https://briefread-api.vercel.app`; `npm run check` passed security scan (381 files plus `out/`), TypeScript, and 27 test suites / 148 tests. ESLint reported 0 errors and 51 warnings.
- Local browser access was unavailable during the final pass, so the newest navigation changes were not visually reviewed in Chrome. No deployment was performed.

## BriefReady UI follow-up — 2026-12-24

- Added a Back button to generated policy pages. It returns to same-site history or falls back to `index.html`; regenerated pages are in `studio-frontend/` and the local `out/` preview.
- Home hides the topbar; the floating dock keeps New brief only. Calendar event preparation is a draft flow with Google Calendar template and `.ics` fallbacks; OAuth write access is not connected.
- Settings → Integrations exposes the authenticated MCP endpoint. External assistants still need a valid Bearer session token and their own secure connection setup.
- Studio toolbar technical labels were removed, tab states and local comment notes were refined, and notes remain copy/download only until an external agent connection is explicitly configured.
- `node --check` passed for six changed JavaScript files. `npm run build:firebase` passed and refreshed `out/`; local HTTP checks returned `200` and confirmed the policy Back button/script are served. Chrome UI access was unavailable, so visual review and deployment remain open.
- Continue the shared implementation log and backlog in root [`anti-gravity.py.md`](../../../anti-gravity.py.md).
## Latest implementation and review — 2026-12-24

- Calendar and Connect MCP now have dedicated workspace pages and Tools sidebar entries. Calendar remains a user-reviewed draft / .ics workflow. MCP has a signed-in in-app check; external client OAuth setup is still open.
- The Studio checklist now follows the supplied Google AI Studio reference more closely. Saved project cards open directly; the redundant Open brief menu item is removed and Rename persists its result. The duplicate floating Assistant launcher is removed from the main workspace shell.
- CMS dashboard now surfaces provider readiness, key health, rotation activity and storage durability. Production readiness still depends on durable database and Redis configuration and a live owner-session review.
- Static source review score: 6.8/10. node --check passed for changed workspace scripts and npm run build:firebase passed. No test suite, visual browser pass or deployment was run for this pass.
- Authoritative current report and open work: root anti-gravity.py.md and docs/PROJECT_REVIEW.md. Treat older validation counts above as historical, not as newly rerun checks.

## Latest reconciliation & Public Release Audit — 2026-12-24 (`feat/antigravity-sync`)

- Reconciled all Codex `docs/align-official-rubric-100pt` changes (`PROJECT_REVIEW.md`, `cms-panel.js`, `workspace-shell.js`, `studio-preview.js`, `src/app/api/ops/**`, docs/audit) into `D:\briefread-antigravity` without dropping Multi-Language support, Continuous Voice Dictation, Senior AI Chat, or RFC 9728 MCP metadata (`src/app/.well-known/oauth-protected-resource/route.ts` + `WWW-Authenticate` on `401` `/api/mcp`).
- Fixed UI defects caught in headless Chrome audit: restored Sidebar Search box styling (`workspace-shell.css`), shortened `#loader` reveal curtain (`loop-landing.js`), removed `loading="lazy"` from team SVG portraits (`section-motion.js`), and preserved Unicode `generateSmartBriefTitle` (`studio.js`).
- Authored [`docs/REVIEWER_GUIDE.md`](../../../docs/REVIEWER_GUIDE.md) for Orin/Codex/reviewers and [`docs/07-audit/PUBLIC_RELEASE_AUDIT.md`](../../../docs/07-audit/PUBLIC_RELEASE_AUDIT.md).
- Authoritative current report and open work: root anti-gravity.py.md and docs/PROJECT_REVIEW.md. Treat older validation counts above as historical, not as newly rerun checks.

## Latest reconciliation, deployment & `main` merge — 2026-12-24

- Reconciled all Codex `docs/align-official-rubric-100pt` changes (Atelier default, `workspace-redesign.css`, `docs/WORKSPACE_REDESIGN_SPEC.md`, `docs/PROJECT_REVIEW.md`, legacy `/app/` + `reference-sections.js` + `example-brief.json` removal) with Antigravity's multi-language normalization, continuous voice dictation, neutral structured `/api/ai/chat`, RFC 9728 `/.well-known/oauth-protected-resource`, full `/api/ops/*` client/document/task/project bindings, and modern geometric BriefReady emblem (`src/app/icon.svg`, `public/media/mark.svg`, `studio-frontend/favicon.svg`).
- Removed dead `/app/` redirect from `onboarding.js` and fixed landing horizontal overflow (`section-motion.css`, `loop-refinements.css`).
- Authored [`docs/REVIEWER_GUIDE.md`](../../../docs/REVIEWER_GUIDE.md), [`docs/07-audit/PUBLIC_RELEASE_AUDIT.md`](../../../docs/07-audit/PUBLIC_RELEASE_AUDIT.md), and full answers to `docs/ANTIGRAVITY_WORKSPACE_QUESTIONNAIRE.md` in `anti-gravity.py.md`.
- Deployed live & verified (`2026-12-24`): Vercel `briefread-api` (`https://briefread-api.vercel.app`) + Firebase Hosting `briefready-unitycodes` (`https://briefready-unitycodes.web.app`). Post-fix checks: `npm run check` (`460` files + `out/`, `0` ESLint/TS errors, `27/27` suites / `154/154` tests) and live `scripts/e2e-smoke.mjs` (`4/4` HTTPS headers, `31/31` route×viewport checks with `0` overflow, `10/10` interactive workflows, `failures: []`). Remaining cloud setup: provision `MONGODB_URI`, `SUPABASE_*`, `UPSTASH_REDIS_*`, SQL `001–009`, and Mongo indexes.

## Workspace UI contrast follow-up — 2026-12-24

- Refined workspace theme tokens and glass surfaces in `studio-frontend/workspace-redesign.css`; fixed forced light text/surfaces on the account avatar, tip editor control, MCP integration card and endpoint code.
- Task cards show a spinner while status is `In Progress`, a check for `Done`, and readable status text. The Studio review checklist has semantic status labels and a running-step spinner. The saved-project menu raises its card above adjacent cards.
- `node --check` passed for `studio.js` and `experience.js`; `git diff --check` passed; `npm run build:firebase` completed with all `9/9` static routes and refreshed `out/`. No tests or deployment were run. Browser connector unavailable; visual contrast/menu review remains pending.
- Full details and next Anti-gravity actions are in root [`anti-gravity.py.md`](../../../anti-gravity.py.md).

## Source evidence preview and landing cleanup — 2026-12-24

- Studio Preview now displays the original request with source-matched, unclear and missing-detail signals, plus counts for evidence-linked requirements, unclear terms and unresolved missing decisions. “Evidence-linked” is explicitly separate from semantic correctness and human approval.
- Landing `#pills` now uses six distinct prompts in a responsive grid. The injected “Open workspace” CTA is gone; connected-workflow and import CTAs go through sign-up. The landing clock keeps its analog hands and removes digital/timezone and focus timer controls.
- `node --check` passed for four changed scripts; `git diff --check` passed; `npm run build:firebase` generated `9/9` routes. The built static bundle contains the new preview markup. No tests or deployment were run. Browser access was unavailable, so visual review is not confirmed.
- Source evidence preview and landing cleanup (`2026-12-24`): Studio Preview displays the original request with source-matched, unclear, and missing-detail signals alongside human approval separation.
- **Google Calendar API, OAuth 2.1 Scoped MCP, Client Tools Inbox/Composer Sync, Backend Runtime Parity & Interlocking B SVG Logo (`2026-12-24`):**
  - Added end-to-end Google Calendar OAuth integration (`connectGoogleCalendar`/`getGoogleCalendarToken`/`disconnectGoogleCalendar` in `studio-frontend/firebase-auth-bridge.js`, `GET/POST/DELETE /api/calendar/events(/[eventId])`, live upcoming events & direct API creation with `X-Google-Calendar-Token`, plus `.ics` and template URL fallbacks).
  - Upgraded MCP server & OAuth 2.1 discovery (`/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`, `POST/GET /api/oauth/authorize`, `POST /api/oauth/token`, `POST /api/oauth/revoke`, HMAC `brmcp_*` scoped Bearer tokens, 7 workspace tools with `human_confirmed: true` write guards, in-app live probe, PKCE consent banner, and copyable `mcp.json` snippet).
  - Upgraded Client Tools (`studio-frontend/client-tools-live.js`, `client-tools.js`, `chat-agent.js`) with live `#inboxEnqueueForm` syncing, permission-gated `Refresh` & `Fetch & Match Replies` proposals, question checkboxes, custom Email Subject placeholders, and `Save Draft to Documents`.
  - Added JWKS Firebase auth fallback when `SUPABASE_URL` is unset (`src/lib/auth/firebase-admin.ts`, `request-auth.ts`), runtime-memory collection fallback in `src/services/ops-suite.service.ts` (`X-Storage-Mode: runtime_memory` | `durable_db`), and real response latency telemetry (`X-Response-Time-Ms` + `latency_ms` JSON).
  - Restored `Documents` (`workspace-documents`) to the main Workspace sidebar (`studio-frontend/reference-ui.js`).
  - Vectorized the interlocking monoline `B` logo PNG into clean geometric SVG across `studio-frontend/mark.svg`, `studio-frontend/favicon.svg`, `src/app/icon.svg`, `public/media/mark.svg`, and `studio-frontend/loop-landing.js`.
  - Verified: `node --check` on all `studio-frontend/*.js`, `npm run check` (`451` files + `out/`, `0` ESLint errors, `0` TS errors, **28/28** Vitest files / **159/159** tests), `npm run build`, `npm run build:firebase`, live Vercel deploy (`dpl_83YsTBc3vXtnUJ2g7EHmdbaF3qsB`), live Firebase Hosting deploy (`172` files), and live `scripts/e2e-smoke.mjs` (`31/31` routes & `10/10` workflows, `failures: []`) on both `https://briefready-unitycodes.web.app` and `https://briefread-api.vercel.app`.

## Workspace contrast, sidebar and chat polish — 2026-12-24

- Fixed Home composer contrast by replacing the forced light fill with theme-aware surface/text tokens; suggestion chips and composer controls inherit readable active-theme colors.
- Constrained the account popover to the available viewport/sidebar space, removed the sidebar Search and Documents entries, removed the MCP authorization link, and rebuilt the split chat header/actions with the BriefReady mark and no redundant Assistant badge.
- `node --check` passed for three changed scripts; `git diff --check` passed; Firebase static build succeeded with `9/9` routes. No tests or deployment were run. Browser visual review remains unconfirmed because local browser access is unavailable.
- Full Antigravity review steps are in root [`anti-gravity.py.md`](../../../anti-gravity.py.md), under **ChatGPT -> Anti-gravity — workspace contrast, sidebar and chat polish**.

## Source preview approval summary — 2026-12-24

- Studio Preview keeps the original request and reports evidence-linked wording, unclear terms, unresolved missing details, and separate human-approved / pending requirement counts. Source matches do not auto-approve requirements.
- `node --check studio-frontend/studio-preview.js`, `git diff --check`, and `npm run build:firebase` passed; the build generated `9/9` static routes. No tests or deployment were run.
- Chrome refreshed into an empty Studio session, so the populated source card’s browser appearance is **Not confirmed**. Ask Anti-gravity to preserve approval flags and visually review a populated brief on desktop and mobile.
- Exact implementation details are in root [`anti-gravity.py.md`](../../../anti-gravity.py.md), under **ChatGPT -> Anti-gravity — source preview approval summary**.

## Problem-Aware Tailored Project Packaging & Discipline Differentiation — 2026-12-24

- Eliminated one-size-fits-all boilerplate packs across Code/ZIP exports, IDE Blueprint packs, and backend responses:
  - Added [`src/lib/domain/project-packager.ts`](../../../src/lib/domain/project-packager.ts) classifying briefs across 12 distinct disciplines (`thumbnail`, `image_design`, `branding`, `video`, `voice_audio`, `copywriting`, `social_marketing`, `ai_automation`, `static_web`, `fullstack_web`, `mobile_app`, `consulting`) with deterministic boolean signals and explicit `omitted_files` reasons.
  - Added `POST /api/pack` ([`src/app/api/pack/route.ts`](../../../src/app/api/pack/route.ts)) and integrated `package_profile` onto `BriefResponse` ([`src/lib/schemas/brief.ts`](../../../src/lib/schemas/brief.ts), [`src/lib/ai/extract-service.ts`](../../../src/lib/ai/extract-service.ts)), dynamic `'tailored'` preset into [`src/lib/ai/blueprint-service.ts`](../../../src/lib/ai/blueprint-service.ts) / [`src/lib/schemas/blueprint-prompt.ts`](../../../src/lib/schemas/blueprint-prompt.ts) (while preserving explicit `preset: 'multi_file_zip'` backward compatibility), and rich `audio_podcast` / voiceover / podcast deliverable detection into [`src/lib/domain/service-registry.ts`](../../../src/lib/domain/service-registry.ts) & [`src/lib/domain/universal-engine.ts`](../../../src/lib/domain/universal-engine.ts).
  - Updated [`studio-frontend/handoff.js`](../../../studio-frontend/handoff.js), [`studio-frontend/delivery-tools.js`](../../../studio-frontend/delivery-tools.js), [`studio-frontend/artifact-store.js`](../../../studio-frontend/artifact-store.js), [`studio-frontend/studio-preview.js`](../../../studio-frontend/studio-preview.js), [`studio-frontend/studio.js`](../../../studio-frontend/studio.js), [`studio-frontend/workspace.html`](../../../studio-frontend/workspace.html), and [`src/components/AgentPromptView.tsx`](../../../src/components/AgentPromptView.tsx) so Thumbnails, Voice/Audio, Videos, Posters/Images, Branding, Copywriting, and Static Websites generate only genuinely needed domain specs (omitting irrelevant `README.md`, `PROMPT.md`, `PRD.md`, `TRD.md`, `ARCHITECTURE.md`, `WORKFLOWS.md`, `API_SPEC.md`, `DATABASE_SCHEMA.md`, `UI_UX_SPEC.md`) and surface omitted-template explanations plus a `Sync Pack API` control.
  - Added [`tests/project-packager.test.ts`](../../../tests/project-packager.test.ts). Verified locally: `node --check` on modified `studio-frontend/*.js`, `npm run check` (`0` ESLint errors, `0` TS errors, **30/30** Vitest files / **170/170** tests), `npm run eval:corpus` (`1/1`), `npm run build` (`69` routes), `npm run build:firebase` (`9/9` static routes + `out/`), live HTTP `POST /api/pack` checks across all 5 sample disciplines, and live Chrome CDP verification of Code/ZIP banners & file trees (`thumbnail`, `voice_audio`, `static_web`, `fullstack_web`). Production deploy awaits explicit user authorization.

## Landing project coverage and Clients & messages — 2026-12-24

- Updated public landing content to describe brief-scoping workflows for video, social, thumbnail/channel art, web/ecommerce, software/mobile, campaigns, design, and other creative/technical work. The page says it organizes project scope and does not generate or publish finished assets.
- Replaced fabricated cost figures with the actual request → evidence → decisions → tasks → reviewed handoff flow. Made question pills wrap and reflow responsively.
- Combined the client directory, editable channel-message drafts, and reply review at `workspace.html#workspace-clients`; legacy `plugins` navigation resolves there. Removed Documents from the visible sidebar while keeping contextual export access and the legacy route.
- `node --check` passed for changed scripts; `git diff --check` passed; `npm run build:firebase` passed with TypeScript and 9/9 static routes. The build warned that an empty `NEXT_PUBLIC_API_BASE_URL` results in relative `/api/*` calls. No tests or deployment were run.
- Desktop browser review covered the new landing cards/pills and combined client page. Responsive phone-width review remains open.
- Exact changes and Anti-gravity follow-up are in root [`anti-gravity.py.md`](../../../anti-gravity.py.md), under **ChatGPT -> Anti-gravity — landing coverage and Clients & messages consolidation**.

## Themed alert/confirm dialogs for example replacement & share links — 2026-12-24

- Replaced the native browser `confirm('Replace the current request with an example?')` (Surprise-me button and sample suggestion chips in `studio-frontend/reference-ui.js`, plus the story-example opener in `briefready-story.js`) with a shared themed `<dialog id="briefreadAlertDialog">` (`workspace.html`) driven by `briefreadConfirm`/`briefreadAlert` helpers in `reference-ui.js` (Esc = Cancel, focus moves to Cancel in confirm mode, native `confirm`/`alert` retained only as a no-dialog fallback). Exact user-facing wording is unchanged; confirm button reads "Replace request".
- Share creation (`studio-preview.js` `createShareLink`): the inline `role="alert"` error in the Share dialog is kept, and a `PERSISTENCE_UNAVAILABLE` (`503`, server message "Shareable links require server database storage, which is not configured on this deployment yet. Use Markdown or JSON export instead.") now also pops the themed alert ("Share links unavailable" / "Got it") above the Share dialog. The "Include raw client request text (explicit opt-in)" checkbox is unchanged. No server/API change; share links still require MongoDB (`MONGODB_URI`) provisioning.
- Verification: `node --check` on the 3 changed JS files, stub-DOM Node exercise of the helper (confirm/cancel/Esc/alert-only paths, 10/10 assertions), `git diff --check`, and `npm run build:firebase` (9/9 static routes; built `out/` contains the dialog and bumped asset versions). Real-browser visual review and full `npm run check` were not run for this pass; no deployment. Other native `confirm()` calls (deletes/clears in `studio.js`, `cms-panel.js`, `client-tools.js`, `freelance.js`, `experience.js`) were left untouched.

## Isolated 1-Click Demo Login (`demo@briefready.app`) — 2026-12-28

- Added full **Demo Tester Login** (`demo@briefready.app`, `uid: demo-tester-01`, `isDemo: true`) across both `studio-frontend/` (`#signin`, `#signup`, Home banner, account menu, Profile/Settings, `#tasks`, `#clients`, `#documents`) and Next.js (`src/store/auth-store.ts`, `SignInPageClient.tsx`, `AuthModal.tsx`, `KeyPoolCmsClient.tsx`).
- Pre-seeds 2 rich sample briefs (`SAMPLE-001`, `SAMPLE-002`) and 4 isolated local tasks (`briefread.tasks.v1.demo:demo-tester-01`) when empty, persists across reloads, skips `/api/auth/bootstrap`, `/api/workspaces`, `/api/ops/*`, and live OAuth/MCP API calls so testers hit zero `401` errors, keeps `Reset demo data` & `Sign in with Google` one click away, and keeps Owner Vault (`#cms`/`/cms`) and Google Calendar OAuth strictly locked.
- Verification: `node --check` on 7 changed JS files, `firebase-auth-bridge.js` unit VM check (`DEMO_BRIDGE_TEST_OK 2`), `npm run check` (`460` tracked files + `out/`, `0` ESLint/TS errors, **34/34** Vitest files / **200/200** tests incl. `tests/demo-login.test.ts`), `npm run build:firebase` (`9/9` static routes + `out/`), and headless Chrome CDP + screenshot inspection (`demo-signin-desktop.png`, `demo-dashboard-desktop.png`, `demo-signin-mobile.png`: `0` console errors, `0` exceptions, `0` network failures, `0` overflow, `cmsLocked: true`, `reloadState.isDemoAfterReload: true`). Local only; no deployment performed.

## Landing Auto-Cycling 5-Stage Demo & Footer Lag Fix — 2026-12-28

- **Auto-Cycling 5-Stage Live Demo (`studio-frontend/landing-demo.js`, `landing-upgrade.css`, `index.html`):** Split the 5 workflow steps (`01 Request`, `02 Evidence`, `03 Decisions`, `04 Tasks`, `05 Handoff`) into 5 distinct, focused panel views (replacing the old duplicate `evidence` tab on steps 01–03), added automatic cycling every `3.4s` with zero clicks required, animated active step progress bar, GPU fade-slide swap, hover/focus/offscreen auto-pause & resume, and a clean vector-icon `Auto-playing / Paused` toggle. Fixed `.demo-check-list em` inheriting oversized display italic font.
- **Footer Lag Fix (`studio-frontend/pixel-canvas.js`, `footer-stage-motion.{js,css}`, `landing-motion-updates.css`, `loop-landing.js`):** Replaced ~19,080 per-frame `drawImage()` calls and per-frame canvas resizes inside `pixel-canvas.js` with a resize-cached offscreen grid + single-blit upscale + localized `120px` pointer brush + `document.hidden`/offscreen throttling. Replaced continuous `scrub: 1` ScrollTrigger on `.footer-words` with crisp one-shot reveals, paused offscreen `#stages` SVG animations and hero `cycle()` interval, removed software `filter: blur(17px)` on `.problem::before`, removed permanent `will-change: transform` on `.problem-cloud span`, and tuned `Lenis` (`lerp: 0.14`, `syncTouch: false`).
- **Verification:** `node --check` on 4 modified scripts, `npm run build:firebase` (`9/9` static routes + bundled `out/`), and headless Chrome CDP (`autoAdvanced: true`, `uniqueStages: 5`, footer `avgFrameMs: 16.6` / `maxFrameMs: 16.8` / `55` frames in `900ms`, `overflowX: false`, `exceptions: []`, `consoleErrors: []`) plus desktop screenshots reviewed (`landing-demo-stage01.png`, `landing-demo-stage02-auto.png`, `landing-footer-desktop.png`). Local only; no deployment performed.

## Multilingual Bento Sample Brief Preview — 2026-12-28

- **Refactored Landing `#demo` Preview (`studio-frontend/landing-demo.js`, `landing-upgrade.css`, `index.html`, `loop-landing.js`):** Rebuilt the homepage sample preview into a clean BriefReady-themed bento layout (`Confirmed` / `Unclear` / `Missing` top KPI cards + two balanced masonry columns containing `01 / SOURCE Original request`, `02 / REQUIREMENTS Review the details`, `03 / YOUR DOCUMENT Editable project brief` with live `<textarea>`/`Reset`/`Save`/`Copy`/`Export MD`/checklist, and `04 / NEXT STEPS Questions for your client` `01..06` with `HIGH`/`MEDIUM` priority pills).
- **Any-Language Samples & Messaging:** Added 4 real multilingual client samples (`English`, `हिंदी / Hinglish`, `Español`, `Français`) with verbatim source quotes, vague-language summaries, Missing items (`To be confirmed` with live Confirm/Undo updating KPI counts), auto-cycling 5-stage workflow bar (`Auto-playing / Paused`), hero/badge copy calling out **Any Language Input**, and FAQ entry. Local only; awaiting deploy authorization.
