# Test Strategy and Quality Plan

## Test layers

### Unit tests

- Normalization and SHA-256 cache key.
- Vague-term matcher and completeness heuristics.
- Zod request / response schemas.
- Quote verifier: exact, case, whitespace, punctuation, absent quote, empty quote.
- DoD traceability.
- Question references / priorities.
- Audit event creation and reducer behaviour.
- Provider retry classification and cooldown logic.

### Integration tests

- `/api/extract` with a deterministic fake provider.
- Valid JSON returns validated result.
- Malformed JSON returns safe error.
- Invalid quote is downgraded / rejected.
- Ollama unavailable with cloud fallback disabled does not call cloud provider.
- Hosted fallback requires explicit configuration and consent.
- Timeout / 429 / 503 behaviour is bounded.

### End-to-end tests

1. Paste vague website request.
2. Analyse.
3. Verify source highlight and confirmed/unclear/missing cards.
4. Edit an item and verify audit trail.
5. Check DoD traceability.
6. Copy questions.
7. Export Markdown and print preview.
8. Simulate model failure and ensure original input remains.

### Security / adversarial tests

- Prompt injection inside client request.
- HTML / script payload in client text.
- Very long input.
- Unicode / whitespace confusables.
- Quote that exists but is used to justify a broader false claim.
- Fake DoD ID or missing referenced ID.
- Leaked environment variable scan.
- Browser network inspection for client-side provider calls.

## Minimum test corpus

Create synthetic requests for:
- Website with explicit pages / audience / date.
- Vague website (`modern`, `quickly`).
- Video production.
- Branding package.
- Mobile application.
- Conflicting requirements.
- Request with no actionable details.
- Prompt injection text.
- Follow-up that adds scope after baseline lock.

Every expected result must be human-authored and versioned. The model is not allowed to define its own ground truth.

## Quality gates

- Typecheck, lint, unit, integration, and build pass.
- No raw input in logs.
- No missing evidence rendered as verified.
- No DoD item without confirmed source IDs.
- Browser demo path passes on desktop and mobile.
- Known model weaknesses are reported honestly; no “hallucination-free” marketing claim.
