# Accessibility, Privacy, Security & Responsible Design

**Covers:** Round 3 Requirement #4 (*"A privacy, security, accessibility and responsible-design explanation"*).

---

## 1. Accessibility & Visual Craft

- **Semantic controls & labels:** Form fields, modal close buttons, icon-only controls (`aria-label`), dialogs (`role="dialog"`, `aria-modal="true"`), live toast announcements (`aria-live="polite"`), and table headers use semantic HTML and ARIA attributes.
- **Keyboard navigation:** Full Tab order, visible `2px` `:focus-visible` outlines (`--color-primary`), `Escape` closes modals across `/cms`, and shortcuts (`/`, `R`, `Esc`, `?`) operate only outside input fields.
- **Motion & typography:** Respects `@media (prefers-reduced-motion: reduce)`; `/cms` enforces a `12px` (`text-xs`) minimum font-size floor, zero casual emojis, and crisp Lucide vector SVGs.
- **Responsive layout verified:** Live headless Chrome (`npm run test:e2e`) verified **0 horizontal overflow** at both `1440×900` desktop and `390×844` mobile across `/`, `/cms`, and `/freelancer`.
- **Known accessibility gap (honest note):** Automated `axe-core` and manual screen-reader (NVDA/VoiceOver) audits have not yet been executed on all routes.

---

## 2. Privacy by Design

- **Transient guest default:** Users can paste, analyze, edit, and copy briefs on `/` without signing in or writing to a database.
- **No raw-text logging:** `src/lib/logger.ts` recursively redacts API keys, tokens, cookies, MongoDB URIs, JWTs, `ciphertext`, `auth_tag`, and raw client request bodies (retaining only finite numeric `*_tokens` usage counts).
- **Zero-raw-text evaluation logs:** `decision_evaluations` stores only SHA-256 input hashes, probabilities, rubric scores, and latency — never raw client messages.
- **Preview media privacy gate:** `DECISION_ALLOW_MULTIMODAL=false` keeps binary media off the Preview Decisions API by default.
- **Local-only synthetic test data:** All samples, fixtures, and `EVAL_REPORT.md` cases use synthetic requests — never real client PII.

---

## 3. Security Architecture

- **Zero client API keys:** All AI calls run inside server-only Next.js Route Handlers (`src/app/api/*`); `npm run security:scan` checks tracked files and the static `out/` export bundle.
- **Encrypted Key Vault CMS (`/cms`):** Fail-closed owner verification (`yuvrajlaptop2008@gmail.com` verified Google ID token via RS256 JWKS or constant-time `CMS_ADMIN_TOKEN`), AES-256-GCM encryption (`12`-byte IV / `16`-byte tag), HMAC-SHA256 duplicate blocking, `Cache-Control: no-store, private`, and `X-Robots-Tag: noindex, nofollow`.
- **HTTP & abuse defenses:** `Strict-Transport-Security`, `Content-Security-Policy-Report-Only`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, multi-origin allowlisted CORS, bounded request bodies, `Idempotency-Key` conflict protection (`409`), rate limiting on **40/40** API routes, and magic-byte blocking for disguised PE/ELF/Mach-O uploads and unsafe SVGs.
- **Untrusted input isolation:** Client briefs, attachments, and web research snippets are wrapped in XML data boundaries and screened for prompt-injection risk.

---

## 4. Responsible AI Design & Honest Limitations

- **Human oversight mandatory:** Every extracted field, DoD item, draft client message, pushback script, and Option A/B suggestion remains editable. BriefReady **never** auto-emails clients, auto-saves `/` drafts silently, or invents contract prices/deadlines.
- **No anthropomorphic persona:** Neutral tool interface with zero chatbot avatar claiming human authority.
- **Substring verification ≠ semantic certainty:** Quote matching proves the quoted words appear verbatim in the source; the Decisions API entailment auditor lowers overreach risk, yet human review remains required before quoting or signing.
- **Not legal advice:** Draft boundary clauses and `Not Included` exclusions are editable scoping aids with `[To be confirmed]` placeholders — not legal counsel.
- **Remaining operational risk:** Previously chat-shared Gemini/OpenRouter keys must be rotated before public sharing; cloud DBs (`Cluster0` paused, Supabase SQL bundle pending) remain inactive until configured.
