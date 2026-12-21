# Current State

**Last updated:** 2026-12-21  
**Branch:** `main`  
**GitHub:** `https://github.com/yuvraj-thakur-exe/BriefRead`  
**Live Firebase Spark URL:** `https://briefready-unitycode.web.app`  
**Server API Backend:** `https://briefread-api.vercel.app`  
**Status:** Phase 5 Full-Stack Upgrade implemented, verified locally (`73/73` Vitest passing, `0` lint/TS errors, clean Next.js & static Firebase builds), and verified live in Chrome (`0` console errors/warnings at `https://briefready-unitycode.web.app`). Pending live env provisioning (`NEXT_PUBLIC_FIREBASE_*`, `FIREBASE_CLIENT_EMAIL`/`FIREBASE_PRIVATE_KEY`, `SUPABASE_*`, `MONGODB_URI`, optional `UPSTASH_REDIS_*`).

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
- **Verification:** `npm run lint` (`0` errors/warnings), `npm run typecheck` (`0` errors), `npm run test` (**13 test files, 73/73 passing**), `npm run build` (`0` errors), `npm run build:firebase` (`out/` export clean of secrets), and live Chrome QA (`1440x900` + `390x844`: `GET /api/health` 200, `POST /api/extract` 200 via `gemini-3-flash-preview` automatic fallback, `POST /api/ai/generate-prompt` 200 rendering all 11 blueprint files, `0` console errors/warnings).

## Deployment Notes

- **Firebase Spark Hosting (`https://briefready-unitycode.web.app`):** Static export built via `npm run build:firebase` (`scripts/build-firebase-static.mjs`) with `NEXT_PUBLIC_API_BASE_URL=https://briefread-api.vercel.app`. Zero API keys exist in `out/`.
- **Server-Side API (`https://briefread-api.vercel.app`):** Hosts `/api/health`, `/api/decide`, `/api/extract`, `/api/research`, `/api/change-order` with origin-locked CORS (`src/lib/http/cors.ts`) and encrypted server env vars.
- **Security:** Rotate both the Gemini and OpenRouter API keys previously shared in chat before public demo/submission.
