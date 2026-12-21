# API Specification

## API conventions

- Base path: `/api`.
- JSON request / response bodies.
- All provider calls happen server-side.
- Use stable error codes; never return provider secrets, headers, full stack traces, or raw upstream response bodies.
- Apply request-size, duration, and rate controls.

## `GET /api/health`

Purpose: report app readiness and safe provider availability.

Example response:

```json
{
  "status": "ok",
  "features": {"extract": true, "studio": false},
  "configured_provider": "ollama"
}
```

Do not expose environment variable values, API keys, local file paths, or private model runtime data.

## `POST /api/extract`

Purpose: analyse one raw client request and return the canonical validated brief.

Request:

```json
{
  "original_request": "Build a modern website quickly for my business.",
  "options": {"project_context": null}
}
```

Success: `200 OK` with the `DATA_CONTRACT.md` response shape.

Failure response:

```json
{
  "error": {
    "code": "AI_PROVIDER_UNAVAILABLE",
    "message": "Analysis is temporarily unavailable. Your original request is still available.",
    "retryable": true,
    "request_id": "req_example"
  }
}
```

Keep API error strings machine-stable and user copy localized in the frontend.

Validation:

- Reject missing / non-string request with `400 INVALID_REQUEST`.
- Reject overly long request with `413 REQUEST_TOO_LARGE`; choose and document a practical limit after checking provider limits.
- Return `422 MODEL_OUTPUT_INVALID` for malformed response after bounded repair is not possible.
- Return `429 RATE_LIMITED` for local app throttling.
- Return `503 AI_PROVIDER_UNAVAILABLE` when no configured provider is available.

## `POST /api/decide` (optional)

Purpose: return local rule-based indicators before extraction. This must not be a second paid model call in the MVP.

Response example:

```json
{
  "project_type_hint": "website",
  "has_vague_adjectives": true,
  "has_clear_budget": false,
  "has_hard_deadline": false,
  "ambiguity_severity_hint": 4,
  "matched_terms": ["modern", "quickly"]
}
```

All values are hints. Do not represent regex detection as complete semantic analysis.

## `POST /api/studio` (Phase 3, feature-flagged)

Purpose: map a compact, human-approved brief to a fixed template's typed tokens and content slots.

Request constraints:

- Accept only confirmed, human-approved fields and chosen shell ID.
- Reject raw transcripts / original request text.
- Reject arbitrary JavaScript, JSX, HTML, iframe URLs, script URLs, CSS URLs, or raw code patches.
- Return typed JSON only: shell ID, navigation labels, section order, copy slots, palette tokens, typography preset, and motion preset from allowlists.

## Error code catalogue

`INVALID_REQUEST`, `REQUEST_TOO_LARGE`, `RATE_LIMITED`, `AI_PROVIDER_UNAVAILABLE`, `AI_PROVIDER_TIMEOUT`, `AI_PROVIDER_REJECTED`, `MODEL_OUTPUT_INVALID`, `QUOTE_VALIDATION_FAILED`, `STUDIO_DISABLED`, `INTERNAL_ERROR`.

## Retry policy

- Retry only transient failures such as timeout, 429, 502, 503, or 504, with a strict maximum attempt count.
- Respect upstream `Retry-After` when present.
- Otherwise use exponential backoff with jitter and a cap.
- Do not retry 400, 401, 403, invalid schema, or quote-validation errors as though they were transport errors.
- Never loop indefinitely across all API keys or providers.

See `openapi.yaml` for a starter OpenAPI document. It must be updated when the actual implementation diverges.
