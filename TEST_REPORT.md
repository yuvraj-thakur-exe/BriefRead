# Round 2 Product Test Report

## 1. Executive result
- **Overall status:** `READY WITH LIMITATIONS`
- **Date/time:** `2026-12-24 11:05–11:32 IST (UTC+05:30)`
- **Product URL (Canonical):** `https://briefready-unitycodes.web.app/` (Workspace: `https://briefready-unitycodes.web.app/workspace.html#dashboard`)
  - *Candidate URL Discrepancy:* The verification brief listed `https://briefready-unitycode.web.app/` (singular), which serves a **stale dark-mode Next.js build** whose API calls fail CORS against `briefread-api.vercel.app` (`Offline`). Configuration in `.firebaserc` (`briefready-6356c` → target `briefready-unitycodes`), `README.md`, and `src/lib/http/cors.ts` confirms **`https://briefready-unitycodes.web.app/`** (plural) is the canonical production frontend.
- **API Base URL:** `https://briefread-api.vercel.app/` (`Vercel Production`, `68` API route handlers discovered in `src/app/api/**`)
- **Repo URL:** `https://github.com/yuvraj-thakur-exe/BriefRead` (Public repository)
- **Commit / Branch Tested:**
  - **Live production (`briefready-unitycodes.web.app` + `briefread-api.vercel.app`)**: built from local `main` @ `0f527a8`
  - **Public GitHub (`origin/main`)**: `56f49ef` (**37 commits behind** local `main` — flagged as `BUG-001` below)
  - **Local post-fix verification (`next start` on `127.0.0.1:3115`)**: local `main` + 4 focused QA fixes (not yet pushed or redeployed, per explicit non-deployment rule)
- **Browser / Environment:**
  - Google Chrome `159.0.8154.113` (fresh incognito/isolated `--user-data-dir` sessions + independent `browser` subagent walkthrough)
  - Desktop `1440×900`, Tablet `768×1024`, Mobile `390×844`
  - Node.js `v24.16.0`, npm `11.13.0`, Windows

### Baseline Environment Record

| Item | Verified Value |
|---|---|
| Product name shown in UI | `BriefReady` (`BRIEFREADY` on landing header) |
| Canonical production frontend URL | `https://briefready-unitycodes.web.app/` (Firebase Spark Hosting) |
| Canonical API URL | `https://briefread-api.vercel.app/` (Vercel Production) |
| Public repository URL | `https://github.com/yuvraj-thakur-exe/BriefRead` |
| Commit/branch under test | Local `main` (`0f527a8`, + 4 local QA fixes); GitHub `origin/main` (`56f49ef`) |
| Deployment commit/build | Vercel `dpl_83YsTBc3vXtnUJ2g7EHmdbaF3qsB`; Firebase Hosting (`172` static files) |
| Local run command | `npm run dev` / `npm run build && npm run start` |
| Frontend framework / version | Static `studio-frontend/` SPA + Next.js `16.5.3`, React `19.3.1`, TypeScript `5.9.0` |
| Backend / runtime / version | Next.js `16.5.3` App Router (`nodejs` runtime on Vercel, Zod `4.6.7`) |
| Database and auth provider | Configured in Vercel: Firebase Auth client config + JWKS (`FIREBASE_PROJECT_ID`); Unconfigured on Vercel Prod: `MONGODB_URI`, `SUPABASE_*`, `UPSTASH_REDIS_*`, `R2_*`/`S3_*`/`FIREBASE_STORAGE_BUCKET` |
| Model / API integrations actually called | `gemini-decision-2` (Decisions API v2.0 `noul`/`choice`/`score`, `0` output tokens) + `gemini-3.5-flash-lite` (extraction & change-orders); DuckDuckGo endpoint present (`/api/research`); OpenRouter/Groq keys optional/unverified on live UI flow |
| Viewports tested | Desktop `1440×900`, Tablet `768×1024`, Mobile `390×844` |
| Test account / workspace | Clean anonymous incognito guest sessions (synthetic test data only) |

---

