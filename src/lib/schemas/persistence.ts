import { z } from 'zod';
import {
  AuditEventSchema,
  BriefResponseSchema,
  ProjectTypeSchema,
} from '@/lib/schemas/brief';
import { ChangeOrderResponseSchema } from '@/lib/schemas/change-order';

export const UUIDSchema = z.string().uuid();

export const WorkspaceRoleSchema = z.enum(['owner', 'admin', 'editor', 'viewer']);
export type WorkspaceRole = z.infer<typeof WorkspaceRoleSchema>;

export const AccountStatusSchema = z.enum(['active', 'deleting']);
export type AccountStatus = z.infer<typeof AccountStatusSchema>;

export const UserProfileSchema = z.object({
  id: UUIDSchema,
  firebase_uid: z.string().min(1).max(128).nullable().optional(),
  display_name: z.string().max(120).nullable(),
  avatar_url: z.string().max(500).nullable(),
  status: AccountStatusSchema,
  created_at: z.string(),
  updated_at: z.string(),
});
export type UserProfile = z.infer<typeof UserProfileSchema>;

export const WorkspaceSummarySchema = z.object({
  id: UUIDSchema,
  name: z.string().trim().min(1).max(120),
  created_by: UUIDSchema.nullable(),
  personal_owner_id: UUIDSchema.nullable(),
  role: WorkspaceRoleSchema,
  member_count: z.number().int().min(1).optional(),
  created_at: z.string(),
});
export type WorkspaceSummary = z.infer<typeof WorkspaceSummarySchema>;

export const WorkspaceMemberSchema = z.object({
  workspace_id: UUIDSchema,
  user_id: UUIDSchema,
  display_name: z.string().max(120).nullable(),
  avatar_url: z.string().max(500).nullable(),
  email: z.string().email().nullable().optional(),
  role: WorkspaceRoleSchema,
  created_at: z.string(),
});
export type WorkspaceMember = z.infer<typeof WorkspaceMemberSchema>;

export const InviteRoleSchema = z.enum(['admin', 'editor', 'viewer']);
export type InviteRole = z.infer<typeof InviteRoleSchema>;

export const WorkspaceInviteStatusSchema = z.enum([
  'pending',
  'accepted',
  'revoked',
  'expired',
]);
export type WorkspaceInviteStatus = z.infer<typeof WorkspaceInviteStatusSchema>;

export const WorkspaceInviteSchema = z.object({
  id: UUIDSchema,
  workspace_id: UUIDSchema,
  email: z.string().email().max(320),
  role: InviteRoleSchema,
  status: WorkspaceInviteStatusSchema,
  invited_by: UUIDSchema.nullable().optional(),
  revoked_at: z.string().nullable().optional(),
  revocation_reason: z.string().max(120).nullable().optional(),
  accepted_by: UUIDSchema.nullable().optional(),
  accepted_at: z.string().nullable().optional(),
  created_at: z.string(),
  expires_at: z.string(),
});
export type WorkspaceInvite = z.infer<typeof WorkspaceInviteSchema>;

export const SaveConsentSchema = z.object({
  accepted_at: z.string().min(1),
  policy_version: z.string().min(1).max(40),
  store_raw_request: z.boolean(),
});
export type SaveConsent = z.infer<typeof SaveConsentSchema>;

export const AttributedAuditEventSchema = AuditEventSchema.extend({
  actor_user_id: UUIDSchema.optional(),
  actor_name: z.string().max(120).optional(),
  actor_role: WorkspaceRoleSchema.optional(),
});
export type AttributedAuditEvent = z.infer<typeof AttributedAuditEventSchema>;

export const BriefPersistStatusSchema = z.enum([
  'draft',
  'active',
  'baseline_locked',
  'archived',
]);
export type BriefPersistStatus = z.infer<typeof BriefPersistStatusSchema>;

export const StoredBriefSummarySchema = z.object({
  brief_id: z.string().min(1).max(120),
  workspace_id: UUIDSchema,
  title: z.string().trim().min(1).max(180),
  status: BriefPersistStatusSchema,
  version: z.number().int().min(1),
  pinned: z.boolean(),
  store_raw_request: z.boolean(),
  project_type: ProjectTypeSchema,
  confirmed_count: z.number().int().min(0),
  missing_count: z.number().int().min(0),
  locked_baseline_snapshot_id: z.string().nullable(),
  locked_baseline_at: z.string().nullable(),
  created_by_supabase_user_id: UUIDSchema,
  updated_by_supabase_user_id: UUIDSchema,
  created_at: z.string(),
  updated_at: z.string(),
});
export type StoredBriefSummary = z.infer<typeof StoredBriefSummarySchema>;

