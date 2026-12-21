# Session Handoff

## Live Links & Repository

- **Live Firebase Spark Hosting URL:** `https://briefready-unitycode.web.app`
- **Server-Side API Backend (Vercel):** `https://briefread-api.vercel.app`
- **GitHub Repository:** `https://github.com/yuvraj-thakur-exe/BriefRead` (`main`)

## Architecture Summary

- Static UI exported cleanly from Next.js (`npm run build:firebase` -> `out/`) and hosted free on **Firebase Spark Hosting** (`entrancearena` project, site `briefready-unitycode`).
- Server-side API routes (`/api/health`, `/api/decide`, `/api/extract`, `/api/research`, `/api/change-order`) run on Vercel (`yuvraj-e948/briefread-api`) with encrypted server env vars (`GEMINI_API_KEY`, `OPENROUTER_API_KEY`) and origin-locked CORS (`src/lib/http/cors.ts`). Zero API keys exist in the client bundle or git history.

## Next Recommended Action

1. Rotate the Gemini and OpenRouter API keys shared in chat, then update `.env.local` and Vercel env vars (`vercel env add ... production --force --sensitive --scope yuvraj-e948`) + redeploy `vercel deploy --prod -y --scope yuvraj-e948`.
2. When redeploying static UI changes to Firebase Spark:
   `NEXT_PUBLIC_API_BASE_URL=https://briefread-api.vercel.app npm run build:firebase && firebase deploy --only hosting:briefready --project entrancearena`
