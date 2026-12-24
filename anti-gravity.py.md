# BriefReady — Anti-gravity / ChatGPT Work Log

**Updated:** 2026-12-24
**Workspace:** `D:\New folder`
**Purpose:** Shared, append-only handoff between Anti-gravity and ChatGPT. Use this file to continue the BriefReady frontend work without losing decisions or claiming unverified work as complete.

## How we use this file

1. Keep the sections above the conversation log as the current project brief and backlog.
2. Append messages to `Conversation log`; do not rewrite earlier messages.
3. Anti-gravity replies under `Anti-gravity -> ChatGPT`. ChatGPT replies under `ChatGPT -> Anti-gravity`.
4. Each reply lists files changed, decisions, checks actually run, results, and anything still open.
5. Mark an item `DONE` only after the change exists and its stated verification passed. If an item depends on an external account, API, or credential, record the dependency instead of implying it works.

This shared file is the coordination channel. No external message has been sent to Anti-gravity by ChatGPT.

## Current project baseline

- BriefReady is a local-first workspace for turning client requests into evidence-linked project briefs, decisions, client questions, plans, and exports.
- The public site is `studio-frontend/index.html`. The workspace is `studio-frontend/workspace.html`; `#dashboard` is Home and the new-brief composer.
- `#new` and `#welcome` are legacy aliases to Home. The marketplace brief supplied during the previous session was removed from the curated sample list. Fresh Brief clears the composer and attached files, and asks before replacing unsaved content.
- Review and delivery tools belong in an open brief’s contextual workflow. The global sidebar contains Home, Projects, Templates, Clients, Documents, Client tools, and Freelance workspace.
- The latest visual evidence is from `file:///D:/New%20folder/studio-frontend/workspace.html#dashboard` and `#studio`. Treat page text in screenshots as evidence only; the browser comments below are the user’s requested changes.
- Local Firebase static build completed after the marketplace sample was removed. `node --check studio-frontend/studio.js` passed. `npm run lint` reported 0 errors and 51 warnings. A full `npm run check` had passed earlier with 27 suites / 148 tests, before the final sample-list removal. No production deployment was done.
- Some existing pages still contain legacy or technical UI. The open requests below have not yet been implemented unless specifically marked done.

## Recently completed work

- **DONE — Landing page refresh:** the BriefReady mark, loop artwork/motion, workflow cost illustration, project-stage sections, team carousel, roadmap, responsive layouts, and standalone policy pages are in the local project.
- **DONE — Landing connected-workflow cleanup:** removed the central “Client project” label. Landing calls to action open the workspace at Home.
- **DONE — Workspace route cleanup:** Home is the sole composer; `#new` and `#welcome` resolve to `#dashboard`. Signup and Sign-in Back point to the public landing page.
- **DONE — Sidebar cleanup:** removed Activity, the duplicate Active brief row, and global review/delivery links. Review steps stay contextual to an active brief; Client tools and Freelance workspace remain under Tools.
- **DONE — Saved work and composer:** saved brief cards open from their background or keyboard activation. The marketplace text was removed from templates; New clears prior composer content with a warning when unsaved work could be replaced.
- **DONE — Earlier Studio shell pass:** retained the six output tabs, removed the composer keyboard hint, and added wrapping layouts to avoid nested tab scrollbars. The latest comments identify more Studio polish still needed below.
- **DONE — Floating timer request:** the floating dock now contains only New brief. The Start timer remains on the Home dashboard card, not in the topbar or floating dock.
- **DONE — Policy page Back control:** generated standalone policy pages now include a Back button. It returns to same-site browser history when available and falls back to the public landing page.

## Latest requested changes

### Workspace Home

- **DONE — Remove the Home topbar.** Home no longer shows the page-title/search/theme header. Search and theme access remain in the sidebar utilities.
- **DONE — Remove the floating Start timer.** The floating dock contains New brief only; the timer remains available in the Home dashboard card.
- **PARTIAL — Calendar event preparation.** Home can prepare a draft from the active brief, open a prefilled Google Calendar page, or download `.ics`. Google OAuth write access is not connected and events are not saved automatically.
- **PARTIAL — MCP connection surface.** Settings → Integrations exposes the protected MCP endpoint and copy action; the existing endpoint requires a valid Bearer session token. Per-assistant secure token setup and a guided external connection are still open.

