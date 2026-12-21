# Current State

**Last updated:** 2026-12-21  
**Branch:** `main`  
**Phase:** Phase 1 Competition MVP **LIVE & VERIFIED END-TO-END** with Gemini (`gemini-3.5-flash-lite`) + `gemini-decision-2` + transient multimodal file attachments.

## Completed

- Populated workspace with `BriefReady_Competition_Engineering_Pack.zip` (49 files) and synced Google Drive Unity Code files into `source/`.
- Built Next.js 16.5.3 App Router + React 19.3.1 + strict TypeScript + Tailwind v4 + Zod 4.6.7 + Zustand 5.1.0 + Lucide React 1.94.0 + Vitest 5.1.2 + `@google/genai@3.12.0`.
- Removed Ollama from the BriefReady runtime app per user instruction.
- Integrated live **`gemini-decision-2`** (`ai.decisions.create` on `v1beta`) alongside **`gemini-3.5-flash-lite`** via `@google/genai` SDK (`GEMINI_API_KEY` stored ONLY in gitignored `.env.local`).
- Added **`OpenRouterProvider`** (`https://openrouter.ai/api/v1/chat/completions` with `HTTP-Referer` and `X-Title: BriefReady`; `OPENROUTER_API_KEY` stored ONLY in gitignored `.env.local`, configured with `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free`) plus a desktop provider selector dropdown (`Default (Gemini)`, `Gemini 3.5 Flash-Lite`, `OpenRouter`, `Groq`).
- Focused the UI on **desktop web** per user request and cloned the live **`https://aistudio.google.com/`** dark studio interface (`#191919` seamless canvas & collapsible `220px` sidebar with `#262626` hairline, `#282828` specular top-edge sheen composer & single-row 6 pill chips, `#1f1f1f` 4-column bottom gallery tray with segmented tab bar, standalone `Decisions` view with live `gemini-decision-2` bars, dark dual-pane Evidence Brief, Settings modal, and light `@media print` override).
- Added transient multipart file attachments (`PDF` via `unpdf` + multimodal scanned-PDF fallback, `DOCX` via `mammoth`, `TXT/MD/CSV/JSON`, `PNG/JPG/WEBP`, `MP3/WAV/M4A/OGG/WEBM` up to 5 files / 10 MB each / 20 MB total) and **`Copy Brief Prompt`** export.
- Verified live end-to-end:
  - `GET /api/health` -> `configured: true`, `gemini-3.5-flash-lite`, `decision_model: gemini-decision-2` (no key exposed).
  - `POST /api/decide` -> deterministic hints + live `gemini-decision-2` probabilities (~434ms).
  - `POST /api/extract` (vague website) -> real brief in ~3.7–4.1s with interactive quote highlights & Decision 2 pills.
  - `POST /api/extract` (adversarial prompt injection) -> `P(injection)=0.992`, risk alert raised, zero fabricated `$50,000` budget or testimonials.
  - `POST /api/extract` (real 3-page PDF multipart upload) -> `HTTP 200` in 3.0s with verified PDF spans.
  - Browser QA (`1440x900` + `390x844`): **0 console errors/warnings**, all requests `200`/`304`, zero horizontal overflow, zero key leak in DOM/network.

## Open / reminders

- Rotate the Gemini API key that was shared in chat/screenshot after demo/testing.
- Official Unity Code judging rubric, submission deadline, and deployment target remain pending.
- Phase 2 (Change-Order Mode), Phase 3 (three-shell Preview Studio), and Phase 4 (Monaco/VFS) remain deferred behind feature flags.
