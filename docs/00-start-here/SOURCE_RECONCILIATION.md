# Source Reconciliation and Engineering Decisions

**Status:** baseline decisions for implementation; revise only through the decision log.

## Supplied source documents

- **BriefReady v2.0 — IDE Agent Engineering Specification.pdf**, 9 pages. It defines Next.js App Router, strict TypeScript, Tailwind, Zod, Zustand, three API lanes, quote verification, the human review editor, three website shells, a sandboxed preview, and a phased build order.
- **BriefReady Round 1 Plan & Architecture.pdf**, 3 pages. It defines the competition problem, target users, four core components, a simpler pasted-text MVP, deterministic vague-word detection, structured extraction, editable review, and a template-engine roadmap.

## Reconciled decisions

| Topic | Evidence in supplied PDFs | Decision for this build | Why |
|---|---|---|---|
| Frontend / backend | v2.0 p.1-2 specifies Next.js App Router + strict TypeScript; Round 1 p.3 allows React/Streamlit and Python or Node | Use Next.js App Router + TypeScript | One coherent stack; route handlers keep keys server-side and avoid a separate service for the MVP. |
| Styling | v2.0 p.1 specifies Tailwind | Use Tailwind | Keep to the detailed engineering spec. |
| Validation / state | v2.0 p.1 specifies Zod + Zustand | Use Zod + Zustand | Zod validates untrusted model JSON; Zustand manages editor and audit state. |
| Core input | Round 1 p.1-2 starts with pasted raw text; v2.0 p.3-4 adds PDF, image, and voice | MVP starts with pasted text; design an input adapter for later files | Text-only narrows risk and allows the core evidence workflow to be tested first. Do not advertise multimodal until implemented and verified. |
| Decision gate | v2.0 p.3-4 names `gemini-decision-2`, asks for 0 output tokens, and gives a 1-5 risk score | Implement cheap deterministic local pre-checks first. A model decision gate is optional and non-blocking | A zero-output-token guarantee is not a safe API contract. The named model ID must be checked against the provider model catalogue before use. |
| Extraction | Round 1 p.1-2 uses a low-cost structured model; v2.0 p.2, p.5 gives `gemini-3.5-flash-lite` | Provider adapter supports local Ollama Qwen and an optional Gemini hosted provider | Meets local-first cost/privacy preference without hard-coding the application to one vendor. |
| Studio | v2.0 p.5-6 defines three static shells, JSON hydration, Monaco, VFS, annotate and self-heal | Three-shell JSON hydration is Phase 3; Monaco/annotate/self-heal are stretch | Core brief workflow must remain useful when studio is disabled or fails. |
| Cache | Round 1 p.1 and v2.0 p.3, p.7 specify hashing and caching | Use SHA-256 request fingerprint; keep contents/results in session memory by default; persist only with explicit user choice | A hash alone is safe as a key, but storing sensitive brief content in persistent browser storage needs user awareness. |
| Cooldown | v2.0 p.4 specifies in-memory cooldown and 60-second rest | Process-local cooldown for local/demo single instance; respect Retry-After and bounded exponential backoff. Shared store only if multi-instance deployment requires it | In-memory state is not shared across serverless instances/restarts. |
| Data retention | Round 1 p.3 says transient processing and no permanent server-side storage | No account or database in the MVP; do not log raw request; browser session state only | Simplest privacy posture for the competition demo. |
| Scope creep | v2.0 p.5 specifies Change-Order mode | Phase 2 only; require a locked baseline brief before classifying additions as out of scope | Without a baseline, a new request cannot be objectively called scope creep. |
| Templates | Round 1 p.2 says 3-4 templates; v2.0 p.5 fixes three named shells | Exactly three: SaaS, Editorial/Portfolio, Agency/Service | Use the more specific v2.0 design. |
| Product persona | v2.0 p.8 explicitly says no assistant persona | Clean tool-focused workspace; no character/avatar | Explicit non-goal. |
| Messaging | v2.0 p.8 and Round 1 p.3 require human oversight | No automatic client messaging or outbound webhook in MVP | Prevent accidental client communication and reduce integration risk. |

## Current model IDs and caveats

The v2.0 PDF names `gemini-3.5-flash-lite` and `gemini-3.8-flash` for extraction and studio. Current Google model documentation lists these identifiers and documents their use cases. The PDF's `gemini-decision-2` identifier was not confirmed in the official model list consulted for this pack; do not build against it without a successful live catalogue/API check. Use local deterministic rules or an existing verified model for the optional decision stage instead.

Groq's changelog records `qwen/qwen3.6-27b` as deprecated with a September 14, 2026 shutdown date and recommends `qwen/qwen3.8-27b` as its successor. Do not copy the old Groq model identifier from the PDF into production configuration without revalidation.

## Claims that must not be repeated as guarantees

- Substring verification proves the quote exists in the input; it does not prove the model's interpretation is entailed by that quote.
- “Zero output tokens”, fixed latency, a fixed free-tier RPM, and no rate-limit failures are not architectural guarantees. Measure actual provider behaviour and read current quota documentation.
- An in-memory cooldown is not a distributed rate limiter.
- A sandboxed iframe is not a reason to trust arbitrary generated code. The studio must only hydrate prebuilt templates with allowlisted JSON values.
- A model confidence number is not proof. It must never promote an unsupported item to Confirmed.

## Missing competition inputs

The supplied PDFs do not state the official judging rubric, round deadline, required deliverable format, team roster, or deployment constraints. Leave these open until the competition brief is supplied.


## External verification links consulted (checked 2026-12-21)

- Google Gemini model lifecycle: https://docs.cloud.google.com/gemini/platform/models/model-versions
- Gemini 3.5 Flash-Lite guide: https://docs.cloud.google.com/gemini/platform/models/guides/gemini-3-5-flash-lite
- Gemini 3.8 Flash guide: https://docs.cloud.google.com/gemini/platform/models/guides/gemini-3-8-flash
- Groq model deprecations: https://console.groq.com/docs/deprecations
- Ollama Qwen3.6 library page: https://ollama.com/library/qwen3.6
- Antigravity custom subagents: https://antigravity.google/docs/subagents/
- Antigravity browser command: https://antigravity.google/docs/commands/browser/
