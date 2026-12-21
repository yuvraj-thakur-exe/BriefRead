# Current State

**Last updated:** 2026-12-21  
**Branch:** `main`  
**GitHub:** `https://github.com/yuvraj-thakur-exe/BriefRead`  
**Live Firebase Spark URL:** `https://briefready-unitycode.web.app`  
**Server API Backend:** `https://briefread-api.vercel.app`  
**Status:** Phase 2 & Phase 3 Hybrid Auth + MongoDB Persistence + RBAC + Change-Order & Account Lifecycle implemented and verified locally (`63/63` Vitest passing, clean Next.js & static Firebase builds). Pending live Supabase/MongoDB env provisioning (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_*`, `MONGODB_URI`) and live redeploy.

## Implemented & Verified

- **Hybrid Auth + Database Architecture (Supabase + MongoDB):**
  - `supabase/migrations/001_core.sql` & `supabase/migrations/002_transfer_ownership.sql`: 5 RLS tables (`profiles`, `workspaces`, `workspace_members`, `workspace_invites`, `audit_events`), `private.outbox_events`, `handle_new_user()`, `transfer_workspace_ownership` atomic RPC, `accept_workspace_invites_for_user` atomic RPC (`expires_at > statement_timestamp()`, active profile, verified email, `'expired'` lifecycle status, direct `authenticated` invite write revocation).
  - `scripts/mongo/indexes.ts`: `$jsonSchema` validators and tenant-first indexes across `briefs` (including `last_applied_change_order_id`), `baseline_snapshots`, `change_orders` (idempotency via partial `creation_request_id` index), and `decision_gate_events` (raw user text forbidden via `not: {}`).
  - `src/services/persistence.service.ts` + API routes (`/api/auth/bootstrap`, `/api/auth/account-delete`, `/api/workspaces`, `/api/workspaces/[workspaceId]/members`, `/api/workspaces/[workspaceId]/transfer-ownership`, `/api/briefs`, `/api/briefs/[briefId]`, `/api/briefs/[briefId]/baseline`, `/api/briefs/[briefId]/change-orders`, `/api/briefs/[briefId]/change-orders/[changeOrderId]`, `/api/briefs/[briefId]/gate-events`): strict server-side RBAC, `owner | admin`-only baseline lock, Change-Order persistence + two-step crash-recoverable OCC, non-fatal `decision_gate_events`, server-side quote re-verification on client-supplied analysis, and sole-owner `409 SOLE_OWNER_TRANSFER_REQUIRED` + two-phase `private.outbox_events` account deletion cascade.
- **Privacy & Desktop UX:**
  - Default `/` remains `Transient · Not Stored` with strict in-memory draft retention on guest mode or `503` (zero implicit `localStorage` writes).
  - Explicit opt-in `"Save Local Copy (This Browser Only)"` (`src/lib/local-fallback-storage.ts`, key `briefready.fallback.v1`, 15-brief / 2 MB LRU cap, raw request OFF by default) in `SaveBriefPopover.tsx`.
  - Viewer read-only enforcement across `Workspace.tsx`, `RequirementCard.tsx`, `DefinitionOfDoneList.tsx`, `ClientQuestionsList.tsx`, and `ChangeOrderView.tsx`; saved Change-Order history & Apply/Reject OCC UI; merged `Decision Gate Provenance` in `AuditTrail.tsx`; `Admin` invite restriction + Ownership Transfer + `SOLE_OWNER_TRANSFER_REQUIRED` modal flow in `TeamModal.tsx`.
- **Verification:** `npm run lint` (`0` errors), `npm run typecheck` (`0` errors), `npm run test` (**12 test files, 63/63 passing**), `npm run build` (`0` errors), `npm run build:firebase` (`out/` export verified clean of server secrets).

## Deployment Notes

- **Firebase Spark Hosting (`https://briefready-unitycode.web.app`):** Static export built via `npm run build:firebase` (`scripts/build-firebase-static.mjs`) with `NEXT_PUBLIC_API_BASE_URL=https://briefread-api.vercel.app`. Zero API keys exist in `out/`.
- **Server-Side API (`https://briefread-api.vercel.app`):** Hosts `/api/health`, `/api/decide`, `/api/extract`, `/api/research`, `/api/change-order` with origin-locked CORS (`src/lib/http/cors.ts`) and encrypted server env vars.
- **Security:** Rotate both the Gemini and OpenRouter API keys previously shared in chat before public demo/submission.
