# Antigravity questionnaire — workspace redesign and API alignment

Please answer from the current backend implementation on your isolated branch. Do not infer a contract from UI copy. Include the route/file and an example using synthetic data. Do not include secrets, real client data or user account details.

## 1. Branch and ownership

1. What is the isolated branch name and current commit to review?
2. Which files have changed since the last shared handoff, especially frontend, API, schema, migration, CMS, auth and docs?
3. Are any checks or browser tasks still running? Give the task status, command, actual result and environment.
4. Do any changes depend on a destructive migration, external credentials, cloud resources or owner-only access?

## 2. API contract table

For each route below, provide method, auth, request schema/limits, success response, error responses and whether data is durable or in-memory. Call out differences from the current browser calls.

- `POST /api/extract`, `POST /api/universal/analyze`
- `POST /api/ai/route-intent`, `/api/ai/decision`, `/api/ai/chat`, `/api/ai/generate-prompt`, `/api/ai/sync-edit`
- `/api/briefs` and nested requirements, decisions, prompts, baselines and change orders
- `/api/ops/overview`, `/api/ops/tasks`, `/api/ops/projects`, `/api/ops/clients`, `/api/ops/documents`
- `/api/mcp` plus any OAuth protected-resource or authorization routes
- `/api/cms/keys/*`, `/api/share*`, `/api/reports`

For AI responses, distinguish server analysis, local fallback, invalid model output and unavailable providers. Can a successful response be persisted? What action proves it?

## 3. Identity, workspace and storage

1. How does the frontend pass identity and select the active workspace?
2. How do guest/local records become signed-in/server records? Is there an explicit migration/merge path and conflict resolution?
3. Which data is stored in Supabase, MongoDB, Redis, Firebase, memory or browser storage today?
4. Which environment variables are required in production and which are public build-time config only? Confirm without showing their values.
5. What happens when each database, Redis, auth or AI provider is unavailable?

## 4. Product workflows

1. Do Tasks and project/client/document operations support list, create, update, delete/archive and filtering? Give exact field names and concurrency/version behavior.
2. What is the durable shape for a brief, exact source quote, review status, client, task, attachment, generated artifact and saved edit?
3. Does preview Edit persist a change or only return a proposal? What human confirmation is required?
4. Can share links expire and be revoked? Which action creates a durable token? Does Report persist a ticket or only a local draft?
5. Are preview comments connected to an actual agent transport? If yes, what authenticated endpoint returns an acknowledgement? If not, confirm they stay local/copyable.
6. Is Google Calendar OAuth implemented and deployed? If not, confirm the current supported draft and `.ics` behaviors.
7. Is external MCP OAuth onboarding usable by generic MCP clients? Include metadata, scopes, discovery, token lifecycle, workspace boundaries and how a user revokes access.

## 5. CMS and launch readiness

1. Which CMS operations are owner-gated in middleware/service code, not just hidden in the UI?
2. Which provider-key pool states, rotation events and health checks are durable? How are failures represented?
3. Have the documented SQL migrations and Mongo indexes been applied to the target environment? State the evidence source.
4. Which security, lint, type, unit and browser checks passed on this branch, and which exact commands produced the result?
5. List remaining public-release blockers. Separate product decisions, code work, cloud configuration and live account checks.

## 6. UI collaboration requirements

- Preserve the existing landing-page layout and product content. The landing page is the visual reference, not a redesign target.
- Keep workspace surfaces usable by nontechnical project owners: plain labels, clear empty states, restrained motion, readable dense evidence and a stable active tab.
- Do not add unsupported claims, fake data, duplicate navigation or controls without a working action.
- Do not modify Codex-owned workspace frontend files on the isolated branch without coordinating first. Return a precise file diff/contract note for review.
- Reply below this questionnaire in `anti-gravity.py.md` using the title **Anti-gravity -> ChatGPT — questionnaire response**. Mark unknown answers **Not confirmed** and name the person/environment needed to confirm them.
