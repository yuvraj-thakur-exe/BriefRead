-- 009_freelance_ops_suite.sql
-- BriefReady Freelance Ops Suite: Clients, Projects (4-stage pipeline), Kanban Tasks, Time Tracker, Documents, Recordings

create table if not exists public.ops_clients (
  id uuid primary key default gen_random_uuid(),
  workspace_id text not null,
  owner_user_id text not null,
  name text not null,
  email text,
  company text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ops_clients_workspace on public.ops_clients (workspace_id, created_at desc);

create table if not exists public.ops_projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id text not null,
  owner_user_id text not null,
  client_id uuid references public.ops_clients(id) on delete set null,
  name text not null,
  stage text not null default 'negotiation' check (stage in ('negotiation', 'planning', 'working', 'closure')),
  estimated_budget numeric(12,2),
  hourly_rate numeric(10,2),
  currency text not null default 'USD',
  start_date date,
  due_date date,
  brief_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ops_projects_workspace on public.ops_projects (workspace_id, stage, created_at desc);

create table if not exists public.ops_tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id text not null,
  owner_user_id text not null,
  project_id uuid references public.ops_projects(id) on delete set null,
  title text not null,
  description text,
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'in_review', 'done', 'backlog')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  due_date date,
  source_requirement_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ops_tasks_workspace on public.ops_tasks (workspace_id, status, priority);

create table if not exists public.ops_time_entries (
  id uuid primary key default gen_random_uuid(),
  workspace_id text not null,
  owner_user_id text not null,
  project_id uuid references public.ops_projects(id) on delete set null,
  task_id uuid references public.ops_tasks(id) on delete set null,
  description text,
  started_at timestamptz not null,
  ended_at timestamptz,
  duration_seconds integer not null default 0,
  billable boolean not null default true,
  is_running boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_ops_time_workspace on public.ops_time_entries (workspace_id, started_at desc);
create unique index if not exists idx_ops_time_single_running on public.ops_time_entries (workspace_id, owner_user_id) where is_running = true;

create table if not exists public.ops_documents (
  id uuid primary key default gen_random_uuid(),
  workspace_id text not null,
  owner_user_id text not null,
  project_id uuid references public.ops_projects(id) on delete set null,
  client_id uuid references public.ops_clients(id) on delete set null,
  doc_type text not null check (doc_type in ('proposal', 'agreement', 'invoice', 'deliverables', 'brief')),
  title text not null,
  status text not null default 'draft' check (status in ('draft', 'sent', 'approved', 'paid')),
  amount numeric(12,2),
  currency text not null default 'USD',
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ops_documents_workspace on public.ops_documents (workspace_id, doc_type, created_at desc);

create table if not exists public.ops_recordings (
  id uuid primary key default gen_random_uuid(),
  workspace_id text not null,
  owner_user_id text not null,
  project_id uuid references public.ops_projects(id) on delete set null,
  client_id uuid references public.ops_clients(id) on delete set null,
  title text not null,
  media_type text not null default 'video' check (media_type in ('video', 'audio', 'screen')),
  duration_seconds integer not null default 0,
  transcript text not null default '',
  summary text not null default '',
  action_items jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_ops_recordings_workspace on public.ops_recordings (workspace_id, created_at desc);
