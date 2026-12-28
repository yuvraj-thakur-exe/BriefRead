# Architecture Notes - Actual Implementation

**Last updated:** 2026-12-24
**Stack:** Next.js 16.5.3 (App Router, Turbopack), React 19.3.1, TypeScript strict (`noUncheckedIndexedAccess`), Tailwind CSS v4, Zod 4.6.7, Zustand 5.1.0, Lucide React, `fflate`, `jose`, `@upstash/ratelimit`, `@upstash/redis`, `firebase`, `mongodb`, `@supabase/supabase-js`, `@google/genai`, `vitest` 5.1.2.

## Verified module layout

### Schemas, Domain & Verification
- `src/lib/schemas/brief.ts` — canonical Zod contract (`SCHEMA_VERSION = '1.0'`, `PROMPT_VERSION = '2.0.0'`, `MAX_REQUEST_CHARS = 20_000`), verified `BriefResponseSchema`, `Decision2SignalsSchema` (`score` rubrics, `prompt_feedback`, `claim_entailment`, `calibrated_thresholds`, `usage`), `SAFETY_BLOCKED` error code, `AuditEventSchema`.
- `src/lib/schemas/persistence.ts` — Postgres & MongoDB Zod contracts (`UserProfileSchema`, `WorkspaceSchema`, `SavedBriefDocumentSchema`, `BaselineSnapshotSchema`, `DecisionGateEventSchema`, `WorkspaceInviteSchema`).
- `src/lib/schemas/blueprint-prompt.ts` — schema for tailored & multi-file blueprint packs (`tailored` default, `universal`, `single_master`, explicit `multi_file_zip`).
- `src/lib/domain/` — `project-packager.ts` (12-discipline problem-aware file packager & `omitted_files` rationale generator), `normalize.ts`, `precheck.ts`, `quote-verifier.ts`, `planner.ts`, `attachments.ts` (PDF `unpdf`, DOCX `mammoth`, strict magic-byte binary/fake-MIME check), `service-registry.ts`, `universal-engine.ts`, `scope-boundaries.ts`, `solution-options.ts`, `questionnaire.ts`, `web-research.ts` (DuckDuckGo privacy sanitizer & quarantine), `zip-manifest.ts`, `export.ts`.

### AI Engine, Key Rotation, Circuit Breaker & Blueprint Compiler
- `src/lib/ai/providers/` — `gemini.ts` (default pool-aware adapter with candidate model fallback chain `gemini-3.5-flash-lite` -> `gemini-flash-lite-latest` -> `gemini-3-flash-preview` -> `gemini-3.1-flash-lite`), `openrouter.ts`, `groq.ts`, `fake.ts`. Ollama is NOT part of BriefReady runtime.
- `src/lib/ai/key-rotator.ts` — role-isolated API key pools (`decision`: **3 slots**, `extraction`: **5 slots**, `prompt_gen`: **5 slots**, `openrouter`: 2, `groq`: 2) with deterministic slot-based fingerprints (`entryFingerprint`), round-robin / LRU / least-errors selection, full-pool failover (no 4-key cap), upstream `Retry-After` honoring, earliest-recovery cooldown hint, `401/403` `degraded` quarantine, and optional Upstash shared cooldown.
- `src/lib/security/key-vault.ts` & `src/services/key-cms.service.ts` — AES-256-GCM vault encryption (with IV/authTag length checks), keyed HMAC-SHA256 `hashApiKeyForDedup` duplicate blocking, single/bulk paste import (`POST /api/cms/keys/bulk`), parallel pool probing (`testPool`), optional `verifyBeforeSave`, and persistent `api_key_rotation_events` hydration.
- `src/lib/ai/circuit-breaker.ts` — per-pool state machine (`CLOSED` -> `OPEN` -> `HALF_OPEN`) and pool timeout resolver.
- `src/lib/ai/router.ts`, `adaptive-router.ts` (4-tier rule/Decision/LLM router), `extract-service.ts`, `decision-gate.ts`, `change-order-service.ts`, `blueprint-service.ts`, `prompt-generator-service.ts`, `universal-analysis-service.ts`, `response-normalizer.ts`, `prompt.ts`, `types.ts`.

