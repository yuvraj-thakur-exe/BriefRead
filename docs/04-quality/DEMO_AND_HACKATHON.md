# Competition Demo and Submission Plan

## Competition narrative

**Problem:** vague client messages make freelancers guess at project scope, which leads to rework and disputes.  
**Solution:** BriefReady turns the original request into a transparent, editable, evidence-linked brief before a quote is made.  
**Differentiator:** It shows what is actually stated, what is ambiguous, and what remains unconfirmed instead of confidently filling the gaps.

## Recommended 3-minute demo

1. **0:00-0:25 - Problem:** Show a short request such as “Build a modern website quickly for my business.”
2. **0:25-1:05 - Analyse:** Run local pre-check and structured extraction. Show vague terms and completeness gaps.
3. **1:05-1:45 - Evidence:** Select a Confirmed item and point to its exact quote. Show invalid quote handling in a prepared test case.
4. **1:45-2:20 - Action:** Review To Be Confirmed fields, DoD, and high-priority client questions. Edit one field and show audit history.
5. **2:20-2:45 - Export:** Copy / export the brief. Explain that no client message is sent automatically.
6. **2:45-3:00 - Architecture:** Briefly show local-first model routing, deterministic verification, and optional studio roadmap.

Adapt duration to the official event rules once available.

## Judge questions to prepare

- How do you prevent hallucinated requirements?
- Does a matching quote prove the AI is correct? (Answer honestly: it proves the quote exists; semantic correctness still needs narrow claims and human review.)
- Why not generate the whole website directly?
- What happens if the model / API is offline?
- Where does client data go?
- How do you handle scope creep?
- What is truly implemented vs roadmap?
- How did you measure quality?

## Submission assets

- Working live URL or local demo plan.
- 60-180 second backup screen recording if allowed.
- README with setup and architecture.
- Architecture diagram.
- Test summary with actual counts and known limitations.
- Clear team contributions.
- Synthetic demo requests.

## Official 100-Point Rubric Alignment Map

Mapped directly to the official Unity Code judging criteria listed below (**100 points per round**). Honest gaps are marked explicitly (zero fabricated metrics or tester feedback).

### Core Problem Statement Checklist (`6 / 6` Built & Live)

- [x] Accept one pasted request and show its original wording alongside the review (`/` — `RequestInput`, `SourceViewer`, `Workspace`).
- [x] Extract explicit deliverables, features, constraints, dates, and responsibilities when stated (`POST /api/extract`, `prompt.ts` v2.0).
- [x] Label each point `Confirmed`, `Unclear`, or `Missing`, citing exact phrases (`quote-verifier.ts` + Decisions API v2.0 entailment auditor).
- [x] Flag vague terms (`modern`, `simple`, `ASAP`) and unsettled decisions (`precheck.ts`, `decision-gate.ts`).
- [x] Generate an editable brief and deliverables checklist strictly from confirmed details; mark unresolved fields `To be confirmed` (`RequirementCard`, `DefinitionOfDoneList`, `AuditTrail`, `export.ts`).
- [x] Provide a short, prioritized, copyable list of client questions (`ClientQuestionsList` + `POST /api/questionnaire` 3-format API).

### Round 1 — The Plan (100 Points)

| Criterion | Points | Evidence in Repository |
|---|---:|---|
| Understanding of the problem statement | 25 | `source/BriefReady_UnityCode_Round1_Proposal.pdf`, `docs/01-product/PRD.md`, Problem Statement below. |
| The proposed solution | 25 | Dual-pane zero-assumption brief, quote citations, DoD traceability, client questionnaire, `docs/04-workflows/CORE_WORKFLOW.md`. |
| Technical plan | 20 | `ARCHITECTURE.md`, `docs/02-technical/SYSTEM_ARCHITECTURE.md`, `AI_MODEL_ROUTING.md`, `HYBRID_AUTH_DB_ARCHITECTURE.md`. |
| Originality of approach | 15 | Deterministic substring quote verification + zero-output-token Decisions API entailment audit + optional 17-file IDE Blueprint. |
| Feasibility and scope | 15 | Phased build keeping core guest workflow independent of integrations & optional studio (`docs/04-quality/PLANNED_VS_BUILT.md`). |
| **Total** | **100** | **All Round 1 plan artifacts documented & preserved in `source/` + `docs/`.** |

### Round 2 — The Build (100 Points)

