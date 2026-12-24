# Animation & Motion Specification

- **Standard easing:** `cubic-bezier(0.22, 1, 0.36, 1)` (decelerating architectural settle).
- **Duration budgets:**
  - Micro hover / focus / border transitions: `140–180ms`
  - Page/view fade + `8px` vertical rise: `220ms`
  - Modal / command palette / dropdown scale (`0.98 → 1`) + opacity: `200ms`
  - Sidebar collapse & tab underline: `220ms`
- **Scroll reveals:** `IntersectionObserver` (`threshold: 0.08`, once per viewport) on major landing sections (`#welcome`) and feature showcases; content remains visible immediately if JS/observer is unavailable or reduced motion is preferred.
- **Loading feedback:** Subtle shimmer skeletons and spinner states only during real network requests — zero fake progress bars.
- **Accessibility:** Global `@media (prefers-reduced-motion: reduce)` and manual `Reduce interface motion` toggle collapse all transitions/animations cleanly.
- **GPU hygiene:** Animate `transform` and `opacity` only; avoid expensive blur/layout thrashing.
