# Antigravity Agent Orchestration

## Objective

Use parallel agents to reduce context/token cost, but keep integration and truth ownership centralized. Parallelism is useful only when tasks have clean boundaries.

## Recommended team

| Agent | Owns | Must not change |
|---|---|---|
| Primary Architect | Shared contracts, phase plan, integration, review | Must not delegate final acceptance decisions blindly |
| Core Engineer | Extraction service, Zod schemas, quote verifier, tests | UI components and visual system |
| UX Engineer | Request input, editor components, responsive states, export UI | Provider adapters and source verification algorithm |
| QA / Security Reviewer | Test corpus, adversarial tests, threat review, diff review | Product API contracts without approval |
| Browser QA | Running app verification, screenshots, console and network inspection | Source code unless specifically tasked with a narrowly scoped fix |

## Spawn strategy

- Use Antigravity `/swarm` when the work divides into independent packages and a verifier can review the result.
- Use `invoke_subagent` for small, isolated work.
- Choose `branch` / isolated worktree when two agents will write files in parallel.
- Choose `inherit` only for read-only research or a tightly coordinated task with no overlapping file edits.
- Use `/agents` to monitor state and review findings.
- Use `/browser` to delegate UI playtesting, screenshots, console errors, and network checks.

## Suggested spawn prompts

**Core Engineer**

> Implement only the extraction domain and API layer described in `docs/02-technical/`. Read `AGENTS.md` and project memory first. Own schemas, provider interface, extraction route, quote verifier, and unit/integration tests. Do not edit UI files. Do not add hosted fallback unless explicit opt-in is wired. Return changed files, tests, risks, and contract assumptions.

**UX Engineer**

> Implement the P0 workspace UI described in `docs/03-design/` using the existing API contract. Own UI components, Zustand UI state, responsive layout, accessibility, and Markdown / print export components. Do not edit provider or quote-verification modules. Use synthetic data and ensure model errors preserve source text. Return changed files and browser evidence.

**QA / Security Reviewer**

> Review the implementation against PRD, acceptance criteria, security docs, and data contracts. Prefer tests and findings over edits. Test malicious inputs, invented quotes, DoD references, provider failover privacy, secret exposure, and error handling. Report severity, reproduction, and exact files.

**Browser QA**

> Start the app using the documented command, then use the browser subagent to validate the primary demo on desktop and mobile widths. Inspect console errors and failed network requests. Capture screenshots and report reproducible issues. Do not claim a visual test passed without actually loading the running app.

## Integration protocol

1. Primary agent writes/approves shared interface contract before agents start.
2. Agent writes only owned paths.
3. Agent reports test commands and outputs.
4. Primary agent reviews diff and merges one workstream at a time.
5. Run full integration tests after each merge.
6. Update memory only after the primary agent verifies the result.

## Helium reference

The supplied project PDFs do not mention Helium. Current Antigravity documentation reviewed for this pack describes the built-in `browser` subagent, custom subagents, and `/agents`; it does not establish what “Helium” means in this project. The primary agent should inspect installed MCP / browser tools for a real Helium integration. If none is available, use `/browser` and the documented custom subagents. Do not block the project or invent a Helium API.


## Official Antigravity references checked on 2026-12-21

- Custom subagents and agent manager: https://antigravity.google/docs/subagents/
- Browser command / browser subagent: https://antigravity.google/docs/commands/browser/
