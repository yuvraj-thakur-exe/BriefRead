# Environment and Local Setup

## Required local tools

- Node.js LTS compatible with the installed Next.js version.
- Package manager matching the repository lockfile (npm / pnpm / yarn / bun); do not mix lockfiles.
- Git.
- Optional Ollama with a suitable already-installed Qwen model.
- Optional Obsidian for visual memory browsing.

## First setup

1. Inspect `package.json` and lockfile before changing dependencies.
2. Copy `.env.example` to `.env.local`.
3. Set `OLLAMA_MODEL` to the exact tag shown by `ollama list` if using local inference.
4. Keep all cloud keys blank until deliberately enabled.
5. Install dependencies with the package manager already used by the repo.
6. Start the development server using the existing package script.
7. Open the local app and verify `/api/health`.

## Local model connectivity

Ollama commonly listens on `http://127.0.0.1:11434`. The application server must be able to reach that address from the same machine. If the app runs in a container / remote dev environment, localhost may refer to the container / remote host, not the desktop running Ollama. Configure an appropriate secure bridge only if needed; do not expose an unauthenticated Ollama endpoint publicly.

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
