# Architecture Overview

High-level map of **BriefReady** (see deep specs in [`docs/02-technical/`](docs/02-technical/)).

```
Client UI (Next.js App Router, React 19, Tailwind v4, Zustand)
├── /                               → Core Intake, Quote Verifier, Task Plan, Change-Order, 17-File IDE Blueprint
├── / (AnalyzingStudioView)         → Split-screen Studio (Preview, Analytics, Files, Code, loading-only tips carousel)
├── /freelancer                     → Universal V2/V2.1 Freelancer Studio (10+ dynamic categories, assets, comms, prompt spec)
├── /cms                            → Private Owner-Only Encrypted API Key Vault (3 Decision / 5 LLM grids, Bulk Paste, Test All)
└── /briefs/[briefId]/
    ├── decisions                   → Decision Gate (conflicts, missing decisions, unclear terms, custom reqs, approvals)
    ├── generate                    → Pre-Generation Validation Report + 5 prompt modes
    └── prompt                      → 30-Section Prompt Editor, 10-check validator, version compare, MD/PDF export

Server API Routes (37 Next.js Route Handlers — Node runtime, 100% rate-limited, zero client secrets)
├── AI Extraction & Decisions v2.0  → /api/decide, /api/ai/decision, /api/extract, /api/research, /api/change-order
├── Blueprint & Prompt Generation   → /api/ai/generate-prompt (17-file pack), /api/briefs/[briefId]/prompts/generate
├── Decision Gate Persistence       → /api/briefs/[briefId]/{decisions,requirements,prompts}
├── Private Key Vault CMS           → /api/cms/keys, /api/cms/keys/{bulk,rotate,test,[keyId]} (owner-locked, no-store, noindex)
├── Universal V2/V2.1               → /api/universal/{analyze,change-order,communication,prompt}
├── Permanent Signed Asset Flow     → /api/universal/assets/{upload-intent,complete,[assetId],[assetId]/analyze}
├── Auth & Teams                    → /api/auth/{bootstrap,account-delete}, /api/workspaces/**
└── Health & Diagnostics            → /api/health (+ ?deep=1 DB ping; CORS, X-Request-Id, aggregate pool readiness only)

Storage, Auth & Persistence Adapters (Opt-in via server env vars)
├── Auth                            → Firebase Google Sign-In (pure-ESM jose + Identity Toolkit REST) + Supabase Auth
├── Identity / RBAC / Audit (SQL)   → Supabase Postgres (migrations 001..008 + ALL_001_to_008_bundle.sql, RLS enforced)
├── Documents / Vault / Idemp (NoSQL) → MongoDB Atlas (19 validated collections in scripts/mongo/indexes.ts)
├── Object Storage (Direct Signed)  → Cloudflare R2 / Amazon S3 (SigV4) / Firebase Storage (GCS V4)
└── Rate Limiting                   → Upstash Redis (@upstash/ratelimit, bounded memory fallback locally)
```

## Module Boundaries (`src/`)

- `src/lib/schemas/` — Zod 4 runtime contracts (single source of truth for API + UI + persistence).
- `src/lib/domain/` — Pure deterministic business logic (quote verifier, DoD pruning, decision builder, bounded service registry, universal engine, attachment magic-byte guard, markdown exports).
- `src/lib/ai/` — Server-only provider adapters (`gemini`, `openrouter`, `groq`, `fake`), Decisions API v2.0 gate (`noul`/`choice`/`score`, claim entailment & boundary auditors), 3-Decision / 5-LLM key rotator, circuit breaker, router, universal analysis pipeline, 17-file blueprint compiler, and 30-section prompt generator.
- `src/lib/storage/` — Zero-dependency SigV4 / GCS V4 signed-URL adapters and magic-byte media validator.
- `src/lib/security/` & `src/lib/auth/` & `src/lib/http/` — AES-256-GCM key vault + HMAC dedup, fail-closed CMS owner gate, RBAC enforcement, multi-origin CORS, bounded body parsing, shared CMS response/path helpers, trace IDs, and rate-limit guards.
- `src/services/` — Persistence orchestration across Supabase, MongoDB (`19/19` collections wired), durable idempotency (`idempotency.service.ts`), zero-raw-text decision evaluations, and in-memory fallback repos.
- `src/store/` — Client Zustand state (strictly transient in memory by default; tab-scoped `sessionStorage` cache for Decision Gate reloads).

## Key Engineering References

- [System Architecture](docs/02-technical/SYSTEM_ARCHITECTURE.md)
- [Hybrid Auth & DB Architecture](docs/02-technical/HYBRID_AUTH_DB_ARCHITECTURE.md)
- [AI Model Routing](docs/02-technical/AI_MODEL_ROUTING.md)
- [API Specification & OpenAPI](docs/02-technical/API_SPECIFICATION.md)
- [Refactoring & Cloud Activation Roadmap](docs/02-technical/REFACTORING_ROADMAP.md)
