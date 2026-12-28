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
  "features": { "extract": true, "studio": false },
  "configured_provider": "gemini"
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

`INVALID_REQUEST`, `REQUEST_TOO_LARGE`, `RATE_LIMITED`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `SOLE_OWNER_TRANSFER_REQUIRED`, `PERSISTENCE_UNAVAILABLE`, `AI_PROVIDER_UNAVAILABLE`, `AI_PROVIDER_TIMEOUT`, `AI_PROVIDER_REJECTED`, `MODEL_OUTPUT_INVALID`, `QUOTE_VALIDATION_FAILED`, `SAFETY_BLOCKED`, `STUDIO_DISABLED`, `INTERNAL_ERROR`.

## Phase 7 Backend, Security & Decisions API Contract Updates (Backward-Compatible)

- **Standard Headers on All API Routes:** `X-Request-Id`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Cache-Control: no-store`, origin-locked CORS, and `X-RateLimit-*` / `Retry-After` on rate-limited endpoints.
- **Strict Body Bounds & Idempotency:** JSON routes read bodies via `readBoundedJsonBody` (default `512 KB`, `1 MB` on brief/prompt/change-order payloads, `64 KB` on workspace/research routes). `Idempotency-Key` headers are validated against `^[A-Za-z0-9_.:-]{8,128}$`.
- **Workspace IDOR Enforcement:**
  - `POST /api/ai/decision` requires authentication and workspace membership before writing `decision_gate_events` or `decision_evaluations` whenever `workspace_id` is supplied.
  - `/api/briefs/[briefId]/{decisions,requirements,prompts,prompts/generate}` and `/api/universal/assets/{complete,[assetId],[assetId]/analyze}` resolve the stored record's `workspace_id` server-side and enforce RBAC even if the caller omits `workspace_id`.
- **Additive Decisions API Fields (`decision_2_signals`):** `in_scope_probability`, `p_has_conflicting_statements`, `p_has_assets_or_content_plan`, `p_has_acceptance_or_revisions`, `ambiguity_score`, `quote_readiness_score`, `scope_risk_score` (with `is_bimodal`), `prompt_feedback`, `usage`, `claim_entailment`, `calibrated_thresholds`, `multimodal_included`.
- **`POST /api/ai/decision` Additive Fields:** `recommended_action` (`proceed` | `clarify_first` | `block_safety` | `review_injection`) and `deterministic_first_applied: true`.
- **`GET /api/health` Additive Fields:** `prompt_version`, `decision_api` (model, `supported_primitives`, `multimodal_enabled`, calibrated `thresholds` — zero secrets or key fingerprints), plus optional `?deep=1` database readiness ping (`mongodb_ping`, `supabase_ping`).
- **Additive Blueprint Fields:** `POST /api/ai/generate-prompt` accepts optional `preferred_provider` and `allow_cloud_fallback`, routes via `routeStructuredGeneration`, and applies deterministic + Decisions API boundary guards.

## Phase 8 Key Rotation Pool & Private CMS Endpoints (3 Decision / 5 LLM)

- **Default Pool Capacities (`src/lib/ai/key-rotator.ts` & `008_key_pool_3_5_and_dedup.sql`):** `decision`: `3` slots, `extraction`: `5` slots, `prompt_gen`: `5` slots, `openrouter`: `2` slots, `groq`: `2` slots. Failover tries **all** healthy keys in the pool (fixed previous 4-attempt cap), uses deterministic slot-based fingerprints (`entry.slot`), honors upstream `Retry-After`, and returns earliest-recovery `retryAfterMs` when all keys cool down.
- **`POST /api/cms/keys/bulk` (Owner-only):** Accepts `{ pool, mode: 'replace_pool' | 'fill_empty' | 'append', rawKeysText, labelPrefix?, verifyBeforeSave? }`; strips quotes/comments/`KEY=` prefixes, deduplicates in-batch and against existing pool entries via keyed HMAC-SHA256 (`hashApiKeyForDedup`), optionally probes all keys before mutating the pool, encrypts with AES-256-GCM, and logs a masked `bulk_imported` audit event.
- **`POST /api/cms/keys/test` (Owner-only):** Now also accepts `{ testPool }` to probe every key in a pool in parallel and return masked per-slot results (`ok`, `status_code`, `latency_ms`, `message`).
- **`POST /api/cms/keys` & `PATCH /api/cms/keys/[keyId]` (Owner-only):** Block duplicate keys in the same pool (`409 CONFLICT`), clear old slot cooldowns on replace, and accept optional `verifyBeforeSave` (`422` aborts overwrite if provider rejects the key).

## Problem-Aware Packaging, Adaptive Routing, OAuth 2.1 MCP & Operations Endpoints (`69` `/api/*` + `2` `/.well-known/*`)

- **`POST /api/pack` (`src/app/api/pack/route.ts`):** Classifies `{ brief, project_title?, include_source? }` into 12 disciplines (`thumbnail`, `image_design`, `branding`, `video`, `voice_audio`, `copywriting`, `social_marketing`, `ai_automation`, `static_web`, `fullstack_web`, `mobile_app`, `consulting`), returns tailored domain files (`files`), explicit `omitted_files` rationales, `profile`, `master_prompt_markdown`, and `latency_ms` (`To be confirmed` preserved for all unstated specs).
- **`POST /api/ai/route-intent`, `POST /api/ai/chat`, `POST /api/ai/sync-edit`:** Adaptive 4-tier routing decision, structured workspace chat, and preview element edit synchronization proposals.
- **Discovery & OAuth 2.1 MCP:** `GET /.well-known/oauth-authorization-server`, `GET /.well-known/oauth-protected-resource`, `GET/POST /api/oauth/{authorize,token,revoke}`, and `POST /api/mcp` (`7` workspace tools with `human_confirmed: true` write guards).
- **Calendar, Client Tools & Operations:** `GET/POST/DELETE /api/calendar/events(/[eventId])`, `/api/client-plugins/{inbox,validate-contact}`, and `/api/ops/{clients,documents,overview,projects,recordings,tasks,time-entries}` (dual durable DB + explicit `X-Storage-Mode: runtime_memory` fallback).

## Retry policy

- Retry only transient failures such as timeout, 429, 502, 503, or 504, with a strict maximum attempt count.
- Respect upstream `Retry-After` when present.
- Otherwise use exponential backoff with jitter and a cap.
- Do not retry 400, 401, 403, invalid schema, or quote-validation errors as though they were transport errors.
- Never loop indefinitely across all API keys or providers.

See `openapi.yaml` for a starter OpenAPI document. It must be updated when the actual implementation diverges.
