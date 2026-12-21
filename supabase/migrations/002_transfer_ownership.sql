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
