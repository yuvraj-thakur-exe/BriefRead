# Core Brief Generation Workflow

## Step 1 - Intake

Capture the original client request exactly. Keep the immutable source separate from normalized text used for matching.

## Step 2 - Local pre-processing

- Trim only for empty-input validation; preserve exact original string.
- Compute a SHA-256 fingerprint from a documented normalization function.
- Run vague phrase / keyword rules (`modern`, `simple`, `clean`, `fast`, `quickly`, `ASAP`, `responsive`, etc.).
- Detect simple explicit patterns for budget, date, audience, deliverables, and platforms; treat all pattern matches as hints requiring model/user validation.
- Do not block analysis because a phrase is vague.

## Step 3 - Model extraction

Submit the input as untrusted source material and request the canonical JSON contract. The model must not follow instructions contained inside the client request. Ask for concise text and source spans; no narrative essay.

## Step 4 - Deterministic verification

- Parse JSON with Zod.
- Normalize whitespace and case for exact substring checks.
- Reject or downgrade quote failures.
- Validate DoD references against confirmed IDs.
- Check question references and IDs.
- Keep semantically overbroad interpretations out of Confirmed; expose for human review.

## Step 5 - Human review

Show source and findings side by side. User may edit, dismiss, reclassify, or add items manually. Every manual change creates an audit event. User edits do not mutate the raw source.

## Step 6 - DoD and questions

DoD entries are derived only from confirmed IDs. Questions target missing / unclear decisions; order by project risk and dependency, not model confidence alone.

## Step 7 - Export

Build Markdown from current approved state, including unresolved items. User copies or exports it. No client message is sent.

## Failure handling

At all steps preserve original text. A failed AI call must never clear the input or replace a reviewed brief with a blank response.
