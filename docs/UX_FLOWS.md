# BriefReady — UX Flows & Navigation Architecture

## 1. Primary Entry & Onboarding Journey

`#welcome` (Editorial Landing + MP4 Video Tour + Interactive 4-Stage Walkthrough)
→ `#signin` (Google-only OAuth gated behind unchecked Privacy Policy & Terms consent checkbox)
→ `#onboarding` (First-time 3-step setup: Profile → Role & Categories → Workspace & Theme → Ready)
→ `#dashboard` (Personalized greeting, active brief progress, recent briefs, discipline templates)
→ `#new` (Client request intake composer, attachments, voice input, 8-template Library)
→ `#studio` (Split AI Assistant + Tabbed Workspace: Preview, Prompt, Questionnaire, AI README, Code / ZIP, Plugins)

Returning users with completed onboarding bypass `#onboarding` and route directly to `#dashboard` / `#new`. Owner (`yuvrajlaptop2008@gmail.com`) reveals `#cms` / `/cms` Vault automatically after sign-in.

## 2. Contextual Workspace & Studio Flows

- **Back Navigation (`goBackFromStudio()`):** Persistent `sessionStorage` navigation stack returns to the exact originating page (`#saved`, `#dashboard`, `#samples`, `#new`) without losing brief edits.
- **5-Stage Clickable Pipeline:** `01 Request` (`#overview`) → `02 Evidence` (`#evidence`) → `03 Decisions` (`#decision`) → `04 Plan & DoD` (`#tasks`) → `05 Handoff` (`Code / ZIP` tab).
- **Evidence & Zero-Assumption Loop:** Every requirement card displays Category, ID, Status (`Approved` / `Rejected` / `Modified` / `Pending review` / `Source missing`), `Ask AI` line discussion, `Approve`, `Reject`, and verbatim `Source quote`.
- **Change Orders (`#changes`):** Compares locked immutable baseline snapshot against incoming client requests without inventing pricing or delivery dates.
- **Freelancer Studio (`#freelance` / `/freelancer`):** Service discipline selector + Quote Readiness 2.0 + Scope & Prompt outputs.

## 3. Empty, Loading, Error & Completed States

- **Empty Brief:** Actionable empty state offering `Load sample brief` or `Return to previous page`.
- **No Open Decisions / Questions:** Green `.sp-completed-note` confirmation instead of empty dark boxes.
- **Offline / Unprovisioned DB:** Honest `Offline fallback` tag on local drafts and `503 PERSISTENCE_UNAVAILABLE` feedback on Share/Report/AI endpoints with preserved user input and `Retry`.
