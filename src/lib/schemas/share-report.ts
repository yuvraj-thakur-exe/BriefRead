import { z } from 'zod';

export const ShareVisibilitySchema = z.enum(['private', 'unlisted']);
export type ShareVisibility = z.infer<typeof ShareVisibilitySchema>;

export const ShareSectionSchema = z.enum([
  'overview',
  'requirements',
  'decisions',
  'questions',
  'exclusions',
  'dod',
  'prompt',
  'readme',
]);
export type ShareSection = z.infer<typeof ShareSectionSchema>;

export const CreateShareRequestSchema = z.object({
  brief_id: z.string().trim().min(1).max(120),
  workspace_id: z.string().trim().max(120).nullable().optional(),
  title: z.string().trim().min(1).max(160),
  visibility: ShareVisibilitySchema.default('private'),
  expires_in_hours: z.number().int().min(1).max(720).default(72),
  include_source_request: z.boolean().default(false),
  sections: z
    .array(ShareSectionSchema)
    .min(1)
    .max(8)
    .default(['overview', 'requirements', 'decisions', 'questions']),
  snapshot: z.object({
    project_type: z.string().max(80).default('other'),
    summary: z.string().max(2000).default(''),
    original_request: z.string().max(20_000).optional(),
    confirmed_items: z
      .array(
        z.object({
          id: z.string().max(40),
          category: z.string().max(60),
          detail: z.string().max(1000),
          source_quote: z.string().max(1000).default(''),
          verified: z.boolean().default(false),
          human_approved: z.boolean().default(false),
        })
      )
      .max(200)
      .default([]),
    missing_decisions: z
      .array(
        z.object({
          id: z.string().max(40),
          field: z.string().max(200),
          status: z.string().max(60).default('To be confirmed'),
          resolved_value: z.string().max(1000).optional(),
        })
      )
      .max(100)
      .default([]),
    client_questions: z
      .array(
        z.object({
          id: z.string().max(40),
          question: z.string().max(1000),
          priority: z.string().max(20).default('medium'),
          reason: z.string().max(500).optional(),
        })
      )
      .max(100)
      .default([]),
    exclusions: z
      .array(
        z.object({
          id: z.string().max(40).optional(),
          item: z.string().max(500),
          reason: z.string().max(500).optional(),
        })
      )
      .max(100)
      .default([]),
    definition_of_done: z
      .array(
        z.object({
          id: z.string().max(40),
          text: z.string().max(600),
          checked: z.boolean().default(false),
          derived_from_item_ids: z.array(z.string().max(40)).max(20).default([]),
        })
      )
      .max(100)
      .default([]),
    prompt: z.string().max(25_000).optional(),
    readme: z.string().max(25_000).optional(),
  }),
});
export type CreateShareRequest = z.infer<typeof CreateShareRequestSchema>;

export const ReportCategorySchema = z.enum([
  'bug',
  'navigation',
  'ai_output',
  'preview',
  'export',
  'security',
  'other',
]);
export type ReportCategory = z.infer<typeof ReportCategorySchema>;

export const CreateReportRequestSchema = z.object({
  category: ReportCategorySchema,
  severity: z.enum(['low', 'medium', 'high']).default('medium'),
  description: z.string().trim().min(10, 'Please provide at least 10 characters describing the issue.').max(3000),
  page_context: z.string().trim().max(120).optional(),
  brief_request_id: z.string().trim().max(80).optional(),
  contact_email: z.string().trim().email().max(160).optional().or(z.literal('')),
  include_diagnostics: z.boolean().default(false),
  diagnostics: z
    .object({
      viewport: z.string().max(40).optional(),
      route: z.string().max(120).optional(),
      app_version: z.string().max(40).optional(),
    })
    .optional(),
});
export type CreateReportRequest = z.infer<typeof CreateReportRequestSchema>;

