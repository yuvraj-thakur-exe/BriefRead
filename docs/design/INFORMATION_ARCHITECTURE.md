# Information Architecture

## Primary Flows
1. **New Visitor:** `#welcome` → `#signin` (or Guest → `#new`).
2. **First-Time Authenticated User:** `#signin` → `#onboarding` (Step 1 Profile → Step 2 Roles/Categories → Step 3 Workspace & Theme → Ready screen `"Your workspace is ready."` → **Get Started**) → `#dashboard`.
3. **Returning User:** `#signin` → bypasses `#onboarding` → `#dashboard` (or user's chosen start destination).
4. **CMS Owner (`yuvrajlaptop2008@gmail.com`):** Retains silent `Vault` shield access (`#cms` / `/cms`) in sidebar footer & command palette.
5. **Core Scoping Loop:** `#dashboard` / `#new` → `#studio` (or `#overview` → `#evidence` → `#decision` → `#questions` → `#tasks` → `#dod` → `#changes` → `#blueprint` → `#exports`).

## Global App Shell
- **Sidebar (`232px` desktop, drawer on mobile, collapsible to `64px`):**
  - Workspace selector / Brand mark (`BriefRead`)
  - Primary group: `Dashboard`, `New brief`, `My briefs`, `Sample gallery`, `Active brief` (contextual live badge)
  - Tools group: `Freelance studio`, `Client plugins`, `Permissions`
  - Footer utilities: `Activity`, `Settings`, `Search (Ctrl+K)`, `Help`, `Policies`, owner-only `Vault`
  - Profile menu button showing avatar initials, name, workspace role
- **Topbar (`56px`):** Menu trigger (mobile), breadcrumbs, page title, subtle quick action (`Theme` swatch trigger or `Settings`).
- **Command Palette (`Ctrl/Cmd+K`):** Glassmorphic overlay searching pages, briefs, and instant theme switches (`Atelier`, `Obsidian`, `Midnight`, `Forest`).
