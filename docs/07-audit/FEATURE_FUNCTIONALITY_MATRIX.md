# Feature Functionality Matrix — BriefReady

**Last Updated:** 2026-12-24

| Feature / Workflow | Frontend Surface | Backend API | Persistence / Durability | Status |
|---|---|---|---|---|
| Zero-assumption Extraction | `#dashboard`, `#studio` | `POST /api/extract` | Browser `localStorage` + optional MongoDB | Fully functional |
| Adaptive 4-Tier AI Router | `#studio` | `POST /api/ai/route-intent` | Transient | Fully functional |
| Decision Gate v2.0 | `#decision`, `#studio` | `POST /api/ai/decision` | Browser + optional Mongo/Supabase | Fully functional |
| Conversational AI Chat + Line `Ask AI` | `#studio` | `POST /api/ai/chat` | In-memory thread (explicit HTTP `400/401/403/409/422/429/500`/timeout error UI + Retry; role badges) | Fully functional |
| Persistent Navigation History | Global `go()` + `← Back` | Client History + `sessionStorage` | `briefread.nav.history.v1` | Fully functional |
| Editable Preview System | `#studio` → `Preview` | Local instant + `POST /api/ai/sync-edit` | `briefread.artifact.v1.<id>` (`localStorage`, undo/redo, audit trail) | Fully functional |
| Original Client Message & Evidence Marks | `#studio` → `Preview` | Extraction result (`POST /api/extract`) | Original request remains the review source; copy and edit/reanalyze controls are local-first | Implemented; final visual browser review pending |
| Cross-project Tasks Board | `#tasks` | `GET/POST /api/ops/tasks`, `PATCH /api/ops/tasks/[taskId]` | Browser-local for guests; authenticated workspace API sync when available | Implemented; API sync depends on signed-in backend access |
| Calendar Planner | `#calendar`, Home action | `GET/POST/DELETE /api/calendar/events(/[eventId])` + Google OAuth `calendar.events` + `.ics` / URL fallback | Browser OAuth token / explicit user action; no unapproved auto-scheduling | Implemented end-to-end |
| MCP Connection Page | `#mcp`, Settings → Integrations | `/.well-known/oauth-{authorization-server,protected-resource}`, `/api/oauth/{authorize,token,revoke}`, 7-tool `/api/mcp` | OAuth 2.1 PKCE S256 + scoped `brmcp_*` tokens + `human_confirmed: true` write guards | Implemented end-to-end |
| Structured AI Edit Sync & Diff Approval | `#studio` → `Sync with AI` | `POST /api/ai/sync-edit` | Human approval required; flags human-edit collisions & locked baselines | Fully functional |
| Prompt Tab + Bottom Copy | `#studio` → `Prompt` | Derived from `BriefReadArtifacts` | Persisted override + stale banner | Fully functional |
| Questionnaire Tab + Copy ALL | `#studio` → `Questionnaire` | `POST /api/questionnaire` / local | Persisted edits; `Copy All Questionnaire` always includes every active question | Fully functional |
| AI README Tab (Rendered MD + Edit) | `#studio` → `AI README` | Derived from `BriefReadArtifacts` | Safe escaped Markdown preview + persisted override | Fully functional |
| Plugins Edit & Preview | `#plugins`, `#studio` → `Plugins` | `POST /api/client-plugins/validate-contact`, `/inbox` | `briefread.plugin.configs.v1` + `briefread.plugin.history.v1` (`localStorage`) | Fully functional |
| Unified File Explorer, Code Editor & Tailored ZIP | `#studio` → `Code / ZIP`, `#exports` | `POST /api/pack`, `POST /api/ai/generate-prompt` (`preset: 'tailored'` / `'multi_file_zip'`) | Single `buildUnifiedManifest()` + 12-discipline packager + omitted-template transparency + `fflate` parity verified | Fully functional |
| Share Links | `#studio` → `Share`, `#share/<token>` | `POST /api/share`, `GET/DELETE /api/share/[token]` | MongoDB `shared_snapshots` (hashed opaque token, TTL expiry, revocation); honest `503` while `MONGODB_URI` unset | Code complete; cloud DB pending |
| Issue / Bug Reporting | `#studio` → `Report` | `POST /api/reports` | MongoDB `user_reports` (`RPT-...` ref ID); honest `503` while `MONGODB_URI` unset | Code complete; cloud DB pending |
| Executive Scope Report Export | `#exports`, `#studio` → `Scope report` | Client-side sanitized HTML/print/MD | Download / Print PDF | Fully functional |
| Change Orders & Cost Calculator | `#changes` | `POST /api/change-order`, `POST /api/estimate/change-order` | Client state + optional Mongo | Fully functional |
| Option A / B Task Plan & DoD | Retired standalone pages; review output in `#studio` | Existing brief analysis and artifacts | Active brief state + artifact store | Retired page routes resolve to Studio |
| Web Research (Sanitized) | `#research` | `POST /api/research` | Transient external references | Fully functional |
| Freelance Toolkit V2 | `#freelance`, `/freelancer` | `POST /api/universal/analyze`, `/prompt`, `/api/freelance/delivery-check` | Session state | Fully functional |
| Owner API Key Vault CMS | `#cms`, `/cms` | `/api/cms/keys*` (`5` routes) | Fail-closed owner authorization; AES-256-GCM vault; dashboard reports durable vs runtime storage mode | UI upgraded; production durability depends on configured backend |
| Remix Removal | Removed globally | N/A | Verified absent across React + `studio-frontend/` | Removed |
