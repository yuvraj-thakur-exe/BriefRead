# BriefReady — Google AI Studio Redesign Research & Architecture Audit

**Research Date:** 2026-12-23  
**Reference URLs Inspected (Live Chrome Session):**
1. `https://aistudio.google.com/apps?source=showcase`
2. `https://aistudio.google.com/apps?source=user&tag=created-by-you`
3. `https://aistudio.google.com/docs` (and `/docs/get-started`)

**Target Application:** BriefReady (`https://briefready-unitycodes.web.app/`, Vercel API `https://briefread-api.vercel.app/`)

---

## 1. Google AI Studio Reference Findings

### Shared Shell & Visual System
- **Dark-First Graphite Surfaces:** `#1F1F1F` / `#101216` primary canvas paired with `#191919` / `#14171C` collapsible left sidebar (`~203px` expanded, `0px` / `64px` collapsed), `1px` `#262626` / `#303640` hairline dividers, and `#D4D4D4` / `#F1F3F5` high-contrast typography.
- **Navigation Grouping:** Compact uppercase section headers (`EXPLORE`, `BUILD`, `MANAGE`) with single-line icon + label items, bottom utility actions (Settings, Search `Ctrl+/`, Account), and a clear collapse toggle.
- **Typography & Spacing:** `Inter` / `Inter Tight` geometric sans-serif (`28–36px` hero titles, `-0.7px` tight tracking, `15–16px` card headings, `14px` body, `12px` metadata) with `cubic-bezier(0.23, 1, 0.32, 1)` transitions.

### Showcase (`apps?source=showcase`)
- Sticky category filter bar (`Featured`, `All apps`, `Websites`, `Dashboards`, etc.) with active bottom underline + search trigger.
- `"Built with AI Studio"` hero with `"Or start from a prompt →"` CTA and 3–4 column responsive card grid featuring `16:10` rounded preview thumbnails (`24px` radius), title, and 2-line description with subtle hover thumbnail zoom.

### My Apps (`apps?source=user&tag=created-by-you`)
- Segmented pill radio tabs (`By you`, `Recents`, `By others`), inline search input (`Filter the list…`), sortable table/list rows (`Name`, `Updated ↓`), platform/status badges, and quick row actions.

### Documentation (`docs` & `docs/get-started`)
- Minimal top header (`Docs`, `API reference`, `Learn`), hero with tabbed multi-language code block + copy button, and 3-column article layout:
  1. Left documentation sidebar
  2. Center article with breadcrumb, `Copy page`, callouts, code blocks, and Prev/Next links
  3. Right sticky `ON THIS PAGE` table of contents + `Helpful?` feedback

---

## 2. Existing BriefReady Architecture & Confirmed Shortcomings

- **Stack:** Next.js 16 App Router (`src/`, `51` API routes on Vercel) + static Spark SPA (`studio-frontend/`, bundled into `out/`), Firebase Google Auth + Supabase RLS (`001`–`008`) + MongoDB briefs/snapshots, `fflate` ZIP export, and Decision Gate v2.0.
- **Shortcomings Identified Before This Upgrade:**
  1. **Theme & Contrast:** Defaulting to light `#F6F3EC` instead of dark-first Graphite `#101216` + `#75D6B1` emerald mint requested for the AI Studio workspace feel.
  2. **Showcase (`#samples`):** Contained 8 plain text-excerpt cards without visual preview thumbnails or search input.
  3. **My Briefs (`#saved`):** Missing `All / Created by you / Recently viewed` tabs and Grid vs List table toggle.
  4. **Documentation (`#help`):** Rendered as a 4-card FAQ grid instead of a 3-column developer documentation portal with sidebar, copyable code/prompt blocks, and sticky `ON THIS PAGE` TOC.
  5. **Text & Scroll Motion:** Lacked word/char reveal animations, SVG stroke-tracing on the logo mark, mask reveals, tracking animations, and rotating prompt placeholders.
  6. **Global Command Menu:** `Ctrl+K` / `Cmd+K` palette was previously removed and should be restored as a clean, real search/navigation overlay.

---

## 3. Redesign Decisions

- **Dark-First Default (`obsidian`):** Upgrade `obsidian` to `#101216` / `#14171C` / `#181C22` / `#75D6B1` and set it as default while keeping `atelier` (light), `midnight`, and `forest` themes 100% functional.
- **Zero-Assumption & Backend Preservation:** All 51 API routes, deterministic quote verification, `To be confirmed` missing fields, and `Approve` / `Reject` / `Ask AI` human controls remain strictly intact.

## Local continuation — 2026-12-23

- Completed the in-progress studio navigation integration with keyboard movement in the command palette.
- Recently viewed now records brief opens in this browser. The Created by you view includes browser-local briefs and excludes synced briefs because ownership is not available in the list data.
- Local Chrome checks confirmed the Obsidian default, command palette, 12 showcase cards, 6 documentation topics, and saved-brief view controls. No runtime exceptions were observed during these checks.
- Verification passed for TypeScript and 146 tests across 26 suites. ESLint reported 37 warnings and no errors. No deployment was performed.

- Reviewed local Chrome screenshots of the showcase at 1440px and 390px and the documentation portal at 1440px. Layouts rendered as expected.