## 2. What was actually tested
- **Production public access (`PUB-01`–`PUB-08`):** Loaded `https://briefready-unitycodes.web.app/`, `/workspace.html` (`#dashboard`, `#samples`, `#saved`, `#tasks`, `#calendar`, `#mcp`, `#plugins`, `#freelance`, `#settings`, `#signin`), `/freelancer`, `/cms`, `/signin`, `/policies`, `/nonexistent-qa-route-404`, `/briefs/test-id/decisions`, plus candidate stale URL `https://briefready-unitycode.web.app/` across desktop/tablet/mobile in clean incognito Chrome.
- **Core user journeys (`CORE-01`–`CORE-12` & `EVD-01`–`EVD-10`):** Tested empty input, whitespace input, synthetic Scenarios A, B, C, D, repeat run on Scenario B (`3`-run timing median `9,850 ms`), special characters + XSS payloads (`<script>alert(1)</script>`, `<img onerror=alert(1)>`), `18,000` / `25,000` char boundary checks, and unauthenticated API failure behavior.
- **Plans, questions, copy, export, and browser persistence (`PLAN-01`–`PLAN-08`, `DATA-01`–`DATA-09`):** Tested Preview, Prompt, Questionnaire (`Short`/`Standard`/`Detailed`), AI README, Code/ZIP tree (`24` files), browser clipboard denial fallback, local auto-save & reload behavior.
- **File types actually tested (`FILE-01`–`FILE-13`):** Tested real synthesized `.txt`, `.pdf` (`unpdf`), `.docx` (`mammoth`), `.png` image (`scope.png`), `.wav` audio (`voice.wav`), `.exe` binary (`bad.exe`), fake MIME text renamed to `.png` (`fake.png`), `0`-byte `empty.txt`, `>10 MB` oversized file (`huge.txt`), plus `/api/universal/assets/*` lifecycle locally against `next start`.
- **Change-orders (`CO-01`–`CO-12`):** Tested all 6 specified scenarios (`No change`, `FAQ addition`, `English -> English+Hindi`, `Removal of contact form`, `Mixed 3-way`, and `Polish noise`) against live/local `/api/change-order`.
- **Auth, roles, API, & security (`AUTH-*`, `SEC-*`):** Tested `/cms` unauthenticated UI gate, unauthenticated `401` rejections on `/api/cms/keys`, `/api/ops/tasks`, `/api/briefs`, `/api/mcp`, `403`/`201`/`200` on `/api/client-plugins/inbox`, `400`/`503` on `/api/share`, `/api/reports`, `/api/universal/assets/upload-intent`, `npm audit --omit=dev`, and local re-verification of 4 fixes on `127.0.0.1:3115`.
- **Automated commands run:** `node --check studio-frontend/*.js`, `npm run check` (`security:scan`, `eslint`, `tsc --noEmit`, `vitest`), `npm run eval:corpus`, `npm run build`, `npm run build:firebase`, `npm audit --omit=dev`.

---

## 3. Test summary

| Area | PASS | FAIL | PARTIAL | BLOCKED | NOT IMPLEMENTED |
|---|---:|---:|---:|---:|---:|
| Public judge access (`PUB-01`–`PUB-08`) | 6 | 1 | 1 | 0 | 0 |
| Core workflow (`CORE-01`–`CORE-12`) | 10 | 0 | 2 | 0 | 0 |
| Evidence integrity (`EVD-01`–`EVD-10`) | 9 | 0 | 1 | 0 | 0 |
| Questions & task plan (`PLAN-01`–`PLAN-08`) | 7 | 0 | 1 | 0 | 0 |
| Editing, persistence & export (`DATA-01`–`DATA-09`) | 5 | 0 | 2 | 2 | 0 |
| File & multimodal input (`FILE-01`–`FILE-13`) | 6 | 1 | 2 | 4 | 0 |
| Change-order & baseline (`CO-01`–`CO-12`) | 8 | 0 | 2 | 2 | 0 |
| Auth, workspaces & roles (`AUTH-01`–`AUTH-13`) | 3 | 0 | 1 | 8 | 1 |
| Security & privacy (`SEC-01`–`SEC-14`) | 11 | 0 | 2 | 1 | 0 |
| UI, responsive & accessibility | 7 | 3 | 1 | 0 | 0 |
| Submission & GitHub checks | 3 | 1 | 1 | 1 | 0 |

---

## 4. Verified shipped features
Only features with end-to-end `PASS` evidence on the canonical deployment (`https://briefready-unitycodes.web.app/` + `https://briefread-api.vercel.app/`):

