# Test and Risk Log

## Test evidence

| Date | Command / test | Result | Evidence / notes |
|---|---|---|---|
| 2026-12-21 | Secret scan (`src/`, `tests/`, `docs/`, `memory/`, `README.md`, `.env.example`) | PASS | Zero API key leaks in tracked files; `.env.local` gitignored. |
| 2026-12-21 | `npm run lint` / `npm run typecheck` / `npm run build` | PASS | 0 ESLint errors/warnings, 0 TS errors, clean Next.js 16.5.3 Turbopack build. |
| 2026-12-21 | `npm run test` (Vitest 5.1.2) | PASS | 5 test files, 30/30 tests passing (including `decision-gate.test.ts`, real PDF `unpdf` extraction, quote verifier, extraction orchestrator, log privacy, retries/cooldown, and `generateBriefReadyPrompt`). |
| 2026-12-21 | Live `GET /api/health` & `POST /api/decide` | PASS | `gemini-decision-2` returned calibrated `noul`/`choice` probabilities in 434ms (`website` 98%, `P(vague)=99%`, `P(budget)=1%`). |
| 2026-12-21 | Live `POST /api/extract` (prompt injection) | PASS | `P(injection)=0.992`; flagged high-severity risk alert; zero fabricated budget/testimonials (`2449ms`). |
| 2026-12-21 | Live `POST /api/extract` (3-page PDF multipart upload) | PASS | `HTTP 200` in `3028ms` (`gemini-decision-2`: `360ms`); verified exact/normalized spans against extracted PDF text, `0` validation warnings. |
| 2026-12-21 | Live Browser QA (`1440x900` + `390x844`) | PASS | **0 console errors/warnings**, green `Gemini: gemini-3.5-flash-lite + decision-2` badge, full dual-pane brief + Decision 2 pills + interactive overlapping highlight check + zero horizontal overflow at `390px` + zero key leak in DOM/network. |
| 2026-12-21 | OpenRouter + Desktop-only UI (`npm run test`, secret scan, Browser QA `1440x900`) | PASS | `33/33` tests passing (added `tests/openrouter.test.ts`), `0` lint/TS errors, zero API-key prefix leaks. Desktop `1440x900`: mobile tab switcher removed, 5/7 dual pane side-by-side, single-row `Export Brief & Prompt` toolbar (`centerY: 1071`), provider selector verified, **0 console errors/warnings**, all requests `200`. |
| 2026-12-21 | Live Google AI Studio UI clone (`aistudio.google.com` inspection + Browser QA `1440x900`) | PASS | Verified exact computed dark tokens: `#191919` canvas & `220px` collapsible sidebar (`#262626` divider), unclipped `Gemini + Decision 2` badge, `#282828` specular-sheen composer (`24px` radius), all 6 chips on 1 horizontal row (`centerY: 385`), `#1f1f1f` 4-column tray with segmented tab bar, standalone `Decisions` (`gemini-decision-2` live in `352ms`), dark dual-pane brief + interactive highlights, clean Settings modal (`<code>.env.local</code>`), **0 console errors/warnings**, `0` secret leaks, `33/33` tests, clean build. |
| 2026-12-21 | JSON hardening, DuckDuckGo research, Task Plan, Baseline Lock & Change-Order (`39/39` tests + live APIs + ChatGPT/Gemini critique) | PASS | `9`-vague-word prompt succeeded live (`10` unclear, `0` warnings, `attempts: 2`); DuckDuckGo live POST returned `4` real sanitized results (`email` & `$5000` stripped); Change-Order detected `2` `added` deltas in `1215ms`; `lint`/`typecheck`/`build` green; Firebase App Hosting config added (`Blaze` plan required to deploy). |
| 2026-12-21 | Firebase Spark Hosting + CORS API routing (`npm run test`, `build:firebase`, live `https://briefready-unitycode.web.app` Browser QA) | PASS | `8` test files, `41/41` tests passing (added `tests/cors.test.ts`), `0` lint/TS errors, clean static `out/` export (45 files, `OUT_BUNDLE_CLEAN`) deployed to Firebase Spark Hosting (`https://briefready-unitycode.web.app`) calling Vercel API (`https://briefread-api.vercel.app`). Browser QA (`1440x900`): `GET /api/health` 200, `OPTIONS /api/extract` 204 + `POST /api/extract` 200 (`2196ms`, `Decision 2` `254ms`), 0 console errors/warnings, 0 secret leaks. |

## Open risks

- Rotate the Gemini and OpenRouter API keys pasted in chat/screenshot before public sharing or submission.
- Minor non-blocking UI polish noted: wrap `Export Brief & Prompt` onto 1 row on 1440px, tighten mobile sticky header height on 390px, non-breaking `10\u00a0MB` in attachment hint.
- Quote substring matching guarantees verbatim presence, not complete semantic entailment.
