# BriefReady - Stable Project Memory

## Competition & Team

- **Competition:** Unity Code
- **Category:** Productivity & Workflow Tool
- **Repository:** `https://github.com/yuvraj-thakur-exe/BriefRead` (`main`)
- **Live Frontend (Firebase Spark):** `https://briefready-unitycodes.web.app` (project `BriefReady` / `briefready-6356c`, account `yuvraj4thakur@gmail.com`)
- **Live API Backend (Vercel):** `https://briefread-api.vercel.app`
- **Team:** We Code Coders (4 members)
  - Yuvraj Thakur — Backend and API developer
  - Tanvi Neelam — Frontend developer
  - Tushar Pawar — AI and validation engineer
  - Devesh Dhamale — Templates, QA and documentation

## Product

BriefReady converts unstructured client project requests into evidence-linked, editable briefs, prioritized client questions, locked baselines, change-order deltas, Decision Gate approvals, 30-section implementation prompts, Universal V2/V2.1 multi-service specs, and 17-file IDE-agent starter packs (`README.md`, `MEMORY.md`, `AGENTS.md`, `DECISIONS.md`, `TASKS.md`, `TESTING.md`, `.env.example`, and `docs/01`–`docs/11`).

## Core principles (Non-Negotiable)

- Zero assumption: missing details remain `To be confirmed` (or `[OPEN DECISION — ASK BEFORE CODING]` in IDE Blueprint outputs).
- Confirmed claims require exact source quote validation against the immutable original request.
- Quote substring validation proves the quoted text exists, not full semantic entailment — human review remains mandatory.
- Definition of Done (DoD) items must derive strictly from verified confirmed item IDs.
- Human reviews and edits every output; BriefReady never auto-saves on sign-in or sends outbound client emails/messages automatically.
- Core brief workflow remains usable in transient guest mode without signing in or provisioning cloud DBs.
- No AI assistant persona or anthropomorphic chatbot character.

## Production Stack Baseline

- **Frontend / App Framework:** Next.js 16.5.3 (App Router, Turbopack), React 19.3.1, TypeScript strict (`noUncheckedIndexedAccess`), Tailwind CSS v4, Zod 4.6.7, Zustand 5.1.0, `lucide-react`, `fflate`.
- **AI Providers (Server-Only):** `@google/genai` (`gemini-3.5-flash-lite` with fallback chain `gemini-flash-lite-latest`, `gemini-3-flash-preview`, `gemini-3.1-flash-lite`; `gemini-decision-2` gate), optional OpenRouter (`nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free` or configured model), optional Groq. Ollama is intentionally NOT part of the BriefReady runtime app.
- **Auth & Hybrid Persistence (Opt-in):** Firebase Google Sign-In (`firebase` client + pure-ESM `jose` + Identity Toolkit REST verifier) & Supabase Auth, paired with Supabase Postgres RLS (`workspaces`, `workspace_members`, `workspace_invites`, `profiles`, `audit_events`, `private.outbox_events`) and MongoDB (`briefs`, `baseline_snapshots`, `change_orders`, `decision_gate_events`).
- **Infra & Abuse Controls:** Distributed tiered rate limiting (`@upstash/ratelimit` + `@upstash/redis` with memory fallback), role-isolated API key pools + circuit breakers, origin-locked CORS, and reference Nginx / Cloudflare Worker load-balancer configs in `infra/`.

## Never do

Do not invent deadlines, budgets, prices, pages, integrations, assets, revisions, testimonials, or features. Do not expose API keys in `NEXT_PUBLIC_*` variables or client bundles, log raw client text, silently trigger cloud fallback without opt-in, auto-persist `/` drafts silently, or send messages to clients automatically.

## Workspace navigation

- `#dashboard` is the canonical Home and new-brief composer. Retired `#new` and `#welcome` hashes resolve to Home.
- Keep review and delivery tools in the active brief workflow. Keep Client tools and Freelance workspace in the global Tools group.
- Starting a fresh brief clears prior composer text and attachments, with confirmation if unsaved work would be replaced. Do not put user-provided requests into the curated template catalog.
- Signup and Sign-in Back return to the public landing page at `index.html`.
- Use root `anti-gravity.py.md` for the append-only Anti-gravity ↔ ChatGPT work log and current frontend backlog.