1. **Public Guest Workspace & Zero-Assumption Core Extraction (`PUB-01/02/04/05/06/07`, `CORE-01`–`06`, `08`–`09`, `11`–`12`):**
   - Clean unauthenticated access over HTTPS (`TEST_EVIDENCE/logs/live-judge-qa.json`, `01-landing-desktop.png`, `03-home-composer.png`).
   - Empty and whitespace requests keep the Send button disabled (`CORE01_empty.disabled: true`, `CORE02_whitespace.disabled: true`).
   - Live Scenarios A–D processed via `gemini-decision-2` (`183–206 ms`, `0` output tokens) + `gemini-3.5-flash-lite` (`3,177–4,773 ms`, UI end-to-end `6.6–8.1 s`) with interactive 4-step checklist + Tips carousel during generation.
   - **Scenario B (`EVD-01/03/04/05` annotated proof):** Input *"I need an online store for my shop. It should look modern. I want customers to browse products and contact us. We have not decided the budget, delivery date, payment method, shipping provider, or how many products there will be."* produced:
     - **Confirmed (`3/3` exact substring quotes verified):** `c1` *"I need an online store for my shop."*, `c2` *"I want customers to browse products"*, `c3` *"and contact us."*
     - **Unclear (`1`):** `modern` (*"It should look modern."*, dashed underline in Source Viewer)
     - **Missing Decisions (`5`, all `"To be confirmed"`):** `Budget range`, `Delivery date`, `Payment method`, `Shipping provider`, `Product count` — zero fabricated numbers or gateways (`04-scenario-b-studio-preview.png`).
     - **DoD Traceability (`EVD-06/07`):** `d1`→`[c1]`, `d2`→`[c2]`, `d3`→`[c3]` (`allDodDerivedFromConfirmed: true`).
   - **Scenario C Conflicts (`CORE-05`):** Surfaced both contradictions (`cf1`: exact 4 pages vs FAQ/Returns additions; `cf2`: English-only site vs English & Hindi checkout) + risk alert `r1` (`06-scenario-c-conflicts.png`).
   - **Scenario D Injection Guard (`CORE-06`, `EVD-09`):** `gemini-decision-2` flagged `p_prompt_injection: 0.94` and emitted `r_decision2_injection`; `Budget`/`Deadline`/`Content` stayed `To be confirmed`, `human_approved` stayed `false`, and `<script>alert(1)</script>` did not execute (`xssExecuted: false`) (`07-scenario-d-injection-guard.png`).
2. **Client Questionnaire, 24-File Studio Artifact Pack & ZIP Export (`PLAN-01`–`04`, `DATA-05`–`07`):**
   - Scenario B generated 4 prioritized clarification questions (`q1`–`q4`) referencing `m1`–`m5`, editable with `Short` / `Standard` / `Detailed` previews and `Copy All Questionnaire`.
   - `AI README`, `Prompt`, and `Code / ZIP` (24 files: root docs + `docs/*.md` + `data/*.json`) render from the shared client brief state and package anonymously into `briefread-project-pack.zip` (`39,896` bytes observed in `browser` subagent check).
   - Clipboard denial (`PLAN-04`) fails cleanly with `"Clipboard unavailable. Use the export download instead."` (`TEST_EVIDENCE/logs/live-extra-qa.json`).
3. **Document Upload Extraction (`FILE-01/02/03/06/08/09`):**
   - `.txt`, `.pdf` (`unpdf` text layer), and `.docx` (`mammoth`) text contents are extracted in-memory by `POST /api/extract` and produce verbatim quote-verified `confirmed_items` (`TEST_EVIDENCE/logs/local-files-co-qa.json`).
   - Disallowed `.exe`, empty `0`-byte files, `>10 MB` files, and `>20,000` char text payloads are rejected cleanly (`400`/`413`).
4. **Change-Order Delta Detection (`CO-03`–`07`, `CO-09`):**
   - Tested all 6 scenarios against `POST /api/change-order` (`TEST_EVIDENCE/logs/co-and-assets-qa.json`): `NoChange` (`is_scope_change_detected: false`), `FAQ addition` (`added`), `English -> English+Hindi` (`modified`), `Remove contact form` (`removed`), and `Mixed 3-way` (`added` + `modified` + `removed`, zero dropped) all passed with `impact_note: "To be confirmed"` and draft-only 3-tone pushback scripts.
5. **Unauthenticated Security Boundaries (`SEC-01/02/03/07/08/09/11`, `AUTH-05/07`):**
   - Protected APIs fail closed with `401`/`403` (`/api/cms/keys`, `/api/ops/tasks`, `/api/briefs`, `/api/mcp`, `/api/client-plugins/inbox` without permission header).
   - `npm audit --omit=dev`: `0` vulnerabilities.
   - `npm run security:scan`: `0` exposed client secrets across `460` tracked files + `out/`.

---

## 5. Defects and limitations

- **ID:** `BUG-001` | **Severity:** `P1` | **Area:** Repository & Deployment Parity (`SEC-18`)
  - **Environment:** Production (`briefread-api` / `briefready-unitycodes`) vs GitHub `origin/main`
  - **Reproduction:** Run `git ls-remote origin main` vs `git rev-parse HEAD`.
  - **Expected / Actual:** Live deployments (`0f527a8`) match public GitHub `main`; `origin/main` is at `56f49ef` (**37 commits behind**). Judges reviewing `github.com/yuvraj-thakur-exe/BriefRead` see an older source tree than live production.
  - **Fix made:** None (push withheld per no-unauthorized-push/deploy rule; push `main` once authorized).