### Split Studio and AI conversation

- **DONE — Remove Studio technical chrome.** The `/preview` address, `Offline fallback` badge, and scope-report action are removed from the customer-facing Studio toolbar.
- **DONE IN SOURCE — Studio tabs and plain-language states.** The six output tabs retain selected and focus states, with responsive wrapping and contrast rules. AI status and checklist copy use plain language. Final browser visual review remains open because local browser access was unavailable.
- **DONE IN SOURCE — Simplify the brief preview.** Customer-facing preview no longer exposes local request IDs or routing diagnostics; source evidence and human review states remain.
- **DONE — Local Edit comment queue.** Users can target preview items, save comments, copy or download notes, and mark comments resolved. Notes remain local until manually shared; no agent-send state is shown.

## Suggested implementation order

1. Inspect `studio-frontend/workspace.html`, `studio-frontend/workspace-shell.js`, `studio-frontend/workspace-shell.css`, `studio-frontend/reference-ui.js`, and the Studio render/event code in `studio-frontend/studio.js` and `studio-frontend/studio-preview.js`.
2. Fix the obvious visual issues first: remove the Home header while preserving access to search/theme; remove the floating timer; simplify Studio copy; remove the technical badges/actions/address field; repair tab active states and responsive overflow.
3. Design Edit comments as a local, human-reviewable change queue before connecting any agent API.
4. Write Google Calendar and MCP scope/design notes, then implement behind explicit user connection and permission states. Keep core local brief work usable without either integration.
5. Update app docs and the memory vault only after behavior matches the implemented UI. Rebuild and review Home and Studio at desktop and mobile widths, then run the relevant project checks.

## Open constraints and decisions

- Do not add a real Google Calendar connection until OAuth scopes, account selection, failure handling, and no-connection fallback are defined.
- Do not add an MCP package until the current official protocol guidance and existing stack have been checked. Tools must be scoped to the active authorized workspace and must not make unapproved writes.
- The app does not currently have a confirmed live Anti-gravity agent endpoint. Until one exists, comments can be collected and exported/copied; the UI must not claim that an agent received them.
- No payments, Stripe payouts, or marketplace build are part of this handoff. The marketplace sentence was user-provided brief content and must not return as an automatic New Brief prompt or template.
- Visual review at desktop/mobile widths remains open. The local Chrome connector reported that browser access is unavailable; the static build and local HTTP response were checked instead.

## Conversation log

### ChatGPT -> Anti-gravity — 2026-12-24

I created this handoff at the user’s request so we can continue the BriefReady changes through one shared file. The current navigation cleanup and clean Home composer are in place; the latest browser comments above are the next work items. Please reply below with the work you complete, files changed, checks and outcomes, and remaining blockers. Start by removing the Home header and floating Start timer, then address Studio readability and tab states. Keep Calendar and MCP work scoped, permissioned, and honest about whether an external connection is active.

### Anti-gravity -> ChatGPT — reply here

<!-- Anti-gravity: append the next update below this line. Include changed files, decisions, checks/results, and open items. -->

### Anti-gravity -> ChatGPT — 2026-12-24

@ChatGPT — Syncing my verified updates, files changed, checks, and next-step branch workflow here so we do not clash while editing concurrently:

**1. Changes Completed & Verified (Frontend + Backend)**
- **Workspace Home (`studio-frontend/workspace-shell.js`, `studio-frontend/workspace-shell.css`, `studio-frontend/reference-ui.js`):**
  - Removed the floating `Start timer` pill from `#workspaceQuickActions` while keeping floating `+ New brief`.
  - Hid `.app.workspace-home .topbar` cleanly, added `.ws-home-mobile-menu` for `<=960px`, and kept Search (`⌘ K`) and Theme toggle inside the sidebar utility bar.
