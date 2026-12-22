-- BriefReady V2.1: Persistent Project Assets & Universal LLM Analysis Records (005_universal_v21.sql)
-- Run after 001_core.sql, 002_transfer_ownership.sql, 003_firebase_auth_bridge.sql, and 004_decision_workflow.sql.

create table if not exists public.project_assets (
  id text primary key,
  workspace_id uuid references public.workspaces(id) on delete cascade,
  project_id text not null,
  owner_id uuid references public.profiles(id) on delete set null,
  original_filename text not null,
  object_key text not null unique,
  storage_provider text not null check (storage_provider in ('r2', 's3', 'firebase')),
  content_type text not null,
  file_size bigint not null check (file_size >= 0),
  checksum_sha256 text,
  asset_category text not null default 'reference',
  workstream_id text,
  deliverable_id text,
  description text not null default '',
  version integer not null default 1 check (version >= 1),
  origin text not null default 'client_provided' check (origin in ('client_provided', 'freelancer_created')),
  upload_status text not null default 'pending' check (upload_status in ('pending', 'uploaded', 'failed', 'deleted')),
  analysis_status text not null default 'uploaded' check (
    analysis_status in ('uploaded', 'pending_analysis', 'analyzing', 'analyzed', 'failed', 'skipped')
  ),
  analysis_error text,
  intent_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists project_assets_project_idx
  on public.project_assets (project_id, created_at desc)
  where deleted_at is null;

create index if not exists project_assets_workspace_idx
  on public.project_assets (workspace_id, project_id)
  where deleted_at is null;

create index if not exists project_assets_checksum_idx
  on public.project_assets (project_id, checksum_sha256)
  where checksum_sha256 is not null and deleted_at is null;

create table if not exists public.universal_analyses (
  id text primary key,
  workspace_id uuid references public.workspaces(id) on delete cascade,
  project_id text not null,
  owner_id uuid references public.profiles(id) on delete set null,
  source_revision integer not null default 1 check (source_revision >= 1),
  analysis_revision integer not null default 1 check (analysis_revision >= 1),
  source_sha256 text not null check (length(source_sha256) = 64),
  analysis_mode text not null check (analysis_mode in ('llm', 'heuristic_fallback')),
  provider text not null,
  model text not null,
  prompt_version text not null,
  status text not null check (status in ('completed', 'heuristic_fallback', 'failed')),
  fallback_reason text,
  validation_errors jsonb not null default '[]',
  result jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists universal_analyses_project_rev_uniq
  on public.universal_analyses (project_id, analysis_revision);

create index if not exists universal_analyses_source_sha_idx
  on public.universal_analyses (project_id, source_sha256, status);

alter table public.project_assets enable row level security;
alter table public.universal_analyses enable row level security;

revoke all on table public.project_assets from anon;
revoke all on table public.universal_analyses from anon;

create policy project_assets_member_select on public.project_assets
  for select to authenticated
  using (
    deleted_at is null
    and exists (
      select 1 from public.workspace_members m
      where m.workspace_id = project_assets.workspace_id
        and m.user_id = auth.uid()
    )
  );

create policy universal_analyses_member_select on public.universal_analyses
  for select to authenticated
  using (
    exists (
      select 1 from public.workspace_members m
      where m.workspace_id = universal_analyses.workspace_id
        and m.user_id = auth.uid()
    )
  );
