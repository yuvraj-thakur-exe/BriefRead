-- BriefReady Phase 7: Decisions API Rubric Signals, Zero-Raw-Text Evaluations & Durable Idempotency (007_decision_signals_and_integrity.sql)
-- Run after 001_core.sql .. 006_api_key_cms.sql.
-- Strictly additive & backward-compatible. Never stores raw client request text.

create table if not exists public.decision_evaluations (
  id text primary key,
  workspace_id uuid references public.workspaces(id) on delete cascade,
  brief_id text,
  actor_user_id uuid references public.profiles(id) on delete set null,
  stage text not null check (
    stage in (
      'intake_gate',
      'extraction_verify',
      'claim_entailment_audit',
      'change_order_gate',
      'prompt_boundary_audit',
      'universal_analysis_gate',
      'baseline_lock'
    )
  ),
  model text not null,
  prompt_version text not null default '2.0.0',
  input_sha256 text not null check (length(input_sha256) = 64),
  verdict text not null check (verdict in ('allow', 'clarify', 'block', 'quarantine')),
  reason_codes jsonb not null default '[]',
  noul_signals jsonb not null default '{}',
  choice_signals jsonb not null default '{}',
  rubric_scores jsonb not null default '{}',
  prompt_feedback jsonb,
  thresholds_applied jsonb not null default '{}',
  token_usage jsonb not null default '{}',
  latency_ms integer not null default 0 check (latency_ms >= 0),
  created_at timestamptz not null default now()
);

create index if not exists decision_evaluations_workspace_created_idx
  on public.decision_evaluations (workspace_id, created_at desc);

create index if not exists decision_evaluations_brief_idx
  on public.decision_evaluations (brief_id, created_at desc);

create index if not exists decision_evaluations_input_sha_idx
  on public.decision_evaluations (input_sha256);

-- Durable cross-instance idempotency store (service-role access ONLY).
create table if not exists public.idempotency_keys (
  scope text not null,
  idempotency_key text not null,
  request_sha256 text not null check (length(request_sha256) = 64),
  status_code integer not null,
  response_body jsonb not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  primary key (scope, idempotency_key)
);

create index if not exists idempotency_keys_expires_idx
  on public.idempotency_keys (expires_at);

-- Additive rubric & confidence metadata on requirement_decisions (optional/nullable)
alter table public.requirement_decisions
  add column if not exists decision_confidence numeric check (decision_confidence is null or (decision_confidence >= 0 and decision_confidence <= 1)),
  add column if not exists rubric_score numeric,
  add column if not exists is_bimodal boolean not null default false;

-- Additive Decisions API signals & entailment summary on universal_analyses
alter table public.universal_analyses
  add column if not exists decision_signals jsonb,
  add column if not exists entailment_summary jsonb;

-- Row-Level Security
alter table public.decision_evaluations enable row level security;
alter table public.idempotency_keys enable row level security;

revoke all on table public.decision_evaluations from anon;
revoke all on table public.idempotency_keys from public, anon, authenticated;
grant all on table public.idempotency_keys to service_role;

drop policy if exists decision_evaluations_member_select on public.decision_evaluations;
create policy decision_evaluations_member_select on public.decision_evaluations
  for select to authenticated
  using (
    workspace_id is not null
    and exists (
      select 1 from public.workspace_members m
      where m.workspace_id = decision_evaluations.workspace_id
        and m.user_id = auth.uid()
    )
  );