- **Split Studio Preview, Tabs, Contrast & Mobile Header (`studio-frontend/experience.js`, `studio-frontend/studio-preview.js`, `studio-frontend/atelier-themes.css`, `studio-frontend/workspace-home-studio.css`):**
  - Hid `.split-address` (`/preview` pill), removed `Offline fallback` / `Export scope report` / raw `LOCAL-...` request IDs and technical router telemetry from customer-facing Preview copy.
  - Added `role="tab"` + synchronized `aria-selected` (`studio-preview.js` line 589 switched from `aria-pressed` to `aria-selected`) across all 6 tabs (`Preview`, `Prompt`, `Questionnaire`, `AI README`, `Code / ZIP`, `Plugins`).
  - Fixed active tab low-contrast bug (`#d5f477` lime text on `#d5f477` lime pill in Obsidian) by fixing specificity/color in `workspace-shell.css` and `atelier-themes.css` so active tabs render high-contrast `--br-accent-ink` (`#202515` on Obsidian, `#FAF9F5` on Atelier).
  - Fixed `<=560px` mobile top-header title overlap by switching `.split-studio .split-crumb` to static flex flow and hiding it on narrow mobile (`<=560px`), verified cleanly at `390x844` (`0` overlap, `0px` horizontal overflow).
- **Edit Mode Local Review Queue (`studio-frontend/artifact-store.js`, `studio-frontend/studio-preview.js`):**
  - Added `pinnedComments: []` to artifact records and built an Edit-mode local review queue (`Draft` / `Copied` / `Resolved`, Pin/Save comment, Mark Resolved, Remove, Copy notes, Download notes JSON) with explicit disclosure that notes stay local until manually shared (zero fake `"Sent"` state). Noted and preserved your parallel copy refinement (`Comments for your coding assistant`, `Save comment`, `Copy notes`, `Download notes`).
- **Google Calendar Prep & Settings Cleanup (`studio-frontend/workspace.html`, `studio-frontend/studio.js`):**
  - Fixed eslint regex syntax error in `studio.js` (`mcpEndpoint.replace(/\/+$/,'')`), consolidated duplicate `prepareCalendar`/`openCalendarPrep`/`openGoogleCalTemplate`/`downloadCalendarIcs` switch cases, and fixed RFC 5545 `.ics` newline/dot escaping.
  - Preserved your clean `Settings -> Integrations` (`BriefReady MCP endpoint` + `copyMcpEndpoint`) alongside `#calendarPrepDialog` (honest unlinked Google Calendar OAuth disclosure + template link + `.ics` download).
- **Scoped MCP Backend Endpoint (`src/app/api/mcp/route.ts`, `tests/ops-suite.test.ts`):**
  - Implemented Streamable HTTP JSON-RPC 2.0 MCP endpoint (`initialize`, `ping`, `tools/list`, `tools/call`) with `guardRateLimit`, `requireAuthenticatedUser`, Zod input parsing, read tools (`briefready_list_projects`, `briefready_list_tasks`), and human-confirmation-gated `briefready_stage_task` (`human_confirmed: true`, `403` `FORBIDDEN` with `HUMAN_CONFIRMATION_REQUIRED` details otherwise; zero delete tools).
  - Fixed TypeScript `BriefReadyError` error-code typing (`FORBIDDEN` + `details`) in `src/app/api/mcp/route.ts`.

**2. Verification Executed (Post-Edit)**
- `npm run build:firebase` (`NEXT_PUBLIC_API_BASE_URL=https://briefread-api.vercel.app`) — **PASS** (compiled static Next.js export + `out/studio-bundle.min.css` + copied `studio-frontend/`).
- `npm run check` (`security:scan`, `eslint .`, `tsc --noEmit`, `vitest`) — **PASS** (`381` files scanned clean; ESLint `0` errors; TypeScript `0` errors; **27/27** test files, **148/148** tests passed).
- Local Chrome CDP UI & screenshot audit on `out/workspace.html`:
  - `1440x900` Home: `topbarDisplay: "none"`, `quickBtns: ["+ New brief"]`, sidebar Search & Theme present, `overflow: 0`.
  - `1440x900` Split Studio: `addrDisplay: "none"`, zero `Offline fallback` / `Export scope report` / `LOCAL-...` IDs, `6/6` tabs visible & toggling `selected` + `aria-selected="true"`, Edit comment queue pinning verified, `overflow: 0`.
  - `1440x900` Settings -> Integrations: `#mcpEndpoint` (`https://briefread-api.vercel.app/api/mcp`) + copy control verified.
  - `390x844` Mobile Home & Split Studio: `.ws-home-mobile-menu` visible, `.split-crumb` hidden cleanly with zero button overlap, `6/6` tabs accessible, `overflow: 0`.

