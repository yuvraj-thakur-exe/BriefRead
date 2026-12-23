# BriefReady — Full Product Audit

**Audit Date:** 2026-12-23  
**Scope:** Complete application (`src/` Next.js App Router + `studio-frontend/` static SPA shell)  
**Detailed Matrices:** See also [`docs/07-audit/COMPLETE_PRODUCT_AUDIT.md`](07-audit/COMPLETE_PRODUCT_AUDIT.md), [`docs/design/DESIGN_AUDIT.md`](design/DESIGN_AUDIT.md), and [`docs/07-audit/FEATURE_FUNCTIONALITY_MATRIX.md`](07-audit/FEATURE_FUNCTIONALITY_MATRIX.md).

## Confirmed Issues Identified & Resolved

| ID | Area / Component | Observed Problem | Root Cause | Priority | Status | Validation |
|---|---|---|---|---|---|---|
| `AUD-01` | `#studio` Header (`.split-title-btn`) | Title overlapped `Back` and action buttons at `390px` mobile width | `polish-v2.css` set `position: absolute; left: 50%` | P0 | Fixed (`a7`) | Verified `a7-studio-mobile-390.png` (`0` overlap) |
| `AUD-02` | `#studio` Preview (`.sp-item`, `h3`, `.sp-flow-node`) | Dark `#222327` cards & pale white headings bled into `Atelier` light theme | `atelier-themes.css` scoped `.sp-*` rules to `.app`, missing `#experienceRoot .split-studio` | P0 | Fixed (`a7`) | Verified `a7-studio-atelier-1440.png` |
| `AUD-03` | `#studio` Mobile Grid (`.split-layout`) | Preview panel disappeared below AI chat at `<=960px` | Hidden `.split-resizer` left `.split-preview` assigned to `0px` middle grid track | P0 | Fixed (`a7`) | Verified `a7-studio-mobile-390.png` |
| `AUD-04` | `#studio` AI Panel (`.split-chat`) | Double-boxed copper user bubble + dominant expanded `4/4` checklist; panel not collapsible/resizable | Competing `.split-message.user` backgrounds; non-collapsible checklist container | P1 | Fixed (`a7`) | Verified collapsible `<details>`, `300–480px` resizer & collapse toggle |
| `AUD-05` | `#studio` Pipeline & KPIs | 4 oversized KPI boxes + redundant 2nd edge-chip row; non-clickable stages | Legacy `.sp-kpi` grid & always-on `.sp-edge-list` | P1 | Fixed (`a7`) | Replaced with hairline `.sp-kpi-strip` & clickable 5-stage buttons |
| `AUD-06` | `#studio` Requirements | Missing `Reject` action & explicit status pill (`Approved`/`Rejected`/`Modified`/`Pending review`); `B2b`/`Saas` title casing | Missing reject state handler and acronym map in `generateSmartBriefTitle()` | P1 | Fixed (`a7`) | Verified `smartWordCase()` + `Approve`/`Reject`/`Ask AI` |
| `AUD-07` | `#new` Collapsed Sidebar & Scrollbar | Overlapping rail icons at `64px`; floating scrollbar away from right edge | `theme-reset.css` overrode collapsed rail flex/height and `.content` max-width | P0 | Fixed (`a6`) | Verified `a6-new-obsidian-collapsed.png` |
| `AUD-08` | Legacy `:hover` Contrast | White-on-white / dark-on-dark button text on hover across themes | Legacy `landing.css` / `polish-v2.css` dark hover overrides | P0 | Fixed (`a5`) | Locked all `:hover` states in `atelier-themes.css` |
| `AUD-09` | `#signin` & Legal Consent | Unchecked Terms/Privacy gate missing; legacy email/guest tabs present | Multi-tab auth screen without explicit consent gate | P0 | Fixed (`a5`) | Verified Google-only `#signin` with unchecked consent gate (`10/10` E2E) |
| `AUD-10` | `Remix`, `Share`, `Report`, `ZIP` | `Remix` button dead; `Share` copied local text only; `ZIP` and file tree diverged | Disconnected prototype handlers | P0 | Fixed (`7735d69`) | `Remix` removed; real `/api/share`, `/api/reports`, `24/24` ZIP manifest parity |

## Preserved Core Invariants

- **Zero-Assumption Scoping:** Unstated fields remain `To be confirmed`; no invented prices, timelines, or requirements.
- **Deterministic Evidence:** Every `Confirmed` item links to an exact verbatim substring quote (`sourceMatches()`).
- **Human Control & Privacy:** `Approve` / `Reject` / `Edit` remain human-triggered; zero auto-emails or client key exposure.
