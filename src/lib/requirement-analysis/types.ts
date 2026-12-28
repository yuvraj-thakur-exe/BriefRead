import { z } from 'zod';

export const RequirementStatusSchema = z.enum(['confirmed', 'unclear', 'missing']);
export type RequirementStatus = z.infer<typeof RequirementStatusSchema>;

export const RequirementCategorySchema = z.enum([
  'Deliverables',
  'Pages / Screens',
  'Features',
  'Design / Style',
  'Content',
  'Timeline',
  'Budget',
  'Technical Constraints',
  'Acceptance Criteria',
  'Other',
]);
export type RequirementCategory = z.infer<typeof RequirementCategorySchema>;

export const IntelligenceProjectTypeSchema = z.enum([
  'website',
  'ecommerce',
  'mobile_app',
  'saas',
  'dashboard',
  'branding',
  'marketing',
  'content_creation',
  'software',
]);
export type IntelligenceProjectType = z.infer<typeof IntelligenceProjectTypeSchema>;

export const RequirementPrioritySchema = z.enum(['high', 'medium', 'low']);
export type RequirementPriority = z.infer<typeof RequirementPrioritySchema>;

export const ImpactAreaSchema = z.enum([
  'cost',
  'timeline',
  'scope',
  'feasibility',
  'acceptance',
]);
export type ImpactArea = z.infer<typeof ImpactAreaSchema>;

export const SourceTypeSchema = z.enum(['rule', 'ai', 'reconciled', 'human']);
export type SourceType = z.infer<typeof SourceTypeSchema>;

export const QuestionnaireToneSchema = z.enum(['friendly', 'professional', 'formal']);
export type QuestionnaireTone = z.infer<typeof QuestionnaireToneSchema>;

export const EvidenceVerificationStatusSchema = z.enum([
  'verified_exact',
  'verified_normalized',
  'failed',
  'not_applicable',
]);
export type EvidenceVerificationStatus = z.infer<typeof EvidenceVerificationStatusSchema>;

export const EvidenceSpanSchema = z.object({
  quote: z.string().min(1).max(1500),
  start: z.number().int().min(0),
  end: z.number().int().min(0),
  verificationStatus: EvidenceVerificationStatusSchema,
  occurrenceIndex: z.number().int().min(0).optional(),
});
export type EvidenceSpan = z.infer<typeof EvidenceSpanSchema>;

export const RequirementItemSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().min(1).max(200),
  statement: z.string().min(1).max(600),
  status: RequirementStatusSchema,
  category: RequirementCategorySchema,
  evidence: z.array(EvidenceSpanSchema),
  explanation: z.string().min(1).max(600),
  suggestedQuestion: z.string().max(600).optional(),
  priority: RequirementPrioritySchema,
  impact: z.array(ImpactAreaSchema).min(1),
  sourceType: SourceTypeSchema,
  reviewed: z.boolean(),
  edited: z.boolean(),
  vagueTerm: z.string().max(120).optional(),
  downgradedFromConfirmed: z.boolean().optional(),
});
export type RequirementItem = z.infer<typeof RequirementItemSchema>;

export const MissingRequirementSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().min(1).max(200),
  statement: z.string().min(1).max(600),
  status: z.literal('missing'),
  category: RequirementCategorySchema,
  evidence: z.tuple([]),
  explanation: z.string().min(1).max(600),
  suggestedQuestion: z.string().min(1).max(600),
  priority: RequirementPrioritySchema,
  impact: z.array(ImpactAreaSchema).min(1),
  sourceType: z.enum(['rule', 'human']),
  reviewed: z.boolean(),
  edited: z.boolean(),
  decisionKey: z.string().max(80).optional(),
});
export type MissingRequirement = z.infer<typeof MissingRequirementSchema>;

export const ChecklistTaskSchema = z.object({
  id: z.string().min(1).max(80),
  text: z.string().min(1).max(400),
  derivedFromIds: z.array(z.string().min(1)).min(1),
  completed: z.boolean(),
});
export type ChecklistTask = z.infer<typeof ChecklistTaskSchema>;

