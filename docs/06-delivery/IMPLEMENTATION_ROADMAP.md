# Implementation Roadmap

## Phase 0 - Repository and requirement audit

Deliverables:
- Existing repo inventory and dependency assessment.
- Confirmed stack and route plan.
- Implementation plan and risk register.
- Updated Obsidian project memory.

Exit gate: no unknown architectural conflict remains undocumented.

## Phase 1 - Core competition MVP

1. Initialize / verify Next.js App Router and strict TypeScript.
2. Add canonical Zod schemas and shared TypeScript types.
3. Implement normalization, SHA-256 request fingerprint, vague-term rules, and quote verifier as pure tested modules.
4. Implement local Ollama provider adapter and deterministic fake provider for tests.
5. Implement `/api/extract` with safe errors, timeout, and bounded retry.
6. Implement the request input and dual-pane brief editor.
7. Implement edit state and audit trail.
8. Implement DoD and question derivation / reference checks.
9. Implement Markdown + print export.
10. Run acceptance, security, and browser demo tests.

Exit gate: all P0 acceptance criteria pass; a complete demo works without Studio.

## Phase 2 - Reliability and polish

- Session cache and cache invalidation by prompt / schema version.
- Better error, loading, and empty states.
- Responsive and accessibility pass.
- Change-Order mode if time and rubric support it.
- Performance measurements and synthetic test corpus.

Exit gate: stable live demo; known limitations documented.

## Phase 3 - Optional three-shell Studio

- Build SaaS, Editorial / Portfolio, and Agency / Services shells.
- Define typed JSON hydration contract and allowlisted design tokens.
- Human approves brief before hydration.
- Build sandboxed preview and test postMessage boundaries.

Exit gate: Studio cannot break core editor/export; all unconfirmed values are visibly marked.

## Phase 4 - Stretch

- Monaco integration.
- Zustand VFS and undo / redo.
- Annotate mode and targeted patching.
- Runtime error bridge / assisted fix.

Do not enter Phase 4 while any P0 acceptance criterion is failing.

## Suggested solo schedule

Use milestone-based progress, not calendar promises. Each phase should end with a working build, tests, a short screen capture, and updated Obsidian memory. If a competition deadline is close, cut Phase 3/4 before cutting verification of the core zero-assumption workflow.
