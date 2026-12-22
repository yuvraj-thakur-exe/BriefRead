# Changelog

Notable milestones in BriefReady's development (kept concise and factual; see `git log` for full commit history).

## Unreleased (`feat/decision-gate-universal-v2.1`)

### Added
- **Phase 8 Key Rotation (3 Decision / 5 LLM) & Bulk CMS Upgrade:** Expanded pool target slots (`decision`: 3, `extraction`: 5, `prompt_gen`: 5), removed the 4-key failover cap, fixed slot-based fingerprint drift, added upstream `Retry-After` & earliest-recovery cooldown hints, HMAC duplicate-key blocking (`409`), `POST /api/cms/keys/bulk`, pool-wide parallel `Test All`, optional `verifyBeforeSave`, persistent rotation event hydration, `008_key_pool_3_5_and_dedup.sql`, Mongo CMS validators/indexes, upgraded `/cms` 3/5-column grid UI, plus senior-audit fixes (`attachments.ts` EXE magic-byte check + truncation notice, multi-origin `CORS_ALLOWED_ORIGIN`, `firebase.json` HSTS, `/api/extract` header parity).
- **Phase 7 Decisions API v2.0, Prompt Boundaries & Backend Hardening (no frontend files modified):** Upgraded `decision-gate.ts` to official Google Cloud Decisions API best practices (`noul` criteria, `choice` + `in_scope_project_category` guard, linear `score` rubrics + bimodal detection, `prompt_feedback` safety blocks, calibrated model thresholds, privacy-gated multimodal opt-in, `usage` telemetry), added single-pass zero-output-token Claim Entailment / Change-Order / Prompt Boundary auditors, Prompt Contract v2.0 + `responseJsonSchema` across all AI pipelines, `007_decision_signals_and_integrity.sql`, Mongo `decision_evaluations` / `decision_workflow_meta` / `idempotency_records`, `Idempotency-Key` validation, SHA-256 client cache keys, `E11000` race handling, expanded secret redaction, full-route rate limiting & security headers, and workspace IDOR guards.
- **17-File IDE Agent Pre-Requirement Blueprint Pack (`b273a0b`):** Expanded from 11 docs to include `README.md`, `MEMORY.md`, `AGENTS.md`, `DECISIONS.md`, `TASKS.md`, `TESTING.md`, `.env.example` (placeholders only), `MASTER_IDE_PROMPT.md`, and `docs/01`–`docs/11`.
- **Interactive Split-Screen Studio (`AnalyzingStudioView` — `86b41a0`, `ef5a393`, `08766d7`):** Matte dark workspace with `Preview`, `Analytics`, `Files`, `Code`, device toggle, refresh, fullscreen, inline title rename, follow-up thread, model tier selector, and loading-only BriefReady workflow tips carousel.
- **Phase 6 Decision Gate & 30-Section Prompt Generator (`74a9265`):** Dedicated `/briefs/[briefId]/{decisions,generate,prompt}` routes, conflict/missing/unclear resolution, custom user-added requirements, explicit bulk approval, 5 generation modes, 10-check validator, immutable versions, `004_decision_workflow.sql`, and 7 MongoDB collections.
- **BriefReady V2 & V2.1 Universal Freelancer Engine (`74a9265`):** 10+ dynamic service categories (`/freelancer`, `/api/universal/*`), multi-workstream detection, Quote Readiness 2.0 anti-inflation, Scope Change-Order comparator, 9×4 draft-only client messages, zero-dependency R2/S3/Firebase Storage signed-URL adapters, magic-byte validator, `005_universal_v21.sql`, and unified LLM-backed analysis pipeline with honest `heuristic_fallback`.
- **Repository Quality & CI Hygiene:** Added `.github/workflows/ci.yml`, PR/issue templates, `scripts/security-scan.mjs`, `vitest.config.mjs` (removes Vite ESM deprecation warning), `ARCHITECTURE.md`, `CONTRIBUTING.md`, `SECURITY.md`, and `docs/02-technical/REFACTORING_ROADMAP.md`.

### Fixed
- **Budget & Timeline False Positives (`c807056`):** Added `\b` word-boundary regexes in `decision-builder.ts` so substrings like `"Doctors"` (`rs`) and `"marketing"` (`mar`) never trigger fake budget/deadline confirmations.
- **Decision Gate Reload Context & `404` Noise (`c807056`):** Added tab-scoped `sessionStorage` brief caching and idempotent `PUT` initialization (`0` console errors on clean load/reload).
- **Universal Studio Polish (`c807056`, `db92363`):** Handled `+N additional` deltas against `To be confirmed` baselines, added `Copy Spec`, removed `null (To be confirmed)`, de-duplicated prompt sections, and added accessible form `id`/`name`/`aria-label` attributes.

## Baseline (`main` — `17fcad0`)

- Deployed Firebase Spark static UI (`https://briefready-unitycode.web.app`) paired with Vercel API (`https://briefread-api.vercel.app`).
- Pure-ESM Firebase token verification (`jose` + Identity Toolkit REST), Gemini fallback model chain, 3-way AI APIs, Upstash tiered rate limiting, role-isolated key pools, DuckDuckGo sanitized research, and hybrid Supabase + MongoDB persistence schemas (`001`–`003`).
