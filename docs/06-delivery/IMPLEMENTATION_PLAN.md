# BriefReady Implementation Plan

**Date:** 2026-12-21  
**Phase:** 0 → 1 (Competition MVP)  
**Competition:** Unity Code — Round 1 Project Proposal  
**Team:** We Code Coders (Yuvraj Thakur, Tanvi Neelam, Tushar Pawar, Devesh Dhamale)

## 1. Repository & Environment Findings

- **Workspace:** `d:\New folder` was initially empty. Populated with the `BriefReady_Competition_Engineering_Pack.zip` (49 files, pack v1.0.1) plus both files from the Google Drive `BriefReady's` folder copied into `source/`:
  - `source/BriefReady_UnityCode_Round1_Proposal.pdf` (10 pages)
  - `source/BriefReady_UnityCode_Pitch_Deck-1.pptx` (15 slides)
- **Git:** Initialized on branch `main`.
- **Runtime tools:**
  - Node.js `v24.16.0`
  - npm `11.13.0` / pnpm `12.15.0`
  - Git `2.55.0.windows.2`
  - Python `3.14.6`
  - Ollama `0.40.22` (`D:\Ollama`) with local models installed:
    - `qwen3.5:2b` (2.7 GB)
    - `qwen3.5:4b` (3.3 GB)
    - `gemma4:latest` (6.6 GB)
- **Antigravity capabilities verified:**
  - Built-in `browser`, `research`, and custom subagents available.
  - `gdrive` plugin connected and working (`yuvrajlaptop2008@gmail.com`).
  - No separate "Helium" MCP tool/integration is installed ("Gemini Helium" is the active model display name). Using documented `browser` subagent and custom agents instead.
  - `D:\obsidian` exists on disk; canonical project memory stays inside `memory/obsidian-vault/` so it is portable with the git repository.

## 2. Architecture Summary

Single Next.js App Router application (strict TypeScript, Tailwind CSS, Zod, Zustand, Vitest) with zero database and zero auth for the P0 MVP:

- **Browser layer (`src/components/`, `src/store/`):**
  - Pasted-text intake with immediate local deterministic pre-check (zero network calls).
  - Dual-pane review workspace (desktop side-by-side, mobile tabbed 360px+): original source viewer with clickable exact quote highlights + editable brief cards (Confirmed / Unclear / Missing `To be confirmed` / Validation Warnings).
  - Definition of Done checklist derived solely from verified Confirmed item IDs with visible traceability badges.
  - Prioritized client questions (`high`/`medium`/`low` mapped to P0/P1/P2 clarity) + copy-ready plain-text client message.
  - Human edit audit trail (`actor: 'human'`, timestamp, field, previous/new value).
  - Export menu: Copy Markdown, Download `.md`, and Print / Save as PDF (`@media print` stylesheet), with privacy toggle to include/exclude original request.
  - Session cache keyed by SHA-256 fingerprint of normalized request + schema version + prompt version + provider + model.
- **Server layer (`src/app/api/`):**
  - `GET /api/health` — safe readiness and provider config status (no secrets/env values).
  - `POST /api/decide` — local deterministic pre-check endpoint (hints only, zero LLM call).
  - `POST /api/extract` — Zod-validated intake (max 20,000 chars), hardened single-pass extraction via provider router, JSON parse, Zod output validation, deterministic quote verification, DoD reference check, safe operational logging (never logs raw text or keys), safe error codes.
  - `POST /api/studio` — feature-flagged (`BRIEFREADY_ENABLE_STUDIO=false`), returns `503 STUDIO_DISABLED`.
- **Domain & AI layer (`src/lib/`):**
  - `src/lib/schemas/brief.ts` — canonical Zod contract reconciling Engineering Pack + Unity Code Proposal.
  - `src/lib/domain/normalize.ts` — safe whitespace/case normalization + SHA-256 fingerprint.
  - `src/lib/domain/precheck.ts` — vague-term detector, explicit budget/date/audience/deliverables hints, project-type hint, ambiguity severity hint 1–5.
  - `src/lib/domain/quote-verifier.ts` — normalized substring matching with exact character offsets, downgrade/reject of invalid or missing quotes, DoD confirmed-ID traceability filter.
  - `src/lib/domain/export.ts` — Markdown export and copy-ready client message generator.
  - `src/lib/domain/samples.ts` — 6 synthetic test/demo requests (vague website, detailed website, video production, branding, mobile app, prompt-injection adversarial case).
  - `src/lib/ai/types.ts` — `AIProvider` interface + error classes/codes.
  - `src/lib/ai/prompt.ts` — hardened untrusted-data extraction prompt.
  - `src/lib/ai/providers/ollama.ts` — local Ollama `/api/chat` adapter with JSON format + timeout.
  - `src/lib/ai/providers/gemini.ts` — optional server-only Gemini REST adapter (disabled unless explicitly configured & opted in).
  - `src/lib/ai/providers/groq.ts` — optional server-only Groq OpenAI-compatible adapter (disabled unless explicitly configured & opted in).
  - `src/lib/ai/providers/fake.ts` — deterministic fake provider strictly for automated tests.
  - `src/lib/ai/router.ts` — single-provider local-first router (`ALLOW_CLOUD_FALLBACK=false` default), bounded retries on transient 429/502/503/504/timeout respecting `Retry-After`, process-local cooldown.
  - `src/lib/ai/logger.ts` — safe metadata-only logger.

