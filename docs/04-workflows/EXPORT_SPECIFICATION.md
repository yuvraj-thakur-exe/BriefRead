# Brief Export Specification

## Required sections

1. Brief title / generated date (local display only; do not invent a client deadline).
2. Project type and ambiguity severity, clearly described as an analysis signal.
3. Original request (optional inclusion toggle for privacy).
4. Confirmed requirements with source quotes.
5. Unclear terms with reasons and evidence quotes.
6. Missing decisions with `To be confirmed` status.
7. Definition of Done checklist with linked confirmed requirement IDs.
8. Prioritized client questions with rationale.
9. Risk alerts and validation notes.
10. Human-edited / pending-review marker if relevant.

## Formats

- Copy Markdown.
- Download `.md` text file.
- Print-optimized HTML / CSS and browser Print -> Save as PDF.

Do not claim a server-generated PDF exists unless implemented. If a real PDF generator is added, test fonts, page breaks, table wrapping, long source quotes, and Unicode text.

## Content rules

- Exports must include unresolved items, not silently omit them.
- Keep confirmed source quotes visible.
- Clearly distinguish AI draft from human-confirmed edits.
- Do not export API/provider secrets, internal error traces, or internal prompt text.
- Include a disclaimer that this is a scoping aid and the user must approve the final brief before sharing.
