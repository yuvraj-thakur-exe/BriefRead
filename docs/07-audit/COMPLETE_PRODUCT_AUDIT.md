# Complete Product Audit — BriefReady

**Audit Date:** 2026-12-23  
**Authoritative Deployed Frontend:** `https://briefready-unitycodes.web.app/` (`studio-frontend/` overlaid into `out/` by `scripts/build-firebase-static.mjs`)  
**Deployed Backend API:** `https://briefread-api.vercel.app/` (`48` Next.js Node route handlers)  
**Verified Baseline Commit:** `d6583c3` (`docs/align-official-rubric-100pt`, live stylesheet hash `studio-bundle.min.css?v=85a24cb7` matches local `out/index.html`)  
**Baseline Automated Checks Run:**
- `npm run security:scan`: PASS (`346` tracked files + `out/`)
- `npm run lint`: PASS (`0` errors, `34` warnings — unused globals across concatenated `studio-frontend/` scripts)
- `npm run typecheck`: PASS (`0` errors)
- `npm run test`: PASS (`24/24` suites, `134/134` tests)
- `GET https://briefread-api.vercel.app/api/health`: `200 OK` (`gemini` + `openrouter` + `gemini-decision-2` configured; `auth.firebase_configured=false`, `auth.supabase_configured=false`, `persistence.supabase_configured=false`, `persistence.mongodb_configured=false`, `rate_limiter.backend=memory_fallback`)

## Source-of-Truth Documentation Check

All requested reference documents were located and read:
- `README.md`, `AGENTS.md`, `ARCHITECTURE.md` (repo root)
- `memory/obsidian-vault/00-dashboard/PROJECT_MEMORY.md`
- `memory/obsidian-vault/00-dashboard/CURRENT_STATE.md`
- `memory/obsidian-vault/01-decisions/DECISION_LOG.md`
- `docs/01-product/PRD.md`, `docs/01-product/ACCEPTANCE_CRITERIA.md`
- `docs/02-technical/TRD.md`, `docs/02-technical/API_SPECIFICATION.md`
- `docs/04-quality/TEST_STRATEGY.md`

**Deployment Parity Finding (CRITICAL):**  
The root `/` deployed to Firebase Hosting is **`studio-frontend/`** (bundled vanilla JS/CSS), while `/cms`, `/freelancer`, `/signin`, `/policies`, and `/welcome` are Next.js static export routes under `src/app/`. Both `studio-frontend/` and React components (`src/components/AnalyzingStudioView.tsx`, `src/components/Workspace.tsx`) must stay clean and free of deprecated controls (`Remix`, fake Share).

---

## Inventory & Classification of Every Visible Control