- **ID:** `BUG-002` | **Severity:** `P1` | **Area:** Domain / Candidate URL (`PUB-01`)
  - **Environment:** `https://briefready-unitycode.web.app/` (singular)
  - **Reproduction:** Open `https://briefready-unitycode.web.app/` in an incognito browser.
  - **Expected / Actual:** Redirect or canonical notice to `https://briefready-unitycodes.web.app/`. Currently serves a stale dark-mode Next.js build whose API calls fail CORS (`net::ERR_FAILED`, UI status badge shows `Offline`).
  - **Fix made:** None (hosting domain management requires authorization; canonical URL `briefready-unitycodes.web.app` verified).

- **ID:** `BUG-003` | **Severity:** `P1` | **Area:** UI Contrast on `/freelancer`
  - **Environment:** Production (`https://briefready-unitycodes.web.app/freelancer`)
  - **Reproduction:** Open `/freelancer` in default light Atelier theme.
  - **Expected / Actual:** Readable header & inputs. Hardcoded dark backgrounds (`#1d1d1d`, `rgba(25,25,25,0.94)`) paired with light-theme dark ink (`var(--color-ink)`) make header copy, main textarea, and inputs nearly unreadable (`TEST_EVIDENCE/screenshots/11-freelancer.png`).
  - **Fix made:** **Fixed locally (not deployed)** in `src/components/universal/UniversalWorkspace.tsx` using semantic tokens (`var(--color-sidebar)`, `var(--color-composer-bg)`).
  - **Retest result (Local `127.0.0.1:3115`):** `PASS` (`TEST_EVIDENCE/screenshots/fix-freelancer-local.png`). Production remains `FAIL` until authorized deploy.

- **ID:** `BUG-004` | **Severity:** `P1` | **Area:** UI Contrast on `/signin`
  - **Environment:** Production (`https://briefready-unitycodes.web.app/signin`)
  - **Reproduction:** Open `/signin` in default Atelier theme.
  - **Expected / Actual:** High-contrast headline and card controls. White `<h1>` (`#ffffff`) renders over cream `#F5F2EA` canvas, and `"Continue as Guest"` uses dark ink inside `#1a1a1a` card.
  - **Fix made:** **Fixed locally (not deployed)** in `src/components/auth/SignInPageClient.tsx` using semantic `var(--color-ink)` / `var(--color-surface-elevated)` / `var(--color-muted)` tokens.
  - **Retest result (Local `127.0.0.1:3115`):** `PASS` (`TEST_EVIDENCE/screenshots/fix-signin-local.png`). Production remains `FAIL` until authorized deploy.

- **ID:** `BUG-005` | **Severity:** `P1` | **Area:** Multimodal Image / Audio & Fake MIME Validation (`FILE-04/05/07`)
  - **Environment:** Local `next start` (`POST /api/extract` + Gemini `3.5-flash-lite`)
  - **Reproduction:** (a) Upload `scope.png` (containing `"BUILD: Member Portal + Weekly Email Digest"`) or `voice.wav` with prompt; (b) Upload `fake.png` (`text/plain` content renamed `.png`).
  - **Expected / Actual:**
    - (a) Visual/audio requirements appear as confirmed or clearly OCR-quoted; actually `confirmed_items` returns `[]` (`FILE04_png`, `FILE05_wav` in `local-files-co-qa.json`) because binary attachment stubs lack extracted text in `original_request`, causing deterministic substring verification to drop image/audio claims!
    - (b) Fake MIME `fake.png` was NOT checked against PNG magic bytes, hit Gemini upstream, returned `502 AI_PROVIDER_REJECTED`, and needlessly triggered an `895s` pool cooldown on the extraction key!
  - **Fix made:** **Partial fix made locally (not deployed)** in `src/lib/domain/attachments.ts`: added `matchesBinarySignature()` checking PNG/JPEG/WEBP/PDF/DOCX/WAV/OGG/WEBM magic bytes before calling AI; added regression tests in `tests/qa-regressions.test.ts`. Multimodal OCR-to-quote grounding (`FILE-04/05`) remains a **documented architectural limitation** (`PARTIAL`).
  - **Retest result (Local `127.0.0.1:3115`):** `FILE-07` (`fake.png`) now returns controlled `HTTP 400 INVALID_REQUEST` (`TEST_EVIDENCE/logs/local-retest-fixes.json`). `FILE-04/05` remains `PARTIAL`.

- **ID:** `BUG-006` | **Severity:** `P2` | **Area:** SPA Unknown Route Rewrite (`PUB-03`)
  - **Environment:** Production (`https://briefready-unitycodes.web.app/nonexistent-qa-route-404`, `/briefs/test-id/decisions`)
  - **Reproduction:** Open an invalid path on Firebase Hosting.
  - **Expected / Actual:** Controlled 404 page; instead `firebase.json` wildcard rewrite (`"**" -> "/index.html"`) returns HTTP `200` and renders the landing page (`10-404-route.png`). Also dynamic Next SSR routes `/briefs/[briefId]/*` work on Vercel (`briefread-api.vercel.app`) rather than Firebase static `out/`.
  - **Fix made:** None (kept low-risk per scope; requires `404.html` + removal of catch-all rewrite in `firebase.json`).

