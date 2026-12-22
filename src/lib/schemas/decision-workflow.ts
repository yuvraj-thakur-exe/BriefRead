import { z } from 'zod';
import {
  BriefResponseSchema,
  ItemCategorySchema,
  QuestionPrioritySchema,
} from '@/lib/schemas/brief';

export const DecisionKindSchema = z.enum([
  'conflict',
  'missing_decision',
  'unclear_requirement',
]);
export type DecisionKind = z.infer<typeof DecisionKindSchema>;

export const DecisionStatusSchema = z.enum([
  'pending',
  'answered',
  'approved',
  'rejected',
  'deferred',
  'needs_clarification',
]);
export type DecisionStatus = z.infer<typeof DecisionStatusSchema>;

export const DecisionOptionSchema = z.object({
  id: z.string().min(1).max(80),
  label: z.string().min(1).max(200),
  description: z.string().max(400).optional(),
});
export type DecisionOption = z.infer<typeof DecisionOptionSchema>;

export const DecisionHistoryEntrySchema = z.object({
  id: z.string().min(1).max(120),
  timestamp: z.string().min(1),
  actor_type: z.enum(['human', 'system']),
  actor_id: z.string().max(120).optional(),
  actor_name: z.string().max(120).optional(),
  previous_status: DecisionStatusSchema.nullable(),
  next_status: DecisionStatusSchema,
  previous_answer: z.string().max(2000).nullable(),
  next_answer: z.string().max(2000).nullable(),
  note: z.string().max(500).optional(),
});
export type DecisionHistoryEntry = z.infer<typeof DecisionHistoryEntrySchema>;

export const RequirementDecisionSchema = z.object({
  id: z.string().min(1).max(120),
  brief_id: z.string().min(1).max(120),
  workspace_id: z.string().uuid().nullable().optional(),
  related_requirement_id: z.string().min(1).max(120),
  kind: DecisionKindSchema,
  title: z.string().min(1).max(240),
  question: z.string().min(1).max(600),
  original_source_evidence: z.array(z.string().max(1500)),
  source_sha256: z.string().regex(/^[a-f0-9]{64}$/i),
  why_clarification_needed: z.string().max(800).optional(),
  available_options: z.array(DecisionOptionSchema),
  /** Separated from human decision — never automatically approved. */
  ai_suggestion: z.string().max(600).nullable().optional(),
  selected_option_id: z.string().max(80).nullable(),
  custom_answer: z.string().max(2000),
  priority: QuestionPrioritySchema,
  status: DecisionStatusSchema,
  decision_timestamp: z.string().nullable(),
  decision_source: z.enum(['unanswered', 'human']),
  history: z.array(DecisionHistoryEntrySchema),
});
export type RequirementDecision = z.infer<typeof RequirementDecisionSchema>;

export const RequirementApprovalStatusSchema = z.enum([
  'approved',
  'unresolved',
  'rejected',
  'deferred',
]);
export type RequirementApprovalStatus = z.infer<typeof RequirementApprovalStatusSchema>;

export const RequirementApprovalSchema = z.object({
  id: z.string().min(1).max(120),
  brief_id: z.string().min(1).max(120),
  workspace_id: z.string().uuid().nullable().optional(),
  requirement_id: z.string().min(1).max(120),
  origin: z.enum(['extracted', 'user_added']),
  category: ItemCategorySchema,
  description: z.string().min(1).max(1000),
  original_description: z.string().max(1000).nullable().optional(),
  source_quote: z.string().max(1500).nullable().optional(),
  evidence_verified: z.boolean(),
  human_edited: z.boolean(),
  priority: QuestionPrioritySchema,
  status: RequirementApprovalStatusSchema,
  related_decision_ids: z.array(z.string().min(1).max(120)),
  acceptance_criteria: z.array(z.string().min(1).max(500)),
  updated_at: z.string(),
  updated_by: z.string().max(120).nullable().optional(),
});
export type RequirementApproval = z.infer<typeof RequirementApprovalSchema>;

