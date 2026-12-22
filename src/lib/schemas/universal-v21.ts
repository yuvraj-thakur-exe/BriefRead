import { z } from 'zod';
import { UniversalAnalysisResultSchema } from '@/lib/schemas/universal';

export const AssetUploadStatusSchema = z.enum(['pending', 'uploaded', 'failed', 'deleted']);
export type AssetUploadStatus = z.infer<typeof AssetUploadStatusSchema>;

export const AssetAnalysisStatusSchema = z.enum([
  'uploaded',
  'pending_analysis',
  'analyzing',
  'analyzed',
  'failed',
  'skipped',
]);
export type AssetAnalysisStatus = z.infer<typeof AssetAnalysisStatusSchema>;

export const RequirementClassificationSchema = z.enum([
  'confirmed',
  'provisional',
  'requested_unapproved',
  'unclear',
  'conflicting',
  'missing',
  'human_approved',
  'rejected',
  'deferred',
  'ai_recommendation',
]);
export type RequirementClassification = z.infer<typeof RequirementClassificationSchema>;

export const StructuredUniversalRequirementSchema = z.object({
  id: z.string().min(1).max(80),
  description: z.string().min(1).max(600),
  category: z.string().min(1).max(80),
  workstream: z.string().min(1).max(80),
  source_text: z.string().max(1000).nullable(),
  evidence_ref: z.string().max(120).nullable(),
  evidence_verified: z.boolean(),
  classification: RequirementClassificationSchema,
  confidence: z.number().min(0).max(1).nullable(),
  approval_status: z.enum(['pending', 'approved', 'rejected', 'deferred']),
  related_decision_ids: z.array(z.string()).default([]),
});
export type StructuredUniversalRequirement = z.infer<typeof StructuredUniversalRequirementSchema>;

export const PersistentProjectAssetSchema = z.object({
  id: z.string().min(1).max(80),
  project_id: z.string().min(1).max(120),
  workspace_id: z.string().uuid().nullable().optional(),
  owner_id: z.string().max(120).nullable().optional(),
  original_filename: z.string().min(1).max(260),
  object_key: z.string().min(1).max(400),
  storage_provider: z.enum(['r2', 's3', 'firebase']),
  content_type: z.string().min(1).max(160),
  file_size: z.number().int().min(0),
  checksum_sha256: z.string().regex(/^[a-f0-9]{64}$/i).nullable().optional(),
  asset_category: z.string().min(1).max(80).default('reference'),
  workstream_id: z.string().max(80).nullable().optional(),
  deliverable_id: z.string().max(80).nullable().optional(),
  description: z.string().max(500).default(''),
  version: z.number().int().min(1).default(1),
  origin: z.enum(['client_provided', 'freelancer_created']).default('client_provided'),
  upload_status: AssetUploadStatusSchema,
  analysis_status: AssetAnalysisStatusSchema,
  analysis_error: z.string().max(500).nullable().optional(),
  intent_expires_at: z.string().nullable().optional(),
  duplicate_of_asset_id: z.string().max(80).nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
  deleted_at: z.string().nullable().optional(),
});
export type PersistentProjectAsset = z.infer<typeof PersistentProjectAssetSchema>;

export const UniversalAnalysisRecordSchema = z.object({
  id: z.string().min(1).max(120),
  project_id: z.string().min(1).max(120),
  workspace_id: z.string().uuid().nullable().optional(),
  owner_id: z.string().max(120).nullable().optional(),
  source_revision: z.number().int().min(1),
  analysis_revision: z.number().int().min(1),
  source_sha256: z.string().regex(/^[a-f0-9]{64}$/i),
  analysis_mode: z.enum(['llm', 'heuristic_fallback']),
  llm_used: z.boolean(),
  provider: z.string().min(1).max(64),
  model: z.string().min(1).max(120),
  prompt_version: z.string().min(1).max(40),
  status: z.enum(['completed', 'heuristic_fallback', 'failed']),
  fallback_reason: z.string().max(500).nullable().optional(),
  cache_hit: z.boolean().default(false),
  validation_errors: z.array(z.string()).default([]),
  decision_signals: z.record(z.string(), z.unknown()).nullable().optional(),
  entailment_summary: z.record(z.string(), z.unknown()).nullable().optional(),
  structured_requirements: z.array(StructuredUniversalRequirementSchema).default([]),
  result: UniversalAnalysisResultSchema,
  created_at: z.string(),
  updated_at: z.string(),
});
export type UniversalAnalysisRecord = z.infer<typeof UniversalAnalysisRecordSchema>;

export const UploadIntentRequestSchema = z.object({
  project_id: z.string().min(1).max(120),
  workspace_id: z.string().uuid().nullable().optional(),
  filename: z.string().min(1).max(260),
  content_type: z.string().min(3).max(160),
  file_size: z.number().int().positive(),
  checksum_sha256: z.string().regex(/^[a-f0-9]{64}$/i).optional(),
  asset_category: z.string().min(1).max(80).default('reference'),
  workstream_id: z.string().max(80).nullable().optional(),
  deliverable_id: z.string().max(80).nullable().optional(),
  description: z.string().max(500).default(''),
  origin: z.enum(['client_provided', 'freelancer_created']).default('client_provided'),
});

export const CompleteUploadRequestSchema = z.object({
  asset_id: z.string().min(1).max(80),
  project_id: z.string().min(1).max(120),
  workspace_id: z.string().uuid().nullable().optional(),
  checksum_sha256: z.string().regex(/^[a-f0-9]{64}$/i).optional(),
  /** Optional base64 sample header bytes (up to 64 KB) for server-side magic-byte sniffing. */
  header_sample_base64: z.string().max(90_000).optional(),
});
