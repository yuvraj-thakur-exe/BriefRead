# Reliability, Performance, and Cost Controls

## Cost controls

- Run pre-checks locally: vague phrase list, completeness flags, input length, and SHA-256 fingerprint.
- Use one structured extraction pass for ordinary requests.
- Use a small / efficient model for simple extraction only after testing accuracy against the benchmark set.
- Cache the same request + prompt version + schema version + model/provider within the current session.
- Do not pass original transcripts to studio; only compact human-approved JSON.
- Use element-only patch payloads only if Annotate Mode is built.
- Keep output limits conservative; ask for typed fields rather than long explanations.

## Cache key

`SHA256(normalized_request + schema_version + prompt_version + provider + model + relevant_options)`.

A cache hit is valid only when the effective model/prompt/schema and options match. Never reuse a result after changing the extraction prompt or schema.

## Resilience

- Preserve the original source in UI state before any network request.
- Add request timeout and `AbortController` support.
- Retry transient upstream failures only; bounded attempts.
- Prefer provider `Retry-After`; otherwise capped exponential backoff + jitter.
- Show provider name / model safely; show a retry button when retryable.
- Keep app features independent: extraction unavailable should not prevent editing an existing draft; studio unavailable should not prevent brief editing/export.

## Metrics

Record safe metadata only: duration, provider alias, model alias, HTTP status class, retry count, schema validation result, quote rejection count. Never log raw request, prompt, output text, or API key.

## Targets to measure (not pre-claimed achievements)

- p50 / p95 extraction latency on the demo hardware.
- failure rate across a fixed 20-50 case test set.
- invalid quote rejection rate.
- percentage of model output that requires human correction.
- export completion success.

Do not claim “0 ms”, “120 ms”, a quota number, “100% accurate”, or “hallucination-free” unless a reproducible benchmark supports the claim and the exact test conditions are disclosed.