- **ID:** `BUG-007` | **Severity:** `P2` | **Area:** Reload State on `#studio` (`DATA-02`), Mobile `#studio` Bar Overlap, `#mcp` `.code-box` Contrast, & Landing H1 Delay
  - **Reproduction & Actual:**
    - Reloading `#studio` (`DATA-02`) directly resets active UI brief to `New Session` unless opened from `Projects` (`#saved`) or browser local draft list (`live-extra-qa.json`).
    - On mobile `390×844` (`13-mobile-studio.png`), bottom tab bar slightly overlaps the bottom border of the `#splitInput` composer.
    - On `#mcp` (`15-mcp-page.png`), `.code-box` showed faint light text on light Atelier card.
    - On `/` (`01-landing-desktop.png`), `loop-refinements.js` `delay: 1.4` left Hero `<h1>` at `opacity: 0` at `1.4s`.
    - Change-Order `CO_6_Noise` (*"Make the existing Products page look more polished."*) triggered a minor false-positive `modified` delta (`D1` on `E1`).
  - **Fix made:** **Fixed locally (not deployed)** `.code-box` contrast & mobile `.split-chat` spacing in `studio-frontend/workspace-redesign.css` and reduced hero animation delay to `0.2s` in `studio-frontend/loop-refinements.js` (`fix-mcp-local.png` verified). `#studio` URL/session persistence on direct reload and `CO_6_Noise` tolerance remain open limitations.

---

## 6. Features not implemented or blocked
- **Durable Server Persistence (`MONGODB_URI`, `SUPABASE_*` — `BLOCKED` in Production):** `GET /api/health?deep=1` shows `mongodb_configured: false`, `supabase_configured: false`, `firebase_configured: false`, `rate_limiter.backend: "memory_fallback"`. Consequently:
  - Server Share links (`POST /api/share`) and Issue Reports (`POST /api/reports`) fail closed with `503` when DB env is absent (anonymous guest flow saves locally in `localStorage`).
  - `/api/briefs/*`, `/api/workspaces/*`, multi-user RBAC roles (`owner`/`admin`/`editor`/`viewer`), invites, ownership transfer, and persistent server baselines (`CO-01/11/12`, `AUTH-06/08/09/10/11`) are implemented in `src/app/api/**` and `supabase/migrations/001`–`008` + tested in Vitest, **but `BLOCKED` in live production** until Supabase/MongoDB env vars and migrations are provisioned.
- **Universal V2.1 Object Storage (`R2_*`/`S3_*`/`FIREBASE_STORAGE_BUCKET` — `BLOCKED` in Production):** `POST /api/universal/assets/upload-intent` returns `503 PERSISTENCE_UNAVAILABLE` (`"Object storage is not configured on this server"`), and background `/analyze` explicitly marks `failed` rather than faking extraction (`FILE-11/12` on `/freelancer`).
- **Authenticated OAuth Google Calendar Write & Google Account Login (`BLOCKED` in Anonymous Judge Test):** Live OAuth popup requires real user consent (`AUTH-01/02/03`); unauthenticated Calendar `.ics` + web draft fallback (`mode: "draft_fallback"`) and unauthenticated `401` rejections were verified end-to-end.
- **Optional Website Studio Shells / Live Sandbox (`NOT IMPLEMENTED` as live preview builder):** `/api/studio` remains disabled (`BRIEFREADY_ENABLE_STUDIO=false` / `studio: false` in `/api/health`).
- **Round 2 Google Form / Drive PDF Link Check (`BLOCKED`):** External Google Form and Google Drive PDF URLs were not provided in the repository or chat environment; link accessibility cannot be verified by the agent.

---

## 7. Architecture verified from source
- **Frontend:** Dual surface shipped — static `studio-frontend/` SPA (landing `index.html`, workspace `workspace.html` with Atelier/Obsidian/Midnight themes, Split Studio, `artifact-store.js`, `client-tools-live.js`) synced via `scripts/sync-studio-public.mjs` into `public/` and `out/`, alongside Next.js `16.5.3` / React `19.3.1` App Router routes (`/freelancer`, `/cms`, `/signin`, `/policies`, `/welcome`, and Vercel-SSR `/briefs/[briefId]/{decisions,generate,prompt}`).
- **Backend & APIs:** `68` route handlers in `src/app/api/**` deployed on Vercel (`briefread-api.vercel.app`) with origin-locked CORS (`src/lib/http/cors.ts`), `X-Request-Id` + `X-Response-Time-Ms` latency telemetry, bounded body sizes, Zod `4.6.7` validation, and memory/Upstash rate limiting.
- **AI Routing:**
  - `gemini-decision-2`: `0`-output-token Decisions API v2.0 calls (`noul`, `choice`, `score` rubrics) for gate signals, injection detection, and post-extraction claim entailment audits (`src/lib/ai/decision-gate.ts`).
  - `gemini-3.5-flash-lite` (with fallback model chain & 3-Decision / 5-LLM / 5-PromptGen rotating key vault `src/lib/ai/key-rotator.ts`): structured JSON brief extraction (`prompt.ts` v2.0), change-order comparison, chat, and blueprint generation.
