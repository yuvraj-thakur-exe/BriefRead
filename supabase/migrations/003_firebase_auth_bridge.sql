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
