# Contributing to BriefReady

Thank you for contributing to **BriefReady** (Team We Code Coders — Unity Code).

## 1. Local Setup

```bash
git clone https://github.com/yuvraj-thakur-exe/BriefRead.git
cd BriefRead
npm install
cp .env.example .env.local
# Add at least GEMINI_API_KEY in .env.local (never commit secrets)
npm run dev
```

## 2. Read First

Before making architectural or domain changes, review:
1. [AGENTS.md](AGENTS.md)
2. [PROJECT_MEMORY.md](memory/obsidian-vault/00-dashboard/PROJECT_MEMORY.md)
3. [CURRENT_STATE.md](memory/obsidian-vault/00-dashboard/CURRENT_STATE.md)
4. [DECISION_LOG.md](memory/obsidian-vault/01-decisions/DECISION_LOG.md)

## 3. Non-Negotiable Product Rules

- **Zero assumptions:** Unstated facts stay `To be confirmed` or `[OPEN DECISION — ASK BEFORE CODING]`.
- **Evidence traceability:** Confirmed requirements require deterministic verbatim quote validation.
- **No client API keys:** All AI, database, and storage secrets stay strictly server-side.
- **Human control:** Never auto-send client messages, emails, or external publications.

## 4. Verification Gate Before Pushing

Run the full check suite locally (CI runs the same checks on every push/PR):

```bash
npm run check           # security:scan + lint + typecheck + test
npm run build           # Next.js production server build
npm run build:firebase  # Static Firebase Spark export
```

## 5. Branch & Commit Style

- Work on focused branches (`feat/...`, `fix/...`, `docs/...`, `refactor/...`).
- Write clear imperative commit messages describing *what* changed and *why* (never `v1`, `v2`, `final-fix`).
- Update `memory/obsidian-vault/00-dashboard/CURRENT_STATE.md`, `01-decisions/DECISION_LOG.md`, and `03-quality/TEST_AND_RISK_LOG.md` at meaningful milestones.