export const UserAddedRequirementSchema = z.object({
  id: z.string().min(1).max(120),
  brief_id: z.string().min(1).max(120),
  workspace_id: z.string().uuid().nullable().optional(),
  category: ItemCategorySchema,
  description: z.string().min(1).max(1000),
  priority: QuestionPrioritySchema,
  acceptance_criteria: z.array(z.string().min(1).max(500)),
  origin: z.literal('user_added'),
  created_by: z.string().max(120).nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type UserAddedRequirement = z.infer<typeof UserAddedRequirementSchema>;

export const DecisionAuditEventSchema = z.object({
  id: z.string().min(1).max(120),
  brief_id: z.string().min(1).max(120),
  workspace_id: z.string().uuid().nullable().optional(),
  actor_type: z.enum(['human', 'system']),
  actor_id: z.string().max(120).nullable().optional(),
  actor_name: z.string().max(120).nullable().optional(),
  event_type: z.enum([
    'decision_initialized',
    'decision_updated',
    'decision_status_changed',
    'requirement_updated',
    'requirement_approved',
    'requirements_bulk_approved',
    'user_requirement_added',
    'user_requirement_updated',
    'user_requirement_removed',
    'prompt_generated',
    'prompt_section_regenerated',
    'prompt_edited',
    'prompt_invalidated',
  ]),
  target_type: z.enum(['decision', 'requirement', 'user_requirement', 'prompt_version']),
  target_id: z.string().min(1).max(120),
  previous_value: z.string().max(1500).nullable(),
  next_value: z.string().max(1500).nullable(),
  source_sha256: z.string().regex(/^[a-f0-9]{64}$/i).optional(),
  timestamp: z.string(),
});
export type DecisionAuditEvent = z.infer<typeof DecisionAuditEventSchema>;

export const PromptModeSchema = z.enum([
  'complete_development',
  'technical_architecture',
  'ui_ux_design',
  'mvp_development',
  'full_scale_production',
]);
export type PromptMode = z.infer<typeof PromptModeSchema>;

export const PROMPT_MODE_META: Record<
  PromptMode,
  { label: string; description: string }
> = {
  complete_development: {
    label: 'Complete Development Prompt',
    description: 'Comprehensive 30-section implementation specification ready for an AI coding agent.',
  },
  technical_architecture: {
    label: 'Technical Architecture Prompt',
    description: 'Deep focus on system boundaries, database schema, APIs, infrastructure, security, and deployment.',
  },
  ui_ux_design: {
    label: 'UI/UX Design Prompt',
    description: 'Complete visual direction, responsive layout, component specs, accessibility, and frontend brief.',
  },
  mvp_development: {
    label: 'MVP Development Prompt',
    description: 'Realistically prioritized first release covering core approved scope within constraints.',
  },
  full_scale_production: {
    label: 'Full-Scale Production Prompt',
    description: 'Scalable production architecture with phased rollout, observability, HA, and security gates.',
  },
};

export interface PromptSectionDefinition {
  index: number;
  id: string;
  title: string;
}

export const PROMPT_SECTION_DEFINITIONS: readonly PromptSectionDefinition[] = [
  { index: 1, id: 'project_overview', title: 'Project Overview' },
  { index: 2, id: 'product_vision', title: 'Product Vision' },
  { index: 3, id: 'business_objectives', title: 'Business Objectives' },
  { index: 4, id: 'target_users', title: 'Target Users' },
  { index: 5, id: 'approved_functional_requirements', title: 'Approved Functional Requirements' },
  { index: 6, id: 'non_functional_requirements', title: 'Non-Functional Requirements' },
  { index: 7, id: 'ui_ux_requirements', title: 'UI/UX Requirements' },
  { index: 8, id: 'complete_feature_breakdown', title: 'Complete Feature Breakdown' },
  { index: 9, id: 'user_roles_and_permissions', title: 'User Roles and Permissions' },
  { index: 10, id: 'user_journeys', title: 'User Journeys' },
  { index: 11, id: 'technical_architecture', title: 'Technical Architecture' },
  { index: 12, id: 'recommended_technology_stack', title: 'Recommended Technology Stack' },
  { index: 13, id: 'database_schema', title: 'Database Schema' },
  { index: 14, id: 'api_architecture', title: 'API Architecture' },
  { index: 15, id: 'authentication_and_authorization', title: 'Authentication and Authorization' },
  { index: 16, id: 'integrations_and_external_dependencies', title: 'Integrations and External Dependencies' },
  { index: 17, id: 'security_requirements', title: 'Security Requirements' },
  { index: 18, id: 'performance_requirements', title: 'Performance Requirements' },
  { index: 19, id: 'responsive_design_requirements', title: 'Responsive Design Requirements' },
  { index: 20, id: 'error_handling_and_recovery', title: 'Error Handling and Recovery' },
  { index: 21, id: 'admin_dashboard', title: 'Admin Dashboard' },
  { index: 22, id: 'testing_strategy', title: 'Testing Strategy' },
  { index: 23, id: 'acceptance_criteria', title: 'Acceptance Criteria' },
  { index: 24, id: 'deployment_requirements', title: 'Deployment Requirements' },
  { index: 25, id: 'development_phases', title: 'Development Phases' },
  { index: 26, id: 'budget_and_timeline_constraints', title: 'Budget and Timeline Constraints' },
  { index: 27, id: 'known_limitations', title: 'Known Limitations' },
  { index: 28, id: 'unresolved_decisions', title: 'Unresolved Decisions' },
  { index: 29, id: 'assumptions_and_recommendations', title: 'Assumptions and Recommendations' },
  { index: 30, id: 'final_implementation_instructions', title: 'Final Implementation Instructions' },
] as const;

export const GeneratedPromptSectionSchema = z.object({
  index: z.number().int().min(1).max(30),
  id: z.string().min(1).max(80),
  title: z.string().min(1).max(160),
  content: z.string().min(1).max(20_000),
  source_refs: z.array(z.string().min(1).max(120)).default([]),
});
export type GeneratedPromptSection = z.infer<typeof GeneratedPromptSectionSchema>;

export const PromptValidationCheckSchema = z.object({
  key: z.enum([
    'approved_requirements_present',
    'rejected_requirements_excluded',
    'deferred_requirements_labeled',
    'unresolved_decisions_disclosed',
    'user_added_requirements_included',
    'source_references_preserved',
    'acceptance_criteria_measurable',
    'budget_timeline_respected',
    'no_unsupported_claims',
    'recommendations_distinguished',
  ]),
  label: z.string().min(1).max(160),
  status: z.enum(['passed', 'warning', 'failed']),
  message: z.string().min(1).max(600),
  affected_sections: z.array(z.string().min(1).max(80)).default([]),
});
export type PromptValidationCheck = z.infer<typeof PromptValidationCheckSchema>;

export const PromptValidationResultSchema = z.object({
  id: z.string().min(1).max(120),
  brief_id: z.string().min(1).max(120),
  prompt_version_id: z.string().min(1).max(120),
  status: z.enum(['passed', 'warning', 'failed']),
  score_pct: z.number().int().min(0).max(100),
  checks: z.array(PromptValidationCheckSchema),
  regenerated_once: z.boolean().default(false),
  validated_at: z.string(),
});
export type PromptValidationResult = z.infer<typeof PromptValidationResultSchema>;

export const PromptGenerationRecordSchema = z.object({
  id: z.string().min(1).max(120),
  brief_id: z.string().min(1).max(120),
  workspace_id: z.string().uuid().nullable().optional(),
  mode: PromptModeSchema,
  provider: z.string().min(1).max(64),
  model: z.string().min(1).max(120),
  input_revision: z.number().int().min(1),
  decision_revision: z.number().int().min(1),
  status: z.enum(['completed', 'failed']),
  error_message: z.string().max(600).nullable().optional(),
  created_by: z.string().max(120).nullable().optional(),
  created_at: z.string(),
});
export type PromptGenerationRecord = z.infer<typeof PromptGenerationRecordSchema>;

export const PromptVersionSchema = z.object({
  id: z.string().min(1).max(120),
  brief_id: z.string().min(1).max(120),
  workspace_id: z.string().uuid().nullable().optional(),
  generation_id: z.string().min(1).max(120),
  version_number: z.number().int().min(1),
  mode: PromptModeSchema,
  additional_instructions: z.string().max(4000).default(''),
  provider: z.string().min(1).max(64),
  model: z.string().min(1).max(120),
  generation_timestamp: z.string(),
  input_revision: z.number().int().min(1),
  decision_revision: z.number().int().min(1),
  source_sha256: z.string().regex(/^[a-f0-9]{64}$/i),
  is_outdated: z.boolean().default(false),
  outdated_reason: z.string().max(400).nullable().optional(),
  validation_result: PromptValidationResultSchema,
  sections: z.array(GeneratedPromptSectionSchema),
  full_markdown: z.string().min(1).max(200_000),
  edited_by_human: z.boolean().default(false),
  decision_boundary_audit: z
    .object({
      model: z.string(),
      p_leaked_secrets: z.number().min(0).max(1),
      p_invented_facts: z.number().min(0).max(1),
      p_vague_filler: z.number().min(0).max(1),
      p_missing_open_tags: z.number().min(0).max(1),
      quality_score: z.number().min(0),
      quality_confidence: z.number().min(0).max(1),
      is_bimodal: z.boolean(),
      blocked: z.boolean(),
      duration_ms: z.number().int().min(0),
    })
    .optional(),
  updated_at: z.string(),
});
export type PromptVersion = z.infer<typeof PromptVersionSchema>;

export const ValidationReportItemSchema = z.object({
  key: z.string().min(1).max(80),
  label: z.string().min(1).max(200),
  status: z.enum(['confirmed', 'unresolved', 'deferred', 'rejected', 'warning']),
  detail: z.string().max(400),
});
export type ValidationReportItem = z.infer<typeof ValidationReportItemSchema>;

export const DecisionWorkflowStateSchema = z.object({
  brief_id: z.string().min(1).max(120),
  workspace_id: z.string().uuid().nullable().optional(),
  project_name: z.string().min(1).max(180),
  source_sha256: z.string().regex(/^[a-f0-9]{64}$/i),
  input_revision: z.number().int().min(1),
  decision_revision: z.number().int().min(1),
  decisions: z.array(RequirementDecisionSchema),
  approvals: z.array(RequirementApprovalSchema),
  user_added_requirements: z.array(UserAddedRequirementSchema),
  audit_events: z.array(DecisionAuditEventSchema),
  prompt_generations: z.array(PromptGenerationRecordSchema).default([]),
  prompt_versions: z.array(PromptVersionSchema).default([]),
  requirements_approved_at: z.string().nullable().optional(),
  updated_at: z.string(),
});
export type DecisionWorkflowState = z.infer<typeof DecisionWorkflowStateSchema>;

export const UpdateDecisionInputSchema = z.object({
  decision_id: z.string().min(1).max(120),
  selected_option_id: z.string().max(80).nullable().optional(),
  custom_answer: z.string().max(2000).optional(),
  status: DecisionStatusSchema,
  note: z.string().max(500).optional(),
});
export type UpdateDecisionInput = z.infer<typeof UpdateDecisionInputSchema>;

export const SaveDecisionsRequestSchema = z.object({
  workspace_id: z.string().uuid().nullable().optional(),
  project_name: z.string().min(1).max(180).optional(),
  brief: BriefResponseSchema.optional(),
  updates: z.array(UpdateDecisionInputSchema).max(100),
});

export const SaveRequirementActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('update_approval'),
    requirement_id: z.string().min(1).max(120),
    description: z.string().min(1).max(1000).optional(),
    category: ItemCategorySchema.optional(),
    priority: QuestionPrioritySchema.optional(),
    status: RequirementApprovalStatusSchema.optional(),
    acceptance_criteria: z.array(z.string().min(1).max(500)).max(20).optional(),
  }),
  z.object({
    action: z.literal('approve_all_ready'),
    requirement_ids: z.array(z.string().min(1).max(120)).max(200).optional(),
  }),
  z.object({
    action: z.literal('add_custom'),
    category: ItemCategorySchema,
    description: z.string().min(3).max(1000),
    priority: QuestionPrioritySchema.default('medium'),
    acceptance_criteria: z.array(z.string().min(1).max(500)).max(20).default([]),
  }),
  z.object({
    action: z.literal('update_custom'),
    requirement_id: z.string().min(1).max(120),
    category: ItemCategorySchema.optional(),
    description: z.string().min(3).max(1000).optional(),
    priority: QuestionPrioritySchema.optional(),
    acceptance_criteria: z.array(z.string().min(1).max(500)).max(20).optional(),
  }),
  z.object({
    action: z.literal('remove_custom'),
    requirement_id: z.string().min(1).max(120),
  }),
]);
export type SaveRequirementAction = z.infer<typeof SaveRequirementActionSchema>;

