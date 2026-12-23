# BriefReady — Design System Specification

**Direction:** Modern Editorial Luxury + Professional Productivity  
**Implementation:** `src/design-system/{tokens,themes,typography,motion}.ts`, `src/components/ui/{ThemeProvider,Primitives}.tsx`, `studio-frontend/atelier-themes.css`, `studio-frontend/atelier-motion.js`

## 1. Multi-Theme Color Architecture (`data-theme`)

| Token | Atelier (Default) | Obsidian (Dark) | Midnight (Cool Dark) | Forest (Natural Luxury) |
|---|---|---|---|---|
| `--br-bg` | `#F6F3EC` (Warm Linen) | `#161513` (Deep Charcoal) | `#0F1622` (Deep Navy) | `#EFF2EC` (Sage Mist) |
| `--br-surface` | `#FCFAF6` | `#1E1C19` | `#162030` | `#F8FAF5` |
| `--br-raised` | `#FFFFFF` | `#25221E` | `#1C293D` | `#FFFFFF` |
| `--br-text` | `#1B221E` | `#F3EFE6` | `#E6ECF4` | `#16241B` |
| `--br-muted` | `#5C6159` | `#A9A295` | `#94A3B8` | `#4F6356` |
| `--br-accent` | `#1E4D3E` (Forest Pine) | `#CC8B5C` (Copper) | `#52B7B1` (Desaturated Teal) | `#23533D` (Deep Forest) |
| `--br-brass` | `#967642` (Antique Brass) | `#D4AF7A` | `#94A3B8` | `#9A7B46` |
| `--br-border` | `#DDD7C9` | `#332F2A` | `#27374D` | `#CFD8CC` |

Theme selection persists across reloads in `localStorage` (`briefread.theme` / `briefread.theme.v1`) and syncs `<meta name="theme-color">`.

## 2. Typography

- **Display Headings:** `DM Serif Display`, Georgia, serif (editorial page & brief titles only)
- **UI & Body:** `Inter`, system-ui, sans-serif (`14px`–`16px` body, `12px` minimum floor)
- **Technical IDs & Code:** `JetBrains Mono`, ui-monospace, monospace

## 3. Spacing, Radii & Glassmorphism

- **Spacing Scale:** `4, 8, 12, 16, 24, 32, 40, 48, 64px` (8pt rhythm)
- **Radii:** `6–8px` compact controls, `10px` inputs/buttons, `12–16px` panels, `16–20px` dialogs
- **Selective Glassmorphism:** Reserved for topbars, floating toolbars, modal backdrops, and overlays (`backdrop-filter: blur(12–18px)`); primary reading surfaces remain solid for WCAG AA legibility.

## 4. Motion & Accessibility

- **Durations:** `120–180ms` hover, `180–260ms` transitions & dialogs using `cubic-bezier(0.22, 1, 0.36, 1)`
- **Reduced Motion:** Honors `@media (prefers-reduced-motion: reduce)` and user preference toggle
- **Icons:** Consistent `lucide-react` / inline `viewBox="0 0 24 24"` stroke SVGs (`0` emojis)
- **WCAG 2.2 AA:** Validated via `tests/design-system.test.ts` contrast assertions and visible `:focus-visible` rings