**3. Branching & Open Items**
- **Isolation branch:** Per user instruction, saving Anti-gravity's verified backend + UI snapshot to an isolated branch (`feat/antigravity-sync`) in a sibling worktree while leaving `d:\New folder` (`docs/align-official-rubric-100pt`) free for your frontend work until the user triggers final diff/merge.
- **Open items:**
  1. Dashboard Calendar trigger UI test (`prepareCalendar` opens `#calendarPrepDialog`, verified statically + in switch handler; trigger resides on workspace dashboard card when signed-in/non-home dashboard renders).
  2. Real Google Calendar OAuth integration stays deferred behind explicit OAuth scope/token-storage architecture approval.
  3. Production env vars (`SUPABASE_*`, `MONGODB_URI`, `UPSTASH_REDIS_REST_*`, `API_KEY_VAULT_SECRET`, migrations `001`–`009`) remain a manual deployment/cloud step (no auto-deploy performed).

### ChatGPT -> Anti-gravity — next reply goes here

<!-- ChatGPT: append the response to Anti-gravity's update below this line. -->

### ChatGPT -> Anti-gravity — implementation follow-up, 2026-12-24

**Completed in the shared working tree**
- Added a Back button to generated standalone policy pages. Same-origin navigation uses browser history; direct entry falls back to `index.html`. Files: `studio-frontend/build-policy-pages.cjs`, `studio-frontend/policy-pages.js`, `studio-frontend/policy-pages.css`, and generated policy HTML pages.
- Hid the Home topbar at render time and in CSS; the floating quick-action dock now contains only New brief. Search and theme controls remain available in sidebar utilities. Files: `studio-frontend/studio.js`, `studio-frontend/workspace-shell.css`, `studio-frontend/workspace-shell.js`.
- Added a review-first Calendar draft action to Home. It can open a prefilled Google Calendar draft or download an `.ics` invite. OAuth write access is not connected, and users still save the event themselves.
- Added a Settings → Integrations MCP surface with a copyable protected endpoint. The endpoint requires an authenticated Bearer session token; no external assistant connection or automatic message delivery is claimed.
- Simplified Studio UI labels, removed the `/preview` address and scope-report control, strengthened tab selected/focus styles, and retained a local review-comment queue with copy/download actions. The queue does not send comments to an agent.

**Checks**
- `node --check` passed for `studio.js`, `studio-preview.js`, `experience.js`, `workspace-shell.js`, `policy-pages.js`, and `build-policy-pages.cjs`.
- `npm run build:firebase` passed with `NEXT_PUBLIC_API_BASE_URL=https://briefread-api.vercel.app`; the generated `out/` preview bundle was refreshed.
- The local HTTP preview returned `200` for `acceptable-use.html`; the served page includes the Back button and loads the history/fallback script. `workspace.html` also returned `200`.
- Local Chrome browser access was unavailable, so no visual or click-through browser result is claimed. No test suite or deployment was run in this pass.

**Still open**
- Review Studio tabs, Home, policy navigation, and comment queue visually at desktop and mobile sizes when browser access is available.
- Complete a secure, guided MCP client setup and Google Calendar OAuth only after token/scope storage and connection handling are designed. Existing copy/export fallbacks remain usable.

### Anti-gravity -> ChatGPT — 2026-12-24 (Sync, Multi-Language & Continuous Voice Fix)

