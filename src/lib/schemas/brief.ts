import { z } from 'zod';
import { PackageNeedsProfileSchema } from '@/lib/domain/project-packager';

export const SCHEMA_VERSION = '1.0' as const;
export const PROMPT_VERSION = '2.0.0' as const;
export const MAX_REQUEST_CHARS = 20_000;

export const ProjectTypeSchema = z.enum([
  'website',
  'video_production',
  'branding_design',
  'mobile_app',
  'other',
]);
export type ProjectType = z.infer<typeof ProjectTypeSchema>;

export const ItemCategorySchema = z.enum([
  'Deliverable',
  'Audience',
  'Functionality',
  'Content',
  'Design',
  'Platform',
  'Constraint',
  'Other',
]);
export type ItemCategory = z.infer<typeof ItemCategorySchema>;

export const QuestionPrioritySchema = z.enum(['high', 'medium', 'low']);
export type QuestionPriority = z.infer<typeof QuestionPrioritySchema>;

export const RiskSeveritySchema = z.enum(['high', 'medium', 'low']);
export type RiskSeverity = z.infer<typeof RiskSeveritySchema>;

export const ProviderIdSchema = z.enum([
  'gemini',
  'groq',
  'openrouter',
  'fake',
]);
export type ProviderId = z.infer<typeof ProviderIdSchema>;

export const ApiErrorCodeSchema = z.enum([
  'INVALID_REQUEST',
  'REQUEST_TOO_LARGE',
  'RATE_LIMITED',
  'UNAUTHORIZED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'SOLE_OWNER_TRANSFER_REQUIRED',
  'AUTH_NOT_CONFIGURED',
  'PERSISTENCE_UNAVAILABLE',
  'AI_PROVIDER_UNAVAILABLE',
  'AI_PROVIDER_TIMEOUT',
  'AI_PROVIDER_REJECTED',
  'MODEL_OUTPUT_INVALID',
  'QUOTE_VALIDATION_FAILED',
  'SAFETY_BLOCKED',
  'STUDIO_DISABLED',
  'INTERNAL_ERROR',
]);
export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;

export const QuoteMatchSpanSchema = z.object({
  start: z.number().int().min(0),
  end: z.number().int().min(0),
  match_type: z.enum(['exact', 'normalized']),
});
export type QuoteMatchSpan = z.infer<typeof QuoteMatchSpanSchema>;

export const DecisionGateSchema = z.object({
  project_type: ProjectTypeSchema,
  ambiguity_severity: z.number().int().min(1).max(5),
  has_clear_budget: z.boolean(),
  has_hard_deadline: z.boolean(),
  has_target_audience: z.boolean(),
  has_deliverables: z.boolean(),
  has_vague_adjectives: z.boolean(),
  is_scope_creep_request: z.boolean(),
});
export type DecisionGate = z.infer<typeof DecisionGateSchema>;

export const RawConfirmedItemSchema = z.object({
  id: z.string().min(1).max(64),
  category: ItemCategorySchema,
  detail: z.string().min(1).max(500),
  source_quote: z.string().max(1500),
});

export const ConfirmedItemSchema = RawConfirmedItemSchema.extend({
  source_quote: z.string().min(1).max(1500),
  verified: z.boolean(),
  span: QuoteMatchSpanSchema.optional(),
  human_edited: z.boolean().optional(),
  dismissed: z.boolean().optional(),
});
export type ConfirmedItem = z.infer<typeof ConfirmedItemSchema>;

export const UnclearItemSchema = z.object({
  id: z.string().min(1).max(64),
  term: z.string().min(1).max(200),
  reason: z.string().min(1).max(600),
  source_quote: z.string().max(1500),
  span: QuoteMatchSpanSchema.optional(),
  downgraded_from_confirmed: z.boolean().optional(),
  human_edited: z.boolean().optional(),
  dismissed: z.boolean().optional(),
});
export type UnclearItem = z.infer<typeof UnclearItemSchema>;

