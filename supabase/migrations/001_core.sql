-- BriefReady core Supabase PostgreSQL schema (001_core.sql)
-- Hybrid architecture: Supabase handles auth, profiles, workspaces, RBAC, invites, audit log, and outbox.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Schemas & Role Enum
-- ---------------------------------------------------------------------------

create schema if not exists private;

revoke all on schema private from public;
revoke all on schema private from anon;
grant usage on schema private to authenticated, service_role;

create type public.workspace_role as enum ('owner', 'admin', 'editor', 'viewer');

-- ---------------------------------------------------------------------------
-- Public Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  status text not null default 'active' check (status in ('active', 'deleting')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid references public.profiles(id) on delete set null,
  personal_owner_id uuid unique references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.workspace_role not null default 'viewer',
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create table public.workspace_invites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  email text not null,
  role public.workspace_role not null default 'editor' check (role in ('admin', 'editor', 'viewer')),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked')),
  invited_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days')
);

create unique index workspace_invites_pending_unique_idx
  on public.workspace_invites (workspace_id, lower(email))
  where status = 'pending';

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces(id) on delete set null,
  actor_user_id uuid references public.profiles(id) on delete set null,
  event_type text not null,
  target_type text,
  target_id text,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Private Operational Table (never exposed to anon or authenticated)
-- ---------------------------------------------------------------------------

create table private.outbox_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  aggregate_user_id uuid not null,
  payload jsonb not null default '{}',
  status text not null default 'pending' check (status in ('pending', 'processing', 'completed', 'failed')),
  attempts integer not null default 0,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);

revoke all on table private.outbox_events from public, anon, authenticated;
grant all on table private.outbox_events to service_role;

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

create index workspace_members_user_id_idx
  on public.workspace_members (user_id);

create index workspace_invites_email_status_idx
  on public.workspace_invites (lower(email), status);

create index audit_events_workspace_created_at_idx
  on public.audit_events (workspace_id, created_at desc);

create index outbox_events_status_created_at_idx
  on private.outbox_events (status, created_at);

-- ---------------------------------------------------------------------------
-- Trigger: Provision profile on auth.users insert
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'display_name', new.raw_user_meta_data ->> 'full_name', '')), ''),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'avatar_url', '')), '')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.handle_new_user() to service_role;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Private Authorization Helper Functions
-- ---------------------------------------------------------------------------

create or replace function private.is_workspace_member(p_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = p_workspace_id
      and wm.user_id = (select auth.uid())
  );
$$;

create or replace function private.has_workspace_role(
  p_workspace_id uuid,
  p_roles public.workspace_role[]
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = p_workspace_id
      and wm.user_id = (select auth.uid())
      and wm.role = any(p_roles)
  );
$$;

revoke all on function private.is_workspace_member(uuid) from public, anon;
grant execute on function private.is_workspace_member(uuid) to authenticated, service_role;

revoke all on function private.has_workspace_role(uuid, public.workspace_role[]) from public, anon;
grant execute on function private.has_workspace_role(uuid, public.workspace_role[]) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Strict Table Privileges (Revoke defaults, then grant minimal access)
-- ---------------------------------------------------------------------------

revoke all on table public.profiles from public, anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (display_name, avatar_url) on table public.profiles to authenticated;
grant all on table public.profiles to service_role;

revoke all on table public.workspaces from public, anon, authenticated;
grant select, update, delete on table public.workspaces to authenticated;
grant all on table public.workspaces to service_role;

revoke all on table public.workspace_members from public, anon, authenticated;
grant select, insert, update, delete on table public.workspace_members to authenticated;
grant all on table public.workspace_members to service_role;

revoke all on table public.workspace_invites from public, anon, authenticated;
grant select, insert, update on table public.workspace_invites to authenticated;
grant all on table public.workspace_invites to service_role;

revoke all on table public.audit_events from public, anon, authenticated;
grant select on table public.audit_events to authenticated;
grant all on table public.audit_events to service_role;

