# Hybrid Authentication & Database Architecture (Supabase + MongoDB)

## Responsibility Split

- **Supabase (PostgreSQL + Auth):** Identity, JWT issuance/verification, canonical user profiles (`public.profiles`), team workspaces (`public.workspaces`), RBAC memberships (`public.workspace_members`: `owner` / `admin` / `editor` / `viewer`), email invites (`public.workspace_invites`), security audit index (`public.audit_events`), and private deletion outbox (`private.outbox_events`).
- **MongoDB (`briefready` database):** Rich flexible project documents (`briefs`), immutable baseline snapshots (`baseline_snapshots`), append-only scope diffs (`change_orders`), and operational decision telemetry (`decision_gate_events`), indexed tenant-first by `workspace_id`.
- **Vercel Server API (`https://briefread-api.vercel.app`):** Sole trusted boundary holding `SUPABASE_SERVICE_ROLE_KEY`, `MONGODB_URI`, and AI provider keys.
- **Firebase Spark Hosting (`https://briefready-unitycodes.web.app`):** Static Next.js UI containing only public `NEXT_PUBLIC_*` client config (`briefready-6356c`) and `NEXT_PUBLIC_API_BASE_URL`.

## Cross-Origin Trust & Request Flow

1. User stays in **Transient Sandbox (Not Stored)** by default without signing in.
2. When signed in via Supabase Auth, the browser passes `Authorization: Bearer <supabase_access_token>` to Vercel API routes under origin-locked CORS (`src/lib/http/cors.ts`).
3. Every protected route verifies the JWT server-side (`auth.getClaims` / `auth.getUser`), rejects accounts marked `deleting`, and queries `public.workspace_members` before reading or writing MongoDB.
4. Saving a brief requires explicit opt-in via the Save popover, where **`Save raw client request text` defaults to OFF** (storing a SHA-256 fingerprint + verified quote/requirements structure instead of raw client text unless explicitly enabled).

## Concurrency & Account Deletion

- **Optimistic Concurrency Control (OCC):** Every saved brief carries an incrementing `version` integer; stale writes receive `409 CONFLICT` without overwriting teammate edits.
- **Deletion Saga:** Deleting an account marks the profile `deleting`, logs a durable `private.outbox_events` job, purges personal-workspace MongoDB collections, removes Supabase workspace/membership rows, and deletes the `auth.users` identity.
