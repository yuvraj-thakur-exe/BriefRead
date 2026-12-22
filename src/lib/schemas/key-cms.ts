import { z } from 'zod';

export const CmsPoolNameSchema = z.enum([
  'decision',
  'extraction',
  'prompt_gen',
  'openrouter',
  'groq',
]);
export type CmsPoolName = z.infer<typeof CmsPoolNameSchema>;

export const RotationStrategySchema = z.enum(['round_robin', 'lru', 'least_errors']);
export type RotationStrategy = z.infer<typeof RotationStrategySchema>;

export const CmsKeyStatusSchema = z.enum(['healthy', 'cooling_down', 'degraded', 'paused']);
export type CmsKeyStatus = z.infer<typeof CmsKeyStatusSchema>;

export const CmsKeySourceSchema = z.enum(['cms', 'env']);
export type CmsKeySource = z.infer<typeof CmsKeySourceSchema>;

export const AddCmsKeySchema = z.object({
  pool: CmsPoolNameSchema,
  slot: z.number().int().min(1).max(20).optional(),
  label: z.string().trim().min(1).max(80),
  apiKey: z.string().trim().min(8).max(400),
  replaceSlot: z.boolean().optional(),
  enabled: z.boolean().optional(),
  verifyBeforeSave: z.boolean().optional(),
});

export const BulkCmsKeysSchema = z.object({
  pool: CmsPoolNameSchema,
  mode: z.enum(['fill_empty', 'replace_pool', 'append']).default('replace_pool'),
  rawKeysText: z.string().min(8).max(16_000),
  labelPrefix: z.string().trim().min(1).max(40).optional(),
  verifyBeforeSave: z.boolean().optional(),
});

export const PatchCmsKeySchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('replace'),
    apiKey: z.string().trim().min(8).max(400),
    label: z.string().trim().min(1).max(80).optional(),
    verifyBeforeSave: z.boolean().optional(),
  }),
  z.object({
    action: z.literal('toggle'),
    enabled: z.boolean(),
  }),
  z.object({
    action: z.literal('reset_cooldown'),
  }),
  z.object({
    action: z.literal('update'),
    label: z.string().trim().min(1).max(80).optional(),
    slot: z.number().int().min(1).max(20).optional(),
  }),
]);

export const RotateCmsPoolSchema = z.object({
  action: z.enum(['rotate_next', 'reset_all_cooldowns', 'update_policy']),
  pool: CmsPoolNameSchema,
  policy: z
    .object({
      target_slots: z.number().int().min(1).max(20).optional(),
      strategy: RotationStrategySchema.optional(),
      auto_rotate_on_limit: z.boolean().optional(),
      base_cooldown_seconds: z.number().int().min(5).max(3600).optional(),
      max_failures_before_quarantine: z.number().int().min(1).max(20).optional(),
      include_env_fallback: z.boolean().optional(),
    })
    .optional(),
});

export const TestCmsKeySchema = z.union([
  z.object({
    testPool: CmsPoolNameSchema,
  }),
  z.object({
    keyId: z.string().trim().min(1).max(120),
    pool: CmsPoolNameSchema.optional(),
  }),
  z.object({
    pool: CmsPoolNameSchema,
    apiKey: z.string().trim().min(8).max(400),
  }),
]);

export interface CmsPoolKeyView {
  id: string;
  pool: CmsPoolName;
  slot: number;
  label: string;
  fingerprint: string;
  masked_suffix: string;
  source: CmsKeySource;
  enabled: boolean;
  is_next: boolean;
  status: CmsKeyStatus;
  cooldown_remaining_ms: number;
  total_requests: number;
  success_count: number;
  rate_limit_hits: number;
  error_count: number;
  avg_latency_ms: number;
  last_latency_ms: number | null;
  last_error_reason: string | null;
  last_used_at: string | null;
  updated_at: string;
}

export interface CmsPoolPolicy {
  pool: CmsPoolName;
  label: string;
  description: string;
  target_slots: number;
  strategy: RotationStrategy;
  auto_rotate_on_limit: boolean;
  base_cooldown_seconds: number;
  max_failures_before_quarantine: number;
  include_env_fallback: boolean;
  cursor_index: number;
}

export interface CmsRotationEvent {
  id: string;
  ts: string;
  pool: CmsPoolName;
  slot: number | null;
  fingerprint: string;
  event_type:
    | 'key_added'
    | 'key_replaced'
    | 'key_rotated'
    | 'bulk_imported'
    | 'rate_limit_hit'
    | 'cooldown_reset'
    | 'key_degraded'
    | 'key_removed'
    | 'key_paused'
    | 'key_resumed'
    | 'policy_updated'
    | 'test_ok'
    | 'test_failed';
  reason?: string;
  actor: string;
}

export interface CmsPoolSummary {
  policy: CmsPoolPolicy;
  active_count: number;
  healthy_count: number;
  cooling_down_count: number;
  degraded_count: number;
  paused_count: number;
  circuit_state: 'CLOSED' | 'OPEN' | 'HALF_OPEN';
  consecutive_failures: number;
  total_requests: number;
  total_rate_limit_hits: number;
  keys: CmsPoolKeyView[];
}

export interface CmsPoolProbeResultItem {
  key_id: string;
  slot: number;
  label: string;
  fingerprint: string;
  ok: boolean;
  status_code: number;
  latency_ms: number;
  message: string;
}

export interface CmsDashboardResponse {
  storage_mode: 'supabase' | 'mongodb' | 'runtime_memory';
  durable: boolean;
  vault_encryption_configured: boolean;
  auth_mode: 'token' | 'rbac' | 'unconfigured_readonly';
  mutations_allowed: boolean;
  generated_at: string;
  pools: CmsPoolSummary[];
  events: CmsRotationEvent[];
}