### Auth, HTTP Guards, Rate Limiter & Hybrid Persistence
- `src/lib/auth/firebase-admin.ts` — pure-ESM `jose` RS256 JWKS verification + Node `crypto` OAuth2 service-account assertion calling Identity Toolkit REST (`accounts:lookup` for revocation parity + `accounts:delete`), zero runtime `firebase-admin/auth` (`jwks-rsa` CJS-ESM safe on Vercel `nodejs26.x`).
- `src/lib/auth/request-auth.ts` — dual Firebase / Supabase bearer JWT router, workspace RBAC loader, account deletion guard.
- `src/lib/firebase-client.ts` & `src/lib/supabase/browser.ts` / `server.ts` — client Google/Email auth + server Supabase Admin client.
- `src/lib/mongodb/client.ts` & `src/services/persistence.service.ts` — hybrid persistence service (workspace RBAC, invites, ownership transfer RPC, optimistic concurrency control, crash-recoverable two-step change orders, server quote re-verification, sole-owner deletion guard + outbox).
- `src/lib/rate-limit.ts`, `src/lib/logger.ts`, `src/lib/http/cors.ts`, `src/lib/http/guard.ts` (`X-Request-Id`, `512 KB` body limit, `429` headers, recursive secret/raw-text redactor).
- `supabase/migrations/` (`001_core.sql` .. `010_mcp_tokens.sql` + `ALL_001_to_010_bundle.sql`) & `scripts/mongo/indexes.ts` (`21` validated collections + `shared_snapshots`, `user_reports`, `ops_*`).

### API Routes (`src/app/api/` — 69 Handlers + `2` `/.well-known/` Discovery Routes)
- AI, Packaging & Core: `health/route.ts`, `decide/route.ts`, `pack/route.ts`, `ai/{decision,route-intent,chat,sync-edit,generate-prompt}/route.ts`, `extract/route.ts`, `change-order/route.ts`, `estimate/change-order/route.ts`, `boundaries/route.ts`, `plan/route.ts`, `questionnaire{,/apply-reply}/route.ts`, `research/route.ts`, `studio/route.ts`.
- Calendar, MCP, OAuth & Ops: `/.well-known/oauth-{authorization-server,protected-resource}`, `oauth/{authorize,token,revoke}/route.ts`, `mcp/route.ts`, `mcp/tokens{,/[jti]}/route.ts`, `calendar/events{,/[eventId]}/route.ts`, `client-plugins/{inbox,validate-contact}/route.ts`, `ops/{clients,documents,overview,projects,recordings,tasks,time-entries}/route.ts`.
- Auth, CMS & Teams: `auth/{bootstrap,account-delete}/route.ts`, `cms/keys/**`, `workspaces/**`.
- Briefs, Change Orders, Decision Workflow & Universal: `briefs/**`, `share/**`, `reports/route.ts`, `universal/**`.

### Frontend, State & Infrastructure
- `src/store/` — `brief-store.ts` (transient in-memory workspace + explicit `local-fallback-storage.ts` browser-only save helper) & `auth-store.ts` (Firebase + Supabase login, workspace switcher, `429` cooldown banner state).
- `src/components/` — `Workspace`, `StudioComposer`, `ProviderStatus`, `RequestInput`, `BriefSummary`, `SourceViewer`, `ValidationNotice`, `RequirementCard`, `DefinitionOfDoneList`, `ClientQuestionsList`, `DecisionGateView`, `ResearchView`, `TaskPlanView`, `ChangeOrderView`, `AgentPromptView`, `AuditTrail`, `ExportMenu`, `AuthModal`, `TeamModal`, `SaveBriefPopover`.
- `infra/load-balancer/` (Nginx + Docker Compose + `healthcheck.sh`) & `infra/edge-lb/` (Cloudflare Worker proxy).
- `scripts/build-firebase-static.mjs` — produces static `out/` bundle without `/api/*` server routes for Firebase Spark Hosting.

## Security & privacy boundaries

- Transient guest mode on `/` persists nothing on the server or `localStorage`; signing in never auto-saves drafts.
- All provider keys stay server-side; zero `NEXT_PUBLIC_*` secret keys.
- Security response headers in `next.config.ts` (`X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy`) + per-response `X-Request-Id` & CORS allowlist.
- Print-to-PDF handled cleanly via `@media print`. Studio (`POST /api/studio`) stays disabled behind `BRIEFREADY_ENABLE_STUDIO=false`.

## Known limitations

- Substring quote validation proves cited words appear verbatim in the source; `auditExtractedClaimsWithDecision2` adds calibrated semantic entailment auditing when `gemini-decision-2` is configured, though human review remains mandatory.
- Live cloud auth/persistence (`Firebase Auth`, `Supabase`, `MongoDB Atlas`, `Upstash Redis`, `API_KEY_VAULT_SECRET`, `R2_*`/`S3_*`/`FIREBASE_STORAGE_BUCKET`) awaits provisioning credentials in `.env.local` and Vercel env settings + executing migrations `001`–`008` and `scripts/mongo/indexes.ts`.
