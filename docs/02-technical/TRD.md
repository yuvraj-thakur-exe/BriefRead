# Technical Requirements Document (TRD)

## 1. Recommended stack

| Layer | Choice | Rationale |
|---|---|---|
| Web framework | Next.js App Router | One deployable web application with server route handlers. |
| Language | TypeScript strict | Strong contracts across UI, server, and model results. |
| Styling | Tailwind CSS | Fast consistent responsive UI. |
| Runtime validation | Zod | Model / API output is untrusted and must be parsed. |
| Client state | Zustand | Editable brief, audit trail, and optional VFS state. |
| AI adapters | Ollama local API; optional Gemini / Groq / OpenRouter adapters | Local-first development and explicit provider choice. |
| Editor / preview | Static React shells first; Monaco only in stretch phase | Avoid code-editor complexity before the core workflow is proven. |
| Testing | Vitest or existing repo test runner; Playwright for E2E if available | Unit tests for deterministic logic, browser E2E for demo path. |

Do not introduce a database for the initial MVP. Do not add Redis unless deployment becomes multi-instance and shared cache / rate state is genuinely required.

## 2. Application boundaries

- Browser: forms, editor, local pre-check, view state, session cache, rendering, export.
- Next.js route handlers: input validation, provider selection, model calls, response validation, safe errors, bounded retry / cooldown.
- `lib/domain`: pure normalization, quote verification, classification rules, DoD traceability, question priority.
- `lib/ai`: provider interface and provider-specific adapters.
- `lib/schemas`: Zod input / output contracts.
- `store`: Zustand brief state and audit events.
- `templates`: fixed optional studio shells and design token maps.

## 3. Runtime requirements

- Server-only environment variables; no `NEXT_PUBLIC_` prefix on secrets.
- Request size and duration limits must be defined and tested.
- AI output must be JSON-only according to a schema, then parsed by Zod.
- Every external response must have a bounded timeout.
- Abort / cancel behaviour should not erase user source input.
- Error response must not reveal upstream secrets, stack traces, or client text.

## 4. MVP routes

- `GET /api/health`: app and provider configuration status (never expose key presence as raw secret or environment values).
- `POST /api/extract`: main extraction endpoint.
- `POST /api/decide`: optional deterministic pre-check result; do not make it a blocking hosted-model call.
- `POST /api/studio`: feature-flagged and deferred until Phase 3.

## 5. State and persistence

- Original request: browser memory / session state by default.
- Extracted brief / audit: browser session state by default.
- Cache: SHA-256 fingerprint of normalized request + schema/prompt version + provider/model + relevant options. Cache payload is session-scoped unless user explicitly enables persistent local storage.
- No server-side persistence or raw request logging in MVP.
- If persistent local storage is later added, provide clear control to clear it and explain that it may contain confidential client content.

## 6. Performance and cost

- Deterministic pre-checks execute locally and require no model call.
- A single extraction pass should produce the structured result; avoid multi-call chains unless evaluation demonstrates a measurable benefit.
- The optional studio receives only compact human-approved structured fields, never the raw transcript.
- Cache repeated identical requests within a session.
- Do not promise fixed model latency or free-tier quota. Measure p50/p95 and log only safe operational metadata.

## 7. Deployment baseline

Deploy as one Next.js app. Keep runtime provider secrets in server environment. Ensure the selected platform supports the required Node runtime, request timeout, and outbound access to configured providers. If using a developer's local Ollama instance, do not assume the deployed server can access that machine's `localhost`; local Ollama is for local development/demo unless deployed Ollama connectivity is intentionally configured and secured.

## 8. Version / dependency rule

During Phase 0, inspect current repo lockfile and current official package documentation. Pin compatible stable versions. Do not copy version numbers from an old generated example or add dependencies without verifying compatibility.
