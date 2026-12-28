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