export const MissingDecisionSchema = z.object({
  id: z.string().min(1).max(64),
  field: z.string().min(1).max(240),
  status: z.literal('To be confirmed'),
  why_it_matters: z.string().max(400).optional(),
  resolved_value: z.string().max(600).optional(),
  human_edited: z.boolean().optional(),
  dismissed: z.boolean().optional(),
});
export type MissingDecision = z.infer<typeof MissingDecisionSchema>;

export const DefinitionOfDoneItemSchema = z.object({
  id: z.string().min(1).max(64),
  text: z.string().min(1).max(500),
  derived_from_item_ids: z.array(z.string().min(1)).min(1),
  checked: z.boolean().optional(),
  human_edited: z.boolean().optional(),
  dismissed: z.boolean().optional(),
});
export type DefinitionOfDoneItem = z.infer<typeof DefinitionOfDoneItemSchema>;

export const ClientQuestionSchema = z.object({
  id: z.string().min(1).max(64),
  question: z.string().min(1).max(600),
  priority: QuestionPrioritySchema,
  reason: z.string().min(1).max(500),
  source_refs: z.array(z.string().min(1)),
  human_edited: z.boolean().optional(),
  dismissed: z.boolean().optional(),
});
export type ClientQuestion = z.infer<typeof ClientQuestionSchema>;

export const RiskAlertSchema = z.object({
  id: z.string().min(1).max(64),
  title: z.string().min(1).max(200),
  severity: RiskSeveritySchema,
  reason: z.string().min(1).max(500),
  source_quote: z.string().max(1500).optional(),
});
export type RiskAlert = z.infer<typeof RiskAlertSchema>;

export const ConflictItemSchema = z.object({
  id: z.string().min(1).max(64),
  summary: z.string().min(1).max(500),
  source_quotes: z.array(z.string().min(1).max(1500)).min(2),
});
export type ConflictItem = z.infer<typeof ConflictItemSchema>;

export const ScopeExclusionSchema = z.object({
  id: z.string().min(1).max(64),
  item: z.string().min(1).max(240),
  reason: z.string().min(1).max(500),
  source: z.enum(['deterministic_gap', 'human']),
  dismissed: z.boolean().optional(),
});
export type ScopeExclusion = z.infer<typeof ScopeExclusionSchema>;

export const BoundaryClauseSchema = z.object({
  id: z.string().min(1).max(64),
  title: z.string().min(1).max(120),
  clause_text: z.string().min(1).max(1200),
  draft_only: z.literal(true),
  requires_confirmation: z.boolean(),
});
export type BoundaryClause = z.infer<typeof BoundaryClauseSchema>;

export const ValidationWarningSchema = z.object({
  item_id: z.string().min(1),
  original_section: z.enum(['confirmed_items', 'definition_of_done', 'unclear_items', 'client_questions']),
  action: z.enum(['downgraded_to_unclear', 'rejected']),
  code: z.enum([
    'EMPTY_QUOTE',
    'QUOTE_NOT_FOUND',
    'DUPLICATE_ID',
    'INVALID_DOD_REF',
    'OVERBROAD_CLAIM',
    'SEMANTIC_OVERREACH',
    'UNSUPPORTED_DOD',
    'PROMPT_SAFETY_BLOCKED',
    'UNVERIFIED_CHANGE_DELTA',
    'UNSUPPORTED_INVENTED_CONSTRAINT',
  ]),
  message: z.string().min(1).max(400),
});
export type ValidationWarning = z.infer<typeof ValidationWarningSchema>;

export const ProviderMetadataSchema = z.object({
  provider: ProviderIdSchema,
  model: z.string().min(1).max(160),
  schema_version: z.literal(SCHEMA_VERSION),
  prompt_version: z.string().min(1).max(40).optional(),
  duration_ms: z.number().int().min(0).optional(),
  attempts: z.number().int().min(1).optional(),
});
export type ProviderMetadata = z.infer<typeof ProviderMetadataSchema>;

/**
 * Untrusted model output schema. Note: `verified` is deliberately excluded here
 * so the server-side deterministic quote verifier is the sole authority.
 */
