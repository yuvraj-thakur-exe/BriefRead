# Decision Log

| Date | Decision | Status | Rationale |
|---|---|---|---|
| 2026-12-21 | Use Next.js App Router + strict TypeScript + Tailwind + Zod + Zustand as baseline | Proposed baseline | Detailed v2.0 specification is more implementation-ready than alternate stack options in Round 1. |
| 2026-12-21 | Text-paste MVP first; defer PDF / image / voice ingestion | Proposed baseline | Evidence extraction and quote mapping are easier to validate on raw text. |
| 2026-12-21 | Local deterministic pre-check instead of relying on `gemini-decision-2` | Adopt unless live verification changes | Model identifier / zero-output claim should not be assumed. |
| 2026-12-21 | Local Ollama first; cloud fallback disabled unless explicit opt-in | Adopted product policy | Reduces token cost and protects confidential client requests. |
| 2026-12-21 | No database / login in P0 MVP | Proposed baseline | Avoid persistence and integration work until the core is proven. |
| 2026-12-21 | Three static shells are Phase 3; Monaco / annotate / self-heal are stretch | Adopted scope rule | Core product should not be destabilized by preview complexity. |
| 2026-12-21 | Sync Google Drive Unity Code Proposal + Pitch Deck into `source/` | Adopted | Preserves competition team info (We Code Coders, Unity Code) alongside Engineering Pack. |
| 2026-12-21 | Use `qwen3.5:4b` (already installed) as default `OLLAMA_MODEL` in local `.env.local` | Superseded | With 2.0 GiB free RAM on CPU, `qwen3.5:4b` stalled >77s; switched to `qwen3.5:2b` with `think: false`. |
| 2026-12-21 | Use `qwen3.5:2b` with `think: false` in `OllamaProvider` | Superseded | User explicitly requested removing Ollama from the BriefReady runtime app (Ollama remains local for Antigravity/dev only). |
| 2026-12-21 | Remove Ollama from BriefReady runtime; use server-side Gemini (default) / optional Groq only | Adopted | Deleted `src/lib/ai/providers/ollama.ts`, removed Ollama env vars, probes, and UI copy; app runs offline pre-checks cleanly when `GEMINI_API_KEY` is unset. |
| 2026-12-21 | Add transient multipart file attachments (`unpdf`, `mammoth`, Gemini multimodal `inlineData`) + `Copy Brief Prompt` export | Adopted | Supports PDF, DOCX, TXT/MD/CSV/JSON, images, and audio (5 files, 10 MB each, 20 MB total) in memory with provenance headers and zero disk persistence; Groq rejects non-text media with `422`. |
| 2026-12-21 | Integrate official `@google/genai` SDK (`v1beta`) with live-verified `gemini-decision-2` (`noul` + `choice`) and `gemini-3.5-flash-lite` | Adopted | Verified live against user's Gemini API key (stored ONLY in gitignored `.env.local`). `gemini-decision-2` runs non-blocking alongside extraction to supply calibrated completeness/vague/injection/project-type probabilities without promoting unverified items. |
| 2026-12-21 | Focus UI on desktop web only (defer mobile UI) + add `OpenRouterProvider` (`HTTP-Referer`, `X-Title`) | Adopted | Removed mobile tab switcher and single-column overrides in favor of always-visible dual-pane desktop workspace and single-row Export bar; added `OpenRouterProvider` with key strictly in gitignored `.env.local` and optional UI provider selector. |
| 2026-12-21 | Redesign desktop UI to match live `https://aistudio.google.com/` computed dark tokens | Adopted | Inspected live Google AI Studio in Chrome and cloned seamless `#191919` canvas/`220px` sidebar (`#262626` divider), `#282828` specular top-edge sheen composer & single-row pill chips, `#1f1f1f` 4-column gallery tray, standalone `Decision Gate` view, and crisp black-on-white `@media print` override. |
| 2026-12-21 | No Helium MCP installed; use built-in `browser` subagent + custom roles | Verified | Inspected installed MCP tools (`colab-mcp`, `rea`, `windows-desktop`); "Gemini Helium" is model name only. |
| 2026-12-21 | Use `lucide-react` stroke SVG icons and zero emojis across UI | Adopted | Complies with clean editorial visual system and WCAG clarity. |

Add future decisions with date, context, alternatives, impact, and evidence. Do not rewrite history silently.
