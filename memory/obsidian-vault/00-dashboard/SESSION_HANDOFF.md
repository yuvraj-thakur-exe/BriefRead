# Session Handoff & Teammate Onboarding

## Live Links & Repository

- **GitHub Repository:** `https://github.com/yuvraj-thakur-exe/BriefRead` (`main`)
- **Live Firebase Spark Hosting URL:** `https://briefready-unitycodes.web.app` (project `BriefReady` / `briefready-6356c`)
- **Server-Side API Backend (Vercel):** `https://briefread-api.vercel.app`

## Teammate Quickstart (New Contributor Setup)

1. Clone `https://github.com/yuvraj-thakur-exe/BriefRead.git` and install packages:
   ```bash
   npm install
   cp .env.example .env.local
   ```
2. Read these vault files first before making changes:
   - `memory/obsidian-vault/00-dashboard/PROJECT_MEMORY.md`
   - `memory/obsidian-vault/00-dashboard/CURRENT_STATE.md`
   - `memory/obsidian-vault/01-decisions/DECISION_LOG.md`
   - `memory/obsidian-vault/02-architecture/ARCHITECTURE_NOTES.md`
3. Run the verification suite locally before and after edits:
   ```bash
   npm run check      # security:scan + lint + typecheck + test (18 suites, 100 tests)
   npm run build
   npm run build:firebase
   ```
4. Follow team conventions:
   - Never commit `.env.local`, service-account JSONs, or real client messages.
   - Keep `out/` static builds clean of server secrets (`npm run build:firebase`).
   - Update `CURRENT_STATE.md`, `DECISION_LOG.md`, `TEST_AND_RISK_LOG.md`, and `SESSION_HANDOFF.md` whenever completing a milestone.

## Architecture Summary

- Static UI exported cleanly from Next.js (`npm run build:firebase` -> `out/`) and hosted free on **Firebase Spark Hosting** (`briefready-6356c` project, target site `briefready-unitycodes`).
- Server-side API routes run on **Vercel** (`yuvraj-e948/briefread-api`) with encrypted server env vars, pure-ESM Firebase token verification (`jose` + Identity Toolkit REST), origin-locked CORS (`src/lib/http/cors.ts`), role-isolated Gemini key pools with automatic model fallback (`gemini-3.5-flash-lite` -> `gemini-flash-lite-latest` -> `gemini-3-flash-preview` -> `gemini-3.1-flash-lite`), Supabase Auth/RBAC (`supabase/migrations/001_core.sql` -> `002_transfer_ownership.sql` -> `003_firebase_auth_bridge.sql`), and MongoDB persistence (`scripts/mongo/indexes.ts`, `src/services/persistence.service.ts`). Zero secrets exist in `out/` or git history.

## Next Recommended Action (Cloud Auth + DB Activation)

1. Provision live credentials in `.env.local` and Vercel (`NEXT_PUBLIC_FIREBASE_*`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `MONGODB_URI`, and optional `UPSTASH_REDIS_REST_*`, `DECISION_API_KEYS`, `EXTRACTION_API_KEYS`, `PROMPT_GEN_API_KEYS`).
2. Run `001_core.sql` -> `002_transfer_ownership.sql` -> `003_firebase_auth_bridge.sql` -> `004_decision_workflow.sql` -> `005_universal_v21.sql` in the Supabase SQL Editor, then run `npx tsx scripts/mongo/indexes.ts`.
3. Deploy the updated Vercel API (`npx vercel --prod --yes`) and Firebase Spark static UI (`NEXT_PUBLIC_API_BASE_URL=https://briefread-api.vercel.app npm run build:firebase && npx firebase deploy --only hosting`), then run live E2E authenticated save, team invite, change-order, and blueprint QA.
4. Rotate the Gemini and OpenRouter API keys previously shared in chat before public demo or submission.
