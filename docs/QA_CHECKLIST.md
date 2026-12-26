# BriefReady — QA Verification Checklist

## Desktop (`1920`, `1440`, `1280`, `1024`)
- [x] Zero horizontal overflow across all main routes and `#studio` tabs
- [x] Collapsible left sidebar (`64px` rail) stacks icons and avatar cleanly with zero overlap (`a6-new-obsidian-collapsed.png`)
- [x] `#studio` AI panel collapses (`←` / `AI` chip) and resizes cleanly (`300–480px`)
- [x] Compact `.sp-kpi-strip` + 5-stage clickable Pipeline + Requirement `Approve` / `Reject` / `Ask AI` render with WCAG AA contrast in `Atelier` & `Obsidian` (`a7-studio-atelier-1440.png`, `a7-studio-obsidian-1440.png`)
- [x] `Code / ZIP` file tree matches downloaded `fflate` ZIP manifest (`24/24`)

## Mobile (`768`, `430`, `390`, `360`)
- [x] `#studio` header (`Back`, truncated title, `Report`, `Share`, `Export`, `Settings`) renders with zero overlap at `390×844` (`a7-studio-mobile-390.png`)
- [x] Mobile 2-row grid shows AI chat (`34dvh`) and Preview workspace (`1fr`) simultaneously without clipping
- [x] Mobile navigation drawer opens/closes via `#menuToggle` and scrim

## Functional & Security
- [x] Google-only `#signin` blocks login until Privacy & Terms checkbox is checked
- [x] Back button preserves originating page (`#saved` → `#studio` → `#saved`)
- [x] All 4 themes (`atelier`, `obsidian`, `midnight`, `forest`) persist in `localStorage`
- [x] `Remix`, Activity, and Search chrome removed; zero emojis (`lucide` / stroke SVGs only)
- [x] `npm run security:scan`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build:firebase`, and `npm run test:e2e` pass (`failures: []`)
