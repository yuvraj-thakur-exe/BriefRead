import { z } from 'zod';
import {
  OmittedPackFileSchema,
  PackageNeedsProfileSchema,
} from '@/lib/domain/project-packager';
import {
  BriefResponseSchema,
  DecideResponseSchema,
  MAX_REQUEST_CHARS,
  SCHEMA_VERSION,
} from '@/lib/schemas/brief';
import { UUIDSchema } from '@/lib/schemas/persistence';

export const BLUEPRINT_SECTION_FILENAMES = [
  'README.md',
  'MEMORY.md',
  'AGENTS.md',
  '01-AGENT-CONTRACT.md',
  '02-PRD.md',
  '03-ARCHITECTURE.md',
  '04-DESIGN-NAVIGATION.md',
  '05-WORKFLOWS.md',
  '06-API-CONTRACTS.md',
  '07-DATABASE.md',
  '08-BACKEND-INFRA-LB.md',
  '09-FRONTEND.md',
  '10-CLOUD-DEPLOYMENT.md',
  '11-LOGGING-SECURITY-PLAN.md',
  'DECISIONS.md',
  'TASKS.md',
  'TESTING.md',
] as const;

export type BlueprintSectionFilename = (typeof BLUEPRINT_SECTION_FILENAMES)[number];

export const BlueprintPresetSchema = z.enum([
  'tailored',
  'universal',
  'single_master',
  'multi_file_zip',
]);
export type BlueprintPreset = z.infer<typeof BlueprintPresetSchema>;

export const BlueprintGateModeSchema = z.enum([
  'strict',
  'allow_open_placeholders',
]);
export type BlueprintGateMode = z.infer<typeof BlueprintGateModeSchema>;

export const BlueprintStackOverridesSchema = z.object({
  frontend: z.string().trim().max(120).optional(),
  backend: z.string().trim().max(120).optional(),
  database: z.string().trim().max(120).optional(),
  auth: z.string().trim().max(120).optional(),
  hosting: z.string().trim().max(120).optional(),
});
export type BlueprintStackOverrides = z.infer<typeof BlueprintStackOverridesSchema>;

export const GenerateBlueprintRequestSchema = z.object({
  brief: BriefResponseSchema,
  locked_baseline: BriefResponseSchema.nullable().optional(),
  preset: BlueprintPresetSchema.default('universal'),
  gate_mode: BlueprintGateModeSchema.default('allow_open_placeholders'),
  stack: BlueprintStackOverridesSchema.default({}),
  project_title: z.string().trim().max(180).optional(),
  prefer_ai: z.boolean().default(true),
  preferred_provider: z.enum(['gemini', 'groq', 'openrouter']).optional(),
  allow_cloud_fallback: z.boolean().optional(),
});
export type GenerateBlueprintRequest = z.infer<typeof GenerateBlueprintRequestSchema>;

export const BlueprintSectionSchema = z.object({
  filename: z.string().min(1).max(160),
  title: z.string().min(1).max(160),
  summary: z.string().min(1).max(400),
  content: z.string().min(1),
});
export type BlueprintSection = z.infer<typeof BlueprintSectionSchema>;

export const BlueprintPromptPackSchema = z.object({
  schema_version: z.literal(SCHEMA_VERSION),
  request_id: z.string().min(1).max(120),
  project_title: z.string().min(1).max(180),
  preset: BlueprintPresetSchema,
  gate_mode: BlueprintGateModeSchema,
  gate_verdict: z.enum(['allow', 'clarify', 'block', 'quarantine']),
  verified_requirement_count: z.number().int().min(0),
  open_decision_count: z.number().int().min(0),
  open_decisions: z.array(z.string()),
  baseline_locked: z.boolean(),
  generation_mode: z.enum(['ai', 'deterministic']),
  provider_metadata: z.object({
    provider: z.string().min(1),
    model: z.string().min(1),
    duration_ms: z.number().int().min(0),
  }),
  sections: z.array(BlueprintSectionSchema).min(1),
  package_profile: PackageNeedsProfileSchema.optional(),
  omitted_files: z.array(OmittedPackFileSchema).optional(),
  master_prompt_markdown: z.string().min(1),
});
export type BlueprintPromptPack = z.infer<typeof BlueprintPromptPackSchema>;

export const DecisionApiRequestSchema = z.object({
  original_request: z
    .string()
    .refine((v) => v.trim().length > 0, 'Paste a client request before scoring.')
    .refine((v) => v.length <= MAX_REQUEST_CHARS, 'Client request exceeds character limit.'),
  workspace_id: UUIDSchema.optional(),
  brief_id: z.string().trim().min(1).max(120).optional(),
});
export type DecisionApiRequest = z.infer<typeof DecisionApiRequestSchema>;

export const DecisionApiResponseSchema = z.object({
  request_id: z.string().min(1),
  verdict: z.enum(['allow', 'clarify', 'block', 'quarantine']),
  reason_codes: z.array(z.string()),
  open_decisions: z.array(z.string()),
  precheck: DecideResponseSchema,
  decision_2_signals: DecideResponseSchema.shape.decision_2_signals.optional(),
  recommended_action: z.enum(['proceed', 'clarify_first', 'block_safety', 'review_injection']).optional(),
  deterministic_first_applied: z.boolean().optional(),
  duration_ms: z.number().int().min(0),
});
export type DecisionApiResponse = z.infer<typeof DecisionApiResponseSchema>;
