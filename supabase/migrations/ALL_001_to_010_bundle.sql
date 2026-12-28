-- BriefReady Combined Idempotent Supabase Migration Bundle (001 through 010)
-- Paste and Run ONCE in Supabase Dashboard -> SQL Editor.

-- BriefReady Combined Idempotent Supabase Migration Bundle (001 through 008)
-- Paste and Run ONCE in Supabase Dashboard -> SQL Editor.
-- Safe on both fresh and partially migrated databases.

-- ===========================================================================
-- 001_core.sql
-- ===========================================================================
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

do $ begin
  create type public.workspace_role as enum ('owner', 'admin', 'editor', 'viewer');
exception when duplicate_object then null;
end $;

-- ---------------------------------------------------------------------------
-- Public Tables
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  status text not null default 'active' check (status in ('active', 'deleting')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid references public.profiles(id) on delete set null,
  personal_owner_id uuid unique references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.workspace_role not null default 'viewer',
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create table if not exists public.workspace_invites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  email text not null,
  role public.workspace_role not null default 'editor' check (role in ('admin', 'editor', 'viewer')),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked')),
  invited_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days')
);

create unique index if not exists workspace_invites_pending_unique_idx
  on public.workspace_invites (workspace_id, lower(email))
  where status = 'pending';

