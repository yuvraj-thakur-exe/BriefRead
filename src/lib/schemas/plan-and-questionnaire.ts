import { z } from 'zod';
import { BriefResponseSchema, QuestionPrioritySchema } from '@/lib/schemas/brief';

export const SolutionOptionSchema = z.object({
  id: z.enum(['option_a_lean', 'option_b_full']),
  label: z.string().min(1).max(120),
  strategy: z.enum(['lean_mvp', 'full_scope']),
  summary: z.string().min(1).max(600),
  included_item_ids: z.array(z.string()),
  deferred_or_open_ids: z.array(z.string()),
  trade_offs: z.array(z.string().min(1).max(300)),
  assumptions: z.array(z.string().min(1).max(300)),
  prerequisites: z.array(z.string().min(1).max(300)),
  next_client_decision: z.string().min(1).max(300),
  ai_suggestion: z.literal(true),
});
export type SolutionOption = z.infer<typeof SolutionOptionSchema>;

export const PlanApiRequestSchema = z.object({
  brief: BriefResponseSchema,
});

export const QuestionnaireFormatSchema = z.enum([
  'short_message',
  'standard_questionnaire',
  'detailed_intake',
]);
export type QuestionnaireFormat = z.infer<typeof QuestionnaireFormatSchema>;

export const AnswerInputTypeSchema = z.enum([
  'short_text',
  'date',
  'budget_range',
  'single_choice',
  'multi_choice',
  'file_upload',
  'approval',
]);
export type AnswerInputType = z.infer<typeof AnswerInputTypeSchema>;

export const StructuredClientQuestionSchema = z.object({
  id: z.string().min(1),
  question: z.string().min(1),
  priority: QuestionPrioritySchema,
  priority_label: z.enum(['P0 · Essential', 'P1 · Before build', 'P2 · Refinement']),
  answer_type: AnswerInputTypeSchema,
  reason: z.string().min(1),
  source_refs: z.array(z.string()),
  suggested_options: z.array(z.string()).optional(),
});
export type StructuredClientQuestion = z.infer<typeof StructuredClientQuestionSchema>;

export const QuestionnaireApiRequestSchema = z.object({
  brief: BriefResponseSchema,
  format: QuestionnaireFormatSchema.optional(),
});

export const ApplyReplyRequestSchema = z.object({
  brief: BriefResponseSchema,
  client_reply_text: z.string().trim().min(3).max(20_000),
});

export const ProposedResolutionSchema = z.object({
  target_type: z.enum(['missing_decision', 'unclear_item']),
  target_id: z.string().min(1),
  target_label: z.string().min(1),
  proposed_answer: z.string().min(1).max(600),
  source_quote: z.string().min(1).max(1500),
  verified: z.boolean(),
  requires_human_approval: z.literal(true),
});
export type ProposedResolution = z.infer<typeof ProposedResolutionSchema>;

export const ChangeEstimateInputSchema = z.object({
  currency: z.string().trim().min(1).max(8).default('USD'),
  original_quote: z.number().finite().min(0).optional(),
  scope_increase_percent: z.number().finite().min(0).max(500).optional(),
  hourly_rate: z.number().finite().min(0).optional(),
  estimated_extra_hours: z.number().finite().min(0).max(10_000).optional(),
});
export type ChangeEstimateInput = z.infer<typeof ChangeEstimateInputSchema>;
