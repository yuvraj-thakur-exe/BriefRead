import { z } from 'zod';

export const ChangeOrderDeltaSchema = z.object({
  id: z.string().min(1),
  change_type: z.enum(['added', 'modified', 'removed', 'unclear_change']),
  summary: z.string().min(1).max(400),
  source_quote: z.string().max(1000),
  related_baseline_ids: z.array(z.string()).default([]),
  impact_note: z.string().min(1).max(400),
  verified: z.boolean().optional(),
});
export type ChangeOrderDelta = z.infer<typeof ChangeOrderDeltaSchema>;

export const PushbackScriptsSchema = z.object({
  collaborative: z.string().min(1).max(1500),
  professional: z.string().min(1).max(1500),
  firm: z.string().min(1).max(1500),
  draft_only: z.literal(true),
});
export type PushbackScripts = z.infer<typeof PushbackScriptsSchema>;

export const ChangeOrderResponseSchema = z.object({
  baseline_request_id: z.string().min(1),
  is_scope_change_detected: z.boolean(),
  deltas: z.array(ChangeOrderDeltaSchema),
  draft_change_order_note: z.string().min(1).max(2000),
  pushback_scripts: PushbackScriptsSchema.optional(),
  validation_warnings: z.array(z.string()).optional(),
  decision_signals: z
    .object({
      model: z.string(),
      p_new_deliverable: z.number().min(0).max(1),
      p_changed_constraint: z.number().min(0).max(1),
      p_unbounded_ask: z.number().min(0).max(1),
      p_prompt_injection: z.number().min(0).max(1),
      scope_creep_score: z.number().min(0).optional(),
      scope_creep_is_bimodal: z.boolean().optional(),
    })
    .optional(),
  provider_metadata: z.object({
    provider: z.string(),
    model: z.string(),
    duration_ms: z.number().int().min(0),
  }),
});
export type ChangeOrderResponse = z.infer<typeof ChangeOrderResponseSchema>;
