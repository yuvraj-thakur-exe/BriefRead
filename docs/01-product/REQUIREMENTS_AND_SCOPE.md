# Requirements, Scope, and Prioritization

## Priority definitions

- **P0:** required for a credible competition MVP; blocks demo acceptance if absent.
- **P1:** important quality / robustness work after the core passes.
- **P2:** useful extension only after P0/P1.
- **P3:** stretch work; skip if it risks the stable demo.

## In scope - P0

- Pasted text input and clear character / empty-input states.
- Local vague-word and completeness pre-check.
- Server-only AI extraction with structured response contract.
- Confirmed / Unclear / Missing classifications.
- Exact source quote validation and UI evidence links.
- Editable brief cards and a source-vs-brief review layout.
- DoD derived only from confirmed entries.
- Prioritized follow-up questions.
- Copy, Markdown export, print styles, and browser print-to-PDF.
- Failure states and tests for malformed / unavailable AI provider.

## In scope - P1/P2

- Session cache and request fingerprinting.
- Audit trail of edits and classification changes.
- Change-Order mode against a user-locked baseline.
- Three static website preview templates with JSON-only hydration.

## Stretch / defer

- Uploading PDFs, screenshots, and voice notes. Add only after text pipeline and evidence provenance for extracted text are tested.
- Monaco editor, browser-side VFS, undo/redo history.
- Annotate mode / click-to-select DOM patching.
- Runtime error self-heal.
- Multi-channel integrations and webhook ingestion.
- User accounts, cloud persistence, team sharing, and multi-tenant organization management.

## Scope control

Do not add a feature simply because an LLM proposes it. A feature enters scope only when it is tied to a user problem, has an acceptance criterion, and fits the current phase. Log additions in the Obsidian decision log with cost, risk, and what gets deferred.

## Minimum demo scenario

Input: `Build a modern website quickly for my business.`

Expected:
- Confirmed: a website is requested; “for my business” may be recorded only if the exact phrase supports a conservative statement.
- Unclear: `modern` (style undefined); `quickly` (no calendar deadline specified).
- Missing: page count, audience details, content / asset ownership, integrations, budget, exact deadline, revision limit, acceptance criteria.
- DoD must not invent pages, deployment date, budget, or features.
- Questions must ask for the highest-impact missing details first.

This sample is illustrative; tests must also cover non-website requests and short / adversarial inputs.
