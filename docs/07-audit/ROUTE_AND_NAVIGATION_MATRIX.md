# Route & Navigation Matrix — BriefReady

**Last updated:** 2026-12-24
**Frontend shell:** `studio-frontend/workspace.html` with `studio.js`, `reference-ui.js`, `experience.js`, and `studio-preview.js`
**Static utility routes:** `/cms`, `/freelancer`, `/signin`, `/policies`

## Workspace destinations

| Label | Hash / path | Entry point | Behavior |
|---|---|---|---|
| Home | `#dashboard` | Workspace logo, sidebar, product site links | Main request composer and template library |
| Projects | `#saved` | Sidebar and Home library | Clicking a saved brief card opens its brief overview |
| Templates | `#samples` | Sidebar and Home library | Browse and load curated starting briefs |
| Tasks | `#tasks` | Sidebar, Home library | Cross-project Kanban/list board; local guest storage and signed-in ops API sync |
| Brief review and artifacts | `#studio` tabs | Submit request, open a saved brief | Client message, evidence, decisions, questions, prompt, README, Code/ZIP, Plugins |
| Client tools | `#plugins` | Sidebar | Configure client communication drafts and plugins |
| Freelance workspace | `#freelance` | Sidebar | Open the freelancer toolkit |
| Calendar | `#calendar` | Tools sidebar and Home action | Build a local event draft, open it in Google Calendar, or download `.ics`; user saves manually |
| Connect MCP | `#mcp` | Tools sidebar and Settings → Integrations | Copy protected MCP address and test with the signed-in session; external OAuth discovery is pending |
| Settings | `#settings` | Sidebar utility | Profile, appearance, workspace, privacy and permissions |
| Help | `#help` | Sidebar utility | Open product guidance |
| Policies & terms | `policies.html` | Sidebar utility and legal links | Standalone policy pages |
| CMS dashboard / Owner Vault | `#cms` / `/cms` | Owner-only utility | Provider pool, key health, events and infrastructure readiness; API enforces authenticated owner access |
| Sign in / Sign up | `#signin`, `#signup` | Account entry | Back returns to the public landing page at `index.html` |
| Split Studio | `#studio` | Submit a request or open an active brief | Full-screen workspace with six tabs; Back returns to its originating app page |
| Shared brief | `#share/<token>` | A generated share link | Read-only brief; Open workspace returns to Home |

## Retired workspace destinations

- `workspace.html#welcome` and `workspace.html#new` are compatibility aliases that immediately resolve to `#dashboard`; neither is a separate page.
- The Home composer remains the way to start a brief. “New brief” actions open Home.
- Activity and the duplicate Active brief sidebar row are removed. Activity links resolve to Home.
- Permissions is available inside Settings. Legacy `#permissions` opens Settings → Permissions.
- Legacy review and delivery hashes (`#overview`, `#evidence`, `#decision`, `#questions`, `#research`, `#dod`, `#changes`, `#blueprint`, `#exports`) resolve to `#studio`; they are not separate sidebar destinations.
- Tasks is a standalone workspace destination and is no longer the old brief-specific Option A/B task plan page.
- The floating quick action is New brief. Start timer remains in the Home dashboard card.

## Studio tabs and compact layouts

Studio retains Preview, Prompt, Questionnaire, AI README, Code / ZIP, and Plugins at every viewport. The tab toolbar wraps instead of adding a horizontal scrollbar. Home suggestion chips wrap onto additional rows, and the composer no longer shows the keyboard hint.

## Contextual brief navigation

Brief review and generated artifacts are accessed from the six Studio tabs. The global Tasks board is separate and works across projects.

## Legacy aliases

- `playground`, `images`, `video`, `audio`, `teacher`, and `activity` resolve to Home.
- Signup and Sign-in Back return to `index.html`. Onboarding cancellation returns to the previous app page or Home.