create table if not exists public.audit_events (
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

create table if not exists private.outbox_events (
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

create index if not exists workspace_members_user_id_idx
  on public.workspace_members (user_id);

create index if not exists workspace_invites_email_status_idx
  on public.workspace_invites (lower(email), status);

create index if not exists audit_events_workspace_created_at_idx
  on public.audit_events (workspace_id, created_at desc);

create index if not exists outbox_events_status_created_at_idx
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
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own
  on public.profiles
  for select
  to authenticated
  using (id = (select auth.uid()));

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own
  on public.profiles
  for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- workspaces: members can SELECT; owners/admins can UPDATE; only owner can DELETE
drop policy if exists workspaces_select_member on public.workspaces;
create policy workspaces_select_member
  on public.workspaces
  for select
  to authenticated
  using (private.is_workspace_member(id));

drop policy if exists workspaces_update_owner_admin on public.workspaces;
create policy workspaces_update_owner_admin
  on public.workspaces
  for update
  to authenticated
  using (private.has_workspace_role(id, array['owner', 'admin']::public.workspace_role[]))
  with check (private.has_workspace_role(id, array['owner', 'admin']::public.workspace_role[]));

drop policy if exists workspaces_delete_owner on public.workspaces;
create policy workspaces_delete_owner
  on public.workspaces
  for delete
  to authenticated
  using (private.has_workspace_role(id, array['owner']::public.workspace_role[]));

-- workspace_members: members can SELECT; owners/admins can INSERT/UPDATE/DELETE
-- Admins cannot promote anyone to 'owner' or modify/delete 'owner' rows.
drop policy if exists workspace_members_select_member on public.workspace_members;
create policy workspace_members_select_member
  on public.workspace_members
  for select
  to authenticated
  using (private.is_workspace_member(workspace_id));

drop policy if exists workspace_members_insert_owner_admin on public.workspace_members;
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

drop policy if exists workspace_members_update_owner_admin on public.workspace_members;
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

drop policy if exists workspace_members_delete_owner_admin on public.workspace_members;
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
drop policy if exists workspace_invites_select_owner_admin_or_invitee on public.workspace_invites;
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

drop policy if exists workspace_invites_insert_owner_admin on public.workspace_invites;
create policy workspace_invites_insert_owner_admin
  on public.workspace_invites
  for insert
  to authenticated
  with check (
    private.has_workspace_role(workspace_id, array['owner', 'admin']::public.workspace_role[])
  );

drop policy if exists workspace_invites_update_owner_admin on public.workspace_invites;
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
drop policy if exists audit_events_select_owner_admin on public.audit_events;
create policy audit_events_select_owner_admin
  on public.audit_events
  for select
  to authenticated
  using (
    workspace_id is not null
    and private.has_workspace_role(workspace_id, array['owner', 'admin']::public.workspace_role[])
  );

-- ===========================================================================
-- 002_transfer_ownership.sql
-- ===========================================================================
-- BriefReady Supabase migration (002_transfer_ownership.sql)
-- Adds invite lifecycle columns, ownership transfer RPC, and atomic invite acceptance RPC.

-- ---------------------------------------------------------------------------
-- Alter workspace_invites
-- ---------------------------------------------------------------------------

alter table public.workspace_invites
  drop constraint if exists workspace_invites_status_check;

alter table public.workspace_invites
  add constraint workspace_invites_status_check
  check (status in ('pending', 'accepted', 'revoked', 'expired'));

alter table public.workspace_invites
  add column if not exists revoked_at timestamptz,
  add column if not exists revocation_reason text,
  add column if not exists accepted_by uuid references public.profiles(id) on delete set null,
  add column if not exists accepted_at timestamptz,
  add column if not exists token_hash text;

-- ---------------------------------------------------------------------------
-- RPC: transfer_workspace_ownership
-- ---------------------------------------------------------------------------

create or replace function public.transfer_workspace_ownership(
  p_workspace_id uuid,
  p_caller_id uuid,
  p_new_owner_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller_role public.workspace_role;
  v_new_owner_role public.workspace_role;
  v_new_owner_status text;
  v_member_rec record;
begin
  if p_caller_id = p_new_owner_id then
    raise exception 'Cannot transfer workspace ownership to self'
      using detail = 'INVALID_TRANSFER_SELF',
            hint = 'Provide a different active workspace member as p_new_owner_id.';
  end if;

  -- Lock both membership rows in deterministic order to prevent deadlocks.
  for v_member_rec in
    select wm.user_id, wm.role
    from public.workspace_members wm
    where wm.workspace_id = p_workspace_id
      and wm.user_id in (p_caller_id, p_new_owner_id)
    order by wm.user_id
    for update
  loop
    if v_member_rec.user_id = p_caller_id then
      v_caller_role := v_member_rec.role;
    elsif v_member_rec.user_id = p_new_owner_id then
      v_new_owner_role := v_member_rec.role;
    end if;
  end loop;

  if v_caller_role is null or v_caller_role <> 'owner'::public.workspace_role then
    raise exception 'Caller is not the owner of this workspace'
      using detail = 'CALLER_NOT_OWNER';
  end if;

  if v_new_owner_role is null then
    raise exception 'Target user is not a member of this workspace'
      using detail = 'TARGET_NOT_MEMBER';
  end if;

  select p.status
    into v_new_owner_status
  from public.profiles p
  where p.id = p_new_owner_id;

  if v_new_owner_status is null or v_new_owner_status <> 'active' then
    raise exception 'Target user profile is not active'
      using detail = 'TARGET_NOT_ACTIVE';
  end if;

  update public.workspace_members
  set role = 'owner'::public.workspace_role
  where workspace_id = p_workspace_id
    and user_id = p_new_owner_id;

  update public.workspace_members
  set role = 'admin'::public.workspace_role
  where workspace_id = p_workspace_id
    and user_id = p_caller_id;

  insert into public.audit_events (
    workspace_id,
    actor_user_id,
    event_type,
    target_type,
    target_id,
    metadata
  )
  values (
    p_workspace_id,
    p_caller_id,
    'workspace.ownership_transferred',
    'member',
    p_new_owner_id::text,
    jsonb_build_object(
      'previous_owner_id', p_caller_id,
      'new_owner_id', p_new_owner_id
    )
  );

  return jsonb_build_object(
    'workspace_id', p_workspace_id,
    'previous_owner_id', p_caller_id,
    'new_owner_id', p_new_owner_id
  );
end;
$$;

revoke all on function public.transfer_workspace_ownership(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.transfer_workspace_ownership(uuid, uuid, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- RPC: accept_workspace_invites_for_user
-- ---------------------------------------------------------------------------

create or replace function public.accept_workspace_invites_for_user(
  p_user_id uuid,
  p_verified_email text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_normalized_email text;
  v_user_status text;
  v_invite_rec record;
  v_inserted_workspace_id uuid;
  v_accepted jsonb := '[]'::jsonb;
begin
  v_normalized_email := lower(trim(coalesce(p_verified_email, '')));
  if v_normalized_email = '' then
    return v_accepted;
  end if;

  select p.status
    into v_user_status
  from public.profiles p
  where p.id = p_user_id;

  if v_user_status is null or v_user_status <> 'active' then
    return v_accepted;
  end if;

  -- Expire stale pending invites first.
  update public.workspace_invites wi
  set status = 'expired'
  where lower(wi.email) = v_normalized_email
    and wi.status = 'pending'
    and wi.expires_at <= statement_timestamp();

  -- Atomically claim pending non-expired invites.
  for v_invite_rec in
    update public.workspace_invites wi
    set status = 'accepted',
        accepted_by = p_user_id,
        accepted_at = statement_timestamp()
    where lower(wi.email) = v_normalized_email
      and wi.status = 'pending'
      and wi.expires_at > statement_timestamp()
      and wi.role in ('admin'::public.workspace_role, 'editor'::public.workspace_role, 'viewer'::public.workspace_role)
    returning wi.id, wi.workspace_id, wi.role
  loop
    v_inserted_workspace_id := null;

    insert into public.workspace_members (workspace_id, user_id, role)
    values (v_invite_rec.workspace_id, p_user_id, v_invite_rec.role)
    on conflict (workspace_id, user_id) do nothing
    returning workspace_id into v_inserted_workspace_id;

    if v_inserted_workspace_id is not null then
      insert into public.audit_events (
        workspace_id,
        actor_user_id,
        event_type,
        target_type,
        target_id,
        metadata
      )
      values (
        v_invite_rec.workspace_id,
        p_user_id,
        'invite_accepted',
        'invite',
        v_invite_rec.id::text,
        jsonb_build_object(
          'invite_id', v_invite_rec.id,
          'role', v_invite_rec.role
        )
      );
    end if;

    v_accepted := v_accepted || jsonb_build_array(
      jsonb_build_object(
        'workspace_id', v_invite_rec.workspace_id,
        'role', v_invite_rec.role
      )
    );
  end loop;

  return v_accepted;
end;
$$;

revoke all on function public.accept_workspace_invites_for_user(uuid, text) from public, anon, authenticated;
grant execute on function public.accept_workspace_invites_for_user(uuid, text) to service_role;

-- ---------------------------------------------------------------------------
-- Security Hardening: workspace_invites RLS & Direct Mutation Lockdown
-- ---------------------------------------------------------------------------
-- All invite creation, revocation, and acceptance must go through server API
-- routes/RPCs under service_role rather than direct browser client inserts.

revoke insert, update on table public.workspace_invites from authenticated;

drop policy if exists workspace_invites_insert_owner_admin on public.workspace_invites;
drop policy if exists workspace_invites_update_owner_admin on public.workspace_invites;
drop policy if exists workspace_invites_select_owner_admin_or_invitee on public.workspace_invites;
create policy workspace_invites_select_owner_admin_or_invitee
  on public.workspace_invites
  for select
  to authenticated
  using (
    private.has_workspace_role(workspace_id, array['owner', 'admin']::public.workspace_role[])
    or (
      status = 'pending'
      and expires_at > now()
      and coalesce((auth.jwt() ->> 'email_verified')::boolean, false)
      and lower(email) = (select lower(auth.jwt() ->> 'email'))
    )
  );

-- ===========================================================================
-- 003_firebase_auth_bridge.sql
-- ===========================================================================
-- BriefReady Supabase migration (003_firebase_auth_bridge.sql)
-- Bridges Firebase Auth UIDs to canonical UUID public.profiles rows while keeping Supabase Auth compatible.

-- Decouple public.profiles.id from strict auth.users FK so Firebase-authenticated users
-- receive an internal UUID row mapped via firebase_uid.
alter table public.profiles
  drop constraint if exists profiles_id_fkey;

alter table public.profiles
  alter column id set default gen_random_uuid();

alter table public.profiles
  add column if not exists firebase_uid text;

create unique index if not exists profiles_firebase_uid_uniq
  on public.profiles (firebase_uid)
  where firebase_uid is not null;

-- Atomic profile resolver for Firebase Google Login (assigns/reuses UUID profile.id).
create or replace function public.upsert_profile_for_firebase(
  p_firebase_uid text,
  p_display_name text default null,
  p_avatar_url text default null
)
returns table (
  id uuid,
  firebase_uid text,
  display_name text,
  avatar_url text,
  status text,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clean_uid text;
begin
  v_clean_uid := trim(coalesce(p_firebase_uid, ''));
  if v_clean_uid = '' then
    raise exception 'p_firebase_uid is required'
      using detail = 'INVALID_FIREBASE_UID';
  end if;

  insert into public.profiles (firebase_uid, display_name, avatar_url)
  values (
    v_clean_uid,
    nullif(trim(coalesce(p_display_name, '')), ''),
    nullif(trim(coalesce(p_avatar_url, '')), '')
  )
  on conflict (firebase_uid) where firebase_uid is not null
  do update set
    display_name = coalesce(nullif(trim(coalesce(p_display_name, '')), ''), public.profiles.display_name),
    avatar_url = coalesce(nullif(trim(coalesce(p_avatar_url, '')), ''), public.profiles.avatar_url),
    updated_at = now();

  return query
  select
    p.id,
    p.firebase_uid,
    p.display_name,
    p.avatar_url,
    p.status,
    p.created_at,
    p.updated_at
  from public.profiles p
  where p.firebase_uid = v_clean_uid
  limit 1;
end;
$$;

revoke all on function public.upsert_profile_for_firebase(text, text, text) from public, anon, authenticated;
grant execute on function public.upsert_profile_for_firebase(text, text, text) to service_role;

-- ===========================================================================
-- 004_decision_workflow.sql
-- ===========================================================================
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

drop policy if exists requirement_decisions_member_select on public.requirement_decisions;
create policy requirement_decisions_member_select
  on public.requirement_decisions
  for select to authenticated
  using (exists (select 1 from public.workspace_members m where m.workspace_id = requirement_decisions.workspace_id and m.user_id = auth.uid()));

drop policy if exists requirement_approvals_member_select on public.requirement_approvals;
create policy requirement_approvals_member_select
  on public.requirement_approvals
  for select to authenticated
  using (exists (select 1 from public.workspace_members m where m.workspace_id = requirement_approvals.workspace_id and m.user_id = auth.uid()));

drop policy if exists user_added_requirements_member_select on public.user_added_requirements;
create policy user_added_requirements_member_select
  on public.user_added_requirements
  for select to authenticated
  using (exists (select 1 from public.workspace_members m where m.workspace_id = user_added_requirements.workspace_id and m.user_id = auth.uid()));

drop policy if exists prompt_generations_member_select on public.prompt_generations;
create policy prompt_generations_member_select
  on public.prompt_generations
  for select to authenticated
  using (exists (select 1 from public.workspace_members m where m.workspace_id = prompt_generations.workspace_id and m.user_id = auth.uid()));

drop policy if exists prompt_versions_member_select on public.prompt_versions;
create policy prompt_versions_member_select
  on public.prompt_versions
  for select to authenticated
  using (exists (select 1 from public.workspace_members m where m.workspace_id = prompt_versions.workspace_id and m.user_id = auth.uid()));

drop policy if exists prompt_validation_results_member_select on public.prompt_validation_results;
create policy prompt_validation_results_member_select
  on public.prompt_validation_results
  for select to authenticated
  using (exists (select 1 from public.workspace_members m where m.workspace_id = prompt_validation_results.workspace_id and m.user_id = auth.uid()));

drop policy if exists decision_audit_events_member_select on public.decision_audit_events;
create policy decision_audit_events_member_select
  on public.decision_audit_events
  for select to authenticated
  using (exists (select 1 from public.workspace_members m where m.workspace_id = decision_audit_events.workspace_id and m.user_id = auth.uid()));

-- ===========================================================================
-- 005_universal_v21.sql
-- ===========================================================================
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

drop policy if exists project_assets_member_select on public.project_assets;
create policy project_assets_member_select
  on public.project_assets
  for select to authenticated
  using (
    deleted_at is null
    and exists (
      select 1 from public.workspace_members m
      where m.workspace_id = project_assets.workspace_id
        and m.user_id = auth.uid()
    )
  );

drop policy if exists universal_analyses_member_select on public.universal_analyses;
create policy universal_analyses_member_select
  on public.universal_analyses
  for select to authenticated
  using (
    exists (
      select 1 from public.workspace_members m
      where m.workspace_id = universal_analyses.workspace_id
        and m.user_id = auth.uid()
    )
  );

-- ===========================================================================
-- 006_api_key_cms.sql
-- ===========================================================================
-- BriefReady: Encrypted API Key Pool CMS (service-role access ONLY)
-- Stores AES-256-GCM encrypted provider keys with zero plaintext exposure.

create table if not exists public.api_key_pool_entries (
  id text primary key,
  pool text not null check (pool in ('decision', 'extraction', 'prompt_gen', 'openrouter', 'groq')),
  slot integer not null check (slot >= 1 and slot <= 20),
  label text not null,
  ciphertext text not null,
  iv text not null,
  auth_tag text not null,
  key_version text not null default 'v1',
  masked_suffix text not null,
  fingerprint text not null,
  enabled boolean not null default true,
  total_requests integer not null default 0,
  success_count integer not null default 0,
  rate_limit_hits integer not null default 0,
  error_count integer not null default 0,
  last_latency_ms integer,
  avg_latency_ms integer not null default 0,
  last_error_reason text,
  last_used_at timestamptz,
  updated_by text not null default 'cms_admin',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (pool, slot)
);

create index if not exists idx_api_key_pool_entries_pool_slot
  on public.api_key_pool_entries (pool, slot);

create table if not exists public.api_key_pool_policies (
  pool text primary key check (pool in ('decision', 'extraction', 'prompt_gen', 'openrouter', 'groq')),
  target_slots integer not null default 4 check (target_slots >= 1 and target_slots <= 20),
  strategy text not null default 'round_robin' check (strategy in ('round_robin', 'lru', 'least_errors')),
  auto_rotate_on_limit boolean not null default true,
  base_cooldown_seconds integer not null default 30 check (base_cooldown_seconds >= 5 and base_cooldown_seconds <= 3600),
  max_failures_before_quarantine integer not null default 3 check (max_failures_before_quarantine >= 1 and max_failures_before_quarantine <= 20),
  include_env_fallback boolean not null default true,
  cursor_index integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.api_key_rotation_events (
  id text primary key,
  ts timestamptz not null default now(),
  pool text not null check (pool in ('decision', 'extraction', 'prompt_gen', 'openrouter', 'groq')),
  slot integer,
  fingerprint text not null,
  event_type text not null,
  reason text,
  actor text not null default 'system'
);

create index if not exists idx_api_key_rotation_events_ts
  on public.api_key_rotation_events (ts desc);

-- Strictly deny all public/anon/authenticated client reads and writes.
-- Access occurs exclusively via backend service-role credentials.
alter table public.api_key_pool_entries enable row level security;
alter table public.api_key_pool_policies enable row level security;
alter table public.api_key_rotation_events enable row level security;


-- Explicit defense-in-depth privilege lockdown for private API Key Vault CMS tables.
revoke all on table public.api_key_pool_entries from public, anon, authenticated;
revoke all on table public.api_key_pool_policies from public, anon, authenticated;
revoke all on table public.api_key_rotation_events from public, anon, authenticated;
grant all on table public.api_key_pool_entries to service_role;
grant all on table public.api_key_pool_policies to service_role;
grant all on table public.api_key_rotation_events to service_role;

-- ===========================================================================
-- 007_decision_signals_and_integrity.sql
-- ===========================================================================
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

-- ===========================================================================
-- 008_key_pool_3_5_and_dedup.sql
-- ===========================================================================
-- BriefReady Phase 8: 3-Key Decision & 5-Key LLM Rotation Pools + Dedup Hash (008_key_pool_3_5_and_dedup.sql)
-- Run after 006_api_key_cms.sql (and 007_decision_signals_and_integrity.sql).

alter table public.api_key_pool_entries
  add column if not exists key_dedup_hash text;

create unique index if not exists idx_api_key_pool_entries_pool_dedup_uniq
  on public.api_key_pool_entries (pool, key_dedup_hash)
  where key_dedup_hash is not null;

-- Seed / update default target slot allocations:
-- 3 dedicated Decision Making keys + 5 Primary LLM keys + 5 Prompt/Blueprint LLM keys.
insert into public.api_key_pool_policies (pool, target_slots, strategy, auto_rotate_on_limit, base_cooldown_seconds, max_failures_before_quarantine, include_env_fallback)
values
  ('decision', 3, 'round_robin', true, 30, 3, true),
  ('extraction', 5, 'round_robin', true, 30, 3, true),
  ('prompt_gen', 5, 'round_robin', true, 30, 3, true),
  ('openrouter', 2, 'round_robin', true, 30, 3, true),
  ('groq', 2, 'round_robin', true, 30, 3, true)
on conflict (pool) do update set
  target_slots = case
    when public.api_key_pool_policies.pool = 'decision' and public.api_key_pool_policies.target_slots < 3 then 3
    when public.api_key_pool_policies.pool in ('extraction', 'prompt_gen') and public.api_key_pool_policies.target_slots < 5 then 5
    else public.api_key_pool_policies.target_slots
  end,
  updated_at = now();

-- ===========================================================================
-- 009_freelance_ops_suite.sql
-- ===========================================================================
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

-- ===========================================================================
-- 010_mcp_tokens.sql
-- ===========================================================================
-- 010_mcp_tokens.sql
-- Durable scoped MCP Bearer token registry (hash-only storage, revocation, rotation, last-used tracking)
-- and redacted MCP operational audit log.

create table if not exists public.mcp_tokens (
  jti text primary key,
  token_hash text not null unique,
  owner_user_id text not null,
  firebase_uid text,
  owner_email text,
  workspace_id text not null,
  label text not null default 'MCP client',
  scopes text[] not null default array['mcp:read']::text[],
  issuer text not null,
  audience text not null,
  status text not null default 'active' check (status in ('active', 'revoked', 'rotated')),
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  replaced_by_jti text
);

create index if not exists idx_mcp_tokens_workspace on public.mcp_tokens (workspace_id, status, created_at desc);
create index if not exists idx_mcp_tokens_owner on public.mcp_tokens (owner_user_id, created_at desc);

alter table public.mcp_tokens enable row level security;

drop policy if exists "Owners can view their own MCP token metadata" on public.mcp_tokens;
create policy "Owners can view their own MCP token metadata"
  on public.mcp_tokens
  for select
  using (auth.uid()::text = owner_user_id);

create table if not exists public.mcp_audit_events (
  id uuid primary key default gen_random_uuid(),
  request_id text not null,
  jti text,
  owner_user_id text,
  workspace_id text not null,
  method text not null,
  tool_name text,
  status text not null check (status in ('ok', 'error', 'denied')),
  error_code text,
  latency_ms integer,
  created_at timestamptz not null default now()
);

create index if not exists idx_mcp_audit_workspace on public.mcp_audit_events (workspace_id, created_at desc);

alter table public.mcp_audit_events enable row level security;

