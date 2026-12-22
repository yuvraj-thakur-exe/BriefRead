# Three Named Improvements — Before / After Evidence

**Covers:** Round 2 Judging (*"The three improvements you named"* — **15 pts**) and Round 3 Judging (*"The three improvements delivered"* — **20 pts**).  
Every metric below is backed by code, automated tests, or live endpoint verification in this repository.

---

## Improvement 1: Zero-Output-Token Semantic Entailment Auditor & Prompt Contract v2.0

- **Problem Before:** Substring quote matching (`quote-verifier.ts`) proved that cited words existed in the client request, **not** that the extracted claim or Definition of Done stayed semantically faithful. Models could still slip overbroad claims (`"Build a landing page"` → `"Includes CMS & Stripe billing"`) or fabricate pricing inside Change-Order notes.
- **What Changed:**
  - Rewrote `src/lib/ai/decision-gate.ts` around official Decisions API primitives: affirmative `noul` checks with explicit `criteria: { true_description, false_description }`, closed-world `choice` + paired `in_scope_project_category`, linear 0-indexed `score` rubrics with bimodal polarization detection, `prompt_feedback` safety blocking (`422 SAFETY_BLOCKED`), calibrated thresholds, and privacy-gated `DECISION_ALLOW_MULTIMODAL=false`.
  - Upgraded `src/lib/ai/prompt.ts` to **Prompt Contract v2.0** (XML untrusted-data boundary, `<deterministic_signals>` read-only context, strict entailment rules).
  - Added single-pass zero-output-token post-extraction auditors inside `extract-service.ts`, `change-order-service.ts`, `universal-analysis-service.ts`, `blueprint-service.ts`, and `prompt-generator-service.ts` (downgrading `SEMANTIC_OVERREACH`, pruning `UNSUPPORTED_DOD`, neutralizing invented price/duration estimates, redacting secrets).
  - Added Wave 1 deterministic scope guards (`src/lib/domain/scope-boundaries.ts`: `Not Included` exclusions, draft boundary clauses, 3-tone pushback scripts) + `tests/eval-corpus.test.ts` (`npm run eval:corpus`).
- **Verified Evidence (After):**
  - `docs/04-quality/EVAL_REPORT.md`: **12/12 PASS (100%)**, **9/9** remaining claims substring-verified, **7/7** DoD items traceable strictly to confirmed IDs, **12/12** exclusions & Option A/B suggestions, **1/1** invented Change-Order price caught.
  - Live `POST https://briefread-api.vercel.app/api/extract` on `"Build a modern website quickly"`: `HTTP 200` (`6617ms`, `gemini-flash-lite-latest`, `prompt_version: "2.0.0"`), `confirmed: 1` (`allVerified: true`), `unclear: 2`, `missing: 5`, `dod: 1`, `questions: 5`, `exclusions: 5`, `boundary_clauses: 5`.
  - Covered by `tests/decision-gate.test.ts` (`7/7`) and `tests/backend-hardening.test.ts` (`9/9`).

---

## Improvement 2: Client-Bundle Decoupling, Security Hardening & Live Header Hygiene

- **Problem Before:**
  - `src/lib/schemas/persistence.ts` imported `ChangeOrderResponseSchema` from `src/lib/ai/change-order-service.ts`, pulling server AI modules and `node:crypto` into client bundles (causing Turbopack memory crashes on Windows and webpack failures).
  - Live unauthenticated `GET /api/health` exposed masked key slot fingerprints (`decision:key_#1_..._4Dw`).
  - `scripts/build-firebase-static.mjs` built in `.firebase-export-tmp/` without `.env.local`, leaving `NEXT_PUBLIC_FIREBASE_*` missing in static hosting.
  - `src/lib/domain/service-registry.ts` allowed unauthenticated custom categories to mutate/overwrite built-ins globally without a cap; `src/app/api/studio/route.ts` lacked rate limiting; `idempotency_records` was declared in Mongo indexes without runtime wiring.