| Surface | Control / Action | File | Current Classification | Root Cause | Repair Plan |
|---|---|---|---|---|---|
| Global Sidebar | `New brief`, `My briefs`, `Sample gallery`, `Dashboard` | `studio-frontend/reference-ui.js` | Fully functional | — | Verify active states + history stack |
| Global Sidebar | `Active brief` badge row | `studio-frontend/reference-ui.js` | Fully functional | — | Keep synchronized with artifact store |
| Global Sidebar | `Client plugins`, `Freelance workspace`, `Permissions` | `studio-frontend/reference-ui.js` | Fully functional | — | Upgrade Plugins with Edit/Preview tabs |
| Global Sidebar Footer | `Activity`, `Settings`, `Search (Ctrl+K)`, `Help`, `Policies`, `Vault` (owner only) | `studio-frontend/reference-ui.js` | Fully functional | — | Confirm destinations & keyboard access |
| Topbar | Settings icon, Menu toggle, Breadcrumb title | `studio-frontend/index.html`, `studio.js` | Fully functional | — | Keep `document.title` synced on nav |
| Split Studio Header | `← Back` | `studio-frontend/experience.js`, `studio.js` | **Partially functional** | `lastNonStudioPage` is a single in-memory variable lost on reload and lacks multi-step stack/filter/context restoration | Replace with `sessionStorage` navigation stack preserving page, brief ID, active tab, and filter |
| Split Studio Header | Clickable brief title rename | `studio-frontend/experience.js` | **Partially functional** | Saves `custom_title` to brief but loses title/custom overrides on reload unless saved to artifact store | Persist inside centralized `artifact-store.js` with audit event |
| Split Studio Header | `Report` button | `studio-frontend/studio-preview.js` | **Incorrectly navigated / Misleading** | Opens an Executive Scope HTML/print preview instead of submitting a real bug/feedback report | Build `POST /api/reports` + accessible issue Report dialog with categories, context, ref ID, and honest `503` unavailable state; move Scope Report under Export/Preview |
| Split Studio Header | `Share` button | `studio-frontend/studio-preview.js` | **UI-only / Placeholder** | Copies local Markdown or `#studio` URL (no server share token, no access control, no expiry/revocation) | Build `POST/GET/DELETE /api/share` with SHA-256 hashed opaque tokens, private-by-default access control, expiry, revocation, Web Share API, clipboard fallback, and honest `503` when DB unconfigured |
| Split Studio Header | `Export` button | `studio-frontend/experience.js` | Fully functional | Jumps to `Code / ZIP` tab | Keep aligned with unified manifest |
| React Studio Header | `Remix` button & `onRemix` prop | `src/components/AnalyzingStudioView.tsx`, `src/components/Workspace.tsx` | **Deprecated remnant** | Still present in React component (already removed from `studio-frontend/`) | Remove button, `onRemix` prop, unused `GitBranch` icon import, and caller handler |
| Split Studio Tabs | `Preview` | `studio-frontend/studio-preview.js` | **Partially functional** | Supports basic inline text editing of title/summary/5 stages/req/dec/q/excl, but lacks links/images/alt/buttons/lists/tables/edge connections/layout editing, undo/redo, persistence across reload, and structured AI diff sync | Upgrade with centralized `artifact-store.js`, safe typed element editor, flowchart node+edge editor, undo/redo, dirty/needs-sync badges, and `POST /api/ai/sync-edit` approval diff modal |
| Split Studio Tabs | `Prompt` | `studio-frontend/studio-preview.js` | **Partially functional** | Bottom `Copy Prompt` works, but edits are not persisted across reload or marked stale when Preview changes | Derive from `artifact-store.js`, show stale/needs-sync state, persist overrides, verify clipboard copy feedback |
| Split Studio Tabs | `Questionnaire` | `studio-frontend/studio-preview.js` | **Partially functional** | `short_message` format silently truncates to top 5 questions so `Copy All Questionnaire` omits remaining active questions in Short mode | Always copy ALL active questions on `Copy All Questionnaire` regardless of format toggle; support inline edit/add/remove + persistence |
| Split Studio Tabs | `AI README` | `studio-frontend/studio-preview.js` | **Partially functional** | Raw `<pre>` markdown only (no rendered Markdown preview), manual edits not persisted across reload | Add safe escaped Markdown rendered preview + Edit toggle + preserve human edits + bottom `Copy AI README` + download |
| Split Studio Tabs | `Code / ZIP` | `studio-frontend/studio-preview.js`, `studio.js` `zip()` | **Broken parity / Missing IDE features** | Flat file list (no nested folders), `zip()` replaces `/` with `_` destroying directory structure, no syntax highlighting/Markdown preview/JSON formatter, no secret exclusion guard, no path-traversal rejection | Unify behind `artifact-manifest` with nested folders (`docs/...`, `data/...`), expandable tree, syntax highlighting, Markdown preview, JSON format/validate, safe ZIP preserving nested dirs, secret scan filter, and `fflate` unzip parity test |
| Split Studio Tabs | `Plugins` | `studio-frontend/client-tools.js`, `studio-preview.js` | **Partially functional** | Shows contact cards + composer, lacks per-plugin dedicated `Edit` / `Preview` tabs, unsaved-change warnings, validation, and version history | Add per-plugin selection → `Edit` / `Preview` sub-tabs, template/config editor, unsaved warnings, version history, and persistent reload state (keep real draft-link semantics; no fake integrations) |
| Split Studio AI Chat | `sendStudioMessage()` | `studio-frontend/experience.js` | **Broken error handling** | `catch {}` silently swallows API failures and emits local fallback replies; blurs analysis vs note vs applied edit | Explicitly surface HTTP `400/401/403/409/422/429/500/503`/timeout errors, preserve user message with Retry, badge message roles (`Note`, `Analysis`, `Proposed Edit`, `Applied`, `Error`), never fake success |
| Split Studio AI Chat | `Ask AI` on requirement line | `studio-frontend/studio-preview.js`, `experience.js` | Fully functional | — | Keep intact alongside error handling fixes |
| Split Studio AI Chat | Helpful / Needs improvement thumbs | `studio-frontend/experience.js` | Fully functional (local UI state) | Keep separate from `Report` issue dialog | Verified separate |
| Client Plugins Page | Contact CRUD + Reply Matcher + Inbox Queue | `studio-frontend/client-tools.js`, `chat-agent.js` | Fully functional | — | Add per-plugin Edit/Preview + unsaved guard + version history |
| Delivery Tools | Task Plan, DoD, Change Orders, IDE Blueprint, Export Center | `studio-frontend/delivery-tools.js` | Fully functional | Blueprint list should match unified ZIP manifest | Wire `buildArtifactManifest` + `Scope Report` button inside Export Center |
| Freelance Toolkit | 2-col tabbed form + prompt/proposal/checklist/delivery check | `studio-frontend/freelance.js` | Fully functional | — | Verify responsive widths `360px`–`1440px` |
| Onboarding / Sign-In / Account | Google Sign-In + preferences | `studio-frontend/onboarding.js`, `firebase-auth-bridge.js` | Fully functional | — | Verify guest & signed-in labels |
| Settings | Service health + Owner diagnostics | `studio-frontend/studio.js` | Fully functional | — | Verify owner-only gating |
| Owner Vault | `/#cms` + `/cms` | `studio-frontend/cms-panel.js`, `src/app/cms/` | Fully functional | Fail-closed `401`/`403` verified | Keep untouched |
| Policies & Terms | 5 documents + landing modal | `studio-frontend/policies.js` | Fully functional | — | Keep intact |
| Responsive Testing | `scripts/e2e-smoke.mjs` | `scripts/e2e-smoke.mjs` | **Partially functional** | Only tested `1440×900` and `390×844` render checks | Expand to `1440×900`, `1024×768`, `768×1024`, `390×844`, `360×800` + interactive workflow checks |

## Known Cloud Environment Gaps (External User Action)
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `MONGODB_URI`, `UPSTASH_REDIS_REST_*`, and storage credentials are not yet provisioned on Vercel Production (`GET /api/health` confirms `supabase_configured: false`, `mongodb_configured: false`).
- Therefore, Share links (`POST/GET/DELETE /api/share`) and Issue Reports (`POST /api/reports`) will persist durably in MongoDB once `MONGODB_URI` is configured, and **honestly return `503 PERSISTENCE_UNAVAILABLE`** in unprovisioned environments — zero fake tokens or silent local mocks pretending a server saved them.
