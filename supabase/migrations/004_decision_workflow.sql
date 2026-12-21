-- BriefReady Phase 6: Decision Gate & LLM Prompt Generator tables (004_decision_workflow.sql)
-- Run after 001_core.sql, 002_transfer_ownership.sql, and 003_firebase_auth_bridge.sql.

create table if not exists public.requirement_decisions (
  id text primary key,
  workspace_id uuid references public.workspaces(id) on delete cascade,
  brief_id text not null,
  related_requirement_id text not null,
  kind text not null check (kind in ('conflict', 'missing_decision', 'unclear_requirement')),
  title text not null,
  question text not null,
  original_source_evidence jsonb not null default '[]',
  source_sha256 text not null check (length(source_sha256) = 64),
  why_clarification_needed text,
  available_options jsonb not null default '[]',
  ai_suggestion text,
  selected_option_id text,
  custom_answer text not null default '',
  priority text not null check (priority in ('high', 'medium', 'low')),
  status text not null default 'pending' check (
    status in ('pending', 'answered', 'approved', 'rejected', 'deferred', 'needs_clarification')
  ),
  decision_timestamp timestamptz,
  decision_source text not null default 'unanswered' check (decision_source in ('unanswered', 'human')),
  history jsonb not null default '[]',
  updated_at timestamptz not null default now()
);

create index if not exists requirement_decisions_brief_idx
  on public.requirement_decisions (brief_id, status);
create index if not exists requirement_decisions_workspace_idx
  on public.requirement_decisions (workspace_id, brief_id);

create table if not exists public.requirement_approvals (
  id text primary key,
  workspace_id uuid references public.workspaces(id) on delete cascade,
  brief_id text not null,
  requirement_id text not null,
  origin text not null check (origin in ('extracted', 'user_added')),
  category text not null,
  description text not null,
  original_description text,
  source_quote text,
  evidence_verified boolean not null default false,
  human_edited boolean not null default false,
  priority text not null check (priority in ('high', 'medium', 'low')),
  status text not null default 'unresolved' check (
    status in ('approved', 'unresolved', 'rejected', 'deferred')
  ),
  related_decision_ids jsonb not null default '[]',
  acceptance_criteria jsonb not null default '[]',
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create unique index if not exists requirement_approvals_brief_req_uniq
  on public.requirement_approvals (brief_id, requirement_id);

create table if not exists public.user_added_requirements (
  id text primary key,
  workspace_id uuid references public.workspaces(id) on delete cascade,
  brief_id text not null,
  category text not null,
  description text not null,
  priority text not null check (priority in ('high', 'medium', 'low')),
  acceptance_criteria jsonb not null default '[]',
  origin text not null default 'user_added' check (origin = 'user_added'),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists user_added_requirements_brief_idx
  on public.user_added_requirements (brief_id, created_at desc);

create table if not exists public.prompt_generations (
  id text primary key,
  workspace_id uuid references public.workspaces(id) on delete cascade,
  brief_id text not null,
  mode text not null check (
    mode in (
      'complete_development',
      'technical_architecture',
      'ui_ux_design',
      'mvp_development',
      'full_scale_production'
    )
  ),
  provider text not null,
  model text not null,
  input_revision integer not null check (input_revision >= 1),
  decision_revision integer not null check (decision_revision >= 1),
  status text not null check (status in ('completed', 'failed')),
  error_message text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists prompt_generations_brief_idx
  on public.prompt_generations (brief_id, created_at desc);

create table if not exists public.prompt_versions (
  id text primary key,
  workspace_id uuid references public.workspaces(id) on delete cascade,
  brief_id text not null,
  generation_id text not null references public.prompt_generations(id) on delete cascade,
  version_number integer not null check (version_number >= 1),
  mode text not null,
  additional_instructions text not null default '',
  provider text not null,
  model text not null,
  input_revision integer not null check (input_revision >= 1),
  decision_revision integer not null check (decision_revision >= 1),
  source_sha256 text not null check (length(source_sha256) = 64),
  is_outdated boolean not null default false,
  outdated_reason text,
  sections jsonb not null default '[]',
  full_markdown text not null,
  edited_by_human boolean not null default false,
  generation_timestamp timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists prompt_versions_brief_version_uniq
  on public.prompt_versions (brief_id, version_number);

create table if not exists public.prompt_validation_results (
  id text primary key,
  workspace_id uuid references public.workspaces(id) on delete cascade,
  brief_id text not null,
  prompt_version_id text not null references public.prompt_versions(id) on delete cascade,
  status text not null check (status in ('passed', 'warning', 'failed')),
  score_pct integer not null check (score_pct >= 0 and score_pct <= 100),
  checks jsonb not null default '[]',
  regenerated_once boolean not null default false,
  validated_at timestamptz not null default now()
);

create unique index if not exists prompt_validation_results_version_uniq
  on public.prompt_validation_results (prompt_version_id);

create table if not exists public.decision_audit_events (
  id text primary key,
  workspace_id uuid references public.workspaces(id) on delete cascade,
  brief_id text not null,
  actor_type text not null check (actor_type in ('human', 'system')),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_name text,
  event_type text not null,
  target_type text not null,
  target_id text not null,
  previous_value text,
  next_value text,
  source_sha256 text,
  created_at timestamptz not null default now()
);

create index if not exists decision_audit_events_brief_idx
  on public.decision_audit_events (brief_id, created_at desc);

-- Row-Level Security (workspace members only)
alter table public.requirement_decisions enable row level security;
alter table public.requirement_approvals enable row level security;
alter table public.user_added_requirements enable row level security;
alter table public.prompt_generations enable row level security;
alter table public.prompt_versions enable row level security;
alter table public.prompt_validation_results enable row level security;
alter table public.decision_audit_events enable row level security;

revoke all on table public.requirement_decisions from anon;
revoke all on table public.requirement_approvals from anon;
revoke all on table public.user_added_requirements from anon;
revoke all on table public.prompt_generations from anon;
revoke all on table public.prompt_versions from anon;
revoke all on table public.prompt_validation_results from anon;
revoke all on table public.decision_audit_events from anon;

create policy requirement_decisions_member_select on public.requirement_decisions
  for select to authenticated
  using (exists (select 1 from public.workspace_members m where m.workspace_id = requirement_decisions.workspace_id and m.user_id = auth.uid()));

create policy requirement_approvals_member_select on public.requirement_approvals
  for select to authenticated
  using (exists (select 1 from public.workspace_members m where m.workspace_id = requirement_approvals.workspace_id and m.user_id = auth.uid()));

create policy user_added_requirements_member_select on public.user_added_requirements
  for select to authenticated
  using (exists (select 1 from public.workspace_members m where m.workspace_id = user_added_requirements.workspace_id and m.user_id = auth.uid()));

create policy prompt_generations_member_select on public.prompt_generations
  for select to authenticated
  using (exists (select 1 from public.workspace_members m where m.workspace_id = prompt_generations.workspace_id and m.user_id = auth.uid()));

create policy prompt_versions_member_select on public.prompt_versions
  for select to authenticated
  using (exists (select 1 from public.workspace_members m where m.workspace_id = prompt_versions.workspace_id and m.user_id = auth.uid()));

create policy prompt_validation_results_member_select on public.prompt_validation_results
  for select to authenticated
  using (exists (select 1 from public.workspace_members m where m.workspace_id = prompt_validation_results.workspace_id and m.user_id = auth.uid()));

create policy decision_audit_events_member_select on public.decision_audit_events
  for select to authenticated
  using (exists (select 1 from public.workspace_members m where m.workspace_id = decision_audit_events.workspace_id and m.user_id = auth.uid()));
