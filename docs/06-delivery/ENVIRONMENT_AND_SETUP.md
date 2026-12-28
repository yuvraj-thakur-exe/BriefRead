# Environment and Local Setup

## Required local tools

- Node.js LTS compatible with the installed Next.js version.
- Package manager matching the repository lockfile (npm / pnpm / yarn / bun); do not mix lockfiles.
- Git.
- Optional: an already-installed local Qwen/Ollama model for **developer-only** offline experiments (Ollama is intentionally NOT part of BriefReady runtime; production uses server-side `GEMINI_API_KEY`, `OPENROUTER_API_KEY`, or `GROQ_API_KEY`).
- Optional Obsidian for visual memory browsing.

## First setup

1. Inspect `package.json` and lockfile before changing dependencies.
2. Copy `.env.example` to `.env.local`.
3. Set `OLLAMA_MODEL` to the exact tag shown by `ollama list` if using local inference.
4. Keep all cloud keys blank until deliberately enabled.
5. Install dependencies with the package manager already used by the repo.
6. Start the development server using the existing package script.
7. Open the local app and verify `/api/health`.

## Developer Tooling Notes

If experimenting locally with non-runtime developer scripts using Ollama, it listens on `http://127.0.0.1:11434`. Never expose unauthenticated local model endpoints publicly or put provider API keys into `NEXT_PUBLIC_*` client env vars.

## Commands

The exact commands depend on the detected lockfile. Antigravity must inspect scripts first and record the commands actually used in the handoff. Typical commands may include:

```bash
npm run dev
npm run lint
npm run typecheck
npm run test
npm run build
```

Do not add missing scripts just to make this document appear complete; configure them deliberately and test them.
