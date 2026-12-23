# Information Architecture

## Primary flows

1. **New visitor:** Product site `index.html` → Sign in or Sign up → Back returns to the public landing page.
2. **Returning user:** `workspace.html#dashboard` → paste a request, attach source material, or choose a template.
3. **Brief workflow:** Home → Split Studio → Overview → Evidence → Decisions → Client questions → Tasks → Definition of Done → Change orders → Blueprint → Export center.
4. **Saved work:** Home library or Projects → open a saved brief card → Brief overview.
5. **Workspace tools:** Sidebar → Templates, Clients, Documents, Client tools, Freelance workspace, Settings, Help, and Policies.
6. **Permissions:** Settings → Permissions. Legacy `#permissions` links open that Settings section.
7. **CMS owner:** Owner Vault is available only to the authorized owner and remains protected by the existing authentication gate.

## Workspace shell

- Home (`#dashboard`) is the only request composer destination. “New brief” actions return to Home; `#new` and `#welcome` are compatibility aliases that resolve to `#dashboard`.
- The sidebar has a Workspace group with Home, Projects, Templates, Clients, and Documents, followed by a Tools group with Client tools and Freelance workspace. Review and delivery destinations stay in contextual brief navigation and do not appear in the global sidebar.
- Activity and the separate Active brief sidebar row are removed. Brief review and delivery navigation remain available in the active brief workflow.
- Settings contains appearance, profile, workspace, AI, privacy, security, terms, and permissions sections.
- Start timer and New are compact floating quick actions outside the global topbar. Account, mobile navigation, and page context remain available.
- Product site links open `index.html`.

## Responsive interaction

- Home suggestion chips wrap to additional rows without a horizontal scrollbar.
- Split Studio keeps all six tabs visible. The tab toolbar wraps at narrow widths rather than clipping tabs behind a horizontal scrollbar.
- Saved brief cards open on click and keyboard activation. Nested menu actions keep their own behavior.
- Signup and Sign-in Back return to the public landing page. Onboarding cancellation returns to the previous app destination or Home.

## Command palette

The `Ctrl/Cmd+K` palette searches workspace destinations, saved briefs, templates, and available themes. Navigation aliases that were retired resolve to Home.
