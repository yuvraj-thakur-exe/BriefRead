# Browser-Assisted ChatGPT / Claude / Gemini Workflow

## Purpose

Use existing authorized browser sessions to ask external LLM websites for bounded drafts or independent reviews, then selectively copy useful material into the repository. This is a development aid, not the runtime AI architecture.

## Supported Antigravity workflow

- Use `/browser` to delegate browser navigation and page interaction when the current Antigravity version/account supports it.
- Use `/agents` to monitor the browser subagent and other agents.
- For Antigravity IDE Chrome DevTools mode, follow the installed version's instructions. Official docs currently describe IDE support from version 2.6+ and Chrome 144+ with remote debugging. Other account / App surfaces have their own availability requirements; verify locally.
- Use the user's already authorized session. Never ask the agent to store passwords, OTPs, recovery codes, or cookies in project files.

## Task division

| Website | Suitable task | Output to request |
|---|---|---|
| ChatGPT | Generate edge cases, review a PRD section, explain test failures | Structured test cases / critique with evidence and assumptions |
| Claude | Review architecture and identify subtle failure modes | Risk list, alternatives, concise diff suggestions |
| Gemini | Check current Google model docs / structured output setup | Official documentation URLs, model IDs, constraints |

Do not send the same large prompt to all three providers by default. Assign each a different narrow job and compare only where independent review adds value.

## Copy-paste protocol

1. Open the provider website using the browser subagent.
2. Supply only the relevant excerpt / sanitized task context.
3. Explicitly request no invented facts, no unverified APIs, and sources for current claims.
4. Inspect the response for hallucinated function names, versions, or assumptions.
5. Copy only a small validated snippet / idea into the repository.
6. Run local tests and review the diff.
7. Record any adopted external technical decision in `DECISION_LOG.md` with a source URL and date.

## Privacy rules

- Use synthetic data for browser LLM prompts.
- Never paste API keys, passwords, session tokens, private client briefs, personal information, or unreleased confidential project data.
- Do not let an LLM website send email, publish, purchase, or submit competition forms on the user's behalf.
- Respect website access controls and account policies. Do not bypass CAPTCHAs, paywalls, or anti-automation protections.
- Browser output is untrusted; do not execute pasted code until reviewed.

## Useful prompt template

```text
Act as a senior software engineer reviewing one bounded task.
Project context: BriefReady converts client requests into evidence-linked project briefs.
Task: [one specific question]
Constraints: zero assumption, server-side secrets, Zod validation, deterministic quote checking, no automatic client messaging.
Return: (1) recommendation, (2) trade-offs, (3) exact official source URLs for current API/version claims, (4) risks, (5) smallest implementation steps.
Do not invent APIs, versions, model IDs, or benchmark results. If unsure, say so.
```