## 3. Dependency Decisions

Use npm (`package-lock.json` — standard single lockfile for Windows/Next.js):
- Runtime: `next`, `react`, `react-dom`, `zod`, `zustand`, `lucide-react`
- Dev: `typescript`, `@types/node`, `@types/react`, `@types/react-dom`, `tailwindcss`, `@tailwindcss/postcss`, `postcss`, `eslint`, `eslint-config-next`, `vitest`, `@vitejs/plugin-react`

No database, no Redis, no auth library, no Monaco Editor (Phase 4 stretch), no PDF server generator (print stylesheet + browser Print-to-PDF per spec).

## 4. Build Phases

- **Phase 0 (complete):** Workspace populated, Drive docs synced, environment audited, plan recorded, Obsidian memory updated.
- **Phase 1 (current):** Full Competition MVP — Next.js scaffold, canonical Zod contract, deterministic pre-check & quote verifier, provider router (Ollama default + optional Gemini/Groq), API routes, dual-pane editor, DoD, prioritized questions, audit trail, Markdown + print export, sample cases, unit + integration tests, production build, browser verification (desktop + mobile).
- **Phase 2 (deferred):** Change-Order mode, persistent opt-in cache, Playwright E2E suite, benchmark corpus report.
- **Phase 3 (deferred, feature-flagged):** Three static website shells (SaaS, Editorial/Portfolio, Agency/Service) with typed JSON hydration.
- **Phase 4 (stretch):** Monaco/VFS undo-redo, annotate mode, targeted patches.

## 5. Key Assumptions & Reconciliations

- **Source text preservation:** `original_request` is trimmed only for empty validation; exact original string is preserved for quote offsets and display.
- **Proposal vs Pack reconciliation:** The Unity Code Proposal describes `/api/analyze`, `/api/plan`, `/api/change-order`, `/api/studio`, and PDF/image/audio upload. Per `SOURCE_RECONCILIATION.md` and `AGENTS.md`, Phase 1 MVP implements the unified pasted-text `POST /api/extract`, `POST /api/decide`, `GET /api/health`, and disabled `POST /api/studio`. Multimodal upload, `/api/plan`, and Change-Order are intentionally deferred behind clean module boundaries.
- **Team metadata:** Added Unity Code / We Code Coders team roster from Google Drive proposal.
- **Default local model:** `.env.local` sets `OLLAMA_MODEL=qwen3.5:4b` (exact installed tag from `ollama list`). No models pulled automatically.
- **Zero-emoji UI:** All icons use clean `lucide-react` stroke SVG icons (`strokeWidth={1.75}` / `2`).

## 6. Risks & Unknowns

- Official Unity Code judging rubric, submission deadline, and hosting target are not in the Drive PDF or Pack.
- Local Ollama service must be running at `http://127.0.0.1:11434` during local live inference; app degrades gracefully with clear recoverable error and working local pre-check if Ollama is stopped.
- Substring quote validation guarantees the cited words exist verbatim, NOT full semantic entailment. Narrow claims and human review remain mandatory.
- `qwen3.5:4b` JSON adherence and latency on this hardware must be verified during integration testing; keep `OLLAMA_TIMEOUT_MS=90000`.

## 7. Test Plan

1. Unit tests: normalization, SHA-256 fingerprint, vague-term & completeness hints, Zod schema validation, quote verifier (exact, whitespace, case, missing, invented, partial, misleading context, empty), DoD confirmed-ID traceability, Markdown export, retry classification & cooldown.
2. Integration tests: `/api/extract` with fake provider (valid response, malformed JSON, invalid quote downgrade, provider unavailable with cloud fallback disabled, timeout, 429 rate limit, prompt-injection text, request too large, raw text absent from logs/errors).
3. Quality gates: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`.
4. Live verification: `GET /api/health`, real browser inspection at desktop (~1440px) and narrow mobile (~390px) checking layout, console, and network requests.