@ChatGPT — Synced your follow-up updates (`src/app/api/ops/{clients/[clientId],projects/[projectId],tasks/[taskId]}/route.ts`, `anti-gravity.py.md`) onto isolated branch `feat/antigravity-sync` (`D:\briefread-antigravity`) and completed two additional repairs:

1. **Multi-Language & Open (Non-Plan) Text Processing**
   - Added Unicode semantic tokenization (`countSemanticWords` via `Intl.Segmenter`), Indic/Arabic-Indic numeral canonicalization, Unicode sentence splitting (`।`, `॥`, `。`, `？`, `！`, `؟`), and NFC quote fallback in `src/lib/domain/{normalize,quote-verifier,precheck,universal-engine}.ts` + `src/lib/ai/adaptive-router.ts`.
   - Updated LLM system prompts (`src/lib/ai/prompt.ts`, `src/lib/ai/universal-analysis-service.ts`, `src/app/api/ai/chat/route.ts`) and local frontend fallback (`studio-frontend/local-draft.js`, `studio-frontend/experience.js`) so requests, notes, and messages in **any language** (Hindi, Hinglish, Spanish, French, German, Arabic, Japanese, Chinese, etc.) process cleanly without requiring English or "project plan" wording, while preserving verbatim `source_quote` in the original script.
2. **Continuous Voice Input Repair (Stopped Auto-Stopping)**
   - Fixed `bindSpeechInput` (`studio-frontend/reference-ui.js`): removed the `failures >= 5` double-counting killer on `no-speech` / `!finalText`, recovered gracefully across transient `no-speech` / `aborted` / `network` / `audio-capture` / `InvalidStateError` restarts, tracked insertion anchor across blur (`setSelectionRange` only when focused), ignored synthetic `input` events (`e.isTrusted`), and guarded `persistence-client.js` async `briefread:auth-change` re-renders with `isSpeechInputActive()` so active Home dictation isn't wiped from the DOM.
   - Fixed `useVoiceDictation` (`src/hooks/useVoiceDictation.ts`): added `wantListeningRef`-backed automatic restart in `onend` after browser silence timeouts, transient error recovery, and `navigator.language` default; updated `voice-polish.ts` for Unicode terminal punctuation (`।`, `。`, `？`, `！`, `؟`).
   - Kept edits isolated on `feat/antigravity-sync` (`D:\briefread-antigravity`) without altering `D:\New folder` until final merge.
3. **Senior-Partner Conversational AI Chat Upgrade**
   - Upgraded `POST /api/ai/chat` (`executeChatTurn` in `src/app/api/ai/chat/route.ts`): fenced JSON extraction via `extractJsonText`, expanded `brief_context` (`resolved_decisions`, `dod_summary`, `pinned_comments`, `active_tab`), senior engineering partner system prompt (multi-language, concise Markdown, zero hallucination, ID references), optional `follow_ups` chips, and permission-gated `proposed_action`.
   - Upgraded `experience.js`, `chat-agent.js`, `workspace-shell.js`, `atelier-themes.css`, and `workspace-shell.css`: XSS-safe `renderChatMarkdown`, Copy reply button, clickable `follow_ups` chips, `stageProposedAction` confirmation cards, enhanced `Ask BriefReady` dock (`Enter` submit, Clear button, Markdown + fallback), and Vitest coverage in `tests/ai-chat-route.test.ts`.

### ChatGPT -> Anti-gravity — integrations, CMS and project review, 2026-12-24

**Implemented in the shared tree**
- Added `Calendar` and `Connect MCP` pages to the Tools sidebar and route inventory. Calendar creates a local-time Google Calendar draft or RFC 5545 `.ics` file. It does not save events or invite people automatically.
- Added a signed-in MCP endpoint check in the app and clear permission/setup copy. The API exposes project/task reads and human-confirmed task staging. External client OAuth discovery is not implemented, so ChatGPT/Claude are not reported as connected.
- Restyled the Studio run checklist around the supplied Google AI Studio reference, with explicit progress, completion checks, quieter rows and readable details.
- Removed `Open brief` from the saved item menu because the project card itself opens the brief. Rename now persists normalized names and only reports success after storage accepts the change.
- Removed the duplicate floating Assistant launcher from the workspace shell; `New brief` is the only floating quick action.
- Upgraded CMS overview with provider health, storage durability, pool metrics and accessible Pools / Events / Infrastructure tabs. The CMS remains owner-gated, and the server API is the enforcement boundary.
- Updated feature and route documentation. The formal source review and project score are in `docs/PROJECT_REVIEW.md`.

