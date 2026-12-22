import { z } from 'zod';

export const PrimaryServiceCategorySchema = z.enum([
  'video_creator',
  'graphic_design',
  'web_software',
  'social_marketing',
  'branding',
  'three_d_animation',
  'audio_podcast',
  'writing_docs',
  'ai_data_automation',
  'consulting_other',
]);
export type PrimaryServiceCategory = z.infer<typeof PrimaryServiceCategorySchema>;

export const DynamicCategoryIdSchema = z.string().min(2).max(64);
export type DynamicCategoryId = z.infer<typeof DynamicCategoryIdSchema>;

export const DeliverableApprovalStatusSchema = z.enum([
  'pending',
  'approved',
  'rejected',
  'deferred',
]);
export type DeliverableApprovalStatus = z.infer<typeof DeliverableApprovalStatusSchema>;

export const UniversalDeliverableSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(200),
  description: z.string().min(1).max(600),
  service_category: DynamicCategoryIdSchema,
  sub_service: z.string().max(100).optional(),
  /** Exact integer ONLY if stated verbatim in request; otherwise 'To be confirmed'. */
  quantity: z.union([z.number().int().positive(), z.literal('To be confirmed')]),
  specification: z.string().max(400),
  source_assets: z.string().max(300),
  output_format: z.string().max(200),
  dimensions: z.string().max(120).optional(),
  resolution: z.string().max(120).optional(),
  duration: z.string().max(120).optional(),
  platform: z.string().max(160).optional(),
  delivery_method: z.string().max(160),
  editable_source_file: z.enum(['required', 'not_required', 'To be confirmed']),
  acceptance_criteria: z.array(z.string().min(1).max(400)),
  dependencies: z.array(z.string().min(1).max(120)),
  deadline: z.string().max(120),
  approval_status: DeliverableApprovalStatusSchema,
  evidence_quote: z.string().max(1000).nullable(),
});
export type UniversalDeliverable = z.infer<typeof UniversalDeliverableSchema>;

export const DetectedWorkstreamSchema = z.object({
  category_id: DynamicCategoryIdSchema,
  label: z.string().min(1).max(120),
  sub_services: z.array(z.string().min(1).max(100)),
  confidence_score: z.number().min(0).max(1),
  matched_keywords: z.array(z.string()),
  deliverable_ids: z.array(z.string()),
  depends_on_categories: z.array(z.string()),
});
export type DetectedWorkstream = z.infer<typeof DetectedWorkstreamSchema>;

export const DomainRequirementFieldSchema = z.object({
  key: z.string().min(1).max(80),
  label: z.string().min(1).max(140),
  category_id: DynamicCategoryIdSchema,
  value: z.string().max(500).nullable(),
  status: z.enum(['confirmed', 'unclear', 'To be confirmed']),
  evidence_quote: z.string().max(800).nullable(),
  impact: z.enum(['high', 'medium', 'low']),
  question: z.string().max(400).optional(),
});
export type DomainRequirementField = z.infer<typeof DomainRequirementFieldSchema>;

export const PrioritizedQuestionSchema = z.object({
  id: z.string().min(1).max(80),
  category_id: DynamicCategoryIdSchema,
  field_key: z.string().max(80),
  question: z.string().min(1).max(400),
  priority: z.enum(['high', 'medium', 'low']),
  impact_area: z.enum(['scope', 'pricing', 'timeline', 'deliverability']),
  why_it_matters: z.string().max(400),
});
export type PrioritizedQuestion = z.infer<typeof PrioritizedQuestionSchema>;

export const QuoteReadinessCategoryBreakdownSchema = z.object({
  category_id: DynamicCategoryIdSchema,
  label: z.string(),
  score: z.number().int().min(0).max(100),
  confirmed_fields: z.number().int().min(0),
  total_critical_fields: z.number().int().min(0),
  missing_high_impact: z.array(z.string()),
});

export const QuoteReadinessV2Schema = z.object({
  score: z.number().int().min(0).max(100),
  band: z.enum(['ready_to_quote', 'needs_clarification', 'not_ready']),
  disclaimer: z.string(),
  explanation: z.string(),
  missing_high_impact_fields: z.array(z.string()),
  category_breakdown: z.array(QuoteReadinessCategoryBreakdownSchema),
});
export type QuoteReadinessV2 = z.infer<typeof QuoteReadinessV2Schema>;

export const ProductionTaskSchema = z.object({
  id: z.string().min(1).max(80),
  order: z.number().int().min(1),
  category_id: DynamicCategoryIdSchema,
  title: z.string().min(1).max(200),
  description: z.string().max(400),
  linked_deliverable_ids: z.array(z.string()),
  is_ai_estimate: z.boolean(),
  estimated_note: z.string().max(200),
  status: z.enum(['todo', 'in_progress', 'blocked', 'done']),
});
export type ProductionTask = z.infer<typeof ProductionTaskSchema>;

