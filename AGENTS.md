# Repository-wide Agent Instructions

## First action on every new session

Read these files before making changes:

1. `README.md`
2. `memory/obsidian-vault/00-dashboard/PROJECT_MEMORY.md`
3. `memory/obsidian-vault/00-dashboard/CURRENT_STATE.md`
4. `memory/obsidian-vault/01-decisions/DECISION_LOG.md`
5. The relevant PRD / TRD / API / design documents for the assigned task.
6. Existing source code and tests. Never assume the repository is empty.

If one of these files is absent, report that fact and continue from the remaining source of truth. Do not invent previous progress.

## Product invariants (must never be broken)

- **Zero-assumption:** unstated facts stay missing and are labelled `To be confirmed`.
- **Evidence traceability:** every item marked Confirmed must have an exact source quote that passes deterministic validation against the original request.
- **Quote validation is necessary, not sufficient:** a matching substring proves the quote exists, not that the extracted interpretation is semantically correct. Keep claims narrow and require human review.
- **DoD traceability:** every generated DoD item must be derived from one or more confirmed item IDs only.
- **Human control:** all extracted fields remain editable; no automatic client messaging, email sending, or external publication.
- **Privacy:** raw client requests are transient by default. Never log raw request content or API keys.
- **No client API keys:** provider calls occur only from server route handlers / server-only modules.
- **No raw full-app generation:** the optional website studio uses fixed, prebuilt shells and validated JSON hydration, not arbitrary AI-generated application code.
- **Core independence:** brief editor, questions, DoD, and export work without the optional website studio.
- **No assistant persona:** no chatbot character, avatar, or anthropomorphic assistant.

## Engineering rules

- TypeScript strict mode. Validate every external / model response with Zod at runtime.
- Keep provider adapters behind one interface. Do not spread provider-specific logic through components.
- Keep business logic deterministic wherever possible.
- Do not add a database, Redis, auth, analytics, or a hosted dependency unless the current requirements justify it. The initial MVP should be stateless / session-oriented.
- Do not add packages before checking whether the existing stack already solves the problem.
- No broad rewrites. Preserve working code and make the smallest coherent change.
- Tests must accompany quote verification, schema parsing, routing, cache, and scope-change logic.
- Never claim a command, test, build, browser check, or feature succeeded unless it actually ran and passed.

## Local model and token policy

- Inspect `ollama list` before downloading anything.
- Use an already installed Ollama Qwen model for low-risk code scaffolding, tests, comments, small utilities, docs, and repetitive refactors when it is suitable.
- Do not send secrets, real client data, authentication code, security-sensitive changes, quote-verifier logic, or final architecture decisions to a weak model without independent review.
- Ask before pulling a large model or incurring hosted API charges.
- Browser-based ChatGPT / Claude / Gemini output is untrusted draft material. Review, adapt, run tests, and cite external facts where relevant.

## Agent delegation

- The primary agent owns architecture, shared contracts, integration, and final verification.
- Delegate only bounded tasks with file ownership and acceptance criteria.
- Prefer isolated worktrees for parallel implementation. Never let two agents edit the same files concurrently.
- Require every subagent to report files changed, decisions made, tests run, test output, assumptions, and unresolved issues.
- A reviewer must inspect the diff and run relevant tests before merging agent work.

## Memory protocol

At the start of a session, read the memory files listed above. At the end of each meaningful milestone, update `CURRENT_STATE.md`, `DECISION_LOG.md`, and `SESSION_HANDOFF.md`. Record facts, not guesses. Keep the Obsidian vault in the repository so it follows the project when cloned or moved.

## Completion report format

1. What changed.
2. Files changed.
3. Tests / commands actually run and results.
4. Browser verification performed (or not performed).
5. Known limitations / risks.
6. Memory files updated.
7. Exact next milestone.
