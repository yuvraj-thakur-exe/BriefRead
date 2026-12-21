# Session Handoff

## Starting point

Read `AGENTS.md`, `memory/obsidian-vault/00-dashboard/PROJECT_MEMORY.md`, `CURRENT_STATE.md`, `DECISION_LOG.md`, and `README.md`.

## Current state

- **Phase 1 MVP** is implemented, typechecked, linted, unit/integration tested (21/21 passing), and built with Next.js 16.5.3 Turbopack.
- **Ollama is completely removed from the BriefReady app runtime** (per user instruction: Ollama is for Antigravity/local dev only, not BriefReady).
- The app defaults to server-side `gemini` (`gemini-3.5-flash-lite`) with optional `groq`. Offline pre-checks, sample loading, and graceful `503 AI_PROVIDER_UNAVAILABLE` handling work even with no API key configured.
- All Browser QA defects from round 1 were fixed (`src/app/icon.svg` added, `interest-cohort=()` removed from `Permissions-Policy`, `Possible gaps` rendered as pill chips on mobile).

## Exact next task

1. Set `GEMINI_API_KEY` (or `AI_PROVIDER=groq`, `GROQ_API_KEY`, `GROQ_MODEL`) in `.env.local`.
2. Restart the server and run a live end-to-end extraction check across all 6 synthetic sample requests (`vague-website`, `detailed-website`, `video-production`, `branding-package`, `mobile-app`, `prompt-injection`).
3. Verify the rendered dual-pane brief cards, source highlighting, human edits/audit trail, Markdown download, and print-to-PDF layout in a real browser.
4. Once P0 live extraction is verified, decide whether to add Phase 2 Change-Order Mode or Phase 3 three-shell Preview Studio based on the official Unity Code judging rubric.
