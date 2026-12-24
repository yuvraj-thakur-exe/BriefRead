# BriefReady — Reviewer, Orin & Team Engineering Guide

**Repository:** `https://github.com/yuvraj-thakur-exe/BriefRead`  
**Live Hosting (Firebase Spark):** `https://briefready-unitycodes.web.app`  
**Production Backend API (Vercel):** `https://briefread-api.vercel.app`  
**Last Updated:** 2026-12-24  

This guide gives **Orin**, **Codex / ChatGPT**, team contributors, and hackathon/product reviewers a concise, source-verified overview of how BriefReady works, what was built and verified on `feat/antigravity-sync`, what depends on cloud environment configuration, and exact instructions for final merge and public release.

---

## 1. Core Product Identity & Non-Negotiable Invariants

BriefReady turns messy, unstructured client messages—in **any language** and **any format** (emails, chat dumps, voice notes, specs, PDFs, or plain conversation)—into an evidence-backed project scope workspace without guessing unstated requirements.

Every code change must preserve these invariants:

1. **Zero-Assumption Scoping:** Unstated timeline, budget, technical constraints, or deliverables must never be invented. Gaps remain `To be confirmed` with explicit client clarification questions.
2. **Deterministic Quote Traceability:** Every requirement marked confirmed holds an exact `source_quote` verified against the original client text (`src/lib/domain/quote-verifier.ts`, including Unicode NFC fallback and Indic/CJK punctuation support).
3. **Human Control Over External Actions & Writes:** All brief fields, edits, AI chat `proposed_action` staging cards, Calendar `.ics`/draft events, client messages, and MCP task writes require explicit human confirmation. Zero auto-emails or silent client publications exist.
4. **No Client-Side Secret Exposure:** LLM / Decision API keys never enter browser bundles (`out/` or `NEXT_PUBLIC_*`). AI routing and key rotation execute exclusively in server routes under `src/app/api/**` and `src/services/vault.service.ts`.
5. **Dual-Runtime Split Architecture:**
   - **Static Frontend (`studio-frontend/` + `out/`):** Exported via `npm run build:firebase` and served on Firebase Spark Hosting (`firebase.json`).
   - **Serverless API (`src/app/api/**`):** Deployed to Vercel (`https://briefread-api.vercel.app`) with origin-locked CORS (`src/lib/http/cors.ts`) and Firebase JWT / Bearer token verification.

---

## 2. Branch & Workspace Topology (Important Before Merging)

| Location | Branch | Role |
|---|---|---|
| `D:\New folder` | `docs/align-official-rubric-100pt` | Shared main workspace where Codex/ChatGPT authored Calendar draft, MCP UI, Ops Tasks/Clients routes, `PROJECT_REVIEW.md`, and audit docs |
| `D:\briefread-antigravity` | `feat/antigravity-sync` | Isolated Antigravity worktree containing all synced Codex updates PLUS Multi-Language support, Continuous Voice Dictation repair, Senior-Partner AI Chat, RFC 9728 MCP discovery metadata, Chrome layout fixes, and Public Release Audit docs |

**Critical Merge Note:** Before building `out/` from either branch for production Firebase deploy, `.env.local` **must** contain valid `NEXT_PUBLIC_FIREBASE_*` keys and `NEXT_PUBLIC_API_BASE_URL=https://briefread-api.vercel.app`. Isolated worktrees do not automatically copy gitignored `.env.local` files.

---

## 3. Feature Architecture Map

### A. Adaptive Scoping Engine & Multi-Language Pipeline
- **Entry UI:** `studio-frontend/workspace.html` -> `#dashboard` (Home composer), `#studio` (Split Studio), `#freelance` (Universal Freelance Toolkit V2).
- **Server Routes:** `POST /api/ai/route-intent`, `POST /api/extract`, `POST /api/universal/analyze`, `POST /api/ai/decision`, `POST /api/questionnaire`.
- **4-Tier Router (`src/lib/ai/adaptive-router.ts`):** Dynamically routes simple edits vs deep ambiguous client dumps across `LOCAL_SIMPLE`, `LLM_FAST`, `DECISION_ONLY`, and `DEEP_MULTI_STEP` using word/clause complexity, Unicode `Intl.Segmenter` tokenization, and non-English / non-"plan" text signals.
- **Multi-Language Support:** Normalizes Indic (`।`, `॥`, Devanagari numerals), CJK (`。`, `？`, `！`), and Arabic (`؟`) delimiters alongside Latin text while keeping `source_quote` verbatim in the source script.

### B. Continuous Voice Dictation (Home & Studio AI Composer)
- **Browser Hook / Client Bindings:** `studio-frontend/reference-ui.js` (`bindSpeechInput`, `isSpeechInputActive`) and `src/hooks/useVoiceDictation.ts` + `src/lib/domain/voice-polish.ts`.
- **Fix Summary:** Removed false-positive silence counter abort (`failures >= 5`), wired automatic restart across transient `no-speech` / `aborted` / `network` / `InvalidStateError` events while listening mode is active, tracked cursor selection across blur, and guarded async auth re-renders in `persistence-client.js` so active dictation text is never wiped mid-sentence.

