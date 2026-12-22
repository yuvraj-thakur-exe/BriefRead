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
