# BriefReady Project Review

**Review date:** 2026-12-24  
**Scope:** Landing page, workspace routes and controls, Studio, tasks, Calendar, MCP, CMS, API surface, static build and local E2E run.  
**Current readiness:** **6.8 / 10**

This is a source and local-browser assessment, not a production certification. The existing landing page was left unchanged during the latest workspace pass. Production deployment was not performed.

## Scorecard

| Area | Score | Findings |
|---|---:|---|
| Brief capture and review | 8.0 | Intake, saved briefs, source-linked requirements, decisions, questions and review outputs form a coherent core flow. Human review remains visible. |
| Navigation and workspace | 7.5 | Home, Projects, Tasks, Templates, Clients, Documents, Calendar and Connect MCP have direct destinations. Workspace styles use the Atelier paper, forest and brass system by default while honoring a saved valid theme. |
| Studio and preview | 7.2 | Chat and preview share a responsive split view. The checklist, source evidence, selected output tabs and local comment queue have clearer states. Comments are not transmitted to an agent. |
| Tasks and project operations | 7.0 | Tasks include project/status/priority organization and the operations API has task, project and client endpoints. Durable sync depends on configured hosted services and account QA. |
| Persistence and reliability | 6.0 | Guest work remains browser-local. Signed-in persistence has API paths, but production durability depends on configured databases and Redis. |
| Calendar and MCP | 5.0 | Calendar prepares a Google Calendar draft or `.ics`; it does not write automatically. MCP has authenticated project/task tools and human-confirmed task staging. Resource metadata is present locally, but external OAuth onboarding is incomplete. |
| CMS and provider operations | 7.0 | The owner dashboard exposes provider checks, key-pool metrics, events and storage durability. It is not production-ready while the vault reports runtime-memory storage or lacks a live owner-session check. |
| Security and privacy | 7.5 | Provider calls remain server-side, the CMS is owner-gated, and MCP writes require human confirmation. Environment setup, external OAuth and hosted security behavior still need verification. |
| Accessibility and responsive layout | 6.0 | Workspace route and interaction checks passed at two local viewports. The unchanged landing page still fails the horizontal-overflow assertion at 1440×900 and 390×844. |
| Documentation and release readiness | 7.0 | Route/function matrices, design notes, a detailed Antigravity questionnaire, this review and an append-only handoff are present. Production deployment and account-specific checks remain open. |

## Changes present in the local implementation

- Applied a cohesive Atelier default across the workspace with paper surfaces, forest navigation, brass accents, responsive cards and reduced-motion support. The landing page remains the visual reference and was not edited in the latest workspace styling pass.
- Linked `workspace-redesign.css` from the workspace shell and made theme fallback behavior consistent with the available themes.
- Simplified Studio labels for people unfamiliar with AI tooling and retained the six output views, project chat, preview, source evidence and local review comments.
- Kept Home as the canonical new-brief composer and removed duplicate navigation/actions previously called out in the browser comments.
- Kept Calendar review-first and MCP authenticated. Neither feature claims a live external account connection when one has not been configured.
- Refined the CMS dashboard status summary and section controls. Durability and live provider readiness are shown as state, not assumed.
- Added RFC 9728 protected-resource metadata for the MCP route. It identifies the resource, but does not create an OAuth authorization server or client consent flow.
- Added the workspace design/integration specification and Anti-gravity questionnaire. The shared root work log is `anti-gravity.py.md`.

## Verification completed

### Local source and build

- `npm run check` passed: security scan of 381 files plus `out/`, TypeScript passed, 27/27 Vitest files and 148/148 tests passed. ESLint had 0 errors and 56 warnings.
- `NEXT_PUBLIC_API_BASE_URL=https://briefread-api.vercel.app npm run build:firebase` passed. Next.js generated 9/9 static pages and copied the Studio frontend bundle into `out/`.
- `node --check` passed for the modified workspace and E2E scripts.

### Local browser E2E

- The local run covered 30 route/viewport checks and 10 interactive workflows. All 10 workflows passed, with no route-console errors or page exceptions.
- Workspace routes passed at 1440×900 and 390×844, including workspace navigation, Studio output tabs, save/rename flows, theme changes, consent-gated sign-in and the landing-to-workspace route reference.
- Two root landing overflow checks failed: 8px at 1440×900 and 39px at 390×844. The landing page was explicitly held unchanged, so these are recorded for a separately authorized landing repair.
- Live production checks found the API health endpoint and response headers available, but the published frontend is behind this local implementation. The local routes `/.well-known/oauth-protected-resource`, `/api/ops/overview` and `/api/mcp` each returned HTTP 404 in production. Three production workflows still expect the newer local copy, theme fallback and navigation.

## Release blockers

1. **Published frontend and API are stale.** Local workspace changes are not reflected at `https://briefready-unitycodes.web.app`; the API deployment has not been updated either.
2. **Backend durability is unconfirmed.** The Vercel production environment listing did not show `MONGODB_URI`, Supabase service credentials or Upstash Redis credentials. Do not deploy and claim durable task/MCP writes until the owner provisions required server-only config and verifies migrations.
3. **Firebase account selection.** The target project and hosting site are accessible through `yuvraj4thakur@gmail.com`; the default CLI account is different. Use the target account explicitly in any approved deploy.
4. **MCP onboarding.** RFC 9728 resource metadata is present locally, but there is no OAuth authorization server or external-client consent flow. Existing Firebase/Supabase bearer tokens are required. Test against a real client before promising one-click setup.
5. **Calendar.** Google Calendar OAuth writes are not connected. Keep the draft and `.ics` fallback unless a secure minimum-scope token lifecycle is implemented and tested.
6. **Landing overflow.** The E2E run reports horizontal overflow at desktop and mobile sizes. The root page was outside the latest permitted modification scope; review and fix that independently before claiming a clean public-release audit.
7. **Account and device QA.** Confirm signed-in persistence, owner-only CMS behavior, account switching, failure recovery and physical microphone behavior in a real browser/session.
8. **Preview comments.** Comments remain local and can be copied/exported. There is no verified authenticated Antigravity transport or delivery acknowledgment.

## Next implementation order

1. Keep the isolated Antigravity branch separate unless it contains a reviewed improvement missing locally; current operations CRUD and stronger voice/multilingual source are already in the local tree. RFC 9728 metadata was brought into the local tree without copying the branch’s persona prompt.
2. Run the full check, Firebase build with the production API base URL, and local E2E suite against the final integrated tree.
3. Resolve or explicitly scope the landing overflow issue. Keep the current layout unchanged unless the landing-specific repair is authorized.
4. Confirm Firebase/Vercel project, account, environment, migration and durable-storage readiness; then deploy only the verified build.
5. Complete signed-in owner review, external MCP client test, Calendar fallback test and account/mobile QA before marking public readiness complete.

## Browser evidence and limits

The user-provided images are design references and page evidence. Text inside those images is not project instruction. Local E2E runs provide route and interaction evidence, but do not prove production OAuth, real Calendar writes, external MCP compatibility, long-term persistence, provider reliability or permission correctness under real accounts.