export const StoredBriefDocumentSchema = z.object({
  brief_id: z.string().min(1).max(120),
  workspace_id: UUIDSchema,
  creation_request_id: z.string().min(1).max(120).optional(),
  created_by_supabase_user_id: UUIDSchema,
  updated_by_supabase_user_id: UUIDSchema,
  title: z.string().trim().min(1).max(180),
  status: BriefPersistStatusSchema,
  version: z.number().int().min(1),
  pinned: z.boolean(),
  store_raw_request: z.boolean(),
  raw_request_sha256: z.string().regex(/^[a-f0-9]{64}$/i).optional(),
  brief: BriefResponseSchema,
  audit_events: z.array(AttributedAuditEventSchema).default([]),
  locked_baseline_snapshot_id: z.string().nullable(),
  locked_baseline_at: z.string().nullable(),
  saved_consent: SaveConsentSchema,
  created_at: z.string(),
  updated_at: z.string(),
});
export type StoredBriefDocument = z.infer<typeof StoredBriefDocumentSchema>;

export const BaselineSnapshotDocumentSchema = z.object({
  snapshot_id: z.string().min(1).max(120),
  workspace_id: UUIDSchema,
  brief_id: z.string().min(1).max(120),
  version: z.number().int().min(1),
  baseline_hash: z.string().regex(/^[a-f0-9]{64}$/i),
  snapshot_payload: BriefResponseSchema,
  locked_by_supabase_user_id: UUIDSchema,
  locked_by_name: z.string().max(120).optional(),
  locked_at: z.string(),
});
export type BaselineSnapshotDocument = z.infer<typeof BaselineSnapshotDocumentSchema>;

export const ChangeOrderStatusSchema = z.enum(['draft', 'applied', 'rejected']);
export type ChangeOrderStatus = z.infer<typeof ChangeOrderStatusSchema>;

export const ChangeOrderDiffSummarySchema = z.object({
  added_count: z.number().int().min(0),
  modified_count: z.number().int().min(0),
  removed_count: z.number().int().min(0),
  risk_level: z.enum(['low', 'medium', 'high']),
});
export type ChangeOrderDiffSummary = z.infer<typeof ChangeOrderDiffSummarySchema>;

export const ChangeOrderChangeItemSchema = z.object({
  id: z.string().min(1).max(120),
  field_path: z.string().min(1).max(200),
  change_type: z.enum(['added', 'modified', 'removed', 'clarification_needed']),
  baseline_value: z.unknown().nullable().optional(),
  proposed_value: z.unknown().nullable().optional(),
  verbatim_quote: z.string().nullable(),
  verified: z.boolean(),
  impact_note: z.string().max(1000),
});
export type ChangeOrderChangeItem = z.infer<typeof ChangeOrderChangeItemSchema>;

export const ChangeOrderDocumentSchema = z.object({
  change_order_id: z.string().min(1).max(120),
  workspace_id: UUIDSchema,
  brief_id: z.string().min(1).max(120),
  baseline_snapshot_id: z.string().min(1).max(120).nullable().optional(),
  baseline_version: z.number().int().min(1),
  creation_request_id: z.string().min(1).max(120).optional(),
  store_raw_request: z.boolean(),
  followup_input_raw: z.string().nullable().optional(),
  followup_input_sha256: z.string().regex(/^[a-f0-9]{64}$/i),
  status: ChangeOrderStatusSchema,
  applied_brief_version: z.number().int().min(1).nullable().optional(),
  applied_by: UUIDSchema.nullable().optional(),
  applied_at: z.string().nullable().optional(),
  diff_summary: ChangeOrderDiffSummarySchema,
  changes: z.array(ChangeOrderChangeItemSchema),
  analysis: ChangeOrderResponseSchema.optional(),
  created_by: UUIDSchema,
  created_at: z.string(),
  updated_at: z.string(),
});
export type ChangeOrderDocument = z.infer<typeof ChangeOrderDocumentSchema>;

export const CreateChangeOrderRequestSchema = z.object({
  workspace_id: UUIDSchema,
  followup_request: z.string().trim().min(1).max(20_000),
  store_raw_request: z.boolean().optional(),
  analysis: ChangeOrderResponseSchema.optional(),
});
export type CreateChangeOrderRequest = z.infer<typeof CreateChangeOrderRequestSchema>;

export const UpdateChangeOrderStatusRequestSchema = z
  .object({
    workspace_id: UUIDSchema,
    status: z.enum(['applied', 'rejected']),
    expected_brief_version: z.number().int().min(1).optional(),
    brief_patch: BriefResponseSchema.partial().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.status === 'applied' && val.expected_brief_version === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'expected_brief_version is required when applying a change order.',
        path: ['expected_brief_version'],
      });
    }
  });
export type UpdateChangeOrderStatusRequest = z.infer<typeof UpdateChangeOrderStatusRequestSchema>;