export const GeneratedQuestionSchema = z.object({
  id: z.string().min(1).max(80),
  sourceItemId: z.string().min(1).max(80),
  status: z.enum(['unclear', 'missing']),
  priority: RequirementPrioritySchema,
  impact: z.array(ImpactAreaSchema),
  category: RequirementCategorySchema,
  question: z.string().min(1).max(600),
  tone: QuestionnaireToneSchema,
});
export type GeneratedQuestion = z.infer<typeof GeneratedQuestionSchema>;

export const ScopeBreakdownSchema = z.object({
  confirmed: z.array(z.object({ id: z.string(), title: z.string(), category: RequirementCategorySchema })),
  proposed: z.array(z.object({ id: z.string(), title: z.string(), note: z.string() })),
  excluded: z.array(z.object({ id: z.string(), title: z.string(), reason: z.string() })),
  pendingDecisions: z.array(z.object({ id: z.string(), title: z.string(), question: z.string() })),
});
export type ScopeBreakdown = z.infer<typeof ScopeBreakdownSchema>;

export const AnalysisWarningSchema = z.object({
  itemId: z.string().min(1),
  code: z.enum([
    'EMPTY_QUOTE',
    'QUOTE_NOT_FOUND',
    'OVERBROAD_NUMERIC_CLAIM',
    'MISSING_HAD_EVIDENCE',
    'AI_RULE_DISAGREEMENT',
    'AI_FALLBACK_USED',
  ]),
  message: z.string().min(1).max(400),
});
export type AnalysisWarning = z.infer<typeof AnalysisWarningSchema>;

export const RequirementCountsSchema = z.object({
  total: z.number().int().min(0),
  confirmed: z.number().int().min(0),
  unclear: z.number().int().min(0),
  missing: z.number().int().min(0),
  vagueTerms: z.number().int().min(0),
  reviewed: z.number().int().min(0),
});
export type RequirementCounts = z.infer<typeof RequirementCountsSchema>;

export const RequirementAnalysisSnapshotSchema = z.object({
  schemaVersion: z.literal('2.0'),
  requestId: z.string().min(1).max(120),
  originalRequest: z.string().min(1).max(20_000),
  projectType: IntelligenceProjectTypeSchema,
  projectTypeConfidence: z.number().min(0).max(1),
  analysisMode: z.enum(['deterministic', 'hybrid_ai', 'rule_fallback']),
  analyzedAt: z.string().min(1),
  requirements: z.array(RequirementItemSchema),
  missingItems: z.array(MissingRequirementSchema),
  vagueTerms: z.array(z.string()),
  warnings: z.array(AnalysisWarningSchema),
  counts: RequirementCountsSchema,
  readinessScore: z.number().int().min(0).max(100),
  projectBriefMarkdown: z.string(),
  checklist: z.array(ChecklistTaskSchema),
  questions: z.array(GeneratedQuestionSchema),
  scope: ScopeBreakdownSchema,
});
export type RequirementAnalysisSnapshot = z.infer<typeof RequirementAnalysisSnapshotSchema>;

export const AnalyzeRequirementsRequestSchema = z.object({
  original_request: z
    .string()
    .refine((v) => v.trim().length > 0, { message: 'Please provide a client request to analyze.' })
    .refine((v) => v.length <= 20_000, { message: 'Request exceeds the 20,000 character limit.' }),
  mode: z.enum(['deterministic', 'auto']).default('auto'),
  tone: QuestionnaireToneSchema.default('professional'),
  project_type_override: IntelligenceProjectTypeSchema.optional(),
  existing_human_items: z.array(RequirementItemSchema).optional(),
  existing_human_missing: z.array(MissingRequirementSchema).optional(),
});
export type AnalyzeRequirementsRequest = z.infer<typeof AnalyzeRequirementsRequestSchema>;