export const SaveRequirementsRequestSchema = z.object({
  workspace_id: z.string().uuid().nullable().optional(),
  project_name: z.string().min(1).max(180).optional(),
  brief: BriefResponseSchema.optional(),
  operations: z.array(SaveRequirementActionSchema).min(1).max(100),
});

export const GeneratePromptRequestSchema = z.object({
  workspace_id: z.string().uuid().nullable().optional(),
  project_name: z.string().min(1).max(180).optional(),
  brief: BriefResponseSchema,
  workflow_state: DecisionWorkflowStateSchema.optional(),
  mode: PromptModeSchema.default('complete_development'),
  preferred_provider: z.enum(['gemini', 'groq', 'openrouter']).optional(),
  allow_cloud_fallback: z.boolean().optional(),
  additional_instructions: z.string().max(4000).default(''),
  target_section_id: z.string().min(1).max(80).optional(),
  base_version_id: z.string().min(1).max(120).optional(),
  technical_preferences: z
    .object({
      frontend: z.string().max(200).optional(),
      backend: z.string().max(200).optional(),
      database: z.string().max(200).optional(),
      auth: z.string().max(200).optional(),
      hosting: z.string().max(200).optional(),
    })
    .default({}),
  persist: z.boolean().default(true),
});
export type GeneratePromptRequest = z.infer<typeof GeneratePromptRequestSchema>;

export const EditPromptVersionRequestSchema = z.object({
  workspace_id: z.string().uuid().nullable().optional(),
  version_id: z.string().min(1).max(120),
  sections: z.array(GeneratedPromptSectionSchema).min(1).max(30),
});