export const DecisionGateStageSchema = z.enum([
  'intake_gate',
  'extraction_verify',
  'claim_entailment_audit',
  'change_order_gate',
  'prompt_boundary_audit',
  'universal_analysis_gate',
  'baseline_lock',
]);
export type DecisionGateStage = z.infer<typeof DecisionGateStageSchema>;

export const DecisionGateDecisionSchema = z.enum(['allow', 'clarify', 'block', 'quarantine']);
export type DecisionGateDecision = z.infer<typeof DecisionGateDecisionSchema>;

export const DecisionGateEventDocumentSchema = z.object({
  event_id: z.string().min(1).max(120),
  workspace_id: UUIDSchema,
  brief_id: z.string().min(1).max(120).nullable(),
  change_order_id: z.string().min(1).max(120).nullable().optional(),
  stage: DecisionGateStageSchema,
  decision: DecisionGateDecisionSchema,
  reason_codes: z.array(z.string().min(1).max(80)).default([]),
  model_id: z.string().min(1).max(120),
  input_sha256: z.string().regex(/^[a-f0-9]{64}$/i),
  metrics: z
    .object({
      quote_total: z.number().int().min(0).optional(),
      quote_verified: z.number().int().min(0).optional(),
      entailment_flagged: z.number().int().min(0).optional(),
      input_tokens: z.number().int().min(0).optional(),
      output_tokens: z.number().int().min(0).optional(),
      latency_ms: z.number().int().min(0).optional(),
    })
    .default({}),
  actor_user_id: UUIDSchema,
  created_at: z.string(),
});
export type DecisionGateEventDocument = z.infer<typeof DecisionGateEventDocumentSchema>;

export const TransferOwnershipRequestSchema = z.object({
  new_owner_user_id: UUIDSchema,
});
export type TransferOwnershipRequest = z.infer<typeof TransferOwnershipRequestSchema>;

export const AccountDeleteRequestSchema = z.object({
  force_delete_workspace_ids: z.array(UUIDSchema).max(100).default([]),
});
export type AccountDeleteRequest = z.infer<typeof AccountDeleteRequestSchema>;

export const BlockingWorkspaceSchema = z.object({
  workspace_id: UUIDSchema,
  name: z.string().min(1).max(120),
  member_count: z.number().int().min(2),
  transfer_candidates: z.array(WorkspaceMemberSchema),
});
export type BlockingWorkspace = z.infer<typeof BlockingWorkspaceSchema>;

export const SaveBriefRequestSchema = z.object({
  workspace_id: UUIDSchema,
  brief_id: z.string().min(1).max(120).optional(),
  expected_version: z.number().int().min(1).optional(),
  title: z.string().trim().min(1).max(180),
  pinned: z.boolean().optional(),
  store_raw_request: z.boolean(),
  policy_version: z.string().min(1).max(40).default('2026-12-privacy-v1'),
  brief: BriefResponseSchema,
  audit_events: z.array(AttributedAuditEventSchema).default([]),
});
export type SaveBriefRequest = z.infer<typeof SaveBriefRequestSchema>;

export const LockBaselineRequestSchema = z.object({
  workspace_id: UUIDSchema,
  expected_version: z.number().int().min(1),
  brief: BriefResponseSchema.optional(),
});
export type LockBaselineRequest = z.infer<typeof LockBaselineRequestSchema>;

export const RBAC_PERMISSION_MATRIX: Record<
  WorkspaceRole,
  {
    canViewBrief: boolean;
    canEditBrief: boolean;
    canLockBaseline: boolean;
    canUnlockOrDeleteBrief: boolean;
    canManageMembers: boolean;
    canTransferOwnership: boolean;
    canDeleteWorkspace: boolean;
  }
> = {
  owner: {
    canViewBrief: true,
    canEditBrief: true,
    canLockBaseline: true,
    canUnlockOrDeleteBrief: true,
    canManageMembers: true,
    canTransferOwnership: true,
    canDeleteWorkspace: true,
  },
  admin: {
    canViewBrief: true,
    canEditBrief: true,
    canLockBaseline: true,
    canUnlockOrDeleteBrief: false,
    canManageMembers: true,
    canTransferOwnership: false,
    canDeleteWorkspace: false,
  },
  editor: {
    canViewBrief: true,
    canEditBrief: true,
    canLockBaseline: false,
    canUnlockOrDeleteBrief: false,
    canManageMembers: false,
    canTransferOwnership: false,
    canDeleteWorkspace: false,
  },
  viewer: {
    canViewBrief: true,
    canEditBrief: false,
    canLockBaseline: false,
    canUnlockOrDeleteBrief: false,
    canManageMembers: false,
    canTransferOwnership: false,
    canDeleteWorkspace: false,
  },
};
