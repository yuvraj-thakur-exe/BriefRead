# BriefReady — 3-Hour Parallel Sprint Plan & Codex Frontend Prompt

## Ownership Split (Zero Merge Conflicts)

| Track | Owner | Owned Directories | Status |
|---|---|---|---|
| **Backend, AI, DB & Security** | Antigravity | `src/app/api/**`, `src/lib/**`, `src/services/**`, `supabase/**`, `scripts/**`, `tests/**` | Verified (`52` routes, `146/146` tests, `0` TS/ESLint errors) |
| **Frontend UI, UX & Motion** | Codex | `studio-frontend/**`, `src/components/**`, `src/app/(pages)` | Ready for final 3-hour polish & QA pass |

---

## Copy-Paste Prompt for Codex (Frontend Lead)

```text
You are the Frontend Lead for BriefReady (`studio-frontend/` and `src/components/`).
Backend, APIs, auth, database schemas, and tests (`52` routes, `26` suites / `146` tests) are owned and verified separately.

STRICT RULES:
1. Do NOT modify `src/app/api/**`, `src/lib/**`, `src/services/**`, `supabase/**`, or `tests/**`.
2. Preserve all BriefReady invariants:
   - Zero-assumption: unstated fields stay "To be confirmed".
   - Evidence-linked: every confirmed requirement keeps its verbatim source quote and human Approve/Reject/Edit controls.
   - No fake data, no hardcoded API keys, no auto-sending messages, no emojis (stroke SVGs only).
3. Work through these 4 phases in order within a 3-hour window:

PHASE 1 (0:00–0:45) — Cross-Theme & Mobile Visual Audit
- Inspect all 4 themes (`obsidian` default, `atelier`, `midnight`, `forest`) on:
  `#welcome`, `#signin`, `#onboarding`, `#dashboard`, `#new`, `#saved`, `#samples`, `#studio`, `#freelance`, `#plugins`, `#settings`, `#help`, `#policies`, `#permissions`.
- Fix any contrast, clipped dropdown, or spacing issues at `1440x900`, `768x1024`, and `390x844`.
- Ensure the `#saved` 3-dot (`⋮`) action menu and `<select>` dropdowns behave cleanly on touch screens.

PHASE 2 (0:45–1:45) — Studio Interactive & Accessibility Polish
- Verify `#studio` left AI panel collapse (`←` / `AI` chip), drag-resize (`300–480px`), `#splitVoice` / `#voice` listening/stop states, and `<details class="chat-checklist">` auto-collapse.
- Verify all 6 Studio tabs (`Preview`, `Prompt`, `Questionnaire`, `AI README`, `Code / ZIP`, `Plugins`), `Edit` mode, and `Share` / `Report` dialogs.
- Verify `Ctrl+K` / `Cmd+K` Command Palette (`↑` / `↓` / `Enter` / `Esc`) and keyboard focus rings on every interactive control.

PHASE 3 (1:45–2:30) — Browser Verification & Regression Fix
- Build static export and run full verification:
  1. `node --check studio-frontend/studio.js studio-frontend/studio-preview.js studio-frontend/experience.js studio-frontend/reference-ui.js studio-frontend/atelier-motion.js`
  2. `NEXT_PUBLIC_API_BASE_URL=https://briefread-api.vercel.app npm run build:firebase`
  3. `npm run check`
- Fix any layout, console, or contrast regressions discovered during browser review.

PHASE 4 (2:30–3:00) — Final Handoff
- Update `memory/obsidian-vault/00-dashboard/CURRENT_STATE.md` and `SESSION_HANDOFF.md` with only observed test/build outputs and screenshot checks.
- Do NOT deploy to production automatically; report exact verification results and any remaining blockers.
```
