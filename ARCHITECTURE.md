# Architecture Overview

High-level map of **BriefReady** (see deep specs in [`docs/02-technical/`](docs/02-technical/)).

```
Client UI (Next.js App Router, React 19, Tailwind v4, Zustand)
├── /                               → Core Intake, Quote Verifier, Task Plan, Change-Order, 17-File IDE Blueprint
├── / (AnalyzingStudioView)         → Split-screen Studio (Preview, Analytics, Files, Code, loading-only tips carousel)
├── /freelancer                     → Universal V2/V2.1 Freelancer Studio (10+ dynamic categories, assets, comms, prompt spec)
└── /briefs/[briefId]/
    ├── decisions                   → Decision Gate (conflicts, missing decisions, unclear terms, custom reqs, approvals)
    ├── generate                    → Pre-Generation Validation Report + 5 prompt modes
    └── prompt                      → 30-Section Prompt Editor, 10-check validator, version compare, MD/PDF export

Server API Routes (Next.js Route Handlers — Node runtime, zero client secrets)
├── AI Extraction & Decisions       → /api/decide, /api/ai/decision, /api/extract, /api/research, /api/change-order
├── Blueprint & Prompt Generation   → /api/ai/generate-prompt (17-file pack), /api/briefs/[briefId]/prompts/generate
├── Decision Gate Persistence       → /api/briefs/[briefId]/{decisions,requirements,prompts}
├── Universal V2/V2.1               → /api/universal/{analyze,change-order,communication,prompt}
├── Permanent Signed Asset Flow     → /api/universal/assets/{upload-intent,complete,[assetId],[assetId]/analyze}
├── Auth & Teams                    → /api/auth/{bootstrap,account-delete}, /api/workspaces/**
└── Health & Diagnostics            → /api/health (CORS, X-Request-Id, key pools, circuit breakers)

Storage, Auth & Persistence Adapters (Opt-in via server env vars)
├── Auth                            → Firebase Google Sign-In (pure-ESM jose + Identity Toolkit REST) + Supabase Auth
├── Identity / RBAC / Audit (SQL)   → Supabase Postgres (migrations 001..005, RLS enforced)
├── Documents / Snapshots (NoSQL)   → MongoDB Atlas (scripts/mongo/indexes.ts validators & indexes)
├── Object Storage (Direct Signed)  → Cloudflare R2 / Amazon S3 (SigV4) / Firebase Storage (GCS V4)
└── Rate Limiting                   → Upstash Redis (@upstash/ratelimit, graceful memory fallback locally)
```

## Module Boundaries (`src/`)

- `src/lib/schemas/` — Zod 4 runtime contracts (single source of truth for API + UI + persistence).
- `src/lib/domain/` — Pure deterministic business logic (quote verifier, DoD pruning, decision builder, service registry, universal engine, markdown exports).
- `src/lib/ai/` — Server-only provider adapters (`gemini`, `openrouter`, `groq`, `fake`), key rotator, circuit breaker, router, universal analysis pipeline, 17-file blueprint compiler, and 30-section prompt generator.
- `src/lib/storage/` — Zero-dependency SigV4 / GCS V4 signed-URL adapters and magic-byte media validator.
- `src/lib/auth/` & `src/lib/http/` — Request auth, RBAC enforcement, CORS allowlist, bounded body parsing, trace IDs, and rate-limit guards.
- `src/services/` — Persistence orchestration across Supabase, MongoDB, and in-memory fallback repos.
- `src/store/` — Client Zustand state (strictly transient in memory by default; tab-scoped `sessionStorage` cache for Decision Gate reloads).

## Key Engineering References

- [System Architecture](docs/02-technical/SYSTEM_ARCHITECTURE.md)
- [Hybrid Auth & DB Architecture](docs/02-technical/HYBRID_AUTH_DB_ARCHITECTURE.md)
- [AI Model Routing](docs/02-technical/AI_MODEL_ROUTING.md)
- [API Specification & OpenAPI](docs/02-technical/API_SPECIFICATION.md)
- [Refactoring & Cloud Activation Roadmap](docs/02-technical/REFACTORING_ROADMAP.md)
