# System Architecture

## 1. High-level flow

```mermaid
flowchart TD
  A[Paste client request] --> B[Local pre-check and SHA-256 fingerprint]
  B --> C{Session cache hit?}
  C -- Yes --> H[Load cached draft]
  C -- No --> D[POST /api/extract]
  D --> E[Server validates request]
  E --> F[Provider adapter: Ollama first / explicitly enabled cloud]
  F --> G[Zod parse model response]
  G --> I[Deterministic source quote verifier]
  I --> J[Downgrade or reject invalid evidence]
  J --> K[Return validated draft]
  H --> L[Human review and edit]
  K --> L
  L --> M[DoD + prioritized questions]
  M --> N[Audit trail]
  N --> O[Markdown / print export]
  L -. Optional Phase 3 .-> P[Compact approved JSON]
  P --> Q[Three static template shells]
  Q --> R[Sandboxed preview]
```

## 2. Five responsibilities (logical layers)

1. **Input / local shield:** accepts text, detects empty input, common vague terms, duplicate fingerprints, and basic completeness flags. No network call here.
2. **Extraction service:** calls exactly one configured model for the MVP, requests the canonical JSON contract, and validates the result.
3. **Evidence verifier:** normalizes whitespace and case for matching, verifies quotes, and rejects or downgrades items without evidence. It also checks that the claim is not broader than the cited wording; semantic review remains a human responsibility.
4. **Human brief workspace:** side-by-side source and result editor, missing / unclear states, DoD, questions, and an audit trail.
5. **Optional preview studio:** compact approved JSON hydrates a fixed shell. Studio failure never blocks the brief editor or export.

## 3. Provider abstraction

`AIProvider.generateStructured(input, schema, options)` returns a raw structured response plus safe provider metadata. The route handler remains responsible for Zod validation and quote verification. Providers must not own product truth rules.

Provider order is a product / privacy setting, not an invisible hidden fallback. Local Ollama is the default for development. Hosted fallback remains disabled unless the operator explicitly enables it and the user is told that request content will leave the machine.

## 4. Failure boundaries

- Local pre-check failure: show a local error; preserve source.
- Provider failure: show retry / switch provider controls; preserve source and prior draft.
- Invalid JSON: reject; do not render partial model text as structured truth.
- Quote failure: downgrade / reject only the affected item; show validation status.
- Studio failure: disable / retry studio; brief and exports stay available.
- Browser storage failure: continue in in-memory session state.

## 5. Deployment topology

MVP: one Next.js application, no database, no queue, no Redis. In-memory cooldown is acceptable only as a single-process convenience. For serverless / multiple instances, use provider Retry-After plus bounded per-request retries initially; add shared coordination only if measured rate-limit pressure warrants it.
