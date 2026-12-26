# BriefReady — Design Audit

**Date:** 2026-12-23  
**Baseline:** Live `https://briefready-unitycodes.web.app/` (`studio-frontend/`, dark-only `#0e0f12` + `#a5b4fc` indigo accent) & React static utility routes (`src/app/{cms,freelancer,signin,policies,welcome}`)

## Key Problems Identified
1. **Single dark AI-tool aesthetic:** Prior `theme-reset.css` locked the entire app onto dark slate + indigo (`#a5b4fc`), resembling generic AI tools rather than an editorial, trustworthy studio product.
2. **No multi-theme system:** Users cannot switch between light editorial (`Atelier`), dark charcoal (`Obsidian`), cool dark (`Midnight`), or natural luxury (`Forest`) themes.
3. **Typography monotony:** Uniform sans-serif headings across landing, dashboard, onboarding, and documents lacked editorial contrast (`DM Serif Display` / `Georgia` paired with `Inter` and `JetBrains Mono`).
4. **Incomplete Onboarding:** First-time users lacked a structured 3-step profile → roles/categories → workspace + theme onboarding flow routing into a personalized `#dashboard`.
5. **Visual Sameness Across Pages:** Settings lived as a flat 4-card grid instead of separated tabs (Profile, Workspace, Appearance, AI & Services, Privacy, Security, Team & Permissions); Dashboard lacked personalized greeting, date, recent projects table, and activity timeline.
6. **CSS Layer Accumulation:** 15 layered CSS files competed in specificity; a single authoritative token/theme stylesheet (`atelier-themes.css`) gives deterministic theming across every control, modal, scrollbar, editor, and preview pane.

## Preserved Strengths
- Strict `100dvh` app-shell viewport containment (`0` outer scroll drift).
- Zero-iframe native Split Studio (`studio-preview.js`) + centralized `artifact-store.js` manifest.
- Complete Phase 14 functional integrity (`51` API routes, real Share/Report fail-closed endpoints, `POST /api/ai/sync-edit`, unified nested-folder ZIP).
- Zero emojis; crisp Lucide-standard stroke SVG iconography.