### C. Split Studio (`#studio`) & Shared Artifact State
- **Authoritative Store (`studio-frontend/artifact-store.js`) & Preview (`studio-frontend/studio-preview.js`):** Single state source driving all 6 studio tabs:
  1. **Preview:** Live requirements, source quotes (`renderSourceMessage(b)`), clickable 5-stage pipeline, open decisions, exclusions, inline typed Element Editor + Undo/Redo, and `Sync with AI` (`POST /api/ai/sync-edit`).
  2. **Prompt:** Derived implementation prompt + edit persistence + bottom `Copy Prompt`.
  3. **Questionnaire:** Client clarification questions + short/standard/detailed toggle + `Copy All Questionnaire`.
  4. **AI README:** Safe escaped Markdown preview + editable override + `Copy AI README`.
  5. **Code / ZIP:** Unified multi-file explorer, secret-stripped POSIX ZIP generator (`fflate` parity tested in `tests/phase14-repair.test.ts`).
  6. **Plugins:** Per-plugin Edit/Preview tabs, version history, and client communication snippets.
- **Senior-Partner Conversational Chat (`POST /api/ai/chat`, `experience.js`, `chat-agent.js`):** Context-aware replies receiving active tab, confirmed/pending items, decisions, DoD counts, and pinned comments; renders safe Markdown with Copy reply button, clickable `follow_ups` chips, and human-confirmed `proposed_action` staging.

### D. Operations Suite & Integrations (`#tasks`, `#calendar`, `#mcp`, `#plugins`)
- **Cross-Project Tasks (`#tasks`, `src/app/api/ops/tasks/**`):** Guest browser storage for unauthenticated users; workspace-scoped CRUD API when signed in.
- **Calendar Planner (`#calendar`):** Generates local-timezone prefilled Google Calendar URLs and RFC 5545 `.ics` files. Review-first by design (OAuth `events.insert` write scope is intentionally left manual until consent flow is needed).
- **Protected MCP Endpoint (`#mcp`, `src/app/api/mcp/route.ts`, `src/app/.well-known/oauth-protected-resource/route.ts`):** Authenticated JSON-RPC MCP server exposing project/task reads and human-confirmed task staging, now paired with RFC 9728 protected-resource metadata (`/.well-known/oauth-protected-resource`) and Bearer challenge headers (`WWW-Authenticate` on `401`). Full interactive OAuth 2.1 consent UI remains open scope (see Audit).

### E. Owner API Key Vault CMS (`#cms` / `/cms`)
- **Access Control:** Fail-closed server-side owner email gate (`CMS_OWNER_EMAIL`) + encrypted AES-256-GCM key storage (`src/services/vault.service.ts`) across Decision (`3`-key target) and LLM (`5`-key target) rotation pools.
- **Dashboard Transparency:** Clearly reports `durable` (cloud DB/Redis) vs `runtime-memory` fallback so operators never mistake ephemeral memory for persistent storage.

---

## 4. Verification Commands

Run all commands from the target repository root:

```bash
# 1. Security scan + ESLint + TypeScript + full Vitest suite (27 files, 154 tests)
npm run check

# 2. Deterministic 12-case scoping evaluation corpus
npm run eval:corpus

# 3. Build static Firebase bundle (ensure .env.local is populated first for live hosting)
npm run build:firebase

# 4. Run full SSR production build check
npm run build
```

---

## 5. Checklist Before Merging & Publishing Publicly

1. **Merge `feat/antigravity-sync` -> `docs/align-official-rubric-100pt` (or `main`):** Review diff in `D:\briefread-antigravity`, remove temporary `node_modules` junction first if present, commit clean, and merge into the release branch.
2. **Provision Cloud Backends on Vercel (`briefread-api`):**
   - Configure `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
   - Resume/verify MongoDB Atlas (`MONGODB_URI`, `MONGODB_DB_NAME`) and run `npx tsx scripts/mongo/indexes.ts`.
   - Configure `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` and `API_KEY_VAULT_SECRET`.
   - Apply Supabase SQL migrations `001` through `009`.
3. **Rotate Keys & Load Vault Pools:** Generate fresh Decision (`3`) and LLM (`5`) keys in Google AI Studio / OpenRouter and enter them via `/cms` signed in as `CMS_OWNER_EMAIL`.
4. **Deploy Backend & Static Hosting:**
   - Deploy Vercel production (`vercel --prod`) and check `GET https://briefread-api.vercel.app/api/health?deep=1`.
   - Ensure `.env.local` has `NEXT_PUBLIC_FIREBASE_*` and `NEXT_PUBLIC_API_BASE_URL=https://briefread-api.vercel.app`, then run `npm run build:firebase` and `npx firebase deploy --only hosting`.
5. **Final Manual Live QA:** Test signed-in Google Login, live `/cms` durable status, Share link creation & reload, MCP endpoint initialize call, and physical microphone dictation in desktop Chrome.
