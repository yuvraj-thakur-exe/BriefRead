# BriefReady - Stable Project Memory

## Competition & Team

- **Competition:** Unity Code (Round 1 Project Proposal)
- **Category:** Productivity & Workflow Tool
- **Team:** We Code Coders (4 members)
  - Yuvraj Thakur — Backend and API developer
  - Tanvi Neelam — Frontend developer
  - Tushar Pawar — AI and validation engineer
  - Devesh Dhamale — Templates, QA and documentation

## Product

BriefReady converts unstructured client project requests into structured, evidence-linked, editable briefs before a freelancer quotes or starts work.

## Core principles

- Zero assumption: missing details are `To be confirmed`.
- Confirmed claims require exact source quote validation.
- Quote substring validation proves a quote exists, not complete semantic correctness.
- DoD must derive only from verified confirmed requirements.
- Human reviews and edits every output; no outbound client messaging.
- Core brief workflow must work without optional Studio.
- No AI assistant persona / avatar.

## Stack baseline

Next.js App Router, strict TypeScript, Tailwind, Zod, Zustand. No database for initial MVP unless repo/competition requires it. Local-first Ollama / Qwen for development and optional inference; hosted providers only when explicitly enabled and disclosed.

## MVP

Pasted request -> local pre-check -> structured extraction -> quote verification -> human review -> DoD -> prioritized questions -> Markdown / print export.

## Later

Change-Order mode after locked baseline. Three static template shells / JSON hydration in Phase 3. Monaco / VFS / annotate / auto-fix are stretch only.

## Never do

Do not invent deadlines, budgets, prices, pages, integrations, assets, revisions, testimonials, or features. Do not expose keys, log raw client text, silently use cloud fallback, or send messages to clients automatically.