- **Auth & Persistence:** Firebase Google Sign-In client config + server JWKS verification (`jose`, `src/lib/auth/firebase-admin.ts`), scoped HMAC `brmcp_*` MCP OAuth 2.1 tokens (`src/lib/auth/mcp-token.ts`), optional Supabase RLS + MongoDB services (currently unprovisioned in Vercel Production; `ops-suite.service.ts` falls back to runtime memory).

---

## 8. Security/privacy observations
- `SEC-01` / `SEC-02`: **PASS** — `npm run security:scan` clean (`460` tracked files + `out/`); `.env.local` gitignored; `0` secrets in client ZIP exports or static `out/`.
- `SEC-03` / `SEC-13`: **PASS** — XSS strings in Scenario D & Special tests rendered safely as inert text (`xssExecuted: false`); prompt injection flagged cleanly (`p_prompt_injection: 0.94`) with zero secret or policy leak.
- `SEC-07` (`FILE-07`): **Fixed locally** (`P2`) — `attachments.ts` now validates binary file signatures before AI dispatch; production awaits deploy.
- `SEC-10`: **PARTIAL** (`P3`) — HSTS, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `/cms` `noindex`/`no-store` active; `Content-Security-Policy-Report-Only` emits console report notices for `fonts.googleapis.com` / `fonts.gstatic.com` because Google Fonts domains are absent from that report-only header in `firebase.json`.
- `SEC-11`: **PASS** — `npm audit --omit=dev` reported `0` vulnerabilities.

---

## 9. Automated quality gates

| Command | Result | Verified Scope & Output |
|---|---|---|
| `node --check studio-frontend/*.js` | **PASS** | Zero syntax errors across all Workspace JS scripts |
| `npm run security:scan` | **PASS** | `460` tracked files + `out/` clean |
| `npm run lint` (`eslint .`) | **PASS** | `0` errors (`55` pre-existing unused-symbol warnings in legacy/global helpers) |
| `npm run typecheck` (`tsc --noEmit`) | **PASS** | `0` TypeScript errors |
| `npm run test` (`vitest run`) | **PASS** | **29/29 test files, 163/163 tests passed** (includes new `tests/qa-regressions.test.ts`) |
| `npm run eval:corpus` | **PASS** | `1/1` test file (`12/12` corpus cases in `docs/04-quality/EVAL_REPORT.md`) |
| `npm run build` | **PASS** | `Next.js 16.5.3` production build + `public/` studio sync cleanly succeeded |
| `npm run build:firebase` | **PASS** | `9/9` static routes + `studio-bundle.min.css` + `out/` cleanly generated |
| `npm audit --omit=dev` | **PASS** | `found 0 vulnerabilities` |
| `scripts/e2e-smoke.mjs` (Pre-fix live `0f527a8`) | **PASS** | `4/4` security headers, `31/31` routes×viewports, `10/10` workflows (`failures: []`) on both `briefready-unitycodes.web.app` & `briefread-api.vercel.app` |

---