| Criterion | Points | Evidence in Repository & Live Build | Honest Pre-Submission Action |
|---|---:|---|---|
| Core workflow runs end to end | 30 | Live `https://briefready-unitycodes.web.app` + `POST https://briefread-api.vercel.app/api/extract` verified on `"Build a modern website quickly"` (`HTTP 200`, `confirmed: 1` verified, `unclear: 2`, `missing: 5`, `dod: 1`, `questions: 5`, `exclusions: 5`, `boundary_clauses: 5`). | Do one final live browser click-through (paste → edit → copy) before demo. |
| Technical depth and reliability | 25 | `40/40` rate-limited routes, `19/19` Mongo collections wired, `21/21` Vitest suites (`122/122` tests), `EVAL_REPORT.md` (`12/12`), `e2e-smoke.mjs` live (`0` errors), Decisions API v2.0, 3-Decision / 5-LLM key rotation CMS, CSP-RO + HSTS. | Rotate chat-shared Gemini/OpenRouter keys; optionally activate cloud DB/Redis. |
| Progress against the plan | 20 | [`PLANNED_VS_BUILT.md`](PLANNED_VS_BUILT.md) tracks every planned, bonus, backend-only, and deferred item cleanly. | Keep Wave 1 UI & optional Studio status stated honestly. |
| The three improvements you named | 15 | [`THREE_IMPROVEMENTS.md`](THREE_IMPROVEMENTS.md) documents 3 concrete before/after improvements backed by tests & live checks. | Rehearse 1-sentence summary of each improvement. |
| Usability so far | 10 | Live responsive QA (`1440x900` & `390x844`, `0` overflow, `0` console errors, `0` emojis). | Collect real feedback in [`USER_TESTING_LOG.md`](USER_TESTING_LOG.md). |
| **Total** | **100** | **Repo public on `main`, live URLs active, CI verified.** | Complete real tester log & confirm teammate statements. |

### Round 3 — The Finish (100 Points)

