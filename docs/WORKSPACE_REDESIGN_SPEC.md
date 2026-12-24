# BriefReady Workspace Redesign Specification

**Status:** Frontend implementation pass in progress  
**Product surface:** `studio-frontend/workspace.html` and the split project workspace  
**Visual reference:** Existing public BriefReady landing page. Keep its layout and sections unchanged.

## Product rules

1. Treat the pasted client request as the source of truth. Keep confirmed requirements linked to exact source quotes.
2. Leave missing scope, price, delivery dates and decisions visibly unresolved. Never make up an answer to fill a card.
3. Keep approval, rejection, editing, exporting, sharing and sending under explicit user control.
4. Use plain language in the workspace. Explain a technical term when it cannot be removed. Do not label every feature as AI.
5. Show the actual save and connection state. Guest browser storage, server persistence, a draft Calendar event, and an authenticated MCP connection are different states.
6. Do not add new commerce, payments or marketplace functions. The prior crafts marketplace brief is not a product prompt or sample template.

## Visual system

- Default to the landing page's warm paper canvas, fine grid, near-black type and lime action color. The Atelier theme is the workspace default; existing user-selected themes remain available.
- Use a serif display face for page titles and a clean sans-serif for controls, labels and dense content.
- Use glass only on shell chrome, menus and short overlays. Keep evidence, forms and long text on high-contrast, mostly opaque surfaces.
- Use compact line icons with consistent stroke weight. Keep labels beside icons in the expanded sidebar and provide accessible names in the collapsed sidebar.
- Use short 150–220 ms transitions, no motion that changes the meaning of a state, and honor `prefers-reduced-motion`.
- Preserve visible focus, keyboard operation, readable contrast and touch targets of at least 40 px.

## Navigation and page behavior

| Page | Main job | Required visible states and actions |
|---|---|---|
| Home | Capture a client request and resume work | Empty, typing, attached text, voice capture, local draft, analyzing, saved, offline/error. One primary New brief path. Do not seed the composer with example client content. |
| Projects | Find saved project briefs | Search/filter, list/grid, empty state, open by clicking a card, rename, duplicate, export and recoverable delete. Show persistence status where relevant. No duplicate Open brief menu action. |
| Templates | Start with a curated example | Clearly label examples, explain what loading one changes, preserve an existing draft until the user confirms replacement. |
| Project Studio | Review one request | Keep chat and preview together. Tabs: Preview, Prompt, Questionnaire, README, Code/ZIP and Plugins. Show exact source evidence, pending decisions and human review state. Edit comments are local until a real delivery integration acknowledges receipt. |
| Tasks | Track work across projects | To Do, In Progress, In Review, Done and Backlog; project and priority filters; list/board views; create, edit and move tasks; sync/loading/offline/error indicators. Preserve existing task CRUD and do not imply cloud save in guest mode. |
| Clients | Keep client records attached to projects | Search, create/edit, project relationship, empty/loading/error states and clear guest/server persistence. Avoid exposing contact information in AI requests unless user initiates an action that needs it. |
| Documents | Find project documents | Search and document type, project relationship, preview/download where supported, empty/loading/error states. Do not present a file as uploaded until the backend confirms it. |
| Client tools | Prepare client communications | Contacts, message drafts, reply matching and review. Drafting is not delivery; no auto-send. Keep channel status truthful. |
| Freelance workspace | Use existing proposal, scope and delivery helpers | Retain current toolkit functions and their draft/ready states. Label outputs as drafts until accepted or exported by the user. |
| Calendar | Prepare a check-in event | Local-time draft, open prefilled Google Calendar, or export `.ics`. Current scope does not include Calendar OAuth writes; disclose that and require the user to save/invite. |
| Connect MCP | Configure external assistant access | Explain endpoint, authentication and available tools. Show disconnected/authenticated/error states. A successful in-app check is not proof an external Claude/ChatGPT client is connected. Writes remain human-confirmed. |
| Settings | Manage appearance and account preferences | Appearance, profile, workspace, AI services, privacy, security, terms and permissions. Keep permissions inside Settings rather than global navigation. |
| CMS / Owner Vault | Review provider and storage operations | Owner-only access, provider pool health, rotation events, storage durability and service errors. Make runtime-memory storage distinguishable from durable storage. Never expose keys to browser code. |
| Help and policies | Explain product behavior and legal terms | Direct Back path to the previous workspace or landing page, accessible headings and non-ambiguous policy links. |

