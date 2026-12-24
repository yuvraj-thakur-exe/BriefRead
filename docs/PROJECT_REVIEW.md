# BriefReady Project Review

**Review date:** 2026-12-24  
**Review type:** Source review and production static build; no test suite or deployment was run.  
**Overall product readiness:** **6.8 / 10**

## Scorecard

| Area | Score | Review |
|---|---:|---|
| Core brief workflow | 8.0 | The app has intake, evidence, decisions, questions, project outputs, saved briefs and a separate cross-project Tasks board. Human review is represented in the UI. |
| Navigation and usability | 7.2 | Home is the new brief composer; review pages are consolidated into Studio; the sidebar includes Calendar and Connect MCP. A desktop and mobile click-through still needs to confirm the newest layout in the browser. |
| Persistence and reliability | 6.0 | Guest work is local. Signed-in task and brief services have API paths, but durability depends on configured cloud services; the CMS reports runtime-memory mode when its durable store is absent. |
| Integrations | 4.5 | Calendar currently prepares a Google Calendar draft or `.ics` file. MCP is authenticated in-app, but external-client OAuth discovery and client setup are not complete. |
| Security and permission boundaries | 7.5 | CMS APIs use server-side owner authorization and the vault service encrypts key material. MCP writes require explicit human confirmation. Deployment configuration and live security behavior still need environment-level review. |
| CMS and operations | 7.0 | The dashboard exposes pool health, rotation actions, event history and infrastructure readiness. It needs a durable production backend and a live owner-session review before it can be called production-ready. |
| Documentation and handoff | 6.8 | Page inventory, route map, feature matrix and the append-only Anti-gravity log now describe the new surfaces. Some older memory entries remain historical and must not be treated as current verification. |

## Completed in this pass

- Added Calendar and Connect MCP to the workspace Tools sidebar, with separate pages.
- Calendar can create a reviewable Google Calendar draft or download an `.ics` invite. It does not write to Calendar automatically.
- MCP page exposes the protected API address, provides a signed-in `initialize` check, and explains which tools are available and which setup is still missing.
- Restyled the Studio run checklist with a clear progress count, completed state, quieter step rows and readable detail text, following the supplied Google AI Studio visual reference.
- Removed the redundant Open brief item from the saved-project actions menu. Project cards remain directly openable. Rename now normalizes the title, persists it, and reports storage failure without claiming success.
- Removed the duplicate floating Assistant launcher from the main workspace shell. The floating quick action is New brief only.
- Updated the CMS overview with service readiness, vault storage durability, provider metrics and accessible Pools, Events and Infrastructure tabs.
- Added cache-busting versions for changed workspace assets and updated navigation/functionality documentation.
- `node --check` passed for the changed JavaScript files. `npm run build:firebase` completed successfully, including Next.js compilation and TypeScript generation.

## Main gaps to address

1. **Finish external MCP onboarding.** Add OAuth 2.1 protected-resource metadata and the user consent flow so ChatGPT, Claude and other supported clients can connect without manually handling a Firebase bearer token. Keep all tools scoped to the signed-in workspace and preserve explicit confirmation for writes. See the [MCP authorization specification](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization).
2. **Decide Calendar access.** If one-click event writes are required, implement the consent, refresh-token handling, event creation and revoke flows with the minimum Calendar scope. Otherwise, keep the current draft/`.ics` path. Google documents event writes through `events.insert` and OAuth scopes in its [event creation guide](https://developers.google.com/workspace/calendar/api/guides/create-events) and [OAuth guide](https://developers.google.com/identity/protocols/oauth2).
3. **Configure and verify durable data services.** Confirm the production database and Redis environment, run the required migrations, and confirm the CMS uses durable storage instead of runtime memory. Do this in the hosted environment with a separate deployment review.
4. **Review the current UI in the browser.** Walk through Home, Studio checklist, Calendar, MCP, saved brief rename, Tasks and CMS at desktop and mobile sizes. Confirm keyboard focus, narrow layouts, empty/error states and account switching.
5. **Close the local comment transport gap.** Preview comments are stored and exported locally. They are not sent to an agent. Add delivery only after an actual authenticated transport and acknowledgement are available.
6. **Complete integration-specific failure handling.** Cover expired sign-in, unavailable API, duplicate Calendar draft, offline task sync, and reload after a failed rename. The build does not prove these flows.

## Verification limits

This review ran JavaScript syntax checks and the static production build only. It did not run Vitest, lint, a browser interaction pass, live provider probes, Google Calendar OAuth, an external MCP client, or a deployment. The current static build is evidence that the project compiles; it is not evidence that external services are configured.
