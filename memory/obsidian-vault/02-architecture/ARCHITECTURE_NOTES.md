# Architecture Notes - Actual Implementation

**Last updated:** 2026-12-21  
**Stack:** Next.js 16.5.3 (App Router, Turbopack), React 19.3.1, TypeScript strict (`noUncheckedIndexedAccess`), Tailwind CSS v4, Zod 4.6.7, Zustand 5.1.0, Lucide React 1.94.0, Vitest 5.1.2.

## Verified module layout

- `src/lib/schemas/brief.ts` — canonical Zod contract (`SCHEMA_VERSION = '1.0'`, `PROMPT_VERSION = '1.0.0'`, `MAX_REQUEST_CHARS = 20_000`), enums, untrusted `ModelExtractionOutputSchema` (excludes `verified`), verified `BriefResponseSchema`, `ExtractRequestSchema`, `DecideResponseSchema`, `ApiErrorResponseSchema`, `AuditEventSchema`.
- `src/lib/domain/normalize.ts` — safe normalization (`normalizeWithOffsetMap` preserving original character offsets, collapsing whitespace, lowercasing, normalizing curly quotes) + Web Crypto SHA-256 `computeCacheKey`.
- `src/lib/domain/precheck.ts` — deterministic offline pre-check: empty/length checks, vague phrase detector, project type hint, budget/deadline/audience/deliverable regex hints, missing category hints, ambiguity severity hint (1–5).
- `src/lib/domain/quote-verifier.ts` — deterministic exact/normalized substring matching, numeric overreach guard, downgrade to `unclear_items` with warnings, duplicate ID rejection, and `definition_of_done` pruning so every DoD item links only to surviving verified Confirmed IDs.
- `src/lib/domain/export.ts` — Markdown brief exporter (retains `To be confirmed`, optional original request privacy toggle, human-edit marker) and priority-ordered copy-ready client message generator.
- `src/lib/domain/samples.ts` — 6 synthetic sample requests (vague website, detailed website, video production, branding package, mobile app, prompt-injection adversarial input).
- `src/lib/ai/types.ts` — `AIProvider` interface, `BriefReadyError`, `isTransientStatus`, `parseRetryAfterMs`.
- `src/lib/ai/logger.ts` — safe metadata-only operational logger (never logs raw client text, prompts, outputs, or secrets).
- `src/lib/ai/prompt.ts` — hardened untrusted-data extraction prompt + markdown code-fence stripper.
- `src/lib/ai/providers/` — `gemini.ts` (default server-only REST adapter), `groq.ts` (optional server-only adapter), `fake.ts` (deterministic test double). Ollama is intentionally NOT part of the BriefReady runtime app.
- `src/lib/ai/router.ts` — server-side single-provider router (Gemini default, optional Groq); cross-provider fallback strictly gated by BOTH `ALLOW_CLOUD_FALLBACK=true` env AND explicit caller opt-in; bounded retries with `Retry-After` / exponential backoff + jitter on transient errors only; process-local cooldown tracker.
- `src/lib/ai/extract-service.ts` — server extraction orchestrator testable independently of Next.js HTTP layer.
- `src/app/api/` — `health/route.ts` (`GET`), `decide/route.ts` (`POST`), `extract/route.ts` (`POST`), `studio/route.ts` (`POST`, feature-flagged `503 STUDIO_DISABLED`).
- `src/store/brief-store.ts` — Zustand store with session cache, immutable `original_request`, editable Confirmed/Unclear/Missing/DoD/Questions, evidence-gated promotion (`reclassifyUnclearToConfirmed`), DoD pruning on Confirmed→Unclear reclassification, and human/system `auditLog`.
- `src/components/` — `Workspace`, `ProviderStatus`, `RequestInput`, `BriefSummary`, `SourceViewer`, `ValidationNotice`, `RequirementCard`, `DefinitionOfDoneList`, `ClientQuestionsList`, `AuditTrail`, `ExportMenu`.

## Security & privacy boundaries

- Zero database, zero auth, zero persistent server storage in Phase 1 MVP.
- All provider calls execute server-side only; zero `NEXT_PUBLIC_` secrets.
- Security response headers set in `next.config.ts` (`X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy`).
- Print-to-PDF handled via `@media print` CSS stylesheet.
- Studio (`POST /api/studio`) remains disabled behind `BRIEFREADY_ENABLE_STUDIO=false`.

## Known limitations

- Substring quote validation proves cited words appear verbatim in the source, not full semantic entailment; human review remains required.
- In-memory cooldown in `router.ts` is process-local (single-instance dev/demo only).
- Server-side `GEMINI_API_KEY` (or `GROQ_API_KEY` + `GROQ_MODEL`) must be configured in `.env.local` for live AI extraction.