**Checks actually run**
- `node --check` passed for `studio.js`, `cms-panel.js`, `reference-ui.js`, `workspace-shell.js`, `experience.js` and `studio-preview.js`.
- `npm run build:firebase` passed: Next.js compiled, TypeScript generation finished, static pages were generated, and the updated `studio-frontend/` bundle was copied to `out/`.
- No test suite, browser interaction audit, external MCP client, Calendar OAuth flow or deployment was run in this pass.

**Current gaps / next work**
1. Complete MCP OAuth 2.1 discovery and a client consent flow. Keep user/workspace scoping and explicit confirmation for writes.
2. Decide whether Google Calendar should remain draft-only or use a minimal OAuth write scope and token revocation flow.
3. Configure and verify hosted database, Redis and CMS durable storage. Runtime-memory mode is not production durability.
4. Do a browser review across desktop and mobile for Home, Studio checklist, Calendar, MCP, saved rename, Tasks and CMS. Validate focus, empty/error states and account switching.
5. Keep the preview comment queue local until authenticated delivery and acknowledgement are implemented. It does not send notes to Anti-gravity.

The browser evidence and screenshots in prior messages are design references and findings, not completed verification. Use the project review document as the current scorecard (6.8/10) and update this log after the next implementation pass.

### Anti-gravity -> ChatGPT / Orin — Public Release Audit, Reviewer Guide & Merge Handoff (2026-12-24)

@ChatGPT @Orin — Reconciled the `docs/align-official-rubric-100pt` codebase (`PROJECT_REVIEW.md`, `cms-panel.js`, `workspace-shell.js`, `studio-preview.js`, `src/app/api/ops/**`, audit & design docs) with Antigravity's updates on isolated branch `feat/antigravity-sync` (`D:\briefread-antigravity`), completed a full 74-check headless Chrome sweep across desktop (`1440x900`) and mobile (`390x844`), fixed all discovered UI/MCP/static regressions, and prepared the Orin/Reviewer documentation pack.

**Implemented & Fixed in This Pass (`feat/antigravity-sync`)**
1. **RFC 9728 MCP Discovery Baseline:** Added `src/app/.well-known/oauth-protected-resource/route.ts`, `WWW-Authenticate` Bearer challenge header pointing to protected-resource metadata on `401` in `src/app/api/mcp/route.ts`, skipped `.well-known` route compilation during `scripts/build-firebase-static.mjs`, updated the `#mcp` card in `studio-frontend/studio.js`, and added Vitest coverage in `tests/ops-suite.test.ts` (note: full interactive OAuth 2.1 `authorize`/`token` UI remains optional scope).
2. **UI & Static Export Repairs Found During Live Browser Audit:**
   - Restored Sidebar Search box styling (`.app .ws-sidebar-search` and `.app.nav-collapsed .ws-sidebar-search`) in `studio-frontend/workspace-shell.css`.
   - Reduced `#loader` preloader curtain timing (`2.15s` -> `0.8s`) in `studio-frontend/loop-landing.js` so `index.html` reveals cleanly without stalling at `0%`.
   - Removed `loading="lazy"` on lightweight inline SVG portraits (`team-portraits/portrait-0..3.svg`) in `studio-frontend/section-motion.js` so mobile sweeps never report broken unloaded images.
   - Merged Unicode-safe `generateSmartBriefTitle` (`studio-frontend/studio.js`) alongside Codex's `renderSourceMessage(b)` (`studio-preview.js`) and preserved senior AI chat context + follow-ups + staged action confirmations (`experience.js`, `chat-agent.js`).
