# Architecture Overview

High-level map of **BriefReady** (see deep specs in [`docs/02-technical/`](docs/02-technical/)).

```
Client UI (Studio SPA `studio-frontend/` + Next.js App Router, React 19, Tailwind v4, Zustand)
├── / & /workspace.html             → Landing, Scoping Studio (`Atelier`/`Obsidian`/`Midnight`), Split Chat, Editable Preview, Tailored Code/ZIP
├── /freelancer                     → Universal V2/V2.1 Freelancer Studio (10+ dynamic categories, assets, comms, prompt spec)
├── /cms                            → Private Owner-Only Encrypted API Key Vault (3 Decision / 5 LLM / 5 Prompt-Gen grids, Bulk Paste, Test All)
├── /signin & /policies             → Consent-gated Google Sign-In & standalone Privacy/Terms/Security pages
└── /briefs/[briefId]/
    ├── decisions                   → Decision Gate (conflicts, missing decisions, unclear terms, custom reqs, approvals)
    ├── generate                    → Pre-Generation Validation Report + 5 prompt modes
    └── prompt                      → 30-Section Prompt Editor, 10-check validator, version compare, MD/PDF export

Server Routes (69 Next.js API handlers in `src/app/api/` + 2 `/.well-known/` OAuth/MCP discovery routes)
├── AI Extraction, Routing & Chat   → /api/decide, /api/ai/{decision,route-intent,chat,sync-edit}, /api/extract, /api/research, /api/change-order
├── Tailored Pack & Blueprints      → /api/pack (12-discipline problem-aware packager), /api/ai/generate-prompt, /api/briefs/[briefId]/prompts/generate
├── Decision Gate Persistence       → /api/briefs/[briefId]/{decisions,requirements,prompts}
├── Private Key Vault CMS           → /api/cms/keys, /api/cms/keys/{bulk,rotate,test,[keyId]} (owner-locked, no-store, noindex)
├── Calendar, MCP, OAuth & Ops      → /.well-known/oauth-*, /api/oauth/{authorize,token,revoke}, /api/mcp (7 tools), /api/calendar/events*, /api/client-plugins/*, /api/ops/*
├── Universal V2/V2.1 & Assets      → /api/universal/{analyze,change-order,communication,prompt}, /api/universal/assets/{upload-intent,complete,[assetId],[assetId]/analyze}
├── Auth, Teams, Share & Reports    → /api/auth/{bootstrap,account-delete}, /api/workspaces/**, /api/share/**, /api/reports
└── Health & Diagnostics            → /api/health (+ ?deep=1 DB ping; CORS, X-Request-Id, aggregate pool readiness + X-Response-Time-Ms latency)

Storage, Auth & Persistence Adapters (Opt-in via server env vars; guest/runtime-memory safe)
├── Auth                            → Firebase Google Sign-In (pure-ESM jose + Identity Toolkit REST + JWKS fallback) & Supabase Auth
├── Identity / RBAC / Audit (SQL)   → Supabase Postgres (migrations 001..009 + ALL_001_to_008_bundle.sql, RLS enforced)
├── Documents / Vault / Idemp (NoSQL) → MongoDB Atlas (19 validated collections in scripts/mongo/indexes.ts)
├── Object Storage (Direct Signed)  → Cloudflare R2 / Amazon S3 (SigV4) / Firebase Storage (GCS V4)
└── Rate Limiting                   → Upstash Redis (@upstash/ratelimit, bounded memory fallback locally)
```

## Module Boundaries (`src/`)

- `src/lib/schemas/` — Zod 4 runtime contracts (single source of truth for API + UI + persistence).
- `src/lib/domain/` — Pure deterministic business logic: `project-packager.ts` (12-discipline tailored file packaging + `omitted_files`), `quote-verifier.ts`, `decision-builder.ts`, `service-registry.ts`, `universal-engine.ts`, `attachments.ts` (magic-byte PE/ELF/Mach-O/fake-MIME checks), `scope-boundaries.ts`, `solution-options.ts`, `questionnaire.ts`, `web-research.ts`, `zip-manifest.ts`, `export.ts`.
- `src/lib/ai/` — Server-only provider adapters (`gemini`, `openrouter`, `groq`, `fake`), `adaptive-router.ts` (4-tier Decision/LLM router), `decision-gate.ts` (`noul`/`choice`/`score`, claim entailment & boundary auditors), `key-rotator.ts` (3 Decision / 5 LLM / 5 Prompt-Gen slots), `circuit-breaker.ts`, `extract-service.ts`, `change-order-service.ts`, `blueprint-service.ts`, and `prompt-generator-service.ts`.
- `src/lib/storage/` — Zero-dependency SigV4 / GCS V4 signed-URL adapters and magic-byte media validator.
- `src/lib/security/` & `src/lib/auth/` & `src/lib/http/` — AES-256-GCM key vault + HMAC dedup, `mcp-token.ts` (OAuth 2.1 PKCE + HMAC `brmcp_*` tokens), fail-closed CMS owner gate, RBAC enforcement, multi-origin CORS, bounded body parsing, trace IDs (`X-Request-Id`, `X-Response-Time-Ms`), and rate-limit guards.
- `src/services/` — Persistence orchestration across Supabase, MongoDB (`19/19` collections wired), `ops-suite.service.ts` (runtime-memory + durable DB modes), `idempotency.service.ts`, `key-cms.service.ts`, and `universal-persistence.service.ts`.
- `studio-frontend/` — Static Workspace SPA (`handoff.js` shared tailored packager, `delivery-tools.js`, `artifact-store.js`, `studio-preview.js`, `client-tools-live.js`, `firebase-auth-bridge.js`, `studio.js`, `experience.js`, `workspace-redesign.css`).

## Key Engineering References

- [System Architecture](docs/02-technical/SYSTEM_ARCHITECTURE.md)
- [Hybrid Auth & DB Architecture](docs/02-technical/HYBRID_AUTH_DB_ARCHITECTURE.md)
- [AI Model Routing](docs/02-technical/AI_MODEL_ROUTING.md)
- [API Specification](docs/02-technical/API_SPECIFICATION.md)
- [Round 2 QA Report](TEST_REPORT.md)
