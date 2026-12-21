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