export const ArtifactElementTypeSchema = z.enum([
  'heading',
  'paragraph',
  'text',
  'label',
  'link',
  'image',
  'button',
  'list',
  'table',
  'section',
  'flowchart_node',
  'flowchart_edge',
  'layout',
]);
export type ArtifactElementType = z.infer<typeof ArtifactElementTypeSchema>;

export const SyncEditRequestSchema = z.object({
  project_id: z.string().trim().min(1).max(120),
  artifact_version: z.number().int().min(1),
  edited_element_id: z.string().trim().min(1).max(120),
  previous_content: z.string().max(10_000),
  new_content: z.string().max(10_000),
  element_type: ArtifactElementTypeSchema,
  user_instruction: z.string().trim().max(2000).default('Synchronize dependent artifacts with this edit.'),
  dependent_artifacts: z
    .array(z.enum(['prompt', 'questionnaire', 'readme', 'files', 'decisions', 'dod']))
    .min(1)
    .max(6)
    .default(['prompt', 'readme']),
  baseline_locked: z.boolean().default(false),
  human_edited_fields: z.array(z.string().max(120)).max(100).default([]),
  source_evidence: z
    .array(
      z.object({
        id: z.string().max(40),
        detail: z.string().max(500),
        source_quote: z.string().max(600),
        human_approved: z.boolean().default(false),
      })
    )
    .max(40)
    .default([]),
  approved_decisions: z
    .array(
      z.object({
        id: z.string().max(40),
        field: z.string().max(200),
        value: z.string().max(500),
      })
    )
    .max(40)
    .default([]),
  current_outputs: z
    .object({
      prompt: z.string().max(20_000).optional(),
      questionnaire: z.string().max(20_000).optional(),
      readme: z.string().max(20_000).optional(),
    })
    .default({}),
});
export type SyncEditRequest = z.infer<typeof SyncEditRequestSchema>;

export const SyncEditPatchSchema = z.object({
  artifact: z.enum(['prompt', 'questionnaire', 'readme', 'files', 'decisions', 'dod']),
  summary: z.string().min(1).max(400),
  before_excerpt: z.string().max(2000),
  after_excerpt: z.string().max(4000),
  proposed_content: z.string().max(20_000).optional(),
  touches_human_edit: z.boolean().default(false),
  requires_baseline_unlock: z.boolean().default(false),
});

export const SyncEditResponseSchema = z.object({
  summary: z.string().min(1).max(600),
  patches: z.array(SyncEditPatchSchema).max(6),
  conflicts: z
    .array(
      z.object({
        field: z.string().max(120),
        reason: z.string().max(400),
        severity: z.enum(['warning', 'blocking']).default('warning'),
      })
    )
    .max(20)
    .default([]),
  preserve_original_request: z.boolean().default(true),
  requires_user_approval: z.boolean().default(true),
});
export type SyncEditResponse = z.infer<typeof SyncEditResponseSchema>;

export const ArtifactManifestFileSchema = z.object({
  path: z.string().trim().min(1).max(180),
  content: z.string().max(250_000),
  group: z.string().max(60).optional(),
  modified: z.boolean().optional(),
});

export const ArtifactManifestSchema = z.object({
  project_id: z.string().min(1).max(120),
  artifact_version: z.number().int().min(1),
  updated_at: z.string().min(1),
  updated_actor: z.enum(['human', 'ai_approved', 'system']).default('human'),
  baseline_locked: z.boolean().default(false),
  elements: z.array(
    z.object({
      id: z.string().min(1).max(120),
      type: ArtifactElementTypeSchema,
      label: z.string().max(160).optional(),
      content: z.string().max(10_000),
      config: z.record(z.string(), z.unknown()).default({}),
      source_ref: z.string().max(80).optional(),
      human_edited: z.boolean().default(false),
      updated_at: z.string().optional(),
      updated_actor: z.enum(['human', 'ai_approved', 'system']).default('system'),
      version: z.number().int().min(1).default(1),
    })
  ),
  files: z.array(ArtifactManifestFileSchema).default([]),
});