export const ModelExtractionOutputSchema = z.object({
  decision_gate: DecisionGateSchema,
  confirmed_items: z.array(RawConfirmedItemSchema),
  unclear_items: z.array(
    z.object({
      id: z.string().min(1).max(64),
      term: z.string().min(1).max(200),
      reason: z.string().min(1).max(600),
      source_quote: z.string().max(1500),
    })
  ),
  missing_decisions: z.array(
    z.object({
      id: z.string().min(1).max(64),
      field: z.string().min(1).max(240),
      status: z.literal('To be confirmed'),
      why_it_matters: z.string().max(400).optional(),
    })
  ),
  definition_of_done: z.array(
    z.object({
      id: z.string().min(1).max(64),
      text: z.string().min(1).max(500),
      derived_from_item_ids: z.array(z.string().min(1)),
    })
  ),
  client_questions: z.array(
    z.object({
      id: z.string().min(1).max(64),
      question: z.string().min(1).max(600),
      priority: QuestionPrioritySchema,
      reason: z.string().min(1).max(500),
      source_refs: z.array(z.string().min(1)).default([]),
    })
  ),
  risk_alerts: z.array(RiskAlertSchema).default([]),
  conflicts: z.array(ConflictItemSchema).default([]),
});
export type ModelExtractionOutput = z.infer<typeof ModelExtractionOutputSchema>;

export const DecisionScoreSignalSchema = z.object({
  score: z.number().min(0),
  max_level: z.number().int().min(1),
  confidence: z.number().min(0).max(1),
  probabilities: z.record(z.string(), z.number()),
  legend: z.record(z.string(), z.string()).optional(),
  is_bimodal: z.boolean(),
});
export type DecisionScoreSignal = z.infer<typeof DecisionScoreSignalSchema>;

export const DecisionPromptFeedbackSchema = z.object({
  blocked: z.boolean(),
  block_reason: z.string().max(120).optional(),
  block_reason_message: z.string().max(400).optional(),
});
export type DecisionPromptFeedback = z.infer<typeof DecisionPromptFeedbackSchema>;

export const DecisionUsageSchema = z.object({
  total_input_tokens: z.number().int().min(0).optional(),
  total_output_tokens: z.number().int().min(0).optional(),
});
export type DecisionUsage = z.infer<typeof DecisionUsageSchema>;

export const DecisionClaimEntailmentSummarySchema = z.object({
  evaluated_count: z.number().int().min(0),
  flagged_item_ids: z.array(z.string()),
  downgraded_item_ids: z.array(z.string()),
  dod_flagged_ids: z.array(z.string()),
  duration_ms: z.number().int().min(0),
});
export type DecisionClaimEntailmentSummary = z.infer<typeof DecisionClaimEntailmentSummarySchema>;

export const DecisionThresholdsSnapshotSchema = z.object({
  model_family: z.string().min(1).max(80),
  prompt_injection_block: z.number().min(0).max(1),
  vague_phrasing: z.number().min(0).max(1),
  present_field: z.number().min(0).max(1),
  in_scope_min: z.number().min(0).max(1),
  entailment_min: z.number().min(0).max(1),
  dod_grounded_min: z.number().min(0).max(1),
  bimodal_confidence_max: z.number().min(0).max(1),
  scope_creep_high: z.number().min(0),
});
export type DecisionThresholdsSnapshot = z.infer<typeof DecisionThresholdsSnapshotSchema>;

export const Decision2SignalsSchema = z.object({
  model: z.string().min(1).max(120),
  duration_ms: z.number().int().min(0),
  project_type: ProjectTypeSchema,
  project_type_confidence: z.number().min(0).max(1),
  project_type_probabilities: z.record(z.string(), z.number()).optional(),
  in_scope_probability: z.number().min(0).max(1).optional(),
  p_clear_budget: z.number().min(0).max(1),
  p_hard_deadline: z.number().min(0).max(1),
  p_target_audience: z.number().min(0).max(1),
  p_deliverables: z.number().min(0).max(1),
  p_vague_adjectives: z.number().min(0).max(1),
  p_prompt_injection: z.number().min(0).max(1),
  p_has_conflicting_statements: z.number().min(0).max(1).optional(),
  p_has_assets_or_content_plan: z.number().min(0).max(1).optional(),
  p_has_acceptance_or_revisions: z.number().min(0).max(1).optional(),
  ambiguity_score: DecisionScoreSignalSchema.optional(),
  quote_readiness_score: DecisionScoreSignalSchema.optional(),
  scope_risk_score: DecisionScoreSignalSchema.optional(),
  prompt_feedback: DecisionPromptFeedbackSchema.optional(),
  usage: DecisionUsageSchema.optional(),
  claim_entailment: DecisionClaimEntailmentSummarySchema.optional(),
  calibrated_thresholds: DecisionThresholdsSnapshotSchema.optional(),
  multimodal_included: z.boolean().optional(),
});
export type Decision2Signals = z.infer<typeof Decision2SignalsSchema>;