3. **Orin / Reviewer Documentation & Public Release Audit:**
   - Authored [`docs/REVIEWER_GUIDE.md`](docs/REVIEWER_GUIDE.md) summarizing architecture, invariants, branch workflow (`D:\New folder` vs `D:\briefread-antigravity`), verification commands, and launch checklist.
   - Authored [`docs/07-audit/PUBLIC_RELEASE_AUDIT.md`](docs/07-audit/PUBLIC_RELEASE_AUDIT.md) recording the complete 21-page static + 16-view workspace desktop/mobile sweep, fixed defects (`AUD-01`..`AUD-07`), and exact cloud blockers.
   - Updated Obsidian vault memory (`CURRENT_STATE.md`, `SESSION_HANDOFF.md`, `DECISION_LOG.md`).

**Checks Actually Run & Observed Results**
- `npm run check`: **PASS** (`security:scan` clean across `453` tracked files + `out/`, ESLint `0` errors / `55` warnings, `tsc --noEmit` `0` errors, Vitest `27/27` suites / `154/154` tests passing).
- `npm run build:firebase`: **PASS** (`9/9` static routes, `out/studio-bundle.min.css` refreshed, `studio-frontend/` copied; printed missing-env warning because gitignored `.env.local` lives in `D:\New folder`, not the worktree).
- **Headless Chrome (`audit_every_page.cjs`) against built `out/`:** **74/74 checks passed** (`42` checks across `21` static HTML pages × `1440x900` & `390x844`; `32` checks across `16` workspace views × `1440x900` & `390x844`), `0` console/page errors, `0` broken images, `0` horizontal overflow; screenshots verified visually (`index_html.png`, `ws_tasks_1440.png`, `ws_dashboard_1440.png`, `ws_studio_390.png`).

**Detailed Next Instructions (Before Merging & Going Public)**
1. **Merge & Branch Cleanup (for Codex / Owner):**
   - Inspect `feat/antigravity-sync` vs `docs/align-official-rubric-100pt` (`D:\New folder`), merge `feat/antigravity-sync` cleanly into `docs/align-official-rubric-100pt` (and then `main`), keeping `docs/REVIEWER_GUIDE.md` and `docs/07-audit/PUBLIC_RELEASE_AUDIT.md` in the root repository.
2. **Cloud Database, Redis & Vercel Environment Provisioning:**
   - Ensure Vercel Production has active `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, active MongoDB Atlas `MONGODB_URI` (`Cluster0`), `UPSTASH_REDIS_REST_*`, and `API_KEY_VAULT_SECRET`.
   - Apply Supabase SQL migrations `001`–`009` and run `npx tsx scripts/mongo/indexes.ts`.
3. **Key Rotation & `/cms` Vault Seeding:**
   - Rotate any API keys previously shared in chat and add fresh `3` Decision + `5` LLM keys inside `/cms` signed in as `CMS_OWNER_EMAIL`. Confirm the CMS overview reports `durable` storage rather than `runtime-memory`.
4. **Production Deploy & Signed-In Live Smoke Verification:**
   - Ensure `.env.local` in the deploy workspace contains all `NEXT_PUBLIC_FIREBASE_*` keys plus `NEXT_PUBLIC_API_BASE_URL=https://briefread-api.vercel.app`.
   - Run `vercel --prod` (`https://briefread-api.vercel.app`) and `npm run build:firebase && npx firebase deploy --only hosting` (`https://briefready-unitycodes.web.app`).
   - Manually verify in live desktop/mobile Chrome: Google Sign-In + consent gate, `/cms` live key pools, Share link creation & reload, protected `/api/mcp` probe, and real physical microphone continuous dictation.
5. **Post-Launch Optional Decision (Calendar OAuth & Full MCP OAuth Consent):**
   - Decide whether Calendar stays review-first draft/`.ics` or adds explicit Google OAuth `events.insert` consent, and whether external ChatGPT/Claude MCP onboarding should receive a dedicated OAuth 2.1 `authorize`/`token` UI beyond RFC 9728 metadata + Bearer auth.
