# BriefReady — UX Flows & Navigation Architecture

## 1. Public site and workspace entry

`index.html` is the public landing page. Its sign-in and sign-up calls-to-action open the account flow. The account Back button returns to the public landing page. Direct account entry remains usable.

The workspace opens on `#dashboard`, which is the Home request composer. Starting a new brief opens a clean composer with no sample request or prior attachments. Choosing a template is the explicit action that fills the composer with sample content.

`#new` and `#welcome` remain compatibility aliases and resolve to `#dashboard`; they are not separate app pages. Older product-site links open `workspace.html` without a retired hash.

## 2. Core scoping loop

`#dashboard` → submit client text or files → `#studio` → `#overview` → `#evidence` → `#decision` → `#questions` → `#tasks` / `#dod` → `#changes` → `#blueprint` → `#exports`.

The global sidebar stays focused on Home, Projects, Tasks, Templates, Clients & messages, Freelance workspace, Calendar, and Connect MCP. The Clients & messages page combines the contact directory, message drafts, and reply review. Document exports stay with the active brief and are not a separate sidebar destination. Review and delivery destinations appear inside contextual brief navigation. Activity and the separate Active brief sidebar item are removed.

## 3. Account and Back behavior

- Signup and sign-in Back return to `index.html`.
- Onboarding and profile cancellation return to the last available non-account app screen, or Home when no origin is recorded.
- Split Studio Back returns to its originating workspace page using the browser session navigation stack.

## 4. Studio and Home interactions

- Split Studio keeps Preview, Prompt, Questionnaire, AI README, Code / ZIP, and Plugins visible. The tab toolbar wraps on small screens.
- Home suggestion chips wrap rather than requiring a horizontal scroll.
- “New” is a floating quick action. It clears existing composer state (with confirmation when current unsaved content would be replaced) and focuses the blank request field.
- The floating timer action toggles the browser-local session timer.
- Clicking or keyboard-activating a saved brief card opens that brief. Card menu buttons keep their own actions.
- The landing connected-workflow ring shows the BriefReady mark and stages without the “Client project” label.

## 5. Empty, loading, error and completed states

- Empty briefs provide a clear path to a clean Home composer, sample gallery, or Projects.
- No open decisions/questions show the existing completed state.
- Offline or unprovisioned DB states remain explicit; failed operations preserve user input and offer retry where supported.
