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
| Brief overview | `#overview` | Saved brief card or active-brief workflow | Opens the selected brief |
| Evidence | `#evidence` | Contextual brief navigation | Review requirements beside their source quotes |
| Decisions | `#decision` | Contextual brief navigation | Resolve open scope decisions |
| Client questions | `#questions` | Contextual brief navigation | Review and edit questions for the client |
| Web research | `#research` | Contextual brief navigation | Optional external research |
| Task plan | `#tasks` | Contextual brief navigation | Review delivery tasks |
| Definition of Done | `#dod` | Contextual brief navigation | Review completion criteria |
| Change orders | `#changes` | Contextual brief navigation | Compare follow-up requests with the baseline |
| Blueprint | `#blueprint` | Contextual brief navigation | Prepare the development handoff |
| Export center | `#exports` | Contextual brief navigation | Download available brief artifacts |
| Client tools | `#plugins` | Sidebar | Configure client communication drafts and plugins |
| Freelance workspace | `#freelance` | Sidebar | Open the freelancer toolkit |
| Settings | `#settings` | Sidebar utility | Profile, appearance, workspace, privacy and permissions |
| Help | `#help` | Sidebar utility | Open product guidance |
| Policies & terms | `policies.html` | Sidebar utility and legal links | Standalone policy pages |
| Owner Vault | `#cms` / `/cms` | Owner-only utility | Fail-closed authenticated access |
| Sign in / Sign up | `#signin`, `#signup` | Account entry | Back returns to the public landing page at `index.html` |
| Split Studio | `#studio` | Submit a request or open an active brief | Full-screen workspace with six tabs; Back returns to its originating app page |
| Shared brief | `#share/<token>` | A generated share link | Read-only brief; Open workspace returns to Home |

## Retired workspace destinations

- `workspace.html#welcome` and `workspace.html#new` are compatibility aliases that immediately resolve to `#dashboard`; neither is a separate page.
- The Home composer remains the way to start a brief. “New brief” actions open Home.
- Activity and the duplicate Active brief sidebar row are removed. Activity links resolve to Home.
- Permissions is available inside Settings. Legacy `#permissions` opens Settings → Permissions.
- Review and delivery destinations stay in contextual brief navigation and are removed from the global sidebar.
- Start timer and New are floating workspace quick actions outside the global topbar.

## Studio tabs and compact layouts

Studio retains Preview, Prompt, Questionnaire, AI README, Code / ZIP, and Plugins at every viewport. The tab toolbar wraps instead of adding a horizontal scrollbar. Home suggestion chips wrap onto additional rows, and the composer no longer shows the keyboard hint.

## Contextual brief navigation

Review and delivery destinations live in the brief workflow navigation: Overview, Evidence, Decisions, Questions, Web research, Tasks, Definition of Done, Change orders, Blueprint, and Export center.

## Legacy aliases

- `playground`, `images`, `video`, `audio`, `teacher`, and `activity` resolve to Home.
- Signup and Sign-in Back return to `index.html`. Onboarding cancellation returns to the previous app page or Home.
