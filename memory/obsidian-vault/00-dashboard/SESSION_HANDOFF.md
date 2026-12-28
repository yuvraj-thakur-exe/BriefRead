# Session Handoff & Teammate Onboarding

## Live Links & Repository

- **GitHub Repository:** `https://github.com/yuvraj-thakur-exe/BriefRead` (active PR #1 branch `docs/align-official-rubric-100pt` → `main` @ `56f49ef`)
- **Live Firebase Spark Hosting URL:** `https://briefready-unitycodes.web.app` (project `BriefReady` / `briefready-6356c`)
- **Server-Side API Backend (Vercel):** `https://briefread-api.vercel.app`
- **Official Hackathon Submission Pack (`docs/04-quality/`):** `DEMO_AND_HACKATHON.md` (official Problem Statement + 100-pt Round 1/2/3 rubric map), `THREE_IMPROVEMENTS.md`, `PLANNED_VS_BUILT.md`, `EVAL_REPORT.md`, `DISCLOSURE_AND_CONTRIBUTIONS.md`, `ACCESSIBILITY_AND_RESPONSIBLE_DESIGN.md`, `USER_TESTING_LOG.md`.

## Teammate Quickstart (New Contributor Setup)

1. Clone `https://github.com/yuvraj-thakur-exe/BriefRead.git` and install packages:
   ```bash
   npm install
   cp .env.example .env.local
   ```
2. Read these vault files first before making changes:
   - `memory/obsidian-vault/00-dashboard/PROJECT_MEMORY.md`
   - `memory/obsidian-vault/00-dashboard/CURRENT_STATE.md`
   - `memory/obsidian-vault/01-decisions/DECISION_LOG.md`
   - `memory/obsidian-vault/02-architecture/ARCHITECTURE_NOTES.md`
3. Run the verification suite locally before and after edits:
   ```bash
   npm run check      # security:scan + lint + typecheck + test (33 suites, 186 tests)
   npm run eval:corpus # 12-case deterministic evaluation harness (docs/04-quality/EVAL_REPORT.md)
   npm run test:e2e   # headless Chrome E2E & security-header smoke check
   npm run build
   npm run build:firebase
   ```
4. Follow team conventions:
   - Never commit `.env.local`, service-account JSONs, or real client messages.
   - Keep `out/` static builds clean of server secrets (`npm run build:firebase`).
   - Update `CURRENT_STATE.md`, `DECISION_LOG.md`, `TEST_AND_RISK_LOG.md`, and `SESSION_HANDOFF.md` whenever completing a milestone.

## Architecture Summary

- Static UI exported cleanly from Next.js (`npm run build:firebase` -> `out/`) and hosted free on **Firebase Spark Hosting** (`briefready-6356c` project, target site `briefready-unitycodes`).
- Server-side API routes run on **Vercel** (`yuvraj-e948/briefread-api`) with encrypted server env vars, pure-ESM Firebase token verification (`jose` + Identity Toolkit REST), origin-locked CORS (`src/lib/http/cors.ts`), role-isolated Gemini key pools with automatic model fallback (`gemini-3.5-flash-lite` -> `gemini-flash-lite-latest` -> `gemini-3-flash-preview` -> `gemini-3.1-flash-lite`), Supabase Auth/RBAC (`supabase/migrations/001_core.sql` -> `002_transfer_ownership.sql` -> `003_firebase_auth_bridge.sql`), and MongoDB persistence (`scripts/mongo/indexes.ts`, `src/services/persistence.service.ts`). Zero secrets exist in `out/` or git history.

## Next Recommended Action (Cloud Auth + DB Activation)

1. Sign in to the installed `mongodb-atlas` and `supabase` plugins to run SQL `001`–`008` and `npx tsx scripts/mongo/indexes.ts`, then add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `MONGODB_URI`, optional `UPSTASH_REDIS_REST_*`, and storage credentials (`R2_*`/`S3_*`/`FIREBASE_STORAGE_BUCKET`) to Vercel Production + `.env.local` (note: `API_KEY_VAULT_SECRET`, `CMS_OWNER_EMAIL`, `NEXT_PUBLIC_CMS_OWNER_EMAIL`, `DECISION_ALLOW_MULTIMODAL`, and `MONGODB_DB_NAME` are already configured and deployed live on Vercel + mirrored in `.env.local`).
2. Rotate the previously chat-shared Gemini and OpenRouter keys in Google AI Studio / OpenRouter, then load your 3 Decision + 5 LLM keys directly in `https://briefready-unitycodes.web.app/cms` (authenticated as `yuvrajlaptop2008@gmail.com`).
3. After DB/Redis env vars are added, run one `vercel --prod --yes` redeploy, test `GET https://briefread-api.vercel.app/api/health?deep=1`, and re-run `npm run test:e2e`.

## Latest Milestone (2026-12-23 — Split Studio Polish & Auto-Detected Owner Vault)

- Replaced static 4-step waiting screen with the dark charcoal 3-card interactive Tips Carousel (`studio-frontend/experience.js`, `polish-v2.css`), plus word-by-word streaming replies, real elapsed timing metadata (`Smart Router · <Tier> · Ran for Xs`), thumbs-up/down SVG feedback, and prompt-aware dynamic checklists.
- Removed public `"API Keys CMS"` nav/command/subnav labels; owner (`yuvrajlaptop2008@gmail.com`) is silently auto-detected after Google Sign-In to reveal a subtle `Vault` shield button (`#cms` / `/cms`).
- Added SHA-256 CSS bundle cache-busting (`scripts/build-firebase-static.mjs`), `max-age=0, must-revalidate` on `/` and `/index.html` (`firebase.json`), cache-busted preview iframe (`?preview=1&v=3#new`), `.split-wait[hidden] { display: none !important; }`, and `resize: none` on `#splitInput`.
- Verified live: `npm run test:e2e` (`18/18` pass, `failures: []`, `0` emoji/CMS leaks on `/#studio`) + live Chrome visual QA (`0` console errors/CSP issues, `55/55` network `200`/`204`/`206`, single-pane Brief overview iframe working).

## Latest Milestone (2026-12-23 — Clean Sidebar + Native Zero-Iframe Split Studio + Instant Blueprint)

- Removed global sidebar `REVIEW` group; added single `Active brief` pill + contextual `.brief-subnav` tab bar with live counts, 5-stage Review Flow strip on `Overview`, Evidence filter pills (`All / Approved / Pending`), and brief-derived query chips on `Web research`.
- Replaced nested `<iframe>` with native `studio-frontend/studio-preview.js`: 6 tabs (`Preview` + editable 5-stage Flowchart, `Prompt`, `Questionnaire`, `AI README`, `Code / ZIP` instant 21-file code viewer, inline `Plugins`), functional `Edit`/`Preview` sync that notifies the AI chat on changes, `Share` & `Report` dialogs, `Remix` removed, `← Back` returns to prior page (`#new`).
- Added instant local-first 17-file `buildInstantBlueprint()` (removed `"Connecting to live backend…"`), plus gated `/api/auth/bootstrap` to silence the unprovisioned `503`. Verified live: `18/18` E2E pass, `0` iframes, `0` JS errors, `32/32` requests `200`/`204`.

## Latest Milestone (2026-12-23 — Unified Theme Reset, `100dvh` Scroll Lock & Full-Page Redesign)

- Added `studio-frontend/theme-reset.css` as the single authoritative Obsidian design system locking `html`/`body`/`.app`/`.sidebar`/`.main`/`#experienceRoot`/`.split-studio` to `100dvh` with internal pane scrolling (zero outer viewport drift).
- Removed `Delivery tools` accordion from global sidebar and topbar `Start` link; stripped all DB/env/endpoint developer copy (`Supabase: pending`, `MongoDB: pending`, `/api/universal/analyze`, raw `API origin` URL, `Current display`) from user-facing pages (`freelance.js`, `studio.js`, `persistence-client.js`, `client-tools.js`, `delivery-tools.js`, `onboarding.js`, `policies.js`).
- Redesigned Freelance toolkit (2-col with 4 output tabs), Settings (grouped cards + owner-only diagnostics), Sign-In/Account, and Split Studio; verified visually (`7/7` screenshots, `scrollY=0`) and via strict `npm run test:e2e` (`18/18` pass, `failures: []`, `outerVerticalOverflow: false`, `hasDevNoise: false`).

## Latest Milestone (2026-12-23 — 14-Phase Complete Product Repair)

- Added centralized `studio-frontend/artifact-store.js`, `src/lib/schemas/share-report.ts`, `src/lib/domain/zip-manifest.ts`, `POST/GET/DELETE /api/share`, `POST /api/reports`, `POST /api/ai/sync-edit`, and `tests/phase14-repair.test.ts` (`51` API routes, `25/25` Vitest suites / `142/142` tests).
- Upgraded Split Studio with persistent `sessionStorage` back-navigation, complete `Remix` removal (React + `studio-frontend/`), full typed Preview editor (links, assets/alt, buttons, scope table, flowchart nodes & edges, layout, undo/redo), AI diff approval modal, all-question Questionnaire copy, safe rendered Markdown AI README, expandable nested folder tree + syntax highlighting + secret-stripped POSIX ZIP, per-plugin Edit/Preview tabs + version history, and honest AI chat HTTP error badges + Retry.
- Published all 5 audit docs in `docs/07-audit/` and deployed live (`dpl_DKCMzUTXoBeJp1YBZNzUmerAjqSu` → `https://briefread-api.vercel.app`, `122` files → `https://briefready-unitycodes.web.app`). Verified `npm run test:e2e`: `4/4` headers, `19/19` route×5-viewport checks, `7/7` interactive workflows, `failures: []`.

## Latest Milestone (2026-12-23 — Atelier Editorial Redesign & 4-Theme Design System)

- Added `docs/design/` (`6` specs), `src/design-system/{tokens,themes,typography,motion}.ts`, `src/components/ui/{ThemeProvider,Primitives}.tsx` (`20` primitives), `studio-frontend/atelier-themes.css`, `studio-frontend/atelier-motion.js`, and `tests/design-system.test.ts` (WCAG AA contrast checks across all 4 themes: `atelier` default, `obsidian`, `midnight`, `forest`).
- Redesigned Welcome (alternating editorial spreads), split Sign-In (`Google / Email / Magic link`), mandatory 3-step + Ready first-time Onboarding (`#onboarding`), personalized Dashboard (`#dashboard`), tabbed Settings (`#settings`), Freelance discipline pills, and full 4-theme Split Studio (`DM Serif Display` + `Inter` + `JetBrains Mono`).
- Deployed live to `https://briefready-unitycodes.web.app` (`127` files, `17` CSS bundled into `out/studio-bundle.min.css`); verified `npm run check` (`26/26` Vitest / `146/146` tests), live `npm run test:e2e` (`31/31` route×7-viewport checks, `8/8` workflows including `four_theme_switching_persisted`, `failures: []`), and before/after visual screenshot QA (`a2` contrast fixes verified).

## Latest Milestone (2026-12-23 — Google-Only Consent Sign-In, Hover Contrast Lock, Gallery/Docs/Video Polish)

- Polished BriefReady Atelier palette (`#F6F3EC` linen, `#1E4D3E` emerald pine, `#967642` antique brass) and locked every `:hover` button state against legacy dark CSS regressions across all 4 themes.
- Rebuilt `#signin` to **Google-only** login gated behind an **unchecked** Privacy Policy & Terms checkbox (`briefread.legal.consent.v1`), removed Activity page/icon & Search magnifying glass/`Ctrl+K` modal, fixed `commandDialog` null `popstate` error.
- Upgraded Sample Gallery (`8` templates + discipline filters + Studio Preview), My Briefs (filter/type/sort/rename/duplicate/JSON export/delete), Dashboard (progress bar + discipline counts + quick templates), Settings (`Terms & Conditions` tab), Help & Guide, Policies (`6` docs + consent status/withdraw), Permissions (Clear Local Data + invariants), Client Plugins (4 quick snippets), and added Landing MP4 video tour (`Overview` / `Workflow`) + animated 4-stage demo.
- Deployed live to `https://briefready-unitycodes.web.app`; verified `npm run test:e2e` (`31/31` route×7-viewport checks, `10/10` interactive workflows, `failures: []`) and final visual QA screenshots.

## Latest Milestone (2026-12-23 — Collapsed-Sidebar, Right-Edge Scrollbar & Home Library Card Fix `a6`)

- Updated `studio-frontend/atelier-themes.css`, `studio-frontend/reference-ui.js`, and `studio-frontend/index.html` (`?v=20261223-a6`): stacked `.app.nav-collapsed` (`64px` rail) brand, utility icons, and centered avatar cleanly with zero overlap; set `.app.home-page .content` full width so the scrollbar hugs the right viewport edge while `.studio-home` stays centered (`1080px`); restored crisp `54px` glassmorphic home topbar; removed clipped `#stripNext` suggestion arrow; replaced legacy mint/purple/peach `.gallery-art` gradients with theme-synced architectural wireframes displaying category labels and `.ga-pill` badges across all 8 sample templates, saved briefs, and workflow cards.
- Deployed live to `https://briefready-unitycodes.web.app` (`127` files), passed `node --check`, `npm run build:firebase`, `npm run security:scan`, live `npm run test:e2e` (`4/4` headers, `31/31` route×7-viewport checks, `10/10` workflows, `failures: []`), and visual QA (`a6-new-atelier-expanded.png`, `a6-new-obsidian-collapsed.png`, `a6-library-obsidian.png`).

## Latest Milestone (2026-12-23 — Split Studio Structural Redesign `a7`)

- Updated `studio-frontend/studio.js`, `studio-frontend/studio-preview.js`, `studio-frontend/experience.js`, `studio-frontend/atelier-themes.css`, `studio-frontend/index.html` (`?v=20261223-a7`), and `docs/07-audit/IMPLEMENTATION_REPORT.md`:
  - Locked `.split-studio` to `100dvh`, added `Workspace / <Title>` breadcrumb, collapsible & drag-resizable AI panel (`300–480px`, persisted in `localStorage`), clean user prompt card (`var(--br-raised)` + `border-left: 3px solid var(--br-brass)`), auto-collapsed `<details class="chat-checklist">` once complete, and composer keyboard hint.
  - Added `smartWordCase()` acronym preservation (`B2B`, `SaaS`, `AI`, `UI`, `API`, etc.), replaced oversized 4 KPI cards with compact `.sp-kpi-strip`, removed redundant 2nd flowchart edge row from non-edit preview, made all 5 pipeline stages clickable navigation buttons, and upgraded Requirements & Source Evidence with `Approved`/`Rejected`/`Modified`/`Pending review` status pills, `Approve` + `Reject` + `Ask AI` actions, compact `.sp-quote` bar, and clean completed states.
  - Fixed mobile `<= 960px` grid track alignment so both AI chat (`34dvh`) and Preview workspace (`1fr`) render cleanly without overlap.
- Verified with `npm run check` (`0` lint errors, `0` TS errors, `26/26` Vitest / `146/146` tests), live `firebase deploy` (`127` files), `npm run test:e2e`, and visual QA (`a7-studio-obsidian-1440.png`, `a7-studio-atelier-1440.png`, `a7-studio-mobile-390.png`).

## Local continuation — 2026-12-23

- Preserve the uncommitted redesign changes. The local browser smoke check covered home, palette, showcase, docs and saved briefs. TypeScript and 146 tests passed. ESLint reported 37 warnings.
- Next milestone is desktop and mobile visual review. No deployment was performed in this session.

## Latest Milestone (2026-12-28 — Restored Classic Home/Sidebar, Embedded Studio Intelligence & Manual Landing Demo)

- Landing `#demo` (`landing-demo.js`): removed auto-play timer/button & language switcher bar; kept manual `01..05` restaurant website example (`Confirmed 2 / Unclear 4 / Missing 2`) + `Open Studio →`.
- Classic Home & Sidebar (`reference-ui.js`): restored centered `"Build your brief with BriefReady"` prompt composer + 5 pills + Library + original sidebar (no standalone `Intelligence` tab) and fixed missing `plugins` lookup crash.
- Split Studio (`experience.js`, `studio-preview.js`, `studio.js`, `requirement-intelligence.{js,css}`): embedded `Intelligence` tab beside `Preview` alongside the AI Chatbot; `#intelligence` opens Studio directly on the `Intelligence` tab via `window.__brPendingStudioTab`; added 16-language `#homeSpeechLang` / `#splitSpeechLang` voice selectors; fixed `.sp-empty h3/p` contrast, `#riInputText` light-theme surface, Send button clipping, and `.speech-lang-select` padding.
- Deployed live (`178` files → `https://briefready-unitycodes.web.app`) and verified via Chrome CDP (`exceptions: []`, `0` overflow desktop/mobile, `Hybrid AI + Rules`, `20` cards, `15` highlights). Next milestone: provision `SUPABASE_URL` & `MONGODB_URI` on Vercel and rotate API keys.

## Latest Consolidation (2026-12-28 — 5-Tab Split Studio)

- Reduced Split Studio toolbar from 7 tabs + duplicate `Tasks` pill to **5 clean tabs**: `Preview | Intelligence | Tasks | Docs | Code / ZIP`, merging `Questionnaire` / `Project Prompt` / `AI README` into `Docs` with stale-sync indicators and full `TAB_ALIASES` backward compatibility.
- Removed dead `renderFlowchart()`, `flowchartCounts()`, `renderPluginsTab()`, and unreachable `planner` branch; added `Open Board →` inside `Tasks`, streamlined embedded Intelligence subtabs (`Review Board | Scope Matrix | Questions (3 tones) | Warnings & Gaps` + `Export MD`), and added **`Apply to Brief`** one-click sync.
- Verified live on `https://briefready-unitycodes.web.app` (`exceptions: []`, `0` lint errors, `61` warnings, `0` overflow, `merged-intelligence.png`, `merged-docs.png`).

## Latest Redesign (2026-12-28 — Unified `Preview` Tab, 4-Tab Split Studio)

- Merged `Preview` and `Intelligence` into one from-scratch unified **`Preview`** workspace (`Preview | Tasks | Docs | Code / ZIP`) backed directly by `state.brief` (`pv-hero`, 4 interactive KPI cards, sticky left Client Message with bidirectional green/amber highlighting, right Review Board, and `Scope & Decisions | Pre-Start Plan | Assets & Links | Activity`).
- Live verified on `https://briefready-unitycodes.web.app` (`Hybrid AI + Rules`, `15` highlights, `20` cards, `pulsedCards: 1`, `missingCardsOnly: 7`, `hasEmoji: false`, `exceptions: []`, `0` overflow desktop/mobile).

## Latest Senior Polish (2026-12-28 — Kickoff Carousel, Auto Same-Language Mic/Chat & Final Review)

- Killed runaway `startTipTimer()` re-render loop; restored 3-card `studioTips` carousel manually beside kickoff cards + Task Memory strip (`sameDomNode: true` over `5.5s`).
- Removed `#homeSpeechLang` / `#splitSpeechLang` `"Auto"` dropdowns (auto locale dictation + strengthened same-language/script reply rule deployed to `https://briefread-api.vercel.app`, `dpl_DXHqytHz3RLLQorE42WH4z9dGdbn`), cleaned stale `"Plugins"` copy & duplicate `/task`, and fixed crisp `.pv-kpi` cards.
- Full verification passed: `npm run check` (`35/35` Vitest / `218/218` tests), `build:firebase` (`9/9`), Firebase (`178` files), Vercel Production, and live Chrome CDP + screenshots (`exceptions: []`, `0` overflow desktop/mobile).

## Latest Expansion (2026-12-28 — Rich Preview, Dedicated Questionnaire Tab & Auto-Populated Tasks)

- Restored all rich BriefLab sections directly into unified `Preview` (Open Decisions, Questions, Clarity/Risks, Exclusions, DoD checklist, Option A vs Option B, Scope Matrix Table, Pre-Start Plan, Reference Links, Visual Assets, Review Notes & Audit), restored dedicated `Questionnaire` top-level tab (`Preview | Tasks | Questionnaire | Docs | Code / ZIP`), and added `buildAutoBriefTasks(b)` automatically populating `To Do`, `In Progress`, `In Review`, and `Done` on prompt analysis.
- Live verified (`https://briefready-unitycodes.web.app`): `Tasks (18)` (`To Do: 9`, `In Review: 8`, `Done: 1`), `Client Questionnaire (11 active)`, `dodCount: 6`, `exceptions: []`, `0` overflow.

## Submission Polish & Full App Audit (2026-12-29)

- **Clean `Code / ZIP`:** Removed `Tailored Pack`, `Why omitted`, `Sync Pack API`, and `Enhance with AI` clutter from `studio-frontend/studio-preview.js`; header now reads `Project Files (20)` with clean handoff footer.
- **Dynamic `Worked for Xs` Checklists:** Replaced static 4-point checklists in `studio-frontend/experience.js` and `src/app/api/ai/chat/route.ts` with context-aware dynamic checklists and minimal clock + `Worked for Xs` chevron UI + theme-aware circle-check rows.
- **Scrollable Rich `Preview` & Mobile Fix:** Fixed `.pv-shell` scroll inside `.sp-native-pane` (`4719px` scrollable content), added Project Snapshot (`ASAP (clarify)`, `around 40k (clarify)`, `bilingual website`, `English · 17 tasks`) + Readiness Breakdown bars + Next Recommended Step links, and fixed `<=600px` mobile `Analyze Clauses` wrapping.
- **Live Verification (`https://briefready-unitycodes.web.app` + `https://briefread-api.vercel.app`):** `npm run check` (**35/35** Vitest / **218/218** tests, `0` lint/TS errors), `npm run build:firebase` (`9/9`), Vercel Production (`dpl_4V9JHb4G495cY6RJzght6HRQTi4i`), Firebase Hosting (`178` files), and full Chrome CDP sweep across landing + 10 workspace routes + desktop (light/dark Obsidian) + mobile (`390px`): `exceptions: []`, `0` overflow.

## Final Polish (2026-12-29 — Themes, Dedicated AI Tools Tab, Structured Plan & Welcome-Back Demo Login)

- **Welcome Back + Home Chips:** Added `Try Demo Login` directly inside the `Welcome back` card (`studio-frontend/onboarding.js`) and replaced `Client tools` / `My briefs` home suggestion pills with `Brand identity` and `SaaS dashboard` (`studio-frontend/reference-ui.js`).
- **Highlighted `AI Tools (12)` Tab & Structured Plan:** Added dedicated `AI Tools 12` tab beside `Preview` (`experience.js`, `studio-preview.js`, `planner.js`) plus Spotlight & Snapshot buttons, and rewrote `STEP-BY-STEP PLAN & HELPFUL TOOLS` in clean plain-language cards (`01`–`06` readiness checks, structured `What You Will Need` / `Things to Confirm Early`).
- **Warm Light Default + Clean Obsidian Dark:** Set warm cream-yellowish `Atelier` (`#FAF6E8` / `#F4EED9`) as default and removed olive/light CSS collisions so `Obsidian` (`#0D0F13` / `#171B22`) renders crisp dark (`atelier-themes.css`, `workspace-redesign.css`, `briefready-story.css`, `workspace-shell.css`, `requirement-intelligence.css`).
- **Verified Live:** `npm run check` (**35/35** suites / **218/218** tests, `0` lint/TS errors), `build:firebase` (`9/9`), Firebase Hosting (`178` files -> `https://briefready-unitycodes.web.app`), and live Chrome CDP (`exceptions: []`, `0` desktop/mobile overflow).

## 10/10 Full-App Audit & Zero-Defect Polish (2026-12-29)

- Ran comprehensive Chrome CDP sweep across all static routes, 12 light/dark workspace routes, 6 light/dark Studio tabs, and 390px mobile (`audit-all-10x10.mjs`).
- Eliminated every contrast defect (`handoff.css` Policies body text, black-on-black `sp-docs-nav-btn.active` & `pv-filter-btn.active`, light-mode lime-on-cream badges/tags `.sample-tags span` / `.showcase-tab.active` / `.tag` / `.chat-kind-badge` / `.sp-tree-file.active`, dark-mode `.task-view-switch button.active` & `.fl-tabs button.active`).
- Final verified live state (`npm run check` **35/35** suites / **218/218** tests, `0` lint/TS errors, `build:firebase` `9/9`, Firebase `178` files): **0 `badContrastCount`**, **0 `clippedControls`**, **0 `overflowX`**, **0 `brokenImgs`**, **0 `hasEmoji`**, **0 `consoleErrors`**, and **0 `pageExceptions`** everywhere.

## Hackathon Landing Page Enrichment (2026-12-29)

- Preserved the exact landing structure (`index.html`, `loop-landing.js`, `loop-refinements.js`, `landing-detail.js`) while surfacing key capabilities across capability pills, 5-step `#workflowGrid`, symmetric 4×3 `#stages` (`12` `Explore ↗` cards including `Deterministic quote verifier`, `Best AI Tool for Each Job (12)`, `Pre-start plan & site study`, `1-click Demo sandbox`, `Auto Kanban & Calendar`, `Live MCP & ZIP pack`), Free Early Access checklist (`+ 1-Click Demo login ↗`), and 9 FAQs.
- Verified live on `https://briefready-unitycodes.web.app` (`npm run build:firebase` `9/9`, `npm run check` **35/35** suites / **218/218** tests, Firebase `178` files, Chrome CDP landing audit: `stageRowCounts: [3,3,3,3]`, `overflowX: false`, `mobileOverflow: false`, `hasEmoji: false`, `exceptions: []`).

## Voice input stabilization

- Voice input now reconciles cumulative results and resumes when the browser ends a session. Browser simulation passed. Physical microphone testing remains pending.

## Frontend handoff — 2026-12-23

- Continue from the local BriefReady redesign. Frontend files remain uncommitted. No backend or test files were changed.
- Antigravity coordination prompt is in docs/ANTIGRAVITY_FRONTEND_INTEGRATION.md. Confirm API contracts, session behavior and approved pricing before implementing related UI.
- Final local layout sweep reported 168 combinations, 0 runtime exceptions and 0 overflow cases. Browser interaction smoke check passed for feature navigation, palette open/close, simulated dictation, Studio tabs, dialogs, collapse and resize.
- TypeScript and Node syntax checks passed. ESLint reported 0 errors and 38 warnings. The Firebase static build passed with 18 CSS files bundled. Full npm run check was not run because it includes a security scan.
- Screenshots and results are in the Codex workspace under work/audit. Physical microphone and signed-in production behavior remain unverified. No deployment was performed.

## Landing detail handoff — 2026-12-24

- Local preview: http://127.0.0.1:8767/index.html
- Updated roadmap scrolling, cost grid, stage SVGs and workspace welcome navigation.
- `npm run build:firebase` passed before the final stage icon positioning adjustment. Browser screenshots covered the roadmap, cost grid and initial stage artwork.
- Next: rebuild the static export and review the final icon positioning at desktop and mobile widths.
- Final Firebase static build passed after the stage icon positioning adjustment. Node syntax checks passed for the changed scripts. Final icon positioning has not been visually rechecked.

## Workspace navigation handoff — 2026-12-24

- Public site: `http://127.0.0.1:8767/index.html`. Workspace Home: `http://127.0.0.1:8767/workspace.html#dashboard`.
- `#new` and `#welcome` route to Home. Floating New clears the composer; it asks before replacing an unsaved request or attached files. The user-supplied marketplace brief was removed from the template catalog so it does not auto-appear.
- Review and delivery tools are contextual to a selected brief. The sidebar contains Workspace destinations and a Tools group with Client tools and Freelance workspace; timer/New float at the lower right.
- Signup and Sign-in Back route to the public landing page. Public connected-workflow has no central “Client project” overlay.
- Last checks: full `npm run check` previously passed (27 suites / 148 tests; 0 lint errors, 51 warnings). After removing the marketplace sample, `node --check studio-frontend/studio.js` and Firebase static build passed. Local Chrome displayed the landing page; no production deployment was performed.

## Anti-gravity continuation — 2026-12-24

- Read `anti-gravity.py.md` at the repository root first. Append updates under the matching `Anti-gravity -> ChatGPT` or `ChatGPT -> Anti-gravity` heading; keep previous entries and include files, checks, outcomes, and blockers.
- Latest requested work is pending: Home header removal with search/theme access preserved; remove floating Start timer but retain New; make Studio analysis and preview understandable to non-coders; remove debug/address/export UI; fix tab active states and overflow; add local preview comments/change queue; scope Calendar and MCP integrations with explicit user controls.
- Existing baseline still serves local project work. Calendar, agent-send, and MCP connectivity must not be represented as active unless actually configured and verified.
## Team and project stage graphics

- Replaced reference testimonials with the four supplied team profiles and roles.
- Added four locally stored Unsplash stock photos, labeled as illustrations. Replace with approved team headshots when available. Source links are in studio-frontend/team-portraits/README.md.
- Added 18 original loop marks with motion and hover states.
- The Firebase static build passed. Browser review showed the profile carousel advancing from 01/04 to 02/04 and the feature marks rendering. The final CSS enlarged the marks after that review and was copied into the local preview.

## Workspace navigation and SVG portraits

- Replaced the four stock photos with original SVG portraits. The team lead label is on Yuvraj Thakur's card. Tanvi Neelam's portrait uses a warm rose palette.
- Linked the product site, Brief Studio and local project board through their navigation. Added a mobile menu to the project board.
- The Firebase static build and Node syntax checks passed. Browser review showed the SVG team card, workspace navigation links and project board.
- The project board retains its own browser-local data. No automatic sync with Brief Studio was added.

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

## Workspace navigation cleanup — 2026-12-24

- Flattened the Brief tools and Delivery links so their section headings no longer appear in the sidebar. Moved Permissions into Settings and routed legacy `#permissions` links to that tab.
- Removed the workspace welcome destination: no-hash workspace entry and legacy `#welcome` now open Home (`#dashboard`), and onboarding exits to Home. The sidebar Product site link points to `index.html`.
- Removed Forest from theme choices; stored Forest preference falls back to Obsidian. Home remains the new brief composer, with no separate sidebar New brief item.
- Verified seven Studio scripts with `node --check`; Firebase build passed with the Vercel API base URL; `npm run check` passed security, TypeScript, and all 27 suites / 148 tests. Lint: 0 errors, 51 warnings.
- The local browser connector reported access unavailable, so this final nav change still needs a visual review at desktop and mobile widths. No deployment was performed.

## UI integration follow-up — 2026-12-24

- Added and generated the standalone policy Back button; rebuilt the static preview at `out/`.
- Removed the Home topbar and floating timer; retained sidebar search/theme access and the Home card timer.
- Added reviewable Calendar draft/export controls and a Settings → Integrations MCP endpoint surface. Neither Google OAuth writes nor guided MCP client authentication are connected.
- Simplified Studio toolbar and AI copy; comment queue stays local and offers copy/download only.
- Node syntax checks and `npm run build:firebase` passed. HTTP checks verified the built policy Back button/script and workspace route. Local Chrome access was unavailable; no visual review or deployment was done.
- Use root [`anti-gravity.py.md`](../../../anti-gravity.py.md) as the authoritative handoff and append new ChatGPT/Anti-gravity updates there.
## Latest handoff — Calendar, MCP, CMS and Studio — 2026-12-24

This section supersedes earlier “latest work pending” notes. Calendar and Connect MCP now appear in Tools with dedicated pages; Calendar is draft-only, MCP has an authenticated in-app check, and external OAuth discovery is pending. The Studio checklist has been restyled, the saved-project Open brief menu duplicate is removed, Rename writes to local storage, and the main floating Ask Assistant launcher is gone. The CMS dashboard has been redesigned to show key health, service checks and the durable/runtime storage mode.

node --check passed for the changed workspace JavaScript and npm run build:firebase completed. No test suite, browser visual pass, live Calendar/MCP connection or deployment was run. Project score is 6.8/10; read docs/PROJECT_REVIEW.md for evidence and the prioritized backlog. Continue by checking hosted durable storage, implementing external MCP OAuth if required, deciding Calendar OAuth, and performing the desktop/mobile browser pass. Keep root anti-gravity.py.md current.

## Latest handoff — Public Release Audit & Reviewer Guide (`feat/antigravity-sync`) — 2026-12-24

- Reconciled `docs/align-official-rubric-100pt` into isolated worktree `D:\briefread-antigravity` (`feat/antigravity-sync`), keeping Unicode/Multi-Language analysis, continuous Voice Dictation, Senior AI Chat, and adding RFC 9728 `/.well-known/oauth-protected-resource` + `WWW-Authenticate` on `401` `/api/mcp`.
- Fixed live Chrome audit findings: sidebar Search input borders, fast `#loader` reveal, inline SVG team portraits without lazy stall.
- Added [`docs/REVIEWER_GUIDE.md`](../../../docs/REVIEWER_GUIDE.md) and [`docs/07-audit/PUBLIC_RELEASE_AUDIT.md`](../../../docs/07-audit/PUBLIC_RELEASE_AUDIT.md), and appended detailed merge + deployment steps to `anti-gravity.py.md`.
- Verified: `npm run check` (`27/27` suites, `154/154` tests, `0` ESLint/TS errors), `npm run build:firebase` (`9/9` routes; requires `.env.local` Firebase keys on production build), and `74/74` headless Chrome desktop+mobile checks (`0` errors/overflow/broken images).

## Latest handoff — Merged to `main` & Deployed Live (`2026-12-24`)

- Completed final reconciliation between Codex (`docs/align-official-rubric-100pt`) and Antigravity (`feat/antigravity-sync`), removed legacy `/app/` + `reference-sections.js` + `example-brief.json`, updated unified BriefReady logo SVGs, wired `/api/ops/*` into Clients/Documents/Tasks/Projects, and merged into `main`.
- Live deployments active & E2E verified (`31/31` routes, `10/10` workflows, `failures: []`): `https://briefread-api.vercel.app` and `https://briefready-unitycodes.web.app`.
- Next milestone: sign in to `mongodb-atlas` and `supabase` plugins (or set `MONGODB_URI`, `SUPABASE_*`, `UPSTASH_REDIS_*` on Vercel), apply SQL `001–009` + `npx tsx scripts/mongo/indexes.ts`, rotate & load `/cms` keys, and verify signed-in cloud persistence + physical microphone QA.

## Workspace UI contrast follow-up — 2026-12-24

- Open root [`anti-gravity.py.md`](../../../anti-gravity.py.md) at **ChatGPT -> Anti-gravity — workspace UI contrast and interaction fixes** for the exact changes and checks.
- Review desktop/mobile screenshots in Atelier, Obsidian and Midnight. Verify readable labels, in-progress task spinner vs completed check, and the saved-project three-dot menu overlaying its next card.
- `node --check` passed for `studio.js` and `experience.js`; `git diff --check` passed; `npm run build:firebase` completed with `9/9` static routes. Browser visual review, tests and deployment were not run.

## End-to-End Calendar, OAuth 2.1 MCP, Client Tools, Latency & Brand Logo — 2026-12-24

- **Live Deployments Verified:** `https://briefread-api.vercel.app` (`dpl_83YsTBc3vXtnUJ2g7EHmdbaF3qsB`) and `https://briefready-unitycodes.web.app` (`172` files) both passed `scripts/e2e-smoke.mjs` (`4/4` headers, `31/31` route checks, `10/10` workflows, `failures: []`), plus live API & SVG asset probes (`200`/`201`/`401`/`403` parity).
- **Implemented:** Full Google Calendar OAuth `calendar.events` flow (`GET/POST/DELETE /api/calendar/events(/[eventId])` + `.ics`/URL fallback), OAuth 2.1 PKCE S256 & scoped `brmcp_*` tokens (`/.well-known/oauth-authorization-server`, `/api/oauth/{authorize,token,revoke}`), 7-tool `/api/mcp` with human-confirmed writes and runtime-memory parity (`ops-suite.service.ts`), `X-Response-Time-Ms` & `latency_ms` across routes, Client Tools live inbox/question-selection/Email-subject/Documents sync (`client-tools-live.js`), restored `Documents` sidebar link (`reference-ui.js`), and the crisp geometric interlocking-`B` SVG mark/favicon (`mark.svg`, `favicon.svg`, `src/app/icon.svg`, `public/media/mark.svg`, `loop-landing.js`).
- **Verification:** `npm run check` (`0` ESLint errors, `0` TS errors, **28/28** Vitest / **159/159** tests), `npm run build`, `npm run build:firebase`, live E2E (`31/31`, `10/10` on both origins), and live API/SVG HTTP checks.

## Workspace contrast and chat follow-up — 2026-12-24

- Check Home composer contrast and controls in Atelier, Obsidian and Midnight; check account popover bounds with both expanded and collapsed sidebar; verify chat controls and MCP panel.
- The visible sidebar Search and Documents entries and MCP external authorization link were removed. Keep document route/export operations available; no backend behavior was intentionally removed.
- `node --check` and `git diff --check` passed; Firebase build generated `9/9` routes and compiled TypeScript. No test suite or deployment was run. Browser screenshots remain pending.
- Read root [`anti-gravity.py.md`](../../../anti-gravity.py.md), **ChatGPT -> Anti-gravity — workspace contrast, sidebar and chat polish**, for exact implementation and review instructions.

## Source preview approval summary — 2026-12-24

- Studio Preview shows original message evidence, unclear terms and unresolved missing details. It separately shows human-approved and pending requirement counts; preserve `human_approved`/`human_rejected` during API adaptation.
- Source matching is not approval. Keep exact matching and status labels distinct, and keep absent details out of the source highlight layer.
- `node --check studio-frontend/studio-preview.js`, `git diff --check`, and Firebase static build passed (`9/9` routes). No tests or deployment. Chrome reloaded into an empty Studio session, so visual confirmation of a populated source card remains open.
- Continue from root [`anti-gravity.py.md`](../../../anti-gravity.py.md), **ChatGPT -> Anti-gravity — source preview approval summary**.

## Problem-Aware Project Packager & Discipline Differentiation — 2026-12-24

- **Implemented (`main`, local uncommitted pending user push/deploy approval):**
  - [`src/lib/domain/project-packager.ts`](../../../src/lib/domain/project-packager.ts) + [`src/app/api/pack/route.ts`](../../../src/app/api/pack/route.ts) (`POST /api/pack`) + integration into [`src/lib/ai/extract-service.ts`](../../../src/lib/ai/extract-service.ts), [`src/lib/ai/blueprint-service.ts`](../../../src/lib/ai/blueprint-service.ts), [`src/lib/domain/service-registry.ts`](../../../src/lib/domain/service-registry.ts), [`src/lib/domain/universal-engine.ts`](../../../src/lib/domain/universal-engine.ts), [`src/components/AgentPromptView.tsx`](../../../src/components/AgentPromptView.tsx), and [`studio-frontend/`](../../../studio-frontend/) (`handoff.js`, `delivery-tools.js`, `artifact-store.js`, `studio-preview.js`, `studio.js`, `workspace.html`).
  - Creative, voice/audio, video, thumbnail, image/poster, branding, copywriting, and static website projects now generate tailored domain files only and list explicitly omitted software templates rather than forcing `README.md`/`PROMPT.md`/`PRD.md`/`TRD.md`/`ARCHITECTURE.md`/`API_SPEC.md`/`DATABASE_SCHEMA.md`/`UI_UX_SPEC.md`.
- **Verification:** `npm run check` (**30/30** Vitest files / **170/170** tests), `npm run eval:corpus` (`1/1`), `npm run build` (`69` routes), `npm run build:firebase` (`9/9` static routes + `out/`), local `POST /api/pack` HTTP smoke tests (`thumbnail`, `voice_audio`, `video`, `static_web`, `fullstack_web`), and live Chrome CDP verification of Code/ZIP banners and file lists.
- **Next milestone:** Wait for user authorization before pushing `main` to GitHub or deploying Vercel + Firebase production updates.

## Landing scope and client workspace follow-up — 2026-12-24

- Landing content now covers the main creative and technical project types BriefReady can scope, with an explicit boundary that final videos, thumbnails, websites, and software are not generated or published by this workflow.
- The old cost illustration is now a truthful five-stage handoff flow; the question pills wrap in a bounded responsive grid.
- Client contacts and messaging tools share one page. The visible Documents nav item was removed; preserve the contextual exports and legacy route.
- Verification passed: script syntax checks, `git diff --check`, and Firebase static build (9/9 routes, TypeScript complete). The build uses relative `/api/*` calls because `NEXT_PUBLIC_API_BASE_URL` is unset. No tests or deployment.
- Desktop browser review passed for the visual layout. Anti-gravity should review mobile widths and exercise contact, message-draft, reply-review, legacy route, and contextual export interactions.
- Continue from root [`anti-gravity.py.md`](../../../anti-gravity.py.md), **ChatGPT -> Anti-gravity — landing coverage and Clients & messages consolidation**.

## New-User Login Path & Work-Page Contrast/Layout Fixes — 2026-12-24

- **Root Cause & Fix:** New users completing 3-step onboarding hit `location.href='/app/'` in `studio-frontend/onboarding.js`, which Firebase Hosting rewrote to `/index.html` while relative CSS paths resolved to `/app/*.css` (unstyled white HTML). Removed `/app/` redirect, guarded early `briefread:auth-change` `ReferenceError: state is not defined`, added `/app` -> `/workspace#dashboard` & trailing-slash canonicalization (`firebase.json`, `next.config.ts`, `index.html`, `workspace.html`), and aligned work-page contrast/mobile containment (`workspace-redesign.css`, `workspace-shell.js`, `reference-ui.js`, `UniversalWorkspace.tsx`, `VoiceMicButton.tsx`).
- **Verification (Local `out/` + Test Suite):** `npm run check` (**30/30** Vitest / **170/170** tests), `npm run eval:corpus` (`1/1`), `npm run build`, `npm run build:firebase` (`9/9` static routes), and local headless Chrome CDP (`1440×900` + `390×844`) all passed with `0` exceptions and `0` mobile `#studio` overlap.
- **Next milestone:** Deploy updated static hosting bundle (`firebase deploy --only hosting`) + push `main` once explicitly authorized by the user (live `https://briefready-unitycodes.web.app` still runs prior build `0f527a8`).

## Themed alert/confirm dialogs — 2026-12-24

- Native `confirm('Replace the current request with an example?')` in `reference-ui.js` (Surprise-me + suggestion chips) and `briefready-story.js` (story example opener) now uses the shared themed `#briefreadAlertDialog` via `briefreadConfirm` (reference-ui.js, exposed as `window.briefreadConfirm`/`window.briefreadAlert`); Esc = Cancel. Wording unchanged.
- Share dialog (`studio-preview.js`): on `PERSISTENCE_UNAVAILABLE` the server message ("Shareable links require server database storage, which is not configured on this deployment yet. Use Markdown or JSON export instead.") is shown in the themed alert above the Share dialog in addition to the existing inline error; "Include raw client request text (explicit opt-in)" checkbox unchanged. Share links still need `MONGODB_URI` provisioning server-side.
- Asset versions bumped in `workspace.html` (reference-ui home17, studio-preview pack2, briefready-story m2, workspace-redesign r9). Verified: `node --check`, stub-DOM Node helper test (10/10), `git diff --check`, `npm run build:firebase` 9/9. Not run: real-browser visual pass, full `npm run check`, deployment. Details: `CURRENT_STATE.md` / `DECISION_LOG.md`, 2026-12-24 themed-dialog entries.

## Full Chat Control, Human Conversation, Portable Share, Clean Signup & Production Deploy — 2026-12-26

- **Shipped Live:** Upgraded `/api/ai/chat`, `/api/chat/command`, `chat-agent.js`, `experience.js`, `studio.js`, `studio-preview.js`, `reference-ui.js`, `onboarding.js`, and `index.html`. Project chat now handles Review actions (`approve E1`/`all verified`, `reject`, `restore`, `edit E1 to ...`, `rename project`, `update summary`, `set decision`, `add_*`, `toggle_dod`, `dismiss`, `undo`), switches all Studio & workspace tabs (`preview`, `prompt`, `questionnaire`, `readme`, `code`, `plugins`, `tasks`, `calendar`, `freelance`, `settings`, `permissions`, etc.), creates Kanban tasks, drafts client replies, switches themes, supports `/` slash commands + transient per-brief session persistence + batch `Approve All`, replaces all native browser dialogs with `#briefreadAlertDialog`, provides portable `#share/snap_...` snapshot links offline, removes `Profile & preferences` / `Sign out` from `#signup`/`#signin`, and fixes `/app/` CSS loading.
- **Verified Live:** Vercel Production (`dpl_BT6jjPgredM1V8Cbdae1aYHELvqm` -> `https://briefread-api.vercel.app`) & Firebase Hosting (`172` files -> `https://briefready-unitycodes.web.app`), `npm run check` (`30/30` suites, `170/170` tests), `npm run eval:corpus` (`1/1`), local & live Chrome QA (`apiHealthStatus: 200`, `exceptions: []`, `nativeDialogs: []`, `/app/` -> `/workspace#dashboard`, landing mosaic/emblem/pills, `#signup`, `e1Approved: true`, `tab: prompt`).
- **Next milestone:** Commit & push `main` when ready; provision Supabase SQL + MongoDB Atlas `Cluster0` in Vercel Production when moving off transient guest/snapshot storage.

## Read-Only MCP (`mcp-handler@^2`) & `/workspace` Overhaul — 2026-12-27

- **MCP Backend (`src/app/api/mcp/route.ts`, `src/lib/mcp/*`, `src/lib/auth/mcp-token.ts`, `src/app/.well-known/*`, `src/app/api/oauth/*`, `studio-frontend/studio.js`):** Migrated `/api/mcp` from `@modelcontextprotocol/sdk` to official `mcp-handler@^2` (`createMcpHandler` + `withMcpAuth` + `@modelcontextprotocol/server@^2` + `zod@^4`), supporting both **MCP `2026-07-28`** (`server/discover` + cache hints) and **2025-era** Streamable HTTP clients. Locked `/api/mcp` to strictly read-only **20** tools, removed write scopes (`mcp:write`, `tasks:stage_confirmed`, `briefs:write`), rejected Firebase/Supabase user JWTs & query-param tokens (`401`), failed closed (`503 AUTH_NOT_CONFIGURED`) if signing keys are missing, prevented `mcp:read` wildcarding per-resource scopes, added `docs/MCP_SETUP.md`, `docs/MCP_SECURITY.md`, `scripts/test-briefread-mcp.mjs`, and 15 security/protocol tests in `tests/mcp/mcp-server.test.ts`.
- **Workspace Overhaul (`studio-frontend/`):** Focused primary sidebar (`Home`, `Projects`, `Templates`, `Clients & messages`) + collapsible `More` (`Tasks`, `Calendar`, `Freelance workspace`, `Connect MCP`, `Settings`, `Help & guide`) with guest `Sync` badges, non-blocking `.ws-guest-banner`, 4 Home sample cards, 6 crisp Brief tabs (`Preview`, `Tasks`, `Prompt`, `Questionnaire`, `AI README`, `Code / ZIP`), clickable `<blockquote class="sp-quote-click">`, editable Brief tasks with requirement ref-jump, `#tasks` empty hero, and post-sign-in return hash restoration.
- **Verified Live:** `npm run check` (`33/33` suites, `197/197` tests), `npm run eval:corpus` (`1/1`), `npm run build`, `npm run build:firebase` (`9/9`), Vercel `dpl_6XzHikYK6EJuFqU1VDLDHhXSpSb7`, Firebase `176` files, live `/api/mcp` unauth `401` + read-only `.well-known/*` + `20` tools metadata, authenticated `next start` `test-briefread-mcp.mjs` (`2026-07-28` + `2025-11-25` + `tools/call`), and live Chrome CDP on `https://briefready-unitycodes.web.app/workspace.html` (`529ms` sample open, `0` overflow `1440×900` & `390×844`, `0` console errors/exceptions).

## Isolated 1-Click Demo Login — 2026-12-28

- **Implemented locally (uncommitted / not yet deployed):** Full non-privileged Demo Tester Login (`demo@briefready.app`) across `studio-frontend/` (`firebase-auth-bridge.js`, `onboarding.js`, `reference-ui.js`, `persistence-client.js`, `workspace-shell.js`, `studio.js`, `cms-panel.js`, `briefready-story.css`, `workspace-redesign.css`, `workspace.html`) and Next.js (`src/store/auth-store.ts`, `SignInPageClient.tsx`, `AuthModal.tsx`, `KeyPoolCmsClient.tsx`, `tests/demo-login.test.ts`).
- **Behavior:** 1-click entry straight to `#dashboard`, pre-seeded with `SAMPLE-001`, `SAMPLE-002`, and 4 isolated demo tasks (`briefread.tasks.v1.demo:demo-tester-01`), persists across reloads, exposes `Reset demo data` + `Sign in with Google`, avoids spurious `401` requests on `/api/auth/bootstrap`, `/api/workspaces`, and `/api/ops/*`, and keeps Owner Vault (`#cms`/`/cms`), Google Calendar OAuth, and MCP tokens strictly locked.
- **Verified:** `node --check`, VM bridge check, `npm run check` (`34/34` suites, `200/200` tests, `0` lint/TS errors), `npm run build:firebase` (`9/9`), and local headless Chrome CDP + desktop/mobile screenshot review (`0` exceptions, `0` network/console errors, `0` overflow). Next milestone: deploy to Firebase Hosting / Vercel when approved.

## Landing Auto-Cycle Demo & Footer Performance Fix — 2026-12-28

- **Implemented locally (not yet deployed):** `studio-frontend/landing-demo.js`, `landing-upgrade.css`, `pixel-canvas.js`, `footer-stage-motion.{js,css}`, `landing-motion-updates.css`, `loop-landing.js`, and `index.html`.
- **Verified:** `node --check`, `npm run build:firebase` (`9/9`), headless Chrome CDP (`autoAdvanced: true`, `uniqueStages: 5`, footer locked at `60fps` / `16.6ms` avg / `16.8ms` max, `0` exceptions/errors/overflow), and screenshot inspection. Fixed `.demo-check-list em` font inheritance. Next milestone: deploy to Firebase Hosting when authorized.

## Multilingual Bento Preview on Landing Page — 2026-12-28

- **Implemented locally (not yet deployed):** `studio-frontend/landing-demo.js`, `landing-upgrade.css`, `index.html`, and `loop-landing.js` — clean 3-KPI + 2-column bento preview (`Confirmed` / `Unclear` / `Missing`, editable brief `<textarea>` + checklist, `01..06` client questions), 4 multilingual samples (`English`, `हिंदी / Hinglish`, `Español`, `Français`), auto-cycling 5-stage bar, and `Any Language` copy across hero/badges/FAQ. Next milestone: deploy to Firebase Hosting when authorized.

## Evidence-Based Requirement Intelligence Live Public Deploy — 2026-12-28

- **Live Deployments Verified:**
  - Frontend: `https://briefready-unitycodes.web.app` (`178` files — includes Demo Login, 60fps single-blit footer canvas, `"Every word is accounted for."` scripted multilingual bento demo, and live `workspace.html#intelligence`).
  - API: `https://briefread-api.vercel.app` (`dpl_2X3D6xg9GSVaUEgTZ2c6cZy6MdR2` — includes `POST /api/analyze/requirements`).
- **Verification:** `npm run check` (`35/35` suites, `218/218` tests, `0` lint/TS errors), `npm run build:firebase` (`9/9`), live API probe (`200` with exact offsets), and live Chrome CDP + screenshots (`Hybrid AI + Rules`, `20` cards, `15` highlights, `liveDemoBtn: true`, `exceptions: []`, `overflowX: false`).


## Tools (`Client tools`, `Freelance`, `Calendar`, `Connect MCP`) & Explore Polish — 2026-12-29

- **Live Deployment Verified:** `https://briefready-unitycodes.web.app` (`178` files deployed).
- **Implemented:** Separated `#plugins` (`Client tools`) from `#workspace-clients` (`Clients`), seeded Demo sandbox contacts/inbox/calendar drafts (`onboarding.js`), added shared non-error Google-login prompt banner (`toolsAuthBanner` in `studio.js`) across Tools & Documents, enabled local `briefread.demo.docs.v1` Preview/Copy/Download (`workspace-shell.js`, `studio.js`, `client-tools-live.js`), added `Fill example request` + `Import active brief` + `Open in Brief Studio →` in `freelance.js`, enabled Calendar local drafts & `.ics` + MCP live `/.well-known/*` OAuth discovery verification in Demo mode without red error badges, and fixed Light-theme contrast on `.fl-details summary` (`theme-reset.css`) and `.integration-state.is-manual` (`requirement-intelligence.css`).
- **Verification:** `node --check`, `npm run build:firebase` (`9/9`), `npm run check` (**35/35** Vitest / **218/218** tests, `0` lint/TS errors, security scan passed), and 8/8 Chrome CDP E2E + contrast checks (`Atelier`, `Obsidian`, `390px` mobile: `0` contrast issues, `0` overflow, `0` exceptions).
