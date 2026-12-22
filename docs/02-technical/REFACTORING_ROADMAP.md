# Senior Refactoring & Cloud Activation Roadmap

Honest engineering backlog captured during the repository audit (keep each step small, test-backed, and independently verifiable).

## 1. Safe Module Decomposition (High-Leverage Maintainability)

Several modules grew large as Phase 5, Phase 6, and V2.1 landed. Decompose them incrementally *without* changing public API contracts or behavior:

| File | Approx. Lines | Recommended Split |
|---|---|---|
| `src/services/persistence.service.ts` | ~2,820 | `briefs.repo.ts`, `workspaces.repo.ts`, `change-orders.repo.ts`, `memory.repo.ts` behind one barrel export |
| `src/components/Workspace.tsx` | ~1,878 | `WorkspaceSidebar.tsx`, `WorkspaceHeader.tsx`, `EvidencePane.tsx`, `SettingsModal.tsx` |
| `src/components/AnalyzingStudioView.tsx` | ~1,566 | `StudioToolbar.tsx`, `StudioChatPanel.tsx`, `StudioTipsCarousel.tsx`, `StudioAnalyticsTab.tsx`, `StudioCodeTab.tsx` |
| `src/store/auth-store.ts` | ~1,418 | Separate auth session slice from workspace/team actions and brief persistence slice |
| `src/components/decision-gate/DecisionGateClient.tsx` | ~1,125 | Extract `DecisionCard.tsx`, `RequirementsApprovalTab.tsx`, and `DecisionHistoryTab.tsx` |
| `src/components/universal/UniversalWorkspace.tsx` | ~1,009 | Extract `AssetsTab.tsx`, `ChangeOrderTab.tsx`, `MessagesTab.tsx`, `DeliverablesTab.tsx` |
| `src/lib/domain/universal-engine.ts` | ~1,000 | Split into `classify-workstreams.ts`, `extract-deliverables.ts`, `universal-change-order.ts`, `universal-prompt-spec.ts` |

## 2. Live Cloud Activation Checklist (Blocked Only on Provisioning/Keys)

1. **Rotate API Keys First:** Revoke & regenerate `GEMINI_API_KEY` and `OPENROUTER_API_KEY`; add new values to `.env.local` and Vercel (`Production` **and** `Preview`).
2. **Supabase (`yuvrajthakur-1's Org`):** Create a dedicated `briefready` project (keep existing `edu` project untouched), run SQL migrations in order:
   - `supabase/migrations/001_core.sql`
   - `supabase/migrations/002_transfer_ownership.sql`
   - `supabase/migrations/003_firebase_auth_bridge.sql`
   - `supabase/migrations/004_decision_workflow.sql`
   - `supabase/migrations/005_universal_v21.sql`
3. **MongoDB Atlas (`Project 0` / `Cluster0`):** Resume cluster, configure `MONGODB_URI` in `.env.local` and Vercel UI, then run `npx tsx scripts/mongo/indexes.ts`.
4. **Object Storage (Pick One):** Configure `STORAGE_PROVIDER` + credentials for Cloudflare R2 (`R2_*`), Amazon S3 (`S3_*`), or Firebase Storage (`FIREBASE_STORAGE_BUCKET`).
5. **Distributed Rate Limiter (Optional):** Provision Upstash Redis and set `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`.
6. **End-to-End Live QA:** Re-run real signed uploads, DB persistence across hard refreshes, team RBAC invites, and Preview/Production Chrome QA.

## 3. Root Directory Cleanup Note

- `PACK_MANIFEST.json`, `PACK_MANIFEST.txt`, and `MULTI_AGENT_WORKFLOW.md` remain at root to preserve compatibility with existing onboarding links and external automation references. Move into `docs/00-start-here/` only in a dedicated docs PR after updating cross-references.
