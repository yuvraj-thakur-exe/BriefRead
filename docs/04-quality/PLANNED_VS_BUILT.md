# Planned vs. Built vs. Deferred Matrix

**Covers:** Round 2 Criterion (*"Progress against the plan"* — **20 pts**) and Round 3 (*"Completeness & realistic roadmap"*).

| Capability | Original Plan / Official Brief | Status Today | Exact Location / Honest Note |
|---|---|---|---|
| Pasted text intake & side-by-side original view | Core P0 (Official Brief) | **Built & Live** | `/` (`RequestInput`, `SourceViewer`, `Workspace`) |
| Confirmed / Unclear / Missing + exact quote citations | Core P0 (Official Brief) | **Built & Live** | `quote-verifier.ts`, Decisions API v2.0 entailment audit |
| Flag vague terms (`modern`, `simple`, `ASAP`) | Core P0 (Official Brief) | **Built & Live** | `precheck.ts`, `decision-gate.ts` |
| Editable brief + DoD strictly from Confirmed + `To be confirmed` | Core P0 (Official Brief) | **Built & Live** | `RequirementCard`, `DefinitionOfDoneList`, `AuditTrail`, `export.ts` |
| Short, prioritized copyable client questions | Core P0 (Official Brief) | **Built & Live** | `ClientQuestionsList` |
| Multimodal attachments (PDF, DOCX, image, audio) | Stretch / v2.0 Proposal | **Built & Live** | `attachments.ts` (`unpdf`, `mammoth`, magic-byte EXE block) |
| Change-Order delta comparator against locked baseline | Phase 2 (v2.0 Spec) | **Built & Live** | `/api/change-order`, `ChangeOrderView.tsx` |
| Problem-Aware Project Pack & 17-File IDE Blueprint (`.zip`) | Bonus Extension | **Built & Verified** | `project-packager.ts`, `/api/pack`, `/api/ai/generate-prompt` (`tailored` vs `multi_file_zip`), `AgentPromptView.tsx`, Studio `Code / ZIP` |
| Universal Freelancer Studio V2/V2.1 (10+ categories) | Bonus Extension | **Built & Live** | `/freelancer`, `/api/universal/*` (storage creds pending) |
| Owner-Only Encrypted Key Vault CMS (3/5 pools) | Bonus Ops Hardening | **Built & Live** | `/cms`, `/api/cms/keys*` (memory mode until DB creds set) |
| Deterministic 12-case Evaluation Report | Pitch Deck Slide 13 | **Built & Verified** | `npm run eval:corpus` → `docs/04-quality/EVAL_REPORT.md` |
| Exclusions (`Not Included`) + Draft Boundary Clauses + 3-Tone Pushback Scripts + Manual Cost Calculator | Proposal p.6 + Competitor Audit | **Built (Backend + Studio UI)** | `scope-boundaries.ts`, `/api/extract`, `/api/change-order`, `export.ts`, Studio `#changes` & Export Center |
| Option A/B Solution Engine (`POST /api/plan`) & 3-Format Questionnaire (`POST /api/questionnaire{,/apply-reply}`) | Proposal p.4–6 | **Built (Backend + Studio UI)** | `solution-options.ts`, `questionnaire.ts`, `/api/plan`, `/api/questionnaire*`, Studio `#studio` |
| Google Calendar OAuth + OAuth 2.1 7-Tool MCP + Client Tools Live Inbox | Workspace Integrations | **Built (Backend + Studio UI)** | `/api/calendar/events*`, `/.well-known/*`, `/api/oauth/*`, `/api/mcp`, `/api/client-plugins/*` |
| Interactive task status drag/reorder board (`P3` backlog) | Proposal p.5–6 | **Planned / Partial** | Read-only `TaskPlanView.tsx` exists; drag/edit persistence deferred |
| Read-only Client Magic Link approval portal | Competitor Edge (SpecTempo/EasyScope) | **Deferred (Post-DB)** | Requires live Supabase + MongoDB activation |
| 3-Template Website Studio (`Monaco` + `Annotate` + `Self-Heal`) | Optional Phase 4 (v2.0 Spec) | **Deferred (`503`/`501`)** | Deliberately kept separate so core BriefReady stays reliable |
| Live Cloud DB / Redis / Object Storage Activation | Optional Prod Activation | **Ready — Pending Creds** | `ALL_001_to_008_bundle.sql` ready; Atlas `Cluster0` paused; Vercel env slots documented |
| Real 3–5 Person User Testing Sessions & Backup Video | R2 #6 / Demo Prep | **Pending User Execution** | Blank honest template ready at `USER_TESTING_LOG.md` |
