# Current State

**Last updated:** 2026-12-21  
**Branch:** `main`  
**GitHub:** `https://github.com/yuvraj-thakur-exe/BriefRead`  
**Live Firebase Spark URL:** `https://briefready-unitycode.web.app`  
**Server API Backend:** `https://briefread-api.vercel.app`  
**Status:** Live on Firebase Spark Hosting + Vercel server-side API routes.

## Implemented & Verified

- Google AI Studio dark desktop shell (`#191919` seamless canvas & collapsible `220px` sidebar, `#282828` specular-sheen composer & single-row 6 pill chips, `#1f1f1f` 4-column gallery tray, crisp light `@media print`).
- Multimodal & document intake (PDF via `unpdf` with scanned-PDF fallback, DOCX via `mammoth`, TXT/MD/CSV/JSON, images, audio — transient in memory, never saved to disk).
- Hardened extraction pipeline: Gemini native `responseJsonSchema` + `8192` tokens, OpenRouter/Groq `4096` tokens (+ HTTP 400 fallback without `response_format`), `<think>`/fence stripping, outermost balanced JSON extraction, safe zero-assumption schema normalizer, and bounded repair retry.
- Calibrated **`gemini-decision-2`** (`noul` + `choice`) running in parallel with extraction + standalone **Decisions** view.
- Free **DuckDuckGo Web Research** (`POST /api/research`) with email/phone/URL/currency sanitizer and external-reference quarantine.
- Deterministic **Task Plan** (Discovery / Build / Acceptance) with clickable provenance jumping directly to verbatim source quotes.
- **Frozen Baseline Lock** (UTC timestamped snapshot) + **Change-Order Comparator** (`POST /api/change-order`).
- **3-Format Client Questionnaire** (Short Message / Standard List / Detailed Intake), **Copy Brief Prompt**, **Copy Markdown**, **Download `.md`**, and **Print / Save PDF**.
- **ChatGPT & Gemini UX research** conducted in Chrome with zero secrets/client data shared; top recommendations integrated (visual scoping pipeline progress strip, timestamped baseline lock, clickable task provenance).
- `lint`: 0 errors/warnings · `typecheck`: 0 errors · `test`: 39/39 passing · `build`: clean Turbopack production build.

## Deployment Notes

- **Firebase Spark Hosting (`https://briefready-unitycode.web.app`):** Static export built via `npm run build:firebase` (`scripts/build-firebase-static.mjs`) with `NEXT_PUBLIC_API_BASE_URL=https://briefread-api.vercel.app`. Zero API keys exist in `out/`.
- **Server-Side API (`https://briefread-api.vercel.app`):** Hosts `/api/health`, `/api/decide`, `/api/extract`, `/api/research`, `/api/change-order` with origin-locked CORS (`src/lib/http/cors.ts`) and encrypted server env vars.
- **Security:** Rotate both the Gemini and OpenRouter API keys previously shared in chat before public demo/submission.