| Criterion | Points | Evidence in Repository & Live Build | Honest Pre-Submission Action |
|---|---:|---|---|
| Completeness of the product | 25 | All 6 core MVP capabilities live + Change-Order + 17-file IDE Blueprint + Universal V2/V2.1 + Key Vault CMS + Wave 1 APIs (`/api/plan`, `/api/questionnaire{,/apply-reply}`). | Optionally wire Wave 1 APIs into Codex UI or note as API-ready. |
| The three improvements delivered | 20 | [`THREE_IMPROVEMENTS.md`](THREE_IMPROVEMENTS.md) + `tests/decision-gate.test.ts`, `tests/backend-hardening.test.ts`, `tests/key-cms.test.ts`, `tests/eval-corpus.test.ts`. | Walk judges through live before/after examples. |
| Reliability under normal use | 20 | [`EVAL_REPORT.md`](EVAL_REPORT.md) (`12/12`), `npm run test:e2e`, `security:scan`, bounded retries, `429` fast failover, `Idempotency-Key` `409` guard. | Load fresh 3/5 keys into `/cms`; record backup demo video. |
| Usability and real-world fit | 20 | [`ACCESSIBILITY_AND_RESPONSIBLE_DESIGN.md`](ACCESSIBILITY_AND_RESPONSIBLE_DESIGN.md) + [`USER_TESTING_LOG.md`](USER_TESTING_LOG.md) protocol ready. | Complete **3–5 real user sessions** (never fabricate per Rule #17). |
| Documentation and roadmap | 15 | `README.md`, `ARCHITECTURE.md`, `SECURITY.md`, `CHANGELOG.md`, [`DISCLOSURE_AND_CONTRIBUTIONS.md`](DISCLOSURE_AND_CONTRIBUTIONS.md), [`PLANNED_VS_BUILT.md`](PLANNED_VS_BUILT.md). | Each teammate signs off their own contribution row (`Rules #14–16`). |
| **Total** | **100** | **100% mapped to official rubric & Submission Integrity rules.** | Complete manual team/testing items prior to final deadline. |

## Problem Statement

BriefReady Project Brief Review
Problem Statement
Freelancers and small teams often receive project requests by chat or email. A request may leave out the pages, features, content, deadline or definition of done. Guessing these details can leave the client and builder expecting different results.
For example, ‘Build a modern website quickly’ does not say how many pages are needed, what the site must do, who will provide the content or what ‘quickly’ means. Those details should be clarified before work begins, not silently invented by a tool.
Build BriefReady, a website where users paste a project request and receive a draft brief. It should separate confirmed requirements from unclear wording and missing decisions, quote the original request, and produce a deliverables checklist and questions for the client. Users must be able to edit and copy the result. No integrations are required.
Expected Outcome
Teams should deliver a working website that turns one pasted request into an editable brief. It must show what is confirmed and what needs the client's answer without presenting assumptions as facts.
Suggested Product Capabilities
Accept one pasted project request as the core input and display its original wording alongside the review.
Extract explicit deliverables, features, constraints, dates and responsibilities when they are stated.
Label each point as Confirmed, Unclear or Missing; cite the relevant phrase for confirmed and unclear items.
Flag vague terms such as ‘modern’, ‘simple’ or ‘ASAP’ and identify important decisions that the request does not settle.
Generate an editable brief and checklist using only confirmed details; mark unresolved fields as To be confirmed.
Suggest a short, prioritised list of questions the user can copy and send to the client.
Submission Requirements
An event may use one or more submission stages. Participants must complete every item announced for the stage that applies to their event. Where a stage is not used, its requirements do not create an additional obligation.
Round 1 Submission The Plan
Problem definition and evidence showing that the problem is real.
Target users, their needs and the organisational setting in which the product will be used.
Research, interviews, observations, surveys or other supporting evidence.
Proposed solution, value proposition and end-to-end product workflow.
Planned features, technology stack, integrations and data sources.
Responsible-design considerations, including privacy, security and human oversight.
Development plan, role allocation and expected impact.
Round 2 Submission The Build
A functional product, prototype or demonstrable minimum viable product.
A public or judge-accessible source-code repository, unless the organiser approves another review method.
A deployed link, installation package or clear functional demonstration.
Product architecture and an explanation of the main technical decisions.
Details of APIs, AI models, datasets, libraries, templates and external services used.
Evidence of user testing or structured feedback where reasonably available.
A clear statement of each team member’s contribution.
Round 3 Submission The Finish
The final working product and source-code repository.
A concise presentation or report covering the problem, users, solution, workflow, technology and impact.
Evidence of testing, reliability improvements and changes made during development.
A privacy, security, accessibility and responsible-design explanation.
Known limitations and a realistic future roadmap.
Complete participant and contribution details in the required submission format.
Judging Process
Each round is judged independently out of 100 points. Submissions will be reviewed by an appointed judging panel. Judges may test the product, review the repository and development history, inspect supporting evidence, and ask any team member to explain the solution or demonstrate their contribution.
Round 1 Judging The Plan
Criterion
Points
Understanding of the problem statement
25
The proposed solution
25
Technical plan
20
Originality of approach
15
Feasibility and scope
15

Total 100 points
Round 2 Judging The Build
Criterion
Points
Core workflow runs end to end
30
Technical depth and reliability
25
Progress against the plan
20
The three improvements you named
15
Usability so far
10

Total 100 points
Round 3 Judging The Finish
Criterion
Points
Completeness of the product
25
The three improvements delivered
20
Reliability under normal use
20
Usability and real-world fit
20
Documentation and roadmap
15

Total 100 points

General Rules
1.  The product must be developed during the official build window communicated for the applicable event. Work completed before that window will not count toward judging.
2.  Participants may research, plan, interview users and discuss ideas before development begins, unless the event instructions state otherwise.
3.  Organisers and judges may request repository access, commit history, file metadata, demonstrations or other reasonable evidence confirming when the work was completed.
4.  A project found to have been substantially built before the permitted development window may be disqualified, regardless of its quality.
5.  Existing libraries, APIs, frameworks, datasets and open-source components may be used in accordance with their licences.
6.  Templates, boilerplate and previously created code must be clearly disclosed. Only meaningful work completed during the permitted development window will be judged.
7.  AI, no-code and low-code tools are permitted unless stated otherwise. Significant tools and AI-generated components must be disclosed.
8.  A participant may belong to only one team within the same event.
9.  The submitted project must be the team’s own work. Plagiarised, copied, misleading or falsely represented submissions may be disqualified.
10.  Teams must respect software licences, intellectual property, data-protection requirements and user privacy.
11.  Projects must not promote illegal, harmful, deceptive or discriminatory activity.
12.  All required materials must be submitted before the deadline communicated for the applicable event or submission stage.
13.  Late or incomplete submissions may be rejected unless the organiser officially announces an extension or exception.
14.  Each team member must accurately state their role and personal contribution wherever individual contribution reporting is required.
15.  Team members who fail to complete a required individual submission may not have their contribution assessed and may become ineligible for an individual certificate or benefit.
16.  Judges may ask any team member to explain the product, demonstrate a feature, justify a technical decision or verify their contribution.
17.  Teams must provide truthful participant information, working links and evidence. False or manipulated records may result in disqualification.
18.  Participants must follow event instructions and community guidelines. Disruptive behaviour or serious rule violations may result in removal.
19.  Advancement, certificates and rewards are subject to eligibility verification and completion of all applicable requirements.
20.  The judges’ decision is final for evaluation and ranking, subject only to correction of a clear administrative or calculation error identified by the organiser.
Submission Integrity
Participants must disclose reused material, external services and significant AI assistance. The purpose of these disclosures is to allow fair evaluation of the work completed during the event, not to prohibit legitimate tools.