-- ---------------------------------------------------------------------------
-- Row Level Security Policies
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.workspace_invites enable row level security;
alter table public.audit_events enable row level security;

-- profiles: authenticated can SELECT own row and UPDATE only (display_name, avatar_url)
create policy profiles_select_own
  on public.profiles
  for select
  to authenticated
  using (id = (select auth.uid()));

create policy profiles_update_own
  on public.profiles
  for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- workspaces: members can SELECT; owners/admins can UPDATE; only owner can DELETE
create policy workspaces_select_member
  on public.workspaces
  for select
  to authenticated
  using (private.is_workspace_member(id));

create policy workspaces_update_owner_admin
  on public.workspaces
  for update
  to authenticated
  using (private.has_workspace_role(id, array['owner', 'admin']::public.workspace_role[]))
  with check (private.has_workspace_role(id, array['owner', 'admin']::public.workspace_role[]));

create policy workspaces_delete_owner
  on public.workspaces
  for delete
  to authenticated
  using (private.has_workspace_role(id, array['owner']::public.workspace_role[]));

-- workspace_members: members can SELECT; owners/admins can INSERT/UPDATE/DELETE
-- Admins cannot promote anyone to 'owner' or modify/delete 'owner' rows.
create policy workspace_members_select_member
  on public.workspace_members
  for select
  to authenticated
  using (private.is_workspace_member(workspace_id));

create policy workspace_members_insert_owner_admin
  on public.workspace_members
  for insert
  to authenticated
  with check (
    private.has_workspace_role(workspace_id, array['owner']::public.workspace_role[])
    or (
      private.has_workspace_role(workspace_id, array['admin']::public.workspace_role[])
      and role <> 'owner'::public.workspace_role
    )
  );

create policy workspace_members_update_owner_admin
  on public.workspace_members
  for update
  to authenticated
  using (
    private.has_workspace_role(workspace_id, array['owner']::public.workspace_role[])
    or (
      private.has_workspace_role(workspace_id, array['admin']::public.workspace_role[])
      and role <> 'owner'::public.workspace_role
    )
  )
  with check (
    private.has_workspace_role(workspace_id, array['owner']::public.workspace_role[])
    or (
      private.has_workspace_role(workspace_id, array['admin']::public.workspace_role[])
      and role <> 'owner'::public.workspace_role
    )
  );

create policy workspace_members_delete_owner_admin
  on public.workspace_members
  for delete
  to authenticated
  using (
    private.has_workspace_role(workspace_id, array['owner']::public.workspace_role[])
    or (
      private.has_workspace_role(workspace_id, array['admin']::public.workspace_role[])
      and role <> 'owner'::public.workspace_role
    )
  );

-- workspace_invites: owners/admins can SELECT/INSERT/UPDATE;
-- invited authenticated user can view their pending invite matching JWT email.
create policy workspace_invites_select_owner_admin_or_invitee
  on public.workspace_invites
  for select
  to authenticated
  using (
    private.has_workspace_role(workspace_id, array['owner', 'admin']::public.workspace_role[])
    or (
      status = 'pending'
      and lower(email) = (select lower(auth.jwt() ->> 'email'))
    )
  );

create policy workspace_invites_insert_owner_admin
  on public.workspace_invites
  for insert
  to authenticated
  with check (
    private.has_workspace_role(workspace_id, array['owner', 'admin']::public.workspace_role[])
  );

create policy workspace_invites_update_owner_admin
  on public.workspace_invites
  for update
  to authenticated
  using (
    private.has_workspace_role(workspace_id, array['owner', 'admin']::public.workspace_role[])
  )
  with check (
    private.has_workspace_role(workspace_id, array['owner', 'admin']::public.workspace_role[])
  );

-- audit_events: owners/admins can SELECT; writes are restricted to service_role
create policy audit_events_select_owner_admin
  on public.audit_events
  for select
  to authenticated
  using (
    workspace_id is not null
    and private.has_workspace_role(workspace_id, array['owner', 'admin']::public.workspace_role[])
  );
