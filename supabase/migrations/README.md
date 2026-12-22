# Supabase PostgreSQL Migrations Runbook

## Recommended 1-Click Setup (Fresh or Partially Migrated DB)

Paste and run [`ALL_001_to_008_bundle.sql`](ALL_001_to_008_bundle.sql) **once** in **Supabase Dashboard → SQL Editor**. It is idempotent (`create ... if not exists`, `drop policy if exists`, wrapped `workspace_role` enum) and explicitly revokes public/anon/authenticated privileges on the 3 private CMS key-pool tables.

## Individual Ordered Migrations (`001`–`008`)

1. `001_core.sql` — `profiles`, `workspaces`, `workspace_members`, `workspace_invites`, `audit_events`, `private.outbox_events`, RLS & helpers.
2. `002_transfer_ownership.sql` — Invite lifecycle hardening, `transfer_workspace_ownership` & `accept_workspace_invites_for_user` RPCs.
3. `003_firebase_auth_bridge.sql` — Decouples `profiles` from `auth.users` FK and adds `firebase_uid` + `upsert_profile_for_firebase` RPC.
4. `004_decision_workflow.sql` — Decision Gate, approvals, user-added requirements, prompt generations/versions/validations, audit events.
5. `005_universal_v21.sql` — `project_assets` and `universal_analyses` with member-scoped RLS.
6. `006_api_key_cms.sql` — Private AES-256-GCM encrypted `api_key_pool_entries`, `api_key_pool_policies`, `api_key_rotation_events` (service-role only).
7. `007_decision_signals_and_integrity.sql` — Zero-raw-text `decision_evaluations`, durable `idempotency_keys`, additive rubric/entailment columns.
8. `008_key_pool_3_5_and_dedup.sql` — HMAC `key_dedup_hash` unique index + `3` Decision / `5` LLM `target_slots` defaults.

## Companion MongoDB Setup

Once Atlas `Cluster0` is resumed and `MONGODB_URI` is set (never commit it):

```bash
npx tsx scripts/mongo/indexes.ts
```

Creates/validates all **19** collections matching `src/` (`briefs`, `baseline_snapshots`, `change_orders`, `decision_gate_events`, `requirement_decisions`, `requirement_approvals`, `user_added_requirements`, `prompt_generations`, `prompt_versions`, `prompt_validation_results`, `decision_audit_events`, `project_assets`, `universal_analyses`, `decision_evaluations`, `decision_workflow_meta`, `idempotency_records`, `api_key_pool_entries`, `api_key_pool_policies`, `api_key_rotation_events`).