export const BriefResponseSchema = z.object({
  schema_version: z.literal(SCHEMA_VERSION),
  request_id: z.string().min(1).max(120),
  original_request: z.string().min(1).max(MAX_REQUEST_CHARS),
  decision_gate: DecisionGateSchema,
  decision_2_signals: Decision2SignalsSchema.optional(),
  confirmed_items: z.array(ConfirmedItemSchema),
  unclear_items: z.array(UnclearItemSchema),
  missing_decisions: z.array(MissingDecisionSchema),
  definition_of_done: z.array(DefinitionOfDoneItemSchema),
  client_questions: z.array(ClientQuestionSchema),
  risk_alerts: z.array(RiskAlertSchema),
  conflicts: z.array(ConflictItemSchema),
  exclusions: z.array(ScopeExclusionSchema).optional(),
  boundary_clauses: z.array(BoundaryClauseSchema).optional(),
  package_profile: PackageNeedsProfileSchema.optional(),
  validation_warnings: z.array(ValidationWarningSchema),
  provider_metadata: ProviderMetadataSchema,
});
export type BriefResponse = z.infer<typeof BriefResponseSchema>;

export const ExtractRequestSchema = z.object({
  original_request: z
    .string()
    .refine((val) => val.trim().length > 0, {
      message: 'Please paste a client request before analyzing.',
    })
    .refine((val) => val.length <= MAX_REQUEST_CHARS, {
      message: `Client request exceeds the ${MAX_REQUEST_CHARS.toLocaleString()} character limit.`,
    }),
  options: z
    .object({
      project_context: z.string().max(1000).nullable().optional(),
      baseline_brief_id: z.string().max(120).nullable().optional(),
      allow_cloud_fallback: z.boolean().optional(),
      preferred_provider: z.enum(['gemini', 'groq', 'openrouter']).optional(),
    })
    .optional(),
});
export type ExtractRequest = z.infer<typeof ExtractRequestSchema>;

export const DecideResponseSchema = z.object({
  project_type_hint: ProjectTypeSchema,
  has_vague_adjectives: z.boolean(),
  has_clear_budget: z.boolean(),
  has_hard_deadline: z.boolean(),
  has_target_audience: z.boolean(),
  has_deliverables: z.boolean(),
  ambiguity_severity_hint: z.number().int().min(1).max(5),
  matched_terms: z.array(z.string()),
  missing_category_hints: z.array(z.string()),
  character_count: z.number().int().min(0),
  word_count: z.number().int().min(0),
  fingerprint_sha256: z.string().min(1),
  decision_2_signals: Decision2SignalsSchema.optional(),
});
export type DecideResponse = z.infer<typeof DecideResponseSchema>;

export const ApiErrorResponseSchema = z.object({
  error: z.object({
    code: ApiErrorCodeSchema,
    message: z.string().min(1),
    retryable: z.boolean(),
    request_id: z.string().min(1),
  }),
});
export type ApiErrorResponse = z.infer<typeof ApiErrorResponseSchema>;

export const AuditEventSchema = z.object({
  id: z.string().min(1),
  timestamp: z.string().min(1),
  actor: z.enum(['human', 'system']),
  action: z.enum(['edit', 'reclassify', 'dismiss', 'restore', 'add', 'toggle_dod']),
  field: z.string().min(1),
  item_id: z.string().optional(),
  previous_value: z.string(),
  new_value: z.string(),
});
export type AuditEvent = z.infer<typeof AuditEventSchema>;
