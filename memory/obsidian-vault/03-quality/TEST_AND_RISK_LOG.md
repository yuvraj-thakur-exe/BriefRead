# Test and Risk Log

## Test evidence

| Date | Command / test | Result | Evidence / notes |
|---|---|---|---|
| 2026-12-21 | `gdrive readonly ls` & download | PASS | Synced `BriefReady_UnityCode_Round1_Proposal.pdf` (10 pages) and `BriefReady_UnityCode_Pitch_Deck-1.pptx` (15 slides) into `source/`. |
| 2026-12-21 | Ollama removal check (`src/`, `tests/`, `.env.example`, `.env.local`) | PASS | Zero Ollama references remain in runtime app code or config (Ollama kept outside app for local dev/Antigravity only). |
| 2026-12-21 | `npm run lint` (ESLint 9 flat config) | PASS | 0 errors, 0 warnings. |
| 2026-12-21 | `npm run typecheck` (`tsc --noEmit`) | PASS | 0 errors in strict mode (`noUncheckedIndexedAccess`). |
| 2026-12-21 | `npm run test` (Vitest 5.1.2) | PASS | 3 test files, 21/21 passed (normalization, SHA-256 key, local pre-check, quote verifier exact/normalized/empty/invented/partial/numeric overreach, DoD pruning, `/api/extract` orchestrator, invalid JSON, oversized request, log privacy, cross-provider fallback gate, bounded retries, 429 cooldown, Markdown export & question ordering). |
| 2026-12-21 | `npm run build` (`next build` Turbopack) | PASS | Clean production build: `/`, `/_not-found`, `/api/decide`, `/api/extract`, `/api/health`, `/api/studio`, `/icon.svg`. |
| 2026-12-21 | Live API check (`GET /api/health`, `POST /api/decide`, `POST /api/studio`) | PASS | `/api/health` returned `configured_provider: "gemini"` with no Ollama fields; `/api/decide` returned deterministic hints + SHA-256 hash; `/api/studio` returned `503`. |
| 2026-12-21 | Browser QA round 2 (`1440x900` + `390x844`) | PASS | `Gemini: API key not set` badge (zero Ollama/qwen in DOM), `/icon.svg` `200`, zero `Permissions-Policy` warnings, `Possible gaps` pill chips wrap cleanly, zero horizontal overflow at `390px`, recoverable `503 AI_PROVIDER_UNAVAILABLE` preserves pasted request. |
| 2026-12-21 | Attachments + `Copy Brief Prompt` (`npm run test`, `curl` multipart PDF, Browser QA round 3) | PASS | `28/28` tests passing including real `unpdf` PDF extraction on `source/BriefReady_Round_1_Plan_and_Architecture.pdf`, image base64 payload, Groq `422` multimodal guard, and `generateBriefReadyPrompt`. Real multipart PDF upload to `POST /api/extract` parsed cleanly (`503 AI_PROVIDER_UNAVAILABLE` with no key set). Browser QA (`1440x900` + `390x844`): **0 console errors/warnings**, all requests `200`/`304`, zero horizontal overflow. |

## Open risks

- Add `GEMINI_API_KEY` (or `AI_PROVIDER=groq`, `GROQ_API_KEY`, `GROQ_MODEL`) in `.env.local` to run live AI extraction and verify real model JSON adherence across all 6 sample requests.
- Official Unity Code judging rubric, submission deadline, and deployment target remain unstated.
- Quote substring matching guarantees verbatim presence, not complete semantic entailment.
- Phase 2 (Change-Order Mode), Phase 3 (three-shell Preview Studio), and Phase 4 (Monaco/VFS) remain deferred behind feature flags.
