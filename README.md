# BriefReady

Evidence-linked, zero-assumption project brief scoping workspace built by **Team We Code Coders** for **Unity Code (Round 1 Project Proposal)**.

- **Team Members:** Yuvraj Thakur (Backend & API), Tanvi Neelam (Frontend), Tushar Pawar (AI & Validation), Devesh Dhamale (Templates, QA & Docs)
- **Category:** Productivity & Workflow Tool

## What is shipped (Phase 1 MVP)

- **Pasted-text & file attachment intake + offline local pre-check:** attach up to 5 files (10 MB each, 20 MB total): PDF (`unpdf` text layer with multimodal fallback for scanned PDFs), DOCX (`mammoth`), TXT/MD/CSV/JSON, images (`PNG`/`JPG`/`WEBP`), and audio (`MP3`/`WAV`/`M4A`/`OGG`/`WEBM`) — transient in memory, never saved to disk. Instant offline vague-term detection, project-type hint, completeness gap flags, ambiguity severity hint (1–5), and SHA-256 session cache key.
- **Canonical Zod contract (`src/lib/schemas/brief.ts`):** strict runtime validation across client, API, and model output.
- **Deterministic quote verifier (`src/lib/domain/quote-verifier.ts`):** exact and normalized (whitespace, case, curly-quote) substring verification with original character offsets, numeric overreach guard, automatic downgrade of unverified Confirmed claims to Unclear with explicit warnings, and Definition of Done traceability pruning.
- **Server-side AI provider router (`src/lib/ai/router.ts`):** Gemini (`gemini-3.5-flash-lite`) default and optional Groq adapter, `ALLOW_CLOUD_FALLBACK=false` by default, bounded retries respecting `Retry-After` on transient errors only, and process-local 429 cooldown. (Ollama is intentionally NOT used in the BriefReady runtime app.)
- **Dual-pane review workspace:** desktop split view (immutable source request with clickable highlighted spans beside editable brief cards) and tabbed 360px+ mobile layout.
- **Human edits & audit trail:** edit, dismiss, restore, reclassify (evidence-gated Unclear → Confirmed; DoD-pruned Confirmed → Unclear), and add missing decisions/questions with timestamped `actor: 'human'` audit events.
- **Exports:** **Copy Brief Prompt** (zero-assumption prompt derived from confirmed evidence + `To be confirmed` guardrails), Copy Markdown, Download `.md` (with optional original-request privacy toggle), copy-ready priority-ordered client questions message, and clean `@media print` Save-as-PDF stylesheet. BriefReady never sends messages to clients automatically.
- **6 synthetic sample requests:** vague website, detailed website, video production, branding package, mobile app, and adversarial prompt-injection test case.

## API routes

| Route | Method | Purpose |
|---|---|---|
| `/api/health` | `GET` | Safe readiness and provider configuration status (never exposes secrets). |
| `/api/decide` | `POST` | Deterministic local pre-check hints and SHA-256 fingerprint. |
| `/api/extract` | `POST` | Server-side structured extraction, Zod validation, and deterministic quote verification. |
| `/api/studio` | `POST` | Feature-flagged (`BRIEFREADY_ENABLE_STUDIO=false`), returns `503 STUDIO_DISABLED`. |

## Quick start

```bash
npm install
cp .env.example .env.local   # Add GEMINI_API_KEY (or configure AI_PROVIDER=groq + GROQ_API_KEY + GROQ_MODEL)
npm run dev
```

Open `http://127.0.0.1:3000`.

### Scripts

```bash
npm run lint       # ESLint 9 (Next.js flat config)
npm run typecheck  # TypeScript strict check
npm run test       # Vitest unit + integration tests
npm run build      # Next.js production build
npm run start      # Start production server
```

## Privacy & limitations

- No database or authentication in Phase 1 MVP; raw client text stays transient in browser session state and is never written to server logs.
- Quote substring matching guarantees cited words appear verbatim in the source text — it does **not** guarantee full semantic entailment. Human review remains required.
- Change-Order Mode (Phase 2), three-shell Preview Studio (Phase 3), and Monaco/VFS editing (Phase 4) are intentionally deferred behind feature flags.

## Project documentation & memory

- Agent rules: [AGENTS.md](AGENTS.md)
- Implementation plan: [docs/06-delivery/IMPLEMENTATION_PLAN.md](docs/06-delivery/IMPLEMENTATION_PLAN.md)
- Source reconciliation: [docs/00-start-here/SOURCE_RECONCILIATION.md](docs/00-start-here/SOURCE_RECONCILIATION.md)
- Obsidian vault: `memory/obsidian-vault/` (open as an Obsidian vault for persistent decisions and session handoff)
- Original source documents: `source/` (Engineering Pack PDFs + Unity Code Round 1 Proposal PDF & Pitch Deck PPTX from Google Drive)
