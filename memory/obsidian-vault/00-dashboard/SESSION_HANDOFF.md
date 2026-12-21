# Session Handoff

## Live Links & Repository

- **Live Firebase Spark Hosting URL:** `https://briefready-unitycode.web.app`
- **Server-Side API Backend (Vercel):** `https://briefread-api.vercel.app`
- **GitHub Repository:** `https://github.com/yuvraj-thakur-exe/BriefRead` (`main`)

## Architecture Summary

- Static UI exported cleanly from Next.js (`npm run build:firebase` -> `out/`) and hosted free on **Firebase Spark Hosting** (`entrancearena` project, site `briefready-unitycode`).
- Server-side API routes run on Vercel (`yuvraj-e948/briefread-api`) with encrypted server env vars (`GEMINI_API_KEY`, `OPENROUTER_API_KEY`) and origin-locked CORS (`src/lib/http/cors.ts`), ready for Supabase Auth/RBAC (`supabase/migrations/001_core.sql`, `002_transfer_ownership.sql`) + MongoDB persistence (`scripts/mongo/indexes.ts`, `src/services/persistence.service.ts`). Zero secrets exist in `out/` or git history.

## Next Recommended Action

1. Add live credentials to `.env.local` and Vercel (`NEXT_PUBLIC_FIREBASE_*`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `MONGODB_URI`, `UPSTASH_REDIS_REST_*`, `DECISION_API_KEYS`, `EXTRACTION_API_KEYS`, `PROMPT_GEN_API_KEYS`), run `001_core.sql` -> `002_transfer_ownership.sql` -> `003_firebase_auth_bridge.sql` in Supabase SQL Editor, and run `npx tsx scripts/mongo/indexes.ts`.
2. Deploy updated API to Vercel (`vercel deploy --prod -y --scope yuvraj-e948`) and rebuild + deploy Firebase static export (`NEXT_PUBLIC_API_BASE_URL=https://briefread-api.vercel.app npm run build:firebase && firebase deploy --only hosting:briefready --project entrancearena`), then run live browser E2E auth + save + change-order + blueprint QA.
3. Rotate the Gemini and OpenRouter API keys shared in chat before public demo/submission.
