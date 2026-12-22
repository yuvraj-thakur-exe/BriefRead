# User Testing & Structured Feedback Log

**Covers:** Round 2 Requirement #6 (*"Evidence of user testing or structured feedback where reasonably available"*) and Round 3 *Usability and real-world fit* (**20 pts**).

> **Integrity Notice (Rule #17):** No external user sessions have been recorded yet in this repository. **Do NOT invent tester names, scores, or quotes.** Replace the blank template rows below only with real observations collected from actual sessions.

---

## Test Protocol (5 Minutes per Tester)

1. Open [https://briefready-unitycodes.web.app](https://briefready-unitycodes.web.app) (desktop or mobile).
2. Paste this synthetic request (or a realistic fake request of their own):  
   `Build a modern website quickly for my bakery with online orders.`
3. Click **Analyze Request**, review **Confirmed**, **Unclear**, **Missing (`To be confirmed`)**, **Definition of Done**, and **Client Questions**.
4. Edit **one** extracted field and copy the prioritized client questions.
5. Record answers to:
   - **Q1 (Clarity 1–5):** How clear is the separation between facts, vague wording, and missing items?
   - **Q2 (Trust 1–5):** Did highlighted source quotes increase your trust in the brief?
   - **Q3 (Time & Editing 1–5):** Was editing an item and copying client questions effortless?
   - **Q4 (Confusion / Fix):** What was confusing, slow, or missing?

---

## Session Log (Populate With Real Sessions Only)

| Tester ID | Role (e.g., Freelance Dev / Student) | Device | Q1 Clarity | Q2 Trust | Q3 Editing | Task Completed? | Real Observation / Confusion | Action Taken |
|---|---|---|---:|---:|---:|---|---|---|
| `T01` | _Pending_ | _Desktop / Mobile_ | _/5_ | _/5_ | _/5_ | _Y/N_ | _Leave blank until tested_ | _TBD_ |
| `T02` | _Pending_ | _Desktop / Mobile_ | _/5_ | _/5_ | _/5_ | _Y/N_ | _Leave blank until tested_ | _TBD_ |
| `T03` | _Pending_ | _Desktop / Mobile_ | _/5_ | _/5_ | _/5_ | _Y/N_ | _Leave blank until tested_ | _TBD_ |
| `T04` | _Pending_ | _Desktop / Mobile_ | _/5_ | _/5_ | _/5_ | _Y/N_ | _Leave blank until tested_ | _TBD_ |
| `T05` | _Pending_ | _Desktop / Mobile_ | _/5_ | _/5_ | _/5_ | _Y/N_ | _Leave blank until tested_ | _TBD_ |

---

## Automated Pre-Checks Completed (Not a Substitute for Human Testing)

- Live headless Chrome E2E (`npm run test:e2e`): verified `/`, `/cms`, `/freelancer` render with `0` console errors, `0` exceptions, `0` horizontal overflow at `1440×900` and `390×844`, and `0` emojis.
- Live `POST https://briefread-api.vercel.app/api/extract` on `"Build a modern website quickly"`: `HTTP 200`, `confirmed: 1` (`allVerified: true`), `unclear: 2`, `missing: 5`, `dod: 1`, `questions: 5`, `exclusions: 5`, `boundary_clauses: 5`.