export const UniversalChangeDeltaSchema = z.object({
  id: z.string().min(1).max(80),
  change_type: z.enum(['quantity_increase', 'quantity_decrease', 'new_deliverable', 'duration_change', 'format_or_platform_change', 'scope_addition']),
  deliverable_label: z.string().min(1).max(200),
  category_id: DynamicCategoryIdSchema,
  original_quantity: z.union([z.number().int().min(0), z.literal('Not in baseline'), z.literal('To be confirmed')]),
  requested_quantity: z.union([z.number().int().min(0), z.literal('To be confirmed')]),
  scope_difference: z.string().max(300),
  timeline_impact: z.string().max(300),
  cost_impact: z.string().max(300),
  evidence_quote: z.string().max(1000),
});
export type UniversalChangeDelta = z.infer<typeof UniversalChangeDeltaSchema>;

export const UniversalChangeOrderResultSchema = z.object({
  has_scope_change: z.boolean(),
  deltas: z.array(UniversalChangeDeltaSchema),
  draft_notice: z.string().max(4000),
  pricing_disclaimer: z.string(),
});
export type UniversalChangeOrderResult = z.infer<typeof UniversalChangeOrderResultSchema>;

export const CommunicationTypeSchema = z.enum([
  'clarification',
  'project_summary',
  'requirement_confirmation',
  'asset_collection',
  'approval_request',
  'feedback_collection',
  'scope_change_notice',
  'delivery_confirmation',
  'pending_reminder',
]);
export type CommunicationType = z.infer<typeof CommunicationTypeSchema>;

export const CommunicationFormatSchema = z.enum([
  'whatsapp',
  'email',
  'short_chat',
  'formal_document',
]);
export type CommunicationFormat = z.infer<typeof CommunicationFormatSchema>;

export const ProjectAssetSchema = z.object({
  id: z.string().min(1).max(80),
  project_id: z.string().min(1).max(120),
  deliverable_id: z.string().max(80).nullable(),
  original_filename: z.string().min(1).max(260),
  file_type: z.string().min(1).max(120),
  upload_timestamp: z.string().min(1),
  description: z.string().max(500).default(''),
  version: z.number().int().min(1).default(1),
  origin: z.enum(['client_provided', 'freelancer_created']),
  /** True ONLY when actual extraction or multimodal parsing succeeded. */
  content_analyzed: z.boolean().default(false),
  analysis_note: z.string().max(400).default('Stored as reference only; content not yet analyzed.'),
});
export type ProjectAsset = z.infer<typeof ProjectAssetSchema>;

export const UniversalPromptSectionSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().min(1).max(160),
  content: z.string().min(1),
});

export const UniversalPromptSpecSchema = z.object({
  primary_category: DynamicCategoryIdSchema,
  title: z.string().min(1).max(200),
  sections: z.array(UniversalPromptSectionSchema),
  information_classes: z.object({
    client_confirmed: z.array(z.string()),
    requested_unapproved: z.array(z.string()),
    unclear_statements: z.array(z.string()),
    missing_decisions: z.array(z.string()),
    conflicting_statements: z.array(z.string()),
    human_approved_decisions: z.array(z.string()),
    rejected_requirements: z.array(z.string()),
    deferred_requirements: z.array(z.string()),
    ai_recommendations: z.array(z.string()),
  }),
  full_markdown: z.string().min(1),
});
export type UniversalPromptSpec = z.infer<typeof UniversalPromptSpecSchema>;

export const UniversalAnalysisResultSchema = z.object({
  project_id: z.string().min(1).max(120),
  original_request: z.string().min(1),
  primary_category: DynamicCategoryIdSchema,
  is_mixed_project: z.boolean(),
  workstreams: z.array(DetectedWorkstreamSchema),
  deliverables: z.array(UniversalDeliverableSchema),
  domain_requirements: z.array(DomainRequirementFieldSchema),
  missing_questions: z.array(PrioritizedQuestionSchema),
  subjective_terms: z.array(
    z.object({
      term: z.string(),
      reason: z.string(),
      source_quote: z.string(),
    })
  ),
  risk_alerts: z.array(
    z.object({
      id: z.string(),
      severity: z.enum(['high', 'medium', 'low']),
      title: z.string(),
      reason: z.string(),
    })
  ),
  conflicts: z.array(
    z.object({
      id: z.string(),
      summary: z.string(),
      statements: z.array(z.string()),
    })
  ),
  quote_readiness: QuoteReadinessV2Schema,
  production_plan: z.array(ProductionTaskSchema),
  cross_workstream_dependencies: z.array(z.string()),
  analyzed_at: z.string(),
});
export type UniversalAnalysisResult = z.infer<typeof UniversalAnalysisResultSchema>;