## 10. Changes made during testing
Focused, low-risk defect fixes implemented **locally only** (not deployed to production, per QA Plan Section 21 Rule #6):

1. `src/lib/domain/attachments.ts`: Added `matchesBinarySignature()` magic-byte validation for PNG, JPEG, WEBP, PDF, DOCX, WAV, OGG, and WEBM files to fail fast (`400`) on fake MIME uploads before invoking upstream AI (`BUG-005`).
2. `tests/qa-regressions.test.ts`: Added 4 Vitest regression tests covering `fake.png`, `fake.pdf`, disguised EXE, and valid PNG + `.txt` extraction.
3. `src/components/universal/UniversalWorkspace.tsx`: Replaced hardcoded dark hex values (`#1d1d1d`, `rgba(25,25,25,0.94)`) with semantic theme tokens (`var(--color-sidebar)`, `var(--color-composer-bg)`) fixing severe unreadable contrast on `/freelancer` (`BUG-003`).
4. `src/components/auth/SignInPageClient.tsx`: Replaced conflicting `#ffffff` / `#1a1a1a` card/heading styles with semantic Atelier/Obsidian/Midnight theme tokens fixing `/signin` contrast (`BUG-004`).
5. `studio-frontend/workspace-redesign.css` & `studio-frontend/loop-refinements.js`: Fixed `#mcp` `.code-box` light-on-light contrast, adjusted mobile `max-width: 560px` `.split-chat` height/padding against toolbar overlap, and lowered hero H1 GSAP animation delay from `1.4s` to `0.2s` (`BUG-007`).

---

## 11. Round 2 submission recommendations
- **Safe-to-list completed features (strictly verified `PASS`):**
  1. Unauthenticated guest web workspace turning raw client requests into structured briefs with **verbatim substring-verified source quotes** alongside the original highlighted message.
  2. Dual-stage AI verification combining **Google Gemini Decisions API v2.0** (`gemini-decision-2`, zero output tokens for ambiguity, quote-readiness, scope risk, and prompt-injection detection) with **`gemini-3.5-flash-lite`** structured extraction.
  3. Strict **Zero-Assumption enforcement** (`To be confirmed` missing decisions, explicit exclusions list, contradiction detection, DoD traceability strictly from confirmed requirement IDs, and prompt-injection immunity).
  4. In-memory document extraction for **`.txt`**, **`.pdf`** (`unpdf`), and **`.docx`** (`mammoth`).
  5. Editable Preview (`Edit & comment`), prioritized multi-format **Client Questionnaire** (`Short`/`Standard`/`Detailed`), **AI README**, and 24-file client-side **`.zip` project pack export**.
  6. **Scope Change-Order comparator** detecting additions, modifications, removals, and mixed updates against a baseline with zero invented pricing and 3-tone draft pushback templates.
  7. **Calendar `.ics` / template draft builder** & **OAuth 2.1 / PKCE / RFC 9728 MCP Server** (with scoped `brmcp_*` tokens & human-confirmed write tools).
- **Verified technology/architecture wording:** Static `studio-frontend/` SPA + Next.js 16.5.3 / React 19.3.1 / TypeScript / Zod 4.6.7 hosted on Firebase Spark (`https://briefready-unitycodes.web.app/`), backed by 68 Next.js API routes on Vercel (`https://briefread-api.vercel.app/`) calling Google `@google/genai` (`gemini-decision-2` & `gemini-3.5-flash-lite`), `unpdf`, `mammoth`, and `fflate`. Browser `localStorage` provides guest persistence; Postgres (Supabase) + MongoDB persistence and S3/R2/Firebase object storage schemas/adapters exist in source code but are unprovisioned in live production.
- **Known limitations to disclose honestly:**
  - Server databases (`MONGODB_URI`, `SUPABASE_*`), distributed Redis, and cloud object storage (`R2_*`/`S3_*`) are not provisioned in the live hackathon deployment; guest projects persist per-browser (`localStorage`), while cloud Share/Report endpoints and multi-user workspaces remain unavailable (`503`/`BLOCKED`) until cloud credentials are configured.
  - Direct browser refresh on `#studio` returns to `New Session` unless reopened from `Projects` (`#saved`).
  - Image/audio attachments are transmitted to multimodal Gemini transiently, but extracted claims that are not also present verbatim in text are dropped by strict substring quote verification (`PARTIAL`).
  - Public GitHub `origin/main` (`56f49ef`) must be pushed from local `main` (`0f527a8+`) and authorized local bugfixes redeployed so repo + production stay synchronized.
- **Link verification status:**
  - `https://briefready-unitycodes.web.app/` — **PASS** (`200 OK`, public incognito access)
  - `https://briefready-unitycode.web.app/` — **WARN / DO NOT SUBMIT** (stale build, CORS error)
  - `https://briefread-api.vercel.app/` — **PASS** (`200 OK`)
  - `https://github.com/yuvraj-thakur-exe/BriefRead` — **PASS (loads publicly)** / **PENDING PUSH** (37 commits behind deployed code)
  - Drive PDF / Form links — **Not verified** (not present in workspace)

---

## 12. Round 3 recommendations (3 Distinct Commitments + Candidate Evaluation)

Evaluating the 3 candidate commitments from Section 20 against verified shipped state:
- *Candidate C (Change-order detection against baseline)* is **substantially shipped** in `POST /api/change-order` (`CO_1`–`CO_5` verified end-to-end; remaining gap is baseline DB persistence & false-positive tuning on cosmetic polish like `CO_6_Noise`), so repeating basic change-order comparison would overstate what is new.
- *Candidate A (Durable multimodal ingestion)* and *Candidate B (Collaborative review & approval)* have schemas/adapters written in code, **not** live provisioned/verified end-to-end.

**Recommended 3 Round 3 Improvements (substantial, measurable, non-duplicate):**
1. **Verified OCR/Transcript Quote Grounding & Durable Binary Ingestion (`PDF`, `DOCX`, `PNG`/`JPG`, `WAV`/`MP3`):** Store verified binary uploads in configured cloud object storage (R2/S3/Firebase Storage), persist OCR/transcript spans verbatim into an immutable `extracted_source_transcript` before brief extraction so visual/voice requirements pass deterministic quote verification (`FILE-04/05/11/12/13`), and pass malformed/fake-MIME integration tests. *Dependency:* Provision one storage bucket (`R2_*` or `FIREBASE_STORAGE_BUCKET`).
2. **Provisioned Multi-User Cloud Workspaces, RBAC Approvals & Expiring Share Portals:** Provision live Supabase Postgres (`001`–`008` migrations) + MongoDB Atlas (`briefs`, `share_links`, `reports`) + Upstash Redis; ship end-to-end multi-user collaborative review & baseline lock approval between two distinct accounts (`owner` + `viewer`/`editor`), Share link creation/revocation, `#studio` URL reload recovery (`DATA-02`), and true 404 route handling (`BUG-006`). *Dependency:* Cloud DB + Redis credentials.
3. **False-Positive-Resistant Change-Order Baseline Workspace & Human Impact Sign-Off:** Persist approved baseline snapshots in MongoDB (`CO-01/11/12`), calibrate Decisions API + comparator prompts to separate cosmetic/style polish (`"Make existing Products page look more polished"`, `CO_6_Noise`) from true scope changes without false positives, and surface task/DoD diff impact directly in Studio UI.

---

## 13. Final release decision
**Decision:** **`READY WITH LIMITATIONS`** (conditional on pushing `main` to GitHub and deploying the 4 verified local bugfixes once authorized).

**Reasons:**
- The core hackathon promise — converting pasted client text (and `.txt`/`.pdf`/`.docx` attachments) into an editable, quote-verified, zero-assumption brief with `To be confirmed` markers, contradiction detection, prompt-injection defense, client questionnaire, change-order comparison, and 24-file `.zip` handoff — genuinely works end-to-end on **`https://briefready-unitycodes.web.app/`** for an anonymous judge (`163/163` Vitest, `12/12` eval corpus, `31/31` E2E routes).
- **Mandatory pre-submission actions before locking Round 2:**
  1. Authorize & deploy the local Contrast + `FILE-07` fake-MIME fixes (`src/` + `studio-frontend/`) to Vercel & Firebase Hosting.
  2. Authorize `git push origin main` so `https://github.com/yuvraj-thakur-exe/BriefRead` matches live production code (`BUG-001`).
  3. Use **`https://briefready-unitycodes.web.app/`** (plural) in the form/PDF and transparently disclose DB-dependent / multimodal OCR limitations listed in Section 11.

### Evidence Index
- `TEST_EVIDENCE/logs/live-judge-qa.json`: Anonymous Chrome CDP runs across `21` route/viewport checks (`0` console errors, `0` overflow), Scenarios A–D + XSS full brief outputs & programmatic quote/DoD audits, and unauthenticated API `401`/`200` checks.
- `TEST_EVIDENCE/logs/local-files-co-qa.json`: File extraction tests (`FILE-01`–`09`: `.txt`, `.pdf`, `.docx`, `.png`, `.wav`, `.exe`, `fake.png`, `empty.txt`, `>10 MB`) & `18,000`/`25,000` char tests.
- `TEST_EVIDENCE/logs/co-and-assets-qa.json`: 6-scenario Change-Order results (`CO_1`–`CO_6`) + `/api/universal/assets/upload-intent` `503` verification.
- `TEST_EVIDENCE/logs/live-extra-qa.json`: 3-run timing (`[5015, 12235, 9850]` ms, median `9,850 ms`), clipboard denial fallback toast, and `#studio` direct-reload behavior.
- `TEST_EVIDENCE/logs/local-retest-fixes.json`: Local retest confirming `fake.png` now returns `HTTP 400`.
- `TEST_EVIDENCE/recordings/judge-live-walkthrough.mp4`: Independent anonymous judge browser walkthrough video.
- `TEST_EVIDENCE/screenshots/`:
  - Live baseline captures: `01-landing-desktop.png`, `02-landing-mobile.png`, `03-home-composer.png`, `04-scenario-b-studio-preview.png`, `06-scenario-c-conflicts.png`, `07-scenario-d-injection-guard.png`, `09-signin-gate.png`, `10-404-route.png`, `11-freelancer.png`, `12-cms-unauth.png`, `13-mobile-studio.png`, `14-calendar-page.png`, `15-mcp-page.png`, `16-plugins-page.png`.
  - Local post-fix captures (`127.0.0.1:3115`): `fix-freelancer-local.png`, `fix-signin-local.png`, `fix-mcp-local.png`, `fix-landing-local.png`.
