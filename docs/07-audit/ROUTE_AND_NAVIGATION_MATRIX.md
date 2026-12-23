# Route & Navigation Matrix — BriefReady

**Last Verified:** 2026-12-23  
**Frontend Shell:** `studio-frontend/` (`index.html`, `studio.js`, `reference-ui.js`, `experience.js`, `studio-preview.js`)  
**Static Utility Routes:** `/cms`, `/freelancer`, `/signin`, `/policies`, `/welcome`

## Hash & Sidebar Navigation Destinations

| Label | Hash / Path | Entry Point | Active State Sync | `document.title` | Back Behavior |
|---|---|---|---|---|---|
| Start / Landing | `#welcome` | Brand mark (non-preview) | Landing overlay | `Start — BriefRead` | Returns to prior page |
| New brief | `#new` | Sidebar `Workspace` | `aria-current="page"` | `New brief — BriefRead` | Fallback origin |
| My briefs | `#saved` | Sidebar `Workspace` | `aria-current="page"` | `My briefs — BriefRead` | Preserved in nav stack |
| Sample gallery | `#samples` | Sidebar `Workspace` | `aria-current="page"` | `Sample gallery — BriefRead` | Preserved in nav stack |
| Dashboard | `#dashboard` | Sidebar `Workspace` | `aria-current="page"` | `Dashboard — BriefRead` | Preserved in nav stack |
| Active brief | `#overview` | Sidebar badge row (when brief exists) | Active across review/delivery pages | `Brief overview — BriefRead` | Preserved in nav stack |
| Client plugins | `#plugins` | Sidebar `Tools` | `aria-current="page"` | `Client plugins — BriefRead` | Preserved in nav stack |
| Freelance workspace | `#freelance` | Sidebar `Tools` | `aria-current="page"` | `Freelance workspace — BriefRead` | Preserved in nav stack |
| Permissions | `#permissions` | Sidebar `Tools` | `aria-current="page"` | `Permissions — BriefRead` | Preserved in nav stack |
| Activity | `#activity` | Sidebar footer icon | Active | `Activity — BriefRead` | Preserved in nav stack |
| Settings | `#settings` | Sidebar footer & topbar icon | Active | `Settings — BriefRead` | Preserved in nav stack |
| Search (`Ctrl+K`) | Modal `#commandDialog` | Sidebar footer icon / keyboard | Modal focus trap | Unchanged | `Esc` closes dialog |
| Help | `#help` | Sidebar footer icon | Active | `Documentation — BriefRead` | Preserved in nav stack |
| Policies & terms | `#policies` | Sidebar footer icon / landing footer | Active | `Policies & terms — BriefRead` | Preserved in nav stack |
| Owner Vault | `#cms` / `/cms` | Sidebar footer shield (owner email only) | Fail-closed auth gate | `Owner Vault — BriefRead` | Preserved in nav stack |
| Sign in / Account | `#signin`, `#account`, `#onboarding` | Sidebar account button / Landing CTA | Entry overlay | Synced | Back exits to origin |
| Split Studio | `#studio` | Submit brief from `#new` / `go('studio')` | Full-viewport overlay | `Brief studio — BriefRead` | `← Back` calls `goBackFromStudio()` returning to exact originating page (`#saved`, `#dashboard`, `#samples`, `#new`, etc.) via `sessionStorage` stack (`briefread.nav.history.v1`) |
| Shared Brief Viewer | `#share/<token>` | Server-returned share link | Standalone read-only view | `Shared brief — BriefRead` | `Open workspace` → `#new` |

## Contextual Brief Sub-Navigation (`.brief-subnav`)

Shown inside active-brief pages (removed from global sidebar):
- Review stages: `Overview` (`#overview`), `Evidence` (`#evidence`), `Decisions` (`#decision`), `Questions` (`#questions`), `Web research` (`#research`)
- Delivery pages: `Tasks` (`#tasks`), `DoD` (`#dod`), `Changes` (`#changes`), `Blueprint` (`#blueprint`), `Exports` (`#exports`)

## Split Studio Internal Tabs

1. `Preview` — Overall project summary, KPIs, flowchart nodes & connections, requirements + quotes + `Ask AI`, decisions, questions, links, assets/alt text, scope matrix table, buttons, custom notes, exclusions, audit trail.
2. `Prompt` — Complete derived prompt + stale sync indicator + Edit + bottom `Copy Prompt`.
3. `Questionnaire` — All active questions (inline edit/add/remove), 3 preview formats (`Short (Top 5)`, `Standard`, `Detailed`), bottom `Copy All Questionnaire` (always copies ALL active questions).
4. `AI README` — Safe escaped Markdown rendered preview + raw Markdown toggle + Edit + Download `.md` + bottom `Copy AI README`.
5. `Code / ZIP` — Expandable nested folder tree (`Core`, `docs/`, `data/`), syntax highlighting, Markdown preview, JSON validation/formatting, inline edit + unsaved dot, Copy/Download file, bottom `Download ZIP` (single manifest parity).
6. `Plugins` — Contact channel cards, per-plugin `Edit` / `Preview` tabs, unsaved-change warnings, version history, composer, reply matcher, inbox queue.

## Legacy / Removed Routes
- `Remix` button & handler: **REMOVED** from both `studio-frontend/` and React (`AnalyzingStudioView.tsx`, `Workspace.tsx`).
- Legacy composer aliases (`playground`, `images`, `video`, `audio`, `teacher`): redirect safely via `history.replaceState` to `#new`.
