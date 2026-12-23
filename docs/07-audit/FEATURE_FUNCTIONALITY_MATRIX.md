# Feature Functionality Matrix — BriefReady

**Last Verified:** 2026-12-23

| Feature / Workflow | Frontend Surface | Backend API | Persistence / Durability | Status |
|---|---|---|---|---|
| Zero-assumption Extraction | `#dashboard`, `#studio` | `POST /api/extract` | Browser `localStorage` + optional MongoDB | Fully functional |
| Adaptive 4-Tier AI Router | `#studio` | `POST /api/ai/route-intent` | Transient | Fully functional |
| Decision Gate v2.0 | `#decision`, `#studio` | `POST /api/ai/decision` | Browser + optional Mongo/Supabase | Fully functional |
| Conversational AI Chat + Line `Ask AI` | `#studio` | `POST /api/ai/chat` | In-memory thread (explicit HTTP `400/401/403/409/422/429/500`/timeout error UI + Retry; role badges) | Fully functional |
| Persistent Navigation History | Global `go()` + `← Back` | Client History + `sessionStorage` | `briefread.nav.history.v1` | Fully functional |
| Editable Preview System | `#studio` → `Preview` | Local instant + `POST /api/ai/sync-edit` | `briefread.artifact.v1.<id>` (`localStorage`, undo/redo, audit trail) | Fully functional |
| Structured AI Edit Sync & Diff Approval | `#studio` → `Sync with AI` | `POST /api/ai/sync-edit` | Human approval required; flags human-edit collisions & locked baselines | Fully functional |
| Prompt Tab + Bottom Copy | `#studio` → `Prompt` | Derived from `BriefReadArtifacts` | Persisted override + stale banner | Fully functional |
| Questionnaire Tab + Copy ALL | `#studio` → `Questionnaire` | `POST /api/questionnaire` / local | Persisted edits; `Copy All Questionnaire` always includes every active question | Fully functional |
| AI README Tab (Rendered MD + Edit) | `#studio` → `AI README` | Derived from `BriefReadArtifacts` | Safe escaped Markdown preview + persisted override | Fully functional |
| Plugins Edit & Preview | `#plugins`, `#studio` → `Plugins` | `POST /api/client-plugins/validate-contact`, `/inbox` | `briefread.plugin.configs.v1` + `briefread.plugin.history.v1` (`localStorage`) | Fully functional |
| Unified File Explorer, Code Editor & ZIP | `#studio` → `Code / ZIP`, `#exports` | `POST /api/ai/generate-prompt` (optional enhance) | Single `buildUnifiedManifest()` + nested POSIX ZIP + secret stripping + `fflate` parity verified | Fully functional |
| Share Links | `#studio` → `Share`, `#share/<token>` | `POST /api/share`, `GET/DELETE /api/share/[token]` | MongoDB `shared_snapshots` (hashed opaque token, TTL expiry, revocation); honest `503` while `MONGODB_URI` unset | Code complete; cloud DB pending |
| Issue / Bug Reporting | `#studio` → `Report` | `POST /api/reports` | MongoDB `user_reports` (`RPT-...` ref ID); honest `503` while `MONGODB_URI` unset | Code complete; cloud DB pending |
| Executive Scope Report Export | `#exports`, `#studio` → `Scope report` | Client-side sanitized HTML/print/MD | Download / Print PDF | Fully functional |
| Change Orders & Cost Calculator | `#changes` | `POST /api/change-order`, `POST /api/estimate/change-order` | Client state + optional Mongo | Fully functional |
| Option A / B Task Plan & DoD | `#tasks`, `#dod` | `POST /api/plan` | Client state + artifact store | Fully functional |
| Web Research (Sanitized) | `#research` | `POST /api/research` | Transient external references | Fully functional |
| Freelance Toolkit V2 | `#freelance`, `/freelancer` | `POST /api/universal/analyze`, `/prompt`, `/api/freelance/delivery-check` | Session state | Fully functional |
| Owner API Key Vault CMS | `#cms`, `/cms` | `/api/cms/keys*` (`5` routes) | Fail-closed `401`/`403` to `yuvrajlaptop2008@gmail.com`; AES-256-GCM vault | Fully functional |
| Remix Removal | Removed globally | N/A | Verified absent across React + `studio-frontend/` | Removed |
