# MVP Acceptance Criteria

## A. Input and pre-check

- [ ] Empty or whitespace-only input is rejected locally with a helpful inline message.
- [ ] Pasted text remains available after a provider failure or browser refresh within the intended session lifecycle.
- [ ] Vague-term matches are shown as signals, not conclusions.
- [ ] Duplicate hash hit can reuse a session result only when the same input and relevant options match.

## B. Structured extraction

- [ ] `project_type` is one of the documented enum values.
- [ ] Confirmed items contain `id`, `category`, `detail`, and `source_quote`.
- [ ] Every Confirmed item passes normalized substring matching against the original request.
- [ ] An invented / absent quote cannot render as Confirmed.
- [ ] Vague language is not silently rewritten as a concrete requirement.
- [ ] Missing decisions use exact status `To be confirmed`.
- [ ] No budget, date, page count, ownership, revision count, testimonial, or integration is invented.

## C. DoD and questions

- [ ] Each DoD item has one or more `derived_from_item_ids` referencing Confirmed items.
- [ ] If no Confirmed items exist, no substantive DoD is generated.
- [ ] Client questions map to actual unclear / missing items and include priority / reason.
- [ ] Questions are copy-ready and editable; nothing is sent automatically.

## D. Human review / audit

- [ ] User can edit, dismiss, or reclassify every item.
- [ ] Human changes update the audit trail with timestamp, field, previous value, new value, and actor `human`.
- [ ] Original source text is preserved separately from the edited brief.
- [ ] An invalid AI response cannot overwrite a prior successful review state without user consent.

## E. Export

- [ ] Markdown export contains title, project type, confirmed items, unclear items, missing decisions, DoD, and questions.
- [ ] Print stylesheet hides editing controls and produces readable page breaks.
- [ ] Exports visibly retain `To be confirmed` labels.

## F. Security and reliability

- [ ] No provider secret appears in client bundle, HTML, network payload to browser, or logs.
- [ ] Raw source text is not logged by the server.
- [ ] With cloud fallback disabled, an Ollama failure does not transmit source text to hosted providers.
- [ ] 429 / 503 retries are bounded; 400 / 401 / 403 are not blindly retried.
- [ ] Missing provider and malformed response return stable error shapes.
- [ ] Core editor/export work with studio disabled.

## G. Demo readiness

- [ ] At least five distinct test requests are prepared: website, video, branding, mobile app, and vague/underspecified.
- [ ] At least one adversarial prompt-injection input is tested as untrusted client content.
- [ ] Desktop and 360-390px mobile layouts are verified in a real browser.
- [ ] Demo uses synthetic client data, not private real client messages.