## Shared interaction rules

- Global navigation is grouped into Workspace, Tools and Settings/Help utilities. Keep only one entry for each destination. Review steps are contextual to the active project.
- Show one clear primary action per screen and place secondary actions near the item they affect. The Home and Project Studio shells do not need a persistent Start timer control.
- Use inline validation for forms. Preserve user input when a request fails. Provide a retry action only when the request can be safely retried.
- Confirm replacement of unsaved drafts and destructive actions. Keep recoverable deletion in the product's normal restore flow.
- On small screens, collapse the sidebar to a labeled menu; stack chat and preview with no horizontal page overflow. Keep Studio tabs reachable without clipped or hidden active state.
- Empty states should explain the next safe action and link to an existing destination. Do not add decorative buttons that do not perform an action.

## Frontend and backend boundary

The static workspace already calls the Next API. Antigravity should verify the contract and align the UI; it should not create a parallel persistence layer or duplicate route set.

| Workflow | Existing API surface to verify |
|---|---|
| Session and health | `/api/health`, `/api/auth/bootstrap`, Firebase auth bridge |
| Briefs and review | `/api/briefs`, `/api/briefs/[briefId]`, requirements, decisions, prompts and change-orders routes |
| Analysis and chat | `/api/extract`, `/api/universal/analyze`, `/api/ai/route-intent`, `/api/ai/decision`, `/api/ai/chat`, `/api/ai/generate-prompt` |
| Preview editing | `/api/ai/sync-edit`; apply only after the user reviews the proposed change |
| Tasks, projects, clients, documents | `/api/ops/overview`, `/api/ops/tasks`, `/api/ops/projects`, `/api/ops/clients`, `/api/ops/documents`, and item routes |
| MCP | `/api/mcp`; inspect OAuth discovery separately before claiming general external-client readiness |
| CMS | `/api/cms/keys/*`; keep owner checks server-side |
| Share and report | `/api/share`, `/api/share/[token]`, `/api/reports`; expose a successful result only after the API confirms persistence |

## Integration acceptance checklist

- Record each endpoint's auth requirement, request schema, response schema, status codes and maximum field sizes from the implementation.
- Align static frontend origin and API origin using the existing environment/build config. No provider credentials in HTML, CSS, JavaScript or public Firebase config.
- Keep local guest persistence usable and identify it as local. On sign-in, explain what is and is not synchronized before writing data.
- For all writes, associate records with the authorized user/workspace on the server. Reject cross-workspace IDs and validate user input server-side.
- Preserve verbatim source quotes through analysis, storage, preview and export.
- Surface 401/403, 409, 422, 429, timeout, network and 5xx states without converting them into successful-looking drafts.
- Keep the response body and user text on screen after retryable failures. Do not duplicate a write automatically unless it has an idempotency key or is known to be safe.
- Calendar OAuth, external MCP client onboarding and comment delivery remain separate integration work until their scopes, consent, token storage, revocation, acknowledgement and failure behavior are settled.
- Do not deploy or change production secrets as part of the UI pass.

## Audit evidence and remaining work

The route inventory, API files and static frontend were inspected. A newly created `workspace-redesign.css` now supplies the shared Atelier treatment and chat/preview styling. Its actual desktop and mobile appearance still needs browser review; source presence and a passing build do not prove visual quality or every interaction.

Before release, do a real browser pass for each route at a wide desktop, a tablet and a narrow phone size; inspect keyboard navigation and contrast; exercise creation/editing/reload/offline states; verify signed-in and guest persistence; check owner-only CMS authorization; and run configured-host checks. Track Calendar OAuth, general external MCP auth and preview-comment transport as explicit product decisions, not silent promises.