- **What Changed:**
  - Extracted pure Zod schemas into `src/lib/schemas/change-order.ts` and removed `import('node:crypto')` from `src/lib/domain/decision-builder.ts` (cutting server AI code out of client bundles), plus added automatic `--webpack` fallback in `scripts/build-firebase-static.mjs`.
  - Forwarded **only** browser-safe `NEXT_PUBLIC_*` vars into static builds (zero server secrets copied) and synced public Firebase config to Vercel Production (`--type config`).
  - Stripped key suffixes/fingerprints from public `GET /api/health` (aggregate `{ pool, healthy }` only), wired `idempotency.service.ts` (`19/19` Mongo collections declared=used, `409` conflict guard), blocked built-in category overrides + FIFO cap (`50`), rate-limited **40/40** API route handlers, added `Content-Security-Policy-Report-Only`, `Strict-Transport-Security`, `/cms{,/**}` `noindex` + `no-store`, magic-byte EXE upload blocking, and numeric-only `*_tokens` log exemption.
  - Added zero-dependency headless Chrome E2E smoke test (`scripts/e2e-smoke.mjs`, `npm run test:e2e`).
- **Verified Evidence (After):**
  - `npm run security:scan`: clean across tracked files + `out/` bundle.
  - Live `npm run test:e2e` on `https://briefready-unitycodes.web.app` + `https://briefread-api.vercel.app`: **0 failures, 0 console errors/exceptions, 0 overflow (`1440x900` & `390x844`), 0 emojis** on `/`, `/cms`, `/freelancer`; `CSP-RO`, `HSTS`, `/cms` `noindex`/`no-store`, CORS `204`, and zero key-suffix leaks in `/api/health`.
  - `npm run test`: **21/21 suites, 122/122 tests** (see `TEST_AND_RISK_LOG.md` note on 1 cold-worker flake that passed standalone `8/8` in `154ms`).

---

## Improvement 3: Owner-Locked Encrypted 3-Decision / 5-LLM Key Vault CMS & Multi-Key Fast Failover

- **Problem Before:**
  - `runWithRotatedKey` capped failover attempts at `Math.min(keys.length, 4)`, preventing failover to a 5th LLM key.
  - Cooldown tracking used array index in some paths and `slot - 1` in others, causing fingerprint drift whenever Slot #1 was paused or empty.
  - `GeminiProvider` retried 4 fallback models on the **same** rate-limited key on `429` before rotating to Key #2; duplicate keys could be pasted across slots for fake redundancy; CMS owner email had a typo (`2000` vs `2008`).
- **What Changed:**
  - Configured `decision: 3` and `extraction` / `prompt_gen: 5` target slots in `src/lib/ai/key-rotator.ts`, removed the 4-attempt cap, standardized deterministic `entryFingerprint(entry)`, honored upstream `retryAfterMs`, and updated `GeminiProvider` to fail fast on `429` in multi-key pools.
  - Hardened `src/lib/security/key-vault.ts` (strict 12-byte IV / 16-byte GCM tag validation + server-keyed HMAC-SHA256 `hashApiKeyForDedup`), fixed duplicate blocking (`409`), added `POST /api/cms/keys/bulk`, parallel `testPool` probing, optional `verifyBeforeSave`, persistent rotation event hydration, `supabase/migrations/008_key_pool_3_5_and_dedup.sql` + idempotent `ALL_001_to_008_bundle.sql`, and fixed `CMS_OWNER_EMAIL` to `yuvrajlaptop2008@gmail.com`.
  - Rebuilt `/cms` into a modular dark control center (`KeyPoolCmsClient.tsx`, `CmsModals.tsx`, `CmsTelemetryPanels.tsx`, `cms-ui.ts`) with `Pools & Slots` / `Telemetry & Logs` / `System Health` tabs, auto-refresh, live `1s` cooldown ticker, drag-and-drop `.env`/`.txt` bulk slot mapper, provider prefix detector, keyboard shortcuts, masked CSV/JSON audit export, and live `/api/health?deep=1` probe.
- **Verified Evidence (After):**
  - `tests/key-cms.test.ts`: **13/13 PASS** (round-robin 3/5 pools, full 5-key failover, earliest `retryAfterMs`, duplicate `409` block, paused Slot #1 alignment, bulk import, `verifyBeforeSave` abort, HMAC dedup, GCM envelope check).
  - Unauthenticated `/api/cms/keys` & `/api/cms/keys/bulk` return `401` (`no-store, private`); live JS bundles on both hosts verified `{ has2008: true, has2000: false }` and Google OAuth triggers cleanly.
