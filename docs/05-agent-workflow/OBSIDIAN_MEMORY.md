# Obsidian Project Memory Protocol

## Goal

Keep project context in portable Markdown so a new Antigravity conversation, model, or account can resume from the repository instead of relying on chat history.

## Vault location

Open `memory/obsidian-vault/` as an Obsidian vault. Keep this folder inside the project repository and commit the non-secret project notes. If you prefer a separate vault, sync / copy this folder and keep the canonical paths documented.

## Required notes

- `00-dashboard/PROJECT_MEMORY.md` - concise stable project context and invariants.
- `00-dashboard/CURRENT_STATE.md` - current branch / phase / completed work / blockers.
- `00-dashboard/SESSION_HANDOFF.md` - exact next steps for a fresh IDE session.
- `01-decisions/DECISION_LOG.md` - dated decisions, alternatives, rationale, status.
- `02-architecture/ARCHITECTURE_NOTES.md` - actual implementation architecture, updated only after code verification.
- `03-quality/TEST_AND_RISK_LOG.md` - actual tests, known failures, risks.

## Start-of-session procedure

1. Read PROJECT_MEMORY, CURRENT_STATE, DECISION_LOG, SESSION_HANDOFF.
2. Inspect actual code and git status.
3. Resolve any mismatch between memory and implementation; do not blindly trust a stale note.
4. Continue from the next incomplete milestone.

## End-of-session procedure

Update CURRENT_STATE and SESSION_HANDOFF. Add a decision log entry for any meaningful architecture or scope change. Record exact commands and pass/fail outcomes. Never claim an unrun test passed.

## What not to store

Passwords, API keys, OTPs, browser cookies, access tokens, real client briefs, sensitive personal information, or private provider conversation transcripts. Store references / sanitized descriptions instead.

## Account switching limitation

Obsidian does not automatically give a new IDE account access to this folder. Continuity works when the same project files are available locally, or when the vault is synced / cloned into the new workspace. A new agent must read the files; do not assume it remembers the previous chat.
