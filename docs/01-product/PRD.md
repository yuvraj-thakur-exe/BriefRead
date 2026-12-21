# Product Requirements Document (PRD)

**Product:** BriefReady  
**Version baseline:** 2.0 engineering spec + Round 1 competition plan  
**Status:** implementation baseline; competition-specific fields remain pending.

## 1. Product summary

BriefReady is a tool-focused workspace for freelancers, developers, designers, and small agencies. It transforms an unstructured client request into a draft project brief that makes evidence, ambiguity, and missing decisions visible before a quote or implementation begins.

## 2. Problem

Client messages often say things such as “Build a modern website quickly” while omitting page count, audience, deliverables, integrations, assets, budget, timeline, acceptance criteria, and revision boundaries. Guessing creates misaligned expectations, rework, and scope disputes.

## 3. Target users

- Solo freelancers and independent developers.
- UI/UX and visual designers.
- Small digital / creative agencies without a dedicated project manager.

Primary job-to-be-done: “Before I quote or commit, show me what the client actually asked for, what is unclear, and what I must ask next.”

## 4. Product principles

1. Zero assumption: missing facts remain missing.
2. Evidence first: confirmed and unclear items reference source text.
3. Human in control: user reviews and edits before exporting or contacting a client.
4. Domain agnostic: website, video production, branding/design, mobile app, and other project types.
5. Reliable core: editor and export work independently of optional website preview.
6. Privacy by default: transient processing, no raw request logging, no automatic external messaging.

## 5. MVP workflow

1. User pastes a client request.
2. App performs local deterministic checks: empty input, length, duplicate hash, known vague terms, and basic completeness flags.
3. User starts analysis.
4. Server calls the configured AI provider through one adapter and receives structured JSON.
5. Zod validates the response; deterministic quote verification checks every alleged source quote.
6. Invalid or unverifiable items are rejected or downgraded to Unclear / To be confirmed.
7. User reviews the original request beside extracted cards, edits fields, checks DoD, and reviews prioritized questions.
8. User copies Markdown / questions or prints the brief to PDF.

## 6. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| FR-01 | Accept pasted plain-text client request | P0 |
| FR-02 | Detect empty input, duplicates, vague terms, and basic missing categories locally | P0 |
| FR-03 | Classify project type: website, video production, branding/design, mobile app, other | P0 |
| FR-04 | Extract Confirmed, Unclear, and Missing items with source evidence | P0 |
| FR-05 | Deterministically validate all `source_quote` values against the original request | P0 |
| FR-06 | Keep every extracted item editable and reviewable | P0 |
| FR-07 | Generate DoD only from confirmed items with traceability | P0 |
| FR-08 | Generate prioritized, copy-ready client questions | P0 |
| FR-09 | Show model / validation failures without losing the source text | P0 |
| FR-10 | Export a brief to Markdown / plain text and print-friendly PDF workflow | P0 |
| FR-11 | Record human edits in an audit trail | P1 |
| FR-12 | Cache repeated requests within a session | P1 |
| FR-13 | Compare a follow-up request with a locked baseline and draft a change-order note | P2 |
| FR-14 | Generate a preview from one of three static website shells | P2 |
| FR-15 | Monaco editor, VFS undo/redo, annotate-to-patch, auto-fix bridge | P3 |

## 7. Non-functional requirements

- Type-safe frontend and server code; runtime schema validation.
- Responsive from 360 CSS px to large desktop.
- Keyboard navigable; visible focus; semantic labels; WCAG 2.2 AA target for core flows.
- No API keys in browser assets.
- Default transient processing; raw client requests not written to server logs or persistent database.
- Recoverable provider errors and bounded retries.
- Keep the core usable if optional studio is disabled or unavailable.
- Avoid unsupported claims about extraction accuracy; measure against a labelled test set.

## 8. Explicit non-goals

- Automated client messaging or sending emails / DMs.
- Full project management, task boards, invoicing, payments, CRM, or contract signing.
- Automatic pricing / quote generation from incomplete requirements.
- Invented client facts, testimonials, budgets, deadlines, or delivery dates.
- Arbitrary AI-generated website applications.
- Mandatory accounts, cloud database, or long-term storage for MVP.

## 9. Success criteria

MVP is accepted only when:

- Every displayed Confirmed item has a source quote passing deterministic validation.
- Every DoD item traces to one or more Confirmed item IDs.
- Missing values are displayed as `To be confirmed`, not guessed.
- User can edit, remove, and reclassify extracted items.
- User can copy/export a brief without the studio feature.
- A provider outage does not clear or lose pasted source content.
- No automatic message is sent to any client.
- Core acceptance tests pass and the live browser demo has no blocking console errors.

## 10. Product metrics to instrument during evaluation

Use local, non-sensitive aggregate counters only if needed: analysis completion rate, provider failure rate, quote-validation rejection rate, user edit rate, time to export, and number of unresolved high-priority questions. Do not collect raw client text for analytics. Do not publish improvement percentages until measured.

## 11. Open items

Competition rubric, deadline, required deployment environment, team member list, and mandatory submission format are not present in the supplied PDFs. Keep these in `memory/obsidian-vault/00-dashboard/CURRENT_STATE.md` until supplied.
