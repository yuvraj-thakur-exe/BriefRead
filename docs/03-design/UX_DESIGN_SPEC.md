# UX / Interaction Design Specification

## Design goal

A confident professional scoping workspace: clear, evidence-first, quiet, fast to scan, and focused on decision-making. It should feel like a serious project tool, not a generic AI chat interface.

## Core information architecture

1. **Workspace** - the main analysis surface.
2. **Brief review** - confirmed, unclear, missing, DoD, questions.
3. **Audit trail** - edits and user decisions.
4. **Export** - Markdown / copy / print.
5. **Preview Studio** - optional Phase 3 surface.

For the competition MVP, these can be tabs / sections within one main workspace rather than separate routes.

## Desktop layout

- Top bar: BriefReady wordmark, current workspace label, provider status, reset / help affordances.
- Input stage: large labelled paste area, short helper text, analyse button, character count.
- Main analysis: two-pane layout.
  - Left: original client message, scrollable, exact quote spans highlighted.
  - Right: editable brief sections, grouped by Confirmed / Unclear / Missing.
- Lower / collapsible sections: DoD checklist, prioritized client questions, audit history.
- Export actions visible but secondary to review.

## Mobile layout

Stack source and brief vertically. Provide a sticky section switcher or tabs so users can move between source, findings, DoD, and questions. Never compress a two-pane editor into unreadable columns. All controls remain touch-sized and keyboard accessible.

## Status language

- Confirmed: green/teal status, but still editable.
- Unclear: amber status.
- Missing: neutral / amber with exact `To be confirmed` wording.
- Validation rejected: red inline warning with reason and no false confirmation.
- Model failure: neutral error panel; source text remains.

Avoid colour-only meaning. Always display text labels and icons with accessible names.

## Important interactions

- Selecting a verified item scrolls / highlights its exact source quote.
- Selecting a quote from the source reveals linked extracted item(s).
- Editing an extracted field creates a human audit event and must not change the original source.
- Reclassifying an item updates DoD and question derivations consistently.
- Dismissing an item removes it from active brief logic but preserves audit history.
- “Copy questions” copies only the currently visible / selected approved questions.
- “Export brief” includes unresolved fields, not just confirmed facts.
- Confirm before clearing a populated brief.

## Loading and error states

- Idle: concise instruction and example.
- Analysing: progress indicator with truthful stage labels; never fake percentage completion.
- Success: show counts of confirmed / unclear / missing.
- Partial validation: show valid items and clearly identify rejected items.
- Provider error: preserve content, show retry and provider settings.
- Empty result: explain no reliable requirements were extracted and prompt for clarification; do not invent.

## Accessibility

- Semantic headings, labels, buttons, and list regions.
- Visible keyboard focus and logical tab order.
- `aria-live` for analysis completion and validation notices.
- Do not use placeholder text as the only form label.
- Minimum readable contrast and no status communicated by colour alone.
- Respect reduced motion preferences.
