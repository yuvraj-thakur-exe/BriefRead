import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { BriefReadyError } from '@/lib/ai/types';
import type { ChangeOrderResponse } from '@/lib/ai/change-order-service';
import { deleteFirebaseAuthUser } from '@/lib/auth/firebase-admin';
import type { AuthenticatedUser } from '@/lib/auth/request-auth';
import { verifySourceQuote } from '@/lib/domain/quote-verifier';
import { getMongoDb, isMongoDuplicateKeyError } from '@/lib/mongodb/client';
import { getSupabaseAdminClient } from '@/lib/supabase/server';
import type { BriefResponse } from '@/lib/schemas/brief';
import {
  BaselineSnapshotDocumentSchema,
  BlockingWorkspaceSchema,
  ChangeOrderDocumentSchema,
  DecisionGateEventDocumentSchema,
  InviteRoleSchema,
  StoredBriefDocumentSchema,
  StoredBriefSummarySchema,
  UserProfileSchema,
  WorkspaceInviteSchema,
  WorkspaceMemberSchema,
  WorkspaceRoleSchema,
  WorkspaceSummarySchema,
  type AttributedAuditEvent,
  type BaselineSnapshotDocument,
  type BlockingWorkspace,
  type ChangeOrderChangeItem,
  type ChangeOrderDiffSummary,
  type ChangeOrderDocument,
  type CreateChangeOrderRequest,
  type DecisionGateDecision,
  type DecisionGateEventDocument,
  type DecisionGateStage,
  type InviteRole,
  type LockBaselineRequest,
  type SaveBriefRequest,
  type StoredBriefDocument,
  type StoredBriefSummary,
  type UpdateChangeOrderStatusRequest,
  type UserProfile,
  type WorkspaceInvite,
  type WorkspaceMember,
  type WorkspaceRole,
  type WorkspaceSummary,
} from '@/lib/schemas/persistence';

export const REDACTED_REQUEST_PLACEHOLDER =
  '[Redacted per workspace privacy opt-in. Quotes verified prior to save.]';

export interface MongoBriefRecord {
  brief_id: string;
  workspace_id: string;
  creation_request_id?: string | null;
  created_by_supabase_user_id: string;
  updated_by_supabase_user_id: string;
  title: string;
  status: StoredBriefDocument['status'];
  version: number;
  pinned: boolean;
  store_raw_request: boolean;
  raw_request_sha256?: string;
  brief: BriefResponse;
  audit_events: AttributedAuditEvent[];
  locked_baseline_snapshot_id: string | null;
  locked_baseline_at: string | null;
  last_applied_change_order_id?: string | null;
  saved_consent: StoredBriefDocument['saved_consent'];
  created_at: Date;
  updated_at: Date;
}

export interface MongoChangeOrderRecord {
  change_order_id: string;
  workspace_id: string;
  brief_id: string;
  baseline_snapshot_id: string | null;
  baseline_version: number;
  creation_request_id?: string | null;
  store_raw_request: boolean;
  followup_input_raw: string | null;
  followup_input_sha256: string;
  status: 'draft' | 'applied' | 'rejected';
  applied_brief_version?: number | null;
  applied_by?: string | null;
  applied_at?: string | null;
  diff_summary: ChangeOrderDiffSummary;
  changes: ChangeOrderChangeItem[];
  analysis?: ChangeOrderResponse;
  created_by: string;
  created_at: Date;
  updated_at: Date;
}

export interface MongoDecisionGateEventRecord {
  event_id: string;
  workspace_id: string;
  brief_id: string | null;
  change_order_id?: string | null;
  stage: DecisionGateStage;
  decision: DecisionGateDecision;
  reason_codes: string[];
  model_id: string;
  input_sha256: string;
  metrics: {
    quote_total?: number;
    quote_verified?: number;
    entailment_flagged?: number;
    input_tokens?: number;
    output_tokens?: number;
    latency_ms?: number;
  };
  actor_user_id: string;
  created_at: Date;
}

export interface MongoBaselineSnapshotRecord {
  snapshot_id: string;
  workspace_id: string;
  brief_id: string;
  version: number;
  baseline_hash: string;
  snapshot_payload: BriefResponse;
  locked_by_supabase_user_id: string;
  locked_by_name?: string;
  locked_at: string;
  created_at: Date;
}

export interface AuditEventWriteInput {
  workspace_id: string | null;
  actor_user_id: string;
  event_type: string;
  target_type?: string;
  target_id?: string;
  metadata?: Record<string, unknown>;
}

export interface SupabaseStoreAdapter {
  upsertProfile(input: {
    id: string;
    display_name: string | null;
    avatar_url: string | null;
  }): Promise<UserProfile>;
  upsertProfileForFirebase?(input: {
    firebase_uid: string;
    display_name: string | null;
    avatar_url: string | null;
  }): Promise<UserProfile>;
  getProfileById(userId: string): Promise<UserProfile | null>;
  deleteFirebaseUser?(firebaseUid: string): Promise<void>;
  markProfileDeleting(userId: string): Promise<void>;
  findPersonalWorkspace(userId: string): Promise<{ id: string; name: string; created_by: string | null; personal_owner_id: string | null; created_at: string } | null>;
  listPersonalWorkspaceIds(userId: string): Promise<string[]>;
  createWorkspace(input: {
    name: string;
    created_by: string;
    personal_owner_id: string | null;
  }): Promise<{ id: string; name: string; created_by: string | null; personal_owner_id: string | null; created_at: string }>;
  deleteWorkspace(workspaceId: string): Promise<void>;
  ensureMembership(workspaceId: string, userId: string, role: WorkspaceRole): Promise<void>;
  getMemberRole(workspaceId: string, userId: string): Promise<WorkspaceRole | null>;
  listUserWorkspaces(userId: string): Promise<WorkspaceSummary[]>;
  listWorkspaceMembers(workspaceId: string): Promise<WorkspaceMember[]>;
  updateMemberRole(workspaceId: string, userId: string, role: WorkspaceRole): Promise<void>;
  deleteMember(workspaceId: string, userId: string): Promise<void>;
  listWorkspaceInvites(workspaceId: string): Promise<WorkspaceInvite[]>;
  findPendingInvitesByEmail(email: string): Promise<WorkspaceInvite[]>;
  findPendingInvite(workspaceId: string, email: string): Promise<WorkspaceInvite | null>;
  expireStaleInvites(workspaceId: string, email: string): Promise<number>;
  revokePendingInvitesByCreator(input: {
    workspaceId?: string;
    invitedBy: string;
    reason: string;
  }): Promise<number>;
  acceptInvitesForUser(
    userId: string,
    verifiedEmail: string
  ): Promise<Array<{ workspace_id: string; role: InviteRole }>>;
  createInvite(input: {
    workspace_id: string;
    email: string;
    role: InviteRole;
    invited_by: string;
    token_hash?: string;
  }): Promise<WorkspaceInvite>;
  updateInviteStatus(
    inviteId: string,
    workspaceId: string,
    status: 'accepted' | 'revoked' | 'expired',
    options?: { revocationReason?: string }
  ): Promise<boolean>;
  transferWorkspaceOwnership(
    workspaceId: string,
    callerId: string,
    newOwnerId: string
  ): Promise<{ workspace_id: string; previous_owner_id: string; new_owner_id: string }>;
  appendAuditEvent(input: AuditEventWriteInput): Promise<void>;
  findPendingOutboxEvent(
    userId: string,
    eventType: string
  ): Promise<{ id: string; payload: Record<string, unknown> } | null>;
  enqueueOutboxEvent(input: {
    event_type: string;
    aggregate_user_id: string;
    payload: Record<string, unknown>;
  }): Promise<string>;
  completeOutboxEvent(eventId: string): Promise<void>;
  deleteAuthUser(userId: string): Promise<void>;
}

export interface MongoStoreAdapter {
  listBriefsByWorkspace(workspaceId: string): Promise<MongoBriefRecord[]>;
  findBrief(workspaceId: string, briefId: string): Promise<MongoBriefRecord | null>;
  findBriefByCreationRequestId(
    workspaceId: string,
    creationRequestId: string
  ): Promise<MongoBriefRecord | null>;
  insertBrief(doc: MongoBriefRecord): Promise<void>;
  replaceBriefWithVersion(
    workspaceId: string,
    briefId: string,
    expectedVersion: number,
    updatedDoc: MongoBriefRecord
  ): Promise<boolean>;
  deleteBriefCascade(workspaceId: string, briefId: string): Promise<boolean>;
  getLatestSnapshotVersion(workspaceId: string, briefId: string): Promise<number>;
  findBaselineSnapshot(
    workspaceId: string,
    snapshotId: string
  ): Promise<MongoBaselineSnapshotRecord | null>;
  insertBaselineSnapshot(doc: MongoBaselineSnapshotRecord): Promise<void>;
  findChangeOrder(
    workspaceId: string,
    briefId: string,
    changeOrderId: string
  ): Promise<MongoChangeOrderRecord | null>;
  findChangeOrderByCreationRequestId(
    workspaceId: string,
    briefId: string,
    creationRequestId: string
  ): Promise<MongoChangeOrderRecord | null>;
  listChangeOrders(
    workspaceId: string,
    briefId: string,
    options: { limit: number; cursor?: string }
  ): Promise<MongoChangeOrderRecord[]>;
  insertChangeOrder(doc: MongoChangeOrderRecord): Promise<void>;
  updateChangeOrder(
    workspaceId: string,
    briefId: string,
    changeOrderId: string,
    expectedStatus: MongoChangeOrderRecord['status'],
    patch: Partial<MongoChangeOrderRecord>
  ): Promise<MongoChangeOrderRecord | null>;
  insertDecisionGateEvent(doc: MongoDecisionGateEventRecord): Promise<void>;
  listDecisionGateEvents(
    workspaceId: string,
    briefId: string,
    limit: number
  ): Promise<MongoDecisionGateEventRecord[]>;
  deleteAllWorkspaceDocuments(workspaceId: string): Promise<{
    briefs: number;
    baseline_snapshots: number;
    change_orders: number;
    decision_gate_events: number;
  }>;
}

function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function stableJsonHash(value: unknown): string {
  return sha256Hex(JSON.stringify(value));
}

function toStoredBriefDocument(record: MongoBriefRecord): StoredBriefDocument {
  return StoredBriefDocumentSchema.parse({
    brief_id: record.brief_id,
    workspace_id: record.workspace_id,
    ...(record.creation_request_id ? { creation_request_id: record.creation_request_id } : {}),
    created_by_supabase_user_id: record.created_by_supabase_user_id,
    updated_by_supabase_user_id: record.updated_by_supabase_user_id,
    title: record.title,
    status: record.status,
    version: record.version,
    pinned: record.pinned,
    store_raw_request: record.store_raw_request,
    ...(record.raw_request_sha256 ? { raw_request_sha256: record.raw_request_sha256 } : {}),
    brief: record.brief,
    audit_events: record.audit_events ?? [],
    locked_baseline_snapshot_id: record.locked_baseline_snapshot_id ?? null,
    locked_baseline_at: record.locked_baseline_at ?? null,
    saved_consent: record.saved_consent,
    created_at: record.created_at instanceof Date ? record.created_at.toISOString() : String(record.created_at),
    updated_at: record.updated_at instanceof Date ? record.updated_at.toISOString() : String(record.updated_at),
  });
}

function toStoredBriefSummary(record: MongoBriefRecord): StoredBriefSummary {
  const confirmedCount = (record.brief?.confirmed_items ?? []).filter((item) => !item.dismissed).length;
  const missingCount = (record.brief?.missing_decisions ?? []).filter((item) => !item.dismissed).length;

  return StoredBriefSummarySchema.parse({
    brief_id: record.brief_id,
    workspace_id: record.workspace_id,
    title: record.title,
    status: record.status,
    version: record.version,
    pinned: record.pinned,
    store_raw_request: record.store_raw_request,
    project_type: record.brief?.decision_gate?.project_type ?? 'other',
    confirmed_count: confirmedCount,
    missing_count: missingCount,
    locked_baseline_snapshot_id: record.locked_baseline_snapshot_id ?? null,
    locked_baseline_at: record.locked_baseline_at ?? null,
    created_by_supabase_user_id: record.created_by_supabase_user_id,
    updated_by_supabase_user_id: record.updated_by_supabase_user_id,
    created_at: record.created_at instanceof Date ? record.created_at.toISOString() : String(record.created_at),
    updated_at: record.updated_at instanceof Date ? record.updated_at.toISOString() : String(record.updated_at),
  });
}

function redactBriefPayload(brief: BriefResponse): BriefResponse {
  return {
    ...brief,
    original_request: REDACTED_REQUEST_PLACEHOLDER,
  };
}

const FORBIDDEN_GATE_RAW_KEYS = [
  'raw_request',
  'original_request',
  'followup_input_raw',
  'source_text',
] as const;

function toChangeOrderDocument(record: MongoChangeOrderRecord): ChangeOrderDocument {
  return ChangeOrderDocumentSchema.parse({
    change_order_id: record.change_order_id,
    workspace_id: record.workspace_id,
    brief_id: record.brief_id,
    baseline_snapshot_id: record.baseline_snapshot_id ?? null,
    baseline_version: record.baseline_version,
    ...(record.creation_request_id ? { creation_request_id: record.creation_request_id } : {}),
    store_raw_request: record.store_raw_request,
    followup_input_raw: record.followup_input_raw ?? null,
    followup_input_sha256: record.followup_input_sha256,
    status: record.status,
    applied_brief_version: record.applied_brief_version ?? null,
    applied_by: record.applied_by ?? null,
    applied_at: record.applied_at ?? null,
    diff_summary: record.diff_summary,
    changes: record.changes,
    ...(record.analysis ? { analysis: record.analysis } : {}),
    created_by: record.created_by,
    created_at:
      record.created_at instanceof Date ? record.created_at.toISOString() : String(record.created_at),
    updated_at:
      record.updated_at instanceof Date ? record.updated_at.toISOString() : String(record.updated_at),
  });
}

function toDecisionGateEventDocument(
  record: MongoDecisionGateEventRecord
): DecisionGateEventDocument {
  return DecisionGateEventDocumentSchema.parse({
    event_id: record.event_id,
    workspace_id: record.workspace_id,
    brief_id: record.brief_id ?? null,
    change_order_id: record.change_order_id ?? null,
    stage: record.stage,
    decision: record.decision,
    reason_codes: record.reason_codes ?? [],
    model_id: record.model_id,
    input_sha256: record.input_sha256,
    metrics: record.metrics ?? {},
    actor_user_id: record.actor_user_id,
    created_at:
      record.created_at instanceof Date ? record.created_at.toISOString() : String(record.created_at),
  });
}

function buildChangeOrderDiff(
  analysis: ChangeOrderResponse | undefined,
  effectiveStoreRaw: boolean,
  followupRequest: string
): {
  diff_summary: ChangeOrderDiffSummary;
  changes: ChangeOrderChangeItem[];
  stored_analysis?: ChangeOrderResponse;
} {
  if (!analysis) {
    return {
      diff_summary: {
        added_count: 0,
        modified_count: 0,
        removed_count: 0,
        risk_level: 'low',
      },
      changes: [],
    };
  }

  // Deterministically re-verify every delta quote server-side against followupRequest
  const verifiedFlags = analysis.deltas.map((delta) =>
    Boolean(delta.source_quote && verifySourceQuote(followupRequest, delta.source_quote).matched)
  );

  const changes: ChangeOrderChangeItem[] = analysis.deltas.map((delta, idx) => ({
    id: delta.id,
    field_path:
      delta.related_baseline_ids.length > 0
        ? `brief.items.${delta.related_baseline_ids[0]}`
        : `brief.scope.${delta.id}`,
    change_type:
      delta.change_type === 'unclear_change' ? 'clarification_needed' : delta.change_type,
    baseline_value: delta.related_baseline_ids.length > 0 ? delta.related_baseline_ids : null,
    proposed_value: delta.summary,
    verbatim_quote: effectiveStoreRaw ? delta.source_quote || null : null,
    verified: verifiedFlags[idx] ?? false,
    impact_note: delta.impact_note,
  }));

  let addedCount = 0;
  let modifiedCount = 0;
  let removedCount = 0;
  let clarificationCount = 0;

  for (const ch of changes) {
    if (ch.change_type === 'added') addedCount += 1;
    else if (ch.change_type === 'modified') modifiedCount += 1;
    else if (ch.change_type === 'removed') removedCount += 1;
    else clarificationCount += 1;
  }

  const riskLevel: ChangeOrderDiffSummary['risk_level'] =
    removedCount > 0 || addedCount + modifiedCount + clarificationCount >= 4
      ? 'high'
      : analysis.is_scope_change_detected || addedCount + modifiedCount > 0
        ? 'medium'
        : 'low';

  const storedAnalysis: ChangeOrderResponse = effectiveStoreRaw
    ? {
        ...analysis,
        deltas: analysis.deltas.map((d, idx) => ({
          ...d,
          verified: verifiedFlags[idx] ?? false,
        })),
      }
    : {
        ...analysis,
        deltas: analysis.deltas.map((d, idx) => ({
          ...d,
          source_quote: '',
          verified: verifiedFlags[idx] ?? false,
        })),
        draft_change_order_note: '[Redacted per workspace privacy opt-in.]',
      };

  return {
    diff_summary: {
      added_count: addedCount,
      modified_count: modifiedCount,
      removed_count: removedCount,
      risk_level: riskLevel,
    },
    changes,
    stored_analysis: storedAnalysis,
  };
}

function safeParseCursorDate(cursor?: string): Date | null {
  if (!cursor) return null;
  const parsed = new Date(cursor);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export class PersistenceService {
  constructor(
    private readonly supabase: SupabaseStoreAdapter,
    private readonly mongo: MongoStoreAdapter
  ) {}

  private async assertRole(
    user: AuthenticatedUser,
    workspaceId: string,
    allowedRoles: readonly WorkspaceRole[]
  ): Promise<WorkspaceRole> {
    const role = await this.supabase.getMemberRole(workspaceId, user.id);
    if (!role || !allowedRoles.includes(role)) {
      throw new BriefReadyError({
        code: 'FORBIDDEN',
        message: 'You do not have permission to perform this action in this workspace.',
        status: 403,
        retryable: false,
      });
    }
    return role;
  }

  async bootstrapUserWorkspaces(
    user: AuthenticatedUser,
    options: { preferredWorkspaceId?: string } = {}
  ): Promise<{
    profile: UserProfile;
    workspaces: WorkspaceSummary[];
    active_workspace_id: string;
  }> {
    const profile =
      user.firebaseUid && this.supabase.upsertProfileForFirebase
        ? await this.supabase.upsertProfileForFirebase({
            firebase_uid: user.firebaseUid,
            display_name: user.displayName,
            avatar_url: user.avatarUrl,
          })
        : await this.supabase.upsertProfile({
            id: user.id,
            display_name: user.displayName,
            avatar_url: user.avatarUrl,
          });

    const canonicalUserId = profile.id;

    if (profile.status === 'deleting') {
      throw new BriefReadyError({
        code: 'FORBIDDEN',
        message: 'This account is scheduled for deletion.',
        status: 403,
        retryable: false,
      });
    }

    let personal = await this.supabase.findPersonalWorkspace(canonicalUserId);
    if (!personal) {
      personal = await this.supabase.createWorkspace({
        name: 'Personal Workspace',
        created_by: canonicalUserId,
        personal_owner_id: canonicalUserId,
      });
    }
    await this.supabase.ensureMembership(personal.id, canonicalUserId, 'owner');

    if (user.email && user.emailVerified) {
      await this.supabase.acceptInvitesForUser(canonicalUserId, user.email.toLowerCase());
    }

    const workspaces = await this.supabase.listUserWorkspaces(canonicalUserId);
    const preferred =
      options.preferredWorkspaceId &&
      workspaces.some((w) => w.id === options.preferredWorkspaceId)
        ? options.preferredWorkspaceId
        : null;

    const activeWorkspaceId = preferred ?? personal.id ?? workspaces[0]?.id;
    return {
      profile,
      workspaces,
      active_workspace_id: activeWorkspaceId,
    };
  }

  async createTeamWorkspace(user: AuthenticatedUser, name: string): Promise<WorkspaceSummary> {
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > 120) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'Workspace name must be between 1 and 120 characters.',
        status: 400,
        retryable: false,
      });
    }

    const workspace = await this.supabase.createWorkspace({
      name: trimmed,
      created_by: user.id,
      personal_owner_id: null,
    });
    await this.supabase.ensureMembership(workspace.id, user.id, 'owner');
    await this.supabase.appendAuditEvent({
      workspace_id: workspace.id,
      actor_user_id: user.id,
      event_type: 'workspace_created',
      target_type: 'workspace',
      target_id: workspace.id,
      metadata: { kind: 'team' },
    });

    return WorkspaceSummarySchema.parse({
      id: workspace.id,
      name: workspace.name,
      created_by: workspace.created_by,
      personal_owner_id: workspace.personal_owner_id,
      role: 'owner',
      member_count: 1,
      created_at: workspace.created_at,
    });
  }

  async listWorkspaceMembersAndInvites(
    user: AuthenticatedUser,
    workspaceId: string
  ): Promise<{
    members: WorkspaceMember[];
    invites: WorkspaceInvite[];
    actor_role: WorkspaceRole;
  }> {
    const role = await this.assertRole(user, workspaceId, ['owner', 'admin', 'editor', 'viewer']);
    const members = await this.supabase.listWorkspaceMembers(workspaceId);
    const invites =
      role === 'owner' || role === 'admin'
        ? await this.supabase.listWorkspaceInvites(workspaceId)
        : [];
    return { members, invites, actor_role: role };
  }

  async inviteWorkspaceMember(
    user: AuthenticatedUser,
    workspaceId: string,
    email: string,
    role: InviteRole
  ): Promise<WorkspaceInvite> {
    const actorRole = await this.assertRole(user, workspaceId, ['owner', 'admin']);

    const parsedRole = InviteRoleSchema.safeParse(role);
    if (!parsedRole.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'Invited role must be admin, editor, or viewer.',
        status: 400,
        retryable: false,
      });
    }

    if (actorRole === 'admin' && parsedRole.data === 'admin') {
      throw new BriefReadyError({
        code: 'FORBIDDEN',
        message: 'Only workspace owners can invite admins.',
        status: 403,
        retryable: false,
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'A valid email address is required.',
        status: 400,
        retryable: false,
      });
    }

    // Expire stale pending invites first so re-inviting after expiry succeeds cleanly.
    await this.supabase.expireStaleInvites(workspaceId, normalizedEmail);

    const existing = await this.supabase.findPendingInvite(workspaceId, normalizedEmail);
    if (existing) {
      throw new BriefReadyError({
        code: 'CONFLICT',
        message: 'A pending invite already exists for this email address.',
        status: 409,
        retryable: false,
      });
    }

    const tokenHash = sha256Hex(randomBytes(32).toString('hex'));
    const invite = await this.supabase.createInvite({
      workspace_id: workspaceId,
      email: normalizedEmail,
      role: parsedRole.data,
      invited_by: user.id,
      token_hash: tokenHash,
    });

    await this.supabase.appendAuditEvent({
      workspace_id: workspaceId,
      actor_user_id: user.id,
      event_type: 'member_invited',
      target_type: 'invite',
      target_id: invite.id,
      metadata: { role: invite.role },
    });

    return invite;
  }

  async updateMemberRole(
    user: AuthenticatedUser,
    workspaceId: string,
    targetUserId: string,
    newRole: WorkspaceRole
  ): Promise<{ user_id: string; role: WorkspaceRole }> {
    const actorRole = await this.assertRole(user, workspaceId, ['owner', 'admin']);

    const members = await this.supabase.listWorkspaceMembers(workspaceId);
    const target = members.find((m) => m.user_id === targetUserId);
    if (!target) {
      throw new BriefReadyError({
        code: 'NOT_FOUND',
        message: 'Workspace member not found.',
        status: 404,
        retryable: false,
      });
    }

    if (actorRole === 'admin' && (target.role === 'owner' || newRole === 'owner')) {
      throw new BriefReadyError({
        code: 'FORBIDDEN',
        message: 'Admins cannot modify an owner or promote a member to owner.',
        status: 403,
        retryable: false,
      });
    }

    if (target.role === 'owner' && newRole !== 'owner') {
      const ownerCount = members.filter((m) => m.role === 'owner').length;
      if (ownerCount <= 1) {
        throw new BriefReadyError({
          code: 'CONFLICT',
          message: 'Cannot demote the last owner of a workspace.',
          status: 409,
          retryable: false,
        });
      }
    }

    await this.supabase.updateMemberRole(workspaceId, targetUserId, newRole);
    await this.supabase.appendAuditEvent({
      workspace_id: workspaceId,
      actor_user_id: user.id,
      event_type: 'member_role_updated',
      target_type: 'member',
      target_id: targetUserId,
      metadata: { previous_role: target.role, new_role: newRole },
    });

    return { user_id: targetUserId, role: newRole };
  }

  async removeMemberOrInvite(
    user: AuthenticatedUser,
    workspaceId: string,
    target: { member_user_id?: string; invite_id?: string }
  ): Promise<{ removed: true }> {
    const actorRole = await this.assertRole(user, workspaceId, ['owner', 'admin']);

    if (target.invite_id) {
      const revoked = await this.supabase.updateInviteStatus(
        target.invite_id,
        workspaceId,
        'revoked',
        { revocationReason: 'revoked_by_admin' }
      );
      if (!revoked) {
        throw new BriefReadyError({
          code: 'NOT_FOUND',
          message: 'Invite not found.',
          status: 404,
          retryable: false,
        });
      }
      await this.supabase.appendAuditEvent({
        workspace_id: workspaceId,
        actor_user_id: user.id,
        event_type: 'invite_revoked',
        target_type: 'invite',
        target_id: target.invite_id,
      });
      return { removed: true };
    }

    if (!target.member_user_id) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'Specify either user_id or invite_id to remove.',
        status: 400,
        retryable: false,
      });
    }

    const members = await this.supabase.listWorkspaceMembers(workspaceId);
    const member = members.find((m) => m.user_id === target.member_user_id);
    if (!member) {
      throw new BriefReadyError({
        code: 'NOT_FOUND',
        message: 'Workspace member not found.',
        status: 404,
        retryable: false,
      });
    }

    if (actorRole === 'admin' && member.role === 'owner') {
      throw new BriefReadyError({
        code: 'FORBIDDEN',
        message: 'Admins cannot remove a workspace owner.',
        status: 403,
        retryable: false,
      });
    }

    if (member.role === 'owner') {
      const ownerCount = members.filter((m) => m.role === 'owner').length;
      if (ownerCount <= 1) {
        throw new BriefReadyError({
          code: 'CONFLICT',
          message: 'Cannot remove the last owner of a workspace.',
          status: 409,
          retryable: false,
        });
      }
    }

    await this.supabase.deleteMember(workspaceId, target.member_user_id);
    await this.supabase.revokePendingInvitesByCreator({
      workspaceId,
      invitedBy: target.member_user_id,
      reason: 'inviter_removed',
    });
    await this.supabase.appendAuditEvent({
      workspace_id: workspaceId,
      actor_user_id: user.id,
      event_type: 'member_removed',
      target_type: 'member',
      target_id: target.member_user_id,
      metadata: { previous_role: member.role },
    });

    return { removed: true };
  }

  async listWorkspaceBriefs(
    user: AuthenticatedUser,
    workspaceId: string
  ): Promise<StoredBriefSummary[]> {
    await this.assertRole(user, workspaceId, ['owner', 'admin', 'editor', 'viewer']);
    const records = await this.mongo.listBriefsByWorkspace(workspaceId);
    return records.map(toStoredBriefSummary);
  }

  async getWorkspaceBrief(
    user: AuthenticatedUser,
    workspaceId: string,
    briefId: string
  ): Promise<StoredBriefDocument> {
    const { brief } = await this.getWorkspaceBriefWithSnapshot(user, workspaceId, briefId);
    return brief;
  }

  async getWorkspaceBriefWithSnapshot(
    user: AuthenticatedUser,
    workspaceId: string,
    briefId: string
  ): Promise<{ brief: StoredBriefDocument; snapshot: BaselineSnapshotDocument | null }> {
    await this.assertRole(user, workspaceId, ['owner', 'admin', 'editor', 'viewer']);
    const record = await this.mongo.findBrief(workspaceId, briefId);
    if (!record) {
      throw new BriefReadyError({
        code: 'NOT_FOUND',
        message: 'Brief not found in this workspace.',
        status: 404,
        retryable: false,
      });
    }

    let snapshot: BaselineSnapshotDocument | null = null;
    if (record.locked_baseline_snapshot_id) {
      const snapRecord = await this.mongo.findBaselineSnapshot(
        workspaceId,
        record.locked_baseline_snapshot_id
      );
      if (snapRecord) {
        snapshot = BaselineSnapshotDocumentSchema.parse({
          snapshot_id: snapRecord.snapshot_id,
          workspace_id: snapRecord.workspace_id,
          brief_id: snapRecord.brief_id,
          version: snapRecord.version,
          baseline_hash: snapRecord.baseline_hash,
          snapshot_payload: snapRecord.snapshot_payload,
          locked_by_supabase_user_id: snapRecord.locked_by_supabase_user_id,
          locked_by_name: snapRecord.locked_by_name,
          locked_at: snapRecord.locked_at,
        });
      }
    }

    return { brief: toStoredBriefDocument(record), snapshot };
  }

  async saveWorkspaceBrief(
    user: AuthenticatedUser,
    input: SaveBriefRequest,
    idempotencyKey?: string,
    options: { requireExisting?: boolean } = {}
  ): Promise<StoredBriefDocument> {
    await this.assertRole(user, input.workspace_id, ['owner', 'admin', 'editor']);

    const isRedactedInput = input.brief.original_request === REDACTED_REQUEST_PLACEHOLDER;
    const persistedBrief = input.store_raw_request
      ? input.brief
      : redactBriefPayload(input.brief);

    const now = new Date();
    const consent = {
      accepted_at: now.toISOString(),
      policy_version: input.policy_version,
      store_raw_request: input.store_raw_request,
    };

    const existing = input.brief_id
      ? await this.mongo.findBrief(input.workspace_id, input.brief_id)
      : null;

    if (options.requireExisting && !existing) {
      throw new BriefReadyError({
        code: 'NOT_FOUND',
        message: 'Brief not found in this workspace.',
        status: 404,
        retryable: false,
      });
    }

    const rawRequestSha256 =
      isRedactedInput && existing?.raw_request_sha256
        ? existing.raw_request_sha256
        : sha256Hex(input.brief.original_request);

    if (existing) {
      if (input.expected_version === undefined) {
        throw new BriefReadyError({
          code: 'INVALID_REQUEST',
          message: 'expected_version is required when updating an existing saved brief.',
          status: 400,
          retryable: false,
        });
      }

      if (existing.version !== input.expected_version) {
        throw new BriefReadyError({
          code: 'CONFLICT',
          message: `Brief has been modified by another session (current version ${existing.version}, expected ${input.expected_version}). Reload and retry.`,
          status: 409,
          retryable: false,
          latestVersion: existing.version,
        });
      }

      const nextDoc: MongoBriefRecord = {
        ...existing,
        updated_by_supabase_user_id: user.id,
        title: input.title,
        pinned: input.pinned ?? existing.pinned,
        store_raw_request: input.store_raw_request,
        raw_request_sha256: rawRequestSha256,
        brief: persistedBrief,
        audit_events: input.audit_events.length > 0 ? input.audit_events : existing.audit_events,
        version: existing.version + 1,
        saved_consent: consent,
        updated_at: now,
      };

      const replaced = await this.mongo.replaceBriefWithVersion(
        input.workspace_id,
        existing.brief_id,
        existing.version,
        nextDoc
      );
      if (!replaced) {
        const latest = await this.mongo.findBrief(input.workspace_id, existing.brief_id);
        throw new BriefReadyError({
          code: 'CONFLICT',
          message: `Brief was updated concurrently (expected version ${existing.version}). Reload and retry.`,
          status: 409,
          retryable: false,
          latestVersion: latest?.version,
        });
      }

      await this.supabase.appendAuditEvent({
        workspace_id: input.workspace_id,
        actor_user_id: user.id,
        event_type: 'brief_updated',
        target_type: 'brief',
        target_id: existing.brief_id,
        metadata: {
          version: nextDoc.version,
          store_raw_request: input.store_raw_request,
        },
      });

      const quoteItems = persistedBrief.confirmed_items ?? [];
      await this.recordDecisionGateEvent({
        workspace_id: input.workspace_id,
        brief_id: existing.brief_id,
        stage: 'extraction_verify',
        decision: 'allow',
        reason_codes: [],
        model_id: persistedBrief.provider_metadata?.model ?? 'unknown',
        input_sha256: rawRequestSha256,
        metrics: {
          quote_total: quoteItems.length,
          quote_verified: quoteItems.filter((i) => i.verified).length,
        },
        actor_user_id: user.id,
      });

      return toStoredBriefDocument(nextDoc);
    }

    const cleanIdempotencyKey = idempotencyKey?.trim() || undefined;
    if (cleanIdempotencyKey) {
      const prior = await this.mongo.findBriefByCreationRequestId(
        input.workspace_id,
        cleanIdempotencyKey
      );
      if (prior) {
        return toStoredBriefDocument(prior);
      }
    }

    const briefId = input.brief_id?.trim() || `br_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const newDoc: MongoBriefRecord = {
      brief_id: briefId,
      workspace_id: input.workspace_id,
      ...(cleanIdempotencyKey ? { creation_request_id: cleanIdempotencyKey } : {}),
      created_by_supabase_user_id: user.id,
      updated_by_supabase_user_id: user.id,
      title: input.title,
      status: 'active',
      version: 1,
      pinned: input.pinned ?? false,
      store_raw_request: input.store_raw_request,
      raw_request_sha256: rawRequestSha256,
      brief: persistedBrief,
      audit_events: input.audit_events,
      locked_baseline_snapshot_id: null,
      locked_baseline_at: null,
      saved_consent: consent,
      created_at: now,
      updated_at: now,
    };

    try {
      await this.mongo.insertBrief(newDoc);
    } catch (error) {
      if (cleanIdempotencyKey && isMongoDuplicateKeyError(error)) {
        const winner = await this.mongo.findBriefByCreationRequestId(
          input.workspace_id,
          cleanIdempotencyKey
        );
        if (winner) return toStoredBriefDocument(winner);
      }
      throw error;
    }

    await this.supabase.appendAuditEvent({
      workspace_id: input.workspace_id,
      actor_user_id: user.id,
      event_type: 'brief_created',
      target_type: 'brief',
      target_id: briefId,
      metadata: {
        version: 1,
        store_raw_request: input.store_raw_request,
      },
    });

    const quoteItems = persistedBrief.confirmed_items ?? [];
    await this.recordDecisionGateEvent({
      workspace_id: input.workspace_id,
      brief_id: briefId,
      stage: 'extraction_verify',
      decision: 'allow',
      reason_codes: [],
      model_id: persistedBrief.provider_metadata?.model ?? 'unknown',
      input_sha256: rawRequestSha256,
      metrics: {
        quote_total: quoteItems.length,
        quote_verified: quoteItems.filter((i) => i.verified).length,
      },
      actor_user_id: user.id,
    });

    return toStoredBriefDocument(newDoc);
  }

  async lockWorkspaceBriefBaseline(
    user: AuthenticatedUser,
    briefId: string,
    input: LockBaselineRequest
  ): Promise<{ brief: StoredBriefDocument; snapshot: BaselineSnapshotDocument }> {
    const actorRole = await this.assertRole(user, input.workspace_id, ['owner', 'admin']);

    const existing = await this.mongo.findBrief(input.workspace_id, briefId);
    if (!existing) {
      throw new BriefReadyError({
        code: 'NOT_FOUND',
        message: 'Brief not found in this workspace.',
        status: 404,
        retryable: false,
      });
    }

    if (existing.version !== input.expected_version) {
      throw new BriefReadyError({
        code: 'CONFLICT',
        message: `Brief has been modified (current version ${existing.version}, expected ${input.expected_version}). Reload before locking baseline.`,
        status: 409,
        retryable: false,
        latestVersion: existing.version,
      });
    }

    const sourceBrief = input.brief
      ? existing.store_raw_request
        ? input.brief
        : redactBriefPayload(input.brief)
      : existing.brief;

    const now = new Date();
    const lockedAt = now.toISOString();
    const nextSnapshotVersion =
      (await this.mongo.getLatestSnapshotVersion(input.workspace_id, briefId)) + 1;
    const snapshotId = `snap_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const baselineHash = stableJsonHash({
      confirmed_items: sourceBrief.confirmed_items,
      unclear_items: sourceBrief.unclear_items,
      missing_decisions: sourceBrief.missing_decisions,
      definition_of_done: sourceBrief.definition_of_done,
    });

    const lockAuditEvent: AttributedAuditEvent = {
      id: `aud_${randomUUID().replace(/-/g, '').slice(0, 12)}`,
      timestamp: lockedAt,
      actor: 'human',
      action: 'edit',
      field: 'baseline_status',
      previous_value: existing.status,
      new_value: `baseline_locked (${snapshotId})`,
      actor_user_id: user.id,
      ...(user.displayName ? { actor_name: user.displayName } : {}),
      actor_role: actorRole,
    };

    const nextBriefRecord: MongoBriefRecord = {
      ...existing,
      brief: sourceBrief,
      status: 'baseline_locked',
      locked_baseline_snapshot_id: snapshotId,
      locked_baseline_at: lockedAt,
      updated_by_supabase_user_id: user.id,
      version: existing.version + 1,
      audit_events: [lockAuditEvent, ...(existing.audit_events ?? [])],
      updated_at: now,
    };

    // Update the brief under OCC BEFORE inserting the snapshot so stale lock retries cannot leave orphaned snapshots
    const replaced = await this.mongo.replaceBriefWithVersion(
      input.workspace_id,
      briefId,
      existing.version,
      nextBriefRecord
    );
    if (!replaced) {
      const latest = await this.mongo.findBrief(input.workspace_id, briefId);
      throw new BriefReadyError({
        code: 'CONFLICT',
        message: `Brief was updated concurrently (expected version ${existing.version}).`,
        status: 409,
        retryable: false,
        latestVersion: latest?.version,
      });
    }

    const snapshotRecord: MongoBaselineSnapshotRecord = {
      snapshot_id: snapshotId,
      workspace_id: input.workspace_id,
      brief_id: briefId,
      version: nextSnapshotVersion,
      baseline_hash: baselineHash,
      snapshot_payload: sourceBrief,
      locked_by_supabase_user_id: user.id,
      ...(user.displayName ? { locked_by_name: user.displayName } : {}),
      locked_at: lockedAt,
      created_at: now,
    };

    try {
      await this.mongo.insertBaselineSnapshot(snapshotRecord);
    } catch (error) {
      await this.mongo
        .replaceBriefWithVersion(input.workspace_id, briefId, nextBriefRecord.version, existing)
        .catch(() => {});
      throw error;
    }

    await this.supabase.appendAuditEvent({
      workspace_id: input.workspace_id,
      actor_user_id: user.id,
      event_type: 'baseline_locked',
      target_type: 'brief',
      target_id: briefId,
      metadata: {
        snapshot_id: snapshotId,
        snapshot_version: nextSnapshotVersion,
        baseline_hash: baselineHash,
      },
    });

    await this.recordDecisionGateEvent({
      workspace_id: input.workspace_id,
      brief_id: briefId,
      stage: 'baseline_lock',
      decision: 'allow',
      reason_codes: [],
      model_id: 'deterministic-lock',
      input_sha256: baselineHash,
      metrics: {},
      actor_user_id: user.id,
    });

    const snapshot = BaselineSnapshotDocumentSchema.parse({
      snapshot_id: snapshotRecord.snapshot_id,
      workspace_id: snapshotRecord.workspace_id,
      brief_id: snapshotRecord.brief_id,
      version: snapshotRecord.version,
      baseline_hash: snapshotRecord.baseline_hash,
      snapshot_payload: snapshotRecord.snapshot_payload,
      locked_by_supabase_user_id: snapshotRecord.locked_by_supabase_user_id,
      locked_by_name: snapshotRecord.locked_by_name,
      locked_at: snapshotRecord.locked_at,
    });

    return {
      brief: toStoredBriefDocument(nextBriefRecord),
      snapshot,
    };
  }

  async unlockWorkspaceBriefBaseline(
    user: AuthenticatedUser,
    workspaceId: string,
    briefId: string,
    reason: string
  ): Promise<StoredBriefDocument> {
    const actorRole = await this.assertRole(user, workspaceId, ['owner']);

    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'A reason is required to unlock a baseline.',
        status: 400,
        retryable: false,
      });
    }

    const existing = await this.mongo.findBrief(workspaceId, briefId);
    if (!existing) {
      throw new BriefReadyError({
        code: 'NOT_FOUND',
        message: 'Brief not found in this workspace.',
        status: 404,
        retryable: false,
      });
    }

    const now = new Date();
    const unlockAuditEvent: AttributedAuditEvent = {
      id: `aud_${randomUUID().replace(/-/g, '').slice(0, 12)}`,
      timestamp: now.toISOString(),
      actor: 'human',
      action: 'edit',
      field: 'baseline_status',
      previous_value: existing.status,
      new_value: `active (${trimmedReason})`,
      actor_user_id: user.id,
      ...(user.displayName ? { actor_name: user.displayName } : {}),
      actor_role: actorRole,
    };

    const nextBriefRecord: MongoBriefRecord = {
      ...existing,
      status: 'active',
      locked_baseline_snapshot_id: null,
      locked_baseline_at: null,
      updated_by_supabase_user_id: user.id,
      version: existing.version + 1,
      audit_events: [...(existing.audit_events ?? []), unlockAuditEvent],
      updated_at: now,
    };

    const replaced = await this.mongo.replaceBriefWithVersion(
      workspaceId,
      briefId,
      existing.version,
      nextBriefRecord
    );
    if (!replaced) {
      throw new BriefReadyError({
        code: 'CONFLICT',
        message: 'Brief was updated concurrently. Reload and retry.',
        status: 409,
        retryable: false,
      });
    }

    await this.supabase.appendAuditEvent({
      workspace_id: workspaceId,
      actor_user_id: user.id,
      event_type: 'baseline_unlocked',
      target_type: 'brief',
      target_id: briefId,
      metadata: { reason: trimmedReason },
    });

    return toStoredBriefDocument(nextBriefRecord);
  }

  async deleteWorkspaceBrief(
    user: AuthenticatedUser,
    workspaceId: string,
    briefId: string
  ): Promise<{ deleted: true; brief_id: string }> {
    await this.assertRole(user, workspaceId, ['owner']);

    const deleted = await this.mongo.deleteBriefCascade(workspaceId, briefId);
    if (!deleted) {
      throw new BriefReadyError({
        code: 'NOT_FOUND',
        message: 'Brief not found in this workspace.',
        status: 404,
        retryable: false,
      });
    }

    await this.supabase.appendAuditEvent({
      workspace_id: workspaceId,
      actor_user_id: user.id,
      event_type: 'brief_deleted',
      target_type: 'brief',
      target_id: briefId,
    });

    return { deleted: true, brief_id: briefId };
  }

  async recordDecisionGateEvent(input: {
    workspace_id: string;
    brief_id: string | null;
    change_order_id?: string | null;
    stage: DecisionGateStage;
    decision: DecisionGateDecision;
    reason_codes?: string[];
    model_id: string;
    input_sha256: string;
    metrics?: {
      quote_total?: number;
      quote_verified?: number;
      entailment_flagged?: number;
      input_tokens?: number;
      output_tokens?: number;
      latency_ms?: number;
    };
    actor_user_id: string;
    [extra: string]: unknown;
  }): Promise<void> {
    try {
      const sanitized: Record<string, unknown> = { ...input };
      for (const forbiddenKey of FORBIDDEN_GATE_RAW_KEYS) {
        delete sanitized[forbiddenKey];
      }

      const now = new Date();
      const record: MongoDecisionGateEventRecord = {
        event_id: `gate_${randomUUID().replace(/-/g, '').slice(0, 16)}`,
        workspace_id: input.workspace_id,
        brief_id: input.brief_id ?? null,
        change_order_id: input.change_order_id ?? null,
        stage: input.stage,
        decision: input.decision,
        reason_codes: input.reason_codes ?? [],
        model_id: input.model_id,
        input_sha256: input.input_sha256,
        metrics: {
          ...(input.metrics?.quote_total !== undefined ? { quote_total: input.metrics.quote_total } : {}),
          ...(input.metrics?.quote_verified !== undefined ? { quote_verified: input.metrics.quote_verified } : {}),
          ...(input.metrics?.entailment_flagged !== undefined ? { entailment_flagged: input.metrics.entailment_flagged } : {}),
          ...(input.metrics?.input_tokens !== undefined ? { input_tokens: input.metrics.input_tokens } : {}),
          ...(input.metrics?.output_tokens !== undefined ? { output_tokens: input.metrics.output_tokens } : {}),
          ...(input.metrics?.latency_ms !== undefined ? { latency_ms: input.metrics.latency_ms } : {}),
        },
        actor_user_id: input.actor_user_id,
        created_at: now,
      };
      // Validate shape before persisting (guaranteed zero raw text keys).
      DecisionGateEventDocumentSchema.parse({
        ...record,
        created_at: now.toISOString(),
      });
      await this.mongo.insertDecisionGateEvent(record);
    } catch (error) {
      console.warn(
        JSON.stringify({
          ts: new Date().toISOString(),
          level: 'warn',
          event: 'decision_gate_event_write_failed',
          stage: input.stage,
          workspace_id: input.workspace_id,
          brief_id: input.brief_id ?? null,
          error_name: error instanceof Error ? error.name : 'unknown_error',
        })
      );
    }
  }

  async listDecisionGateEvents(
    user: AuthenticatedUser,
    workspaceId: string,
    briefId: string,
    limit = 50
  ): Promise<DecisionGateEventDocument[]> {
    await this.assertRole(user, workspaceId, ['owner', 'admin', 'editor', 'viewer']);
    const clampedLimit = Math.min(Math.max(Math.trunc(limit) || 50, 1), 100);
    const records = await this.mongo.listDecisionGateEvents(workspaceId, briefId, clampedLimit);
    return records.map(toDecisionGateEventDocument);
  }

  async createChangeOrder(
    user: AuthenticatedUser,
    briefId: string,
    input: CreateChangeOrderRequest,
    idempotencyKey?: string,
    computedAnalysis?: ChangeOrderResponse
  ): Promise<{ change_order: ChangeOrderDocument; created: boolean }> {
    await this.assertRole(user, input.workspace_id, ['owner', 'admin', 'editor']);

    const brief = await this.mongo.findBrief(input.workspace_id, briefId);
    if (!brief) {
      throw new BriefReadyError({
        code: 'NOT_FOUND',
        message: 'Brief not found in this workspace.',
        status: 404,
        retryable: false,
      });
    }

    if (!brief.locked_baseline_snapshot_id) {
      throw new BriefReadyError({
        code: 'CONFLICT',
        message: 'Lock a baseline before creating a change order.',
        status: 409,
        retryable: false,
      });
    }

    const snapshot = await this.mongo.findBaselineSnapshot(
      input.workspace_id,
      brief.locked_baseline_snapshot_id
    );
    if (!snapshot) {
      throw new BriefReadyError({
        code: 'CONFLICT',
        message: 'Lock a baseline before creating a change order.',
        status: 409,
        retryable: false,
      });
    }

    const cleanIdempotencyKey = idempotencyKey?.trim() || undefined;
    if (cleanIdempotencyKey) {
      const existing = await this.mongo.findChangeOrderByCreationRequestId(
        input.workspace_id,
        briefId,
        cleanIdempotencyKey
      );
      if (existing) {
        return { change_order: toChangeOrderDocument(existing), created: false };
      }
    }

    const effectiveStoreRaw = brief.store_raw_request
      ? (input.store_raw_request ?? true)
      : false;

    const followupSha256 = sha256Hex(input.followup_request.trim());
    const analysisSource = computedAnalysis ?? input.analysis;
    const { diff_summary, changes, stored_analysis } = buildChangeOrderDiff(
      analysisSource,
      effectiveStoreRaw,
      input.followup_request
    );

    const now = new Date();
    const changeOrderId = `co_${randomUUID().replace(/-/g, '').slice(0, 16)}`;

    const record: MongoChangeOrderRecord = {
      change_order_id: changeOrderId,
      workspace_id: input.workspace_id,
      brief_id: briefId,
      baseline_snapshot_id: snapshot.snapshot_id,
      baseline_version: snapshot.version,
      ...(cleanIdempotencyKey ? { creation_request_id: cleanIdempotencyKey } : {}),
      store_raw_request: effectiveStoreRaw,
      followup_input_raw: effectiveStoreRaw ? input.followup_request : null,
      followup_input_sha256: followupSha256,
      status: 'draft',
      applied_brief_version: null,
      applied_by: null,
      applied_at: null,
      diff_summary,
      changes,
      ...(stored_analysis ? { analysis: stored_analysis } : {}),
      created_by: user.id,
      created_at: now,
      updated_at: now,
    };

    try {
      await this.mongo.insertChangeOrder(record);
    } catch (error) {
      if (cleanIdempotencyKey && isMongoDuplicateKeyError(error)) {
        const winner = await this.mongo.findChangeOrderByCreationRequestId(
          input.workspace_id,
          briefId,
          cleanIdempotencyKey
        );
        if (winner) {
          return { change_order: toChangeOrderDocument(winner), created: false };
        }
      }
      throw error;
    }

    await this.recordDecisionGateEvent({
      workspace_id: input.workspace_id,
      brief_id: briefId,
      change_order_id: changeOrderId,
      stage: 'change_order_gate',
      decision: analysisSource?.is_scope_change_detected ? 'clarify' : 'allow',
      reason_codes: analysisSource?.is_scope_change_detected ? ['SCOPE_CHANGE_DETECTED'] : [],
      model_id: analysisSource?.provider_metadata?.model ?? 'manual',
      input_sha256: followupSha256,
      metrics: {
        quote_total: changes.length,
        quote_verified: changes.filter((c) => c.verified).length,
        ...(analysisSource?.provider_metadata?.duration_ms !== undefined
          ? { latency_ms: analysisSource.provider_metadata.duration_ms }
          : {}),
      },
      actor_user_id: user.id,
    });

    await this.supabase.appendAuditEvent({
      workspace_id: input.workspace_id,
      actor_user_id: user.id,
      event_type: 'change_order.created',
      target_type: 'change_order',
      target_id: changeOrderId,
      metadata: {
        brief_id: briefId,
        baseline_snapshot_id: snapshot.snapshot_id,
        baseline_version: snapshot.version,
        store_raw_request: effectiveStoreRaw,
      },
    });

    return { change_order: toChangeOrderDocument(record), created: true };
  }

  async listChangeOrders(
    user: AuthenticatedUser,
    workspaceId: string,
    briefId: string,
    options: { limit?: number; cursor?: string } = {}
  ): Promise<{ items: ChangeOrderDocument[]; next_cursor: string | null }> {
    await this.assertRole(user, workspaceId, ['owner', 'admin', 'editor', 'viewer']);
    const brief = await this.mongo.findBrief(workspaceId, briefId);
    if (!brief) {
      throw new BriefReadyError({
        code: 'NOT_FOUND',
        message: 'Brief not found in this workspace.',
        status: 404,
        retryable: false,
      });
    }

    const limit = Math.min(Math.max(Math.trunc(options.limit ?? 20) || 20, 1), 100);
    const records = await this.mongo.listChangeOrders(workspaceId, briefId, {
      limit: limit + 1,
      cursor: options.cursor,
    });

    const hasMore = records.length > limit;
    const page = hasMore ? records.slice(0, limit) : records;
    const last = page[page.length - 1];
    const nextCursor =
      hasMore && last
        ? last.created_at instanceof Date
          ? last.created_at.toISOString()
          : String(last.created_at)
        : null;

    return {
      items: page.map(toChangeOrderDocument),
      next_cursor: nextCursor,
    };
  }

  async updateChangeOrderStatus(
    user: AuthenticatedUser,
    briefId: string,
    changeOrderId: string,
    input: UpdateChangeOrderStatusRequest
  ): Promise<{ change_order: ChangeOrderDocument; brief?: StoredBriefDocument }> {
    const actorRole = await this.assertRole(user, input.workspace_id, [
      'owner',
      'admin',
      'editor',
    ]);

    const co = await this.mongo.findChangeOrder(input.workspace_id, briefId, changeOrderId);
    if (!co) {
      throw new BriefReadyError({
        code: 'NOT_FOUND',
        message: 'Change order not found in this workspace.',
        status: 404,
        retryable: false,
      });
    }

    if (input.status === 'rejected') {
      if (co.status === 'applied') {
        throw new BriefReadyError({
          code: 'CONFLICT',
          message: 'Cannot reject an already applied change order.',
          status: 409,
          retryable: false,
        });
      }
      if (co.status === 'rejected') {
        return { change_order: toChangeOrderDocument(co) };
      }

      const now = new Date();
      const updated = await this.mongo.updateChangeOrder(
        input.workspace_id,
        briefId,
        changeOrderId,
        'draft',
        { status: 'rejected', updated_at: now }
      );
      const finalCo =
        updated ?? (await this.mongo.findChangeOrder(input.workspace_id, briefId, changeOrderId));
      if (!finalCo) {
        throw new BriefReadyError({
          code: 'NOT_FOUND',
          message: 'Change order not found.',
          status: 404,
          retryable: false,
        });
      }

      await this.supabase.appendAuditEvent({
        workspace_id: input.workspace_id,
        actor_user_id: user.id,
        event_type: 'change_order.rejected',
        target_type: 'change_order',
        target_id: changeOrderId,
        metadata: { brief_id: briefId },
      });

      return { change_order: toChangeOrderDocument(finalCo) };
    }

    // status === 'applied'
    if (co.status === 'applied') {
      const latestBrief = await this.mongo.findBrief(input.workspace_id, briefId);
      return {
        change_order: toChangeOrderDocument(co),
        ...(latestBrief ? { brief: toStoredBriefDocument(latestBrief) } : {}),
      };
    }

    if (co.status === 'rejected') {
      throw new BriefReadyError({
        code: 'CONFLICT',
        message: 'CHANGE_ORDER_ALREADY_REJECTED: Cannot apply a rejected change order.',
        status: 409,
        retryable: false,
      });
    }

    if (input.expected_brief_version === undefined) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'expected_brief_version is required when applying a change order.',
        status: 400,
        retryable: false,
      });
    }

    // Step 1: Two-step crash-recoverable OCC on the parent brief
    const brief = await this.mongo.findBrief(input.workspace_id, briefId);
    if (!brief) {
      throw new BriefReadyError({
        code: 'NOT_FOUND',
        message: 'Brief not found in this workspace.',
        status: 404,
        retryable: false,
      });
    }

    const now = new Date();
    const appliedAtIso = now.toISOString();
    let committedBrief: MongoBriefRecord;

    if (brief.last_applied_change_order_id === changeOrderId) {
      // Crash recovery: Step 1 already committed for this change order; finalize Step 2 directly.
      committedBrief = brief;
    } else {
      if (brief.version !== input.expected_brief_version) {
        throw new BriefReadyError({
          code: 'CONFLICT',
          message: `Brief has been modified (current version ${brief.version}, expected ${input.expected_brief_version}). Reload and retry.`,
          status: 409,
          retryable: false,
          latestVersion: brief.version,
        });
      }

      const patch = input.brief_patch ?? {};
      const nextBriefPayload: BriefResponse = {
        ...brief.brief,
        ...(patch.confirmed_items !== undefined ? { confirmed_items: patch.confirmed_items } : {}),
        ...(patch.unclear_items !== undefined ? { unclear_items: patch.unclear_items } : {}),
        ...(patch.missing_decisions !== undefined ? { missing_decisions: patch.missing_decisions } : {}),
        ...(patch.definition_of_done !== undefined ? { definition_of_done: patch.definition_of_done } : {}),
        ...(patch.client_questions !== undefined ? { client_questions: patch.client_questions } : {}),
        ...(patch.risk_alerts !== undefined ? { risk_alerts: patch.risk_alerts } : {}),
        ...(patch.conflicts !== undefined ? { conflicts: patch.conflicts } : {}),
        // Never overwrite original_request when raw request storage is disabled.
        original_request: brief.store_raw_request
          ? (patch.original_request ?? brief.brief.original_request)
          : brief.brief.original_request,
      };

      const applyAuditEvent: AttributedAuditEvent = {
        id: `aud_${randomUUID().replace(/-/g, '').slice(0, 12)}`,
        timestamp: appliedAtIso,
        actor: 'human',
        action: 'edit',
        field: 'change_order_applied',
        previous_value: `v${brief.version}`,
        new_value: `v${brief.version + 1} (${changeOrderId})`,
        actor_user_id: user.id,
        ...(user.displayName ? { actor_name: user.displayName } : {}),
        actor_role: actorRole,
      };

      const candidateBrief: MongoBriefRecord = {
        ...brief,
        brief: nextBriefPayload,
        last_applied_change_order_id: changeOrderId,
        updated_by_supabase_user_id: user.id,
        version: brief.version + 1,
        audit_events: [applyAuditEvent, ...(brief.audit_events ?? [])],
        updated_at: now,
      };

      const replaced = await this.mongo.replaceBriefWithVersion(
        input.workspace_id,
        briefId,
        brief.version,
        candidateBrief
      );

      if (!replaced) {
        const latest = await this.mongo.findBrief(input.workspace_id, briefId);
        if (latest && latest.last_applied_change_order_id === changeOrderId) {
          committedBrief = latest;
        } else {
          throw new BriefReadyError({
            code: 'CONFLICT',
            message: `Brief was updated concurrently (expected version ${brief.version}). Reload and retry.`,
            status: 409,
            retryable: false,
            latestVersion: latest?.version,
          });
        }
      } else {
        committedBrief = candidateBrief;
      }
    }

    // Step 2: Conditionally finalize change_orders status -> 'applied'
    const updatedCo = await this.mongo.updateChangeOrder(
      input.workspace_id,
      briefId,
      changeOrderId,
      'draft',
      {
        status: 'applied',
        applied_brief_version: committedBrief.version,
        applied_by: user.id,
        applied_at: appliedAtIso,
        updated_at: now,
      }
    );

    const finalCo =
      updatedCo ?? (await this.mongo.findChangeOrder(input.workspace_id, briefId, changeOrderId));
    if (!finalCo) {
      throw new BriefReadyError({
        code: 'NOT_FOUND',
        message: 'Change order not found.',
        status: 404,
        retryable: false,
      });
    }

    // Step 3: Best-effort decision gate event & audit event
    await this.recordDecisionGateEvent({
      workspace_id: input.workspace_id,
      brief_id: briefId,
      change_order_id: changeOrderId,
      stage: 'change_order_gate',
      decision: 'allow',
      reason_codes: ['CHANGE_ORDER_APPLIED'],
      model_id: co.analysis?.provider_metadata?.model ?? 'manual',
      input_sha256: co.followup_input_sha256,
      metrics: {},
      actor_user_id: user.id,
    });

    await this.supabase.appendAuditEvent({
      workspace_id: input.workspace_id,
      actor_user_id: user.id,
      event_type: 'change_order.applied',
      target_type: 'change_order',
      target_id: changeOrderId,
      metadata: {
        brief_id: briefId,
        applied_brief_version: committedBrief.version,
      },
    });

    return {
      change_order: toChangeOrderDocument(finalCo),
      brief: toStoredBriefDocument(committedBrief),
    };
  }

  async transferWorkspaceOwnership(
    user: AuthenticatedUser,
    workspaceId: string,
    newOwnerUserId: string
  ): Promise<{ workspace_id: string; previous_owner_id: string; new_owner_id: string }> {
    await this.assertRole(user, workspaceId, ['owner']);

    if (newOwnerUserId === user.id) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'Cannot transfer workspace ownership to yourself.',
        status: 400,
        retryable: false,
      });
    }

    const members = await this.supabase.listWorkspaceMembers(workspaceId);
    const targetMember = members.find((m) => m.user_id === newOwnerUserId);
    if (!targetMember) {
      throw new BriefReadyError({
        code: 'NOT_FOUND',
        message: 'Target user is not a member of this workspace.',
        status: 404,
        retryable: false,
      });
    }

    const targetProfile = await this.supabase.getProfileById(newOwnerUserId);
    if (!targetProfile || targetProfile.status !== 'active') {
      throw new BriefReadyError({
        code: 'CONFLICT',
        message: 'Target user profile is not active.',
        status: 409,
        retryable: false,
      });
    }

    return this.supabase.transferWorkspaceOwnership(workspaceId, user.id, newOwnerUserId);
  }

  async deleteAccountCascade(
    user: AuthenticatedUser,
    input: { force_delete_workspace_ids?: string[] } = {}
  ): Promise<{
    deleted: true;
    outbox_event_id: string;
    deleted_personal_workspaces: number;
    detached_team_workspaces: number;
    deleted_mongo_documents: {
      briefs: number;
      baseline_snapshots: number;
      change_orders: number;
      decision_gate_events: number;
    };
  }> {
    let outboxEventId: string;
    let workspaceIdsToPurge: string[];
    let memberDetachWorkspaceIds: string[];

    const existingOutbox = await this.supabase.findPendingOutboxEvent(
      user.id,
      'account.purge_mongo'
    );

    if (existingOutbox) {
      outboxEventId = existingOutbox.id;
      const payload = existingOutbox.payload ?? {};
      workspaceIdsToPurge = Array.isArray(payload.workspace_ids_to_purge)
        ? payload.workspace_ids_to_purge.map(String)
        : [];
      memberDetachWorkspaceIds = Array.isArray(payload.member_detach_workspace_ids)
        ? payload.member_detach_workspace_ids.map(String)
        : [];
    } else {
      const userWorkspaces = await this.supabase.listUserWorkspaces(user.id);
      const autoPurgeIds: string[] = [];
      const detachIds: string[] = [];
      const blockingWorkspaces: BlockingWorkspace[] = [];

      for (const ws of userWorkspaces) {
        const members = await this.supabase.listWorkspaceMembers(ws.id);
        const isPersonal = ws.personal_owner_id === user.id;

        if (isPersonal || (ws.role === 'owner' && members.length <= 1)) {
          autoPurgeIds.push(ws.id);
        } else if (ws.role === 'owner' && ws.personal_owner_id === null && members.length > 1) {
          const hasCoOwner = members.some((m) => m.user_id !== user.id && m.role === 'owner');
          if (hasCoOwner) {
            detachIds.push(ws.id);
          } else {
            blockingWorkspaces.push(
              BlockingWorkspaceSchema.parse({
                workspace_id: ws.id,
                name: ws.name,
                member_count: members.length,
                transfer_candidates: members.filter((m) => m.user_id !== user.id),
              })
            );
          }
        } else {
          detachIds.push(ws.id);
        }
      }

      if (blockingWorkspaces.length > 0) {
        const blockingIds = blockingWorkspaces.map((b) => b.workspace_id).sort();
        const requestedForceIds = Array.from(
          new Set(input.force_delete_workspace_ids ?? [])
        ).sort();

        if (requestedForceIds.length === 0) {
          throw new BriefReadyError({
            code: 'SOLE_OWNER_TRANSFER_REQUIRED',
            message:
              'Transfer ownership or explicitly confirm deletion of shared workspaces before deleting your account.',
            status: 409,
            retryable: false,
            details: { blocking_workspaces: blockingWorkspaces },
          });
        }

        const exactMatch =
          requestedForceIds.length === blockingIds.length &&
          requestedForceIds.every((id, idx) => id === blockingIds[idx]);

        if (!exactMatch) {
          throw new BriefReadyError({
            code: 'CONFLICT',
            message:
              'force_delete_workspace_ids must match the exact list of blocking sole-owner team workspace IDs.',
            status: 409,
            retryable: false,
            details: { blocking_workspaces: blockingWorkspaces },
          });
        }

        autoPurgeIds.push(...blockingIds);
      }

      workspaceIdsToPurge = Array.from(new Set(autoPurgeIds));
      memberDetachWorkspaceIds = Array.from(new Set(detachIds));

      outboxEventId = await this.supabase.enqueueOutboxEvent({
        event_type: 'account.purge_mongo',
        aggregate_user_id: user.id,
        payload: {
          user_id: user.id,
          workspace_ids_to_purge: workspaceIdsToPurge,
          member_detach_workspace_ids: memberDetachWorkspaceIds,
          requested_at: new Date().toISOString(),
        },
      });
    }

    await this.supabase.markProfileDeleting(user.id);
    await this.supabase.revokePendingInvitesByCreator({
      invitedBy: user.id,
      reason: 'account_deleted',
    });

    const deletedMongoTotals = {
      briefs: 0,
      baseline_snapshots: 0,
      change_orders: 0,
      decision_gate_events: 0,
    };

    for (const workspaceId of workspaceIdsToPurge) {
      const counts = await this.mongo.deleteAllWorkspaceDocuments(workspaceId);
      deletedMongoTotals.briefs += counts.briefs;
      deletedMongoTotals.baseline_snapshots += counts.baseline_snapshots;
      deletedMongoTotals.change_orders += counts.change_orders;
      deletedMongoTotals.decision_gate_events += counts.decision_gate_events;
      await this.supabase.deleteWorkspace(workspaceId);
    }

    for (const workspaceId of memberDetachWorkspaceIds) {
      await this.supabase.deleteMember(workspaceId, user.id);
    }

    const firebaseUid = user.firebaseUid ?? user.profile?.firebase_uid ?? null;
    if (firebaseUid) {
      if (this.supabase.deleteFirebaseUser) {
        await this.supabase.deleteFirebaseUser(firebaseUid);
      } else {
        await deleteFirebaseAuthUser(firebaseUid);
      }
    } else {
      await this.supabase.deleteAuthUser(user.id);
    }
    await this.supabase.completeOutboxEvent(outboxEventId);

    return {
      deleted: true,
      outbox_event_id: outboxEventId,
      deleted_personal_workspaces: workspaceIdsToPurge.length,
      detached_team_workspaces: memberDetachWorkspaceIds.length,
      deleted_mongo_documents: deletedMongoTotals,
    };
  }
}

export function createSupabaseStoreAdapter(): SupabaseStoreAdapter {
  return {
    async upsertProfile(input) {
      const supabase = getSupabaseAdminClient();
      await supabase
        .from('profiles')
        .upsert(
          {
            id: input.id,
            display_name: input.display_name,
            avatar_url: input.avatar_url,
          },
          { onConflict: 'id', ignoreDuplicates: true }
        );

      const { data, error } = await supabase
        .from('profiles')
        .select('id, firebase_uid, display_name, avatar_url, status, created_at, updated_at')
        .eq('id', input.id)
        .single();

      if (error || !data) {
        throw new BriefReadyError({
          code: 'PERSISTENCE_UNAVAILABLE',
          message: 'Failed to provision user profile.',
          status: 503,
          retryable: true,
        });
      }
      return UserProfileSchema.parse(data);
    },

    async upsertProfileForFirebase(input) {
      const supabase = getSupabaseAdminClient();
      const { data, error } = await supabase.rpc('upsert_profile_for_firebase', {
        p_firebase_uid: input.firebase_uid,
        p_display_name: input.display_name,
        p_avatar_url: input.avatar_url,
      });
      const row = Array.isArray(data) ? data[0] : data;
      if (error || !row) {
        throw new BriefReadyError({
          code: 'PERSISTENCE_UNAVAILABLE',
          message: 'Failed to provision Firebase profile bridge.',
          status: 503,
          retryable: true,
        });
      }
      return UserProfileSchema.parse(row);
    },

    async deleteFirebaseUser(firebaseUid) {
      await deleteFirebaseAuthUser(firebaseUid);
    },

    async getProfileById(userId) {
      const supabase = getSupabaseAdminClient();
      const { data, error } = await supabase
        .from('profiles')
        .select('id, firebase_uid, display_name, avatar_url, status, created_at, updated_at')
        .eq('id', userId)
        .maybeSingle();
      if (error) {
        throw new BriefReadyError({
          code: 'PERSISTENCE_UNAVAILABLE',
          message: 'Failed to load profile.',
          status: 503,
          retryable: true,
        });
      }
      return data ? UserProfileSchema.parse(data) : null;
    },

    async markProfileDeleting(userId) {
      const supabase = getSupabaseAdminClient();
      const { error } = await supabase
        .from('profiles')
        .update({ status: 'deleting', updated_at: new Date().toISOString() })
        .eq('id', userId);
      if (error) {
        throw new BriefReadyError({
          code: 'PERSISTENCE_UNAVAILABLE',
          message: 'Failed to start account deletion.',
          status: 503,
          retryable: true,
        });
      }
    },

    async findPersonalWorkspace(userId) {
      const supabase = getSupabaseAdminClient();
      const { data, error } = await supabase
        .from('workspaces')
        .select('id, name, created_by, personal_owner_id, created_at')
        .eq('personal_owner_id', userId)
        .maybeSingle();
      if (error) {
        throw new BriefReadyError({
          code: 'PERSISTENCE_UNAVAILABLE',
          message: 'Failed to query personal workspace.',
          status: 503,
          retryable: true,
        });
      }
      return data ?? null;
    },

    async listPersonalWorkspaceIds(userId) {
      const supabase = getSupabaseAdminClient();
      const { data, error } = await supabase
        .from('workspaces')
        .select('id')
        .eq('personal_owner_id', userId);
      if (error) {
        throw new BriefReadyError({
          code: 'PERSISTENCE_UNAVAILABLE',
          message: 'Failed to list personal workspaces.',
          status: 503,
          retryable: true,
        });
      }
      return (data ?? []).map((row) => String(row.id));
    },

    async createWorkspace(input) {
      const supabase = getSupabaseAdminClient();
      const { data, error } = await supabase
        .from('workspaces')
        .insert({
          name: input.name,
          created_by: input.created_by,
          personal_owner_id: input.personal_owner_id,
        })
        .select('id, name, created_by, personal_owner_id, created_at')
        .single();
      if (error || !data) {
        throw new BriefReadyError({
          code: 'PERSISTENCE_UNAVAILABLE',
          message: 'Failed to create workspace.',
          status: 503,
          retryable: true,
        });
      }
      return data;
    },

    async deleteWorkspace(workspaceId) {
      const supabase = getSupabaseAdminClient();
      const { error } = await supabase.from('workspaces').delete().eq('id', workspaceId);
      if (error) {
        throw new BriefReadyError({
          code: 'PERSISTENCE_UNAVAILABLE',
          message: 'Failed to delete workspace.',
          status: 503,
          retryable: true,
        });
      }
    },

    async ensureMembership(workspaceId, userId, role) {
      const supabase = getSupabaseAdminClient();
      const { error } = await supabase
        .from('workspace_members')
        .upsert(
          { workspace_id: workspaceId, user_id: userId, role },
          { onConflict: 'workspace_id,user_id', ignoreDuplicates: true }
        );
      if (error) {
        throw new BriefReadyError({
          code: 'PERSISTENCE_UNAVAILABLE',
          message: 'Failed to create workspace membership.',
          status: 503,
          retryable: true,
        });
      }
    },

    async getMemberRole(workspaceId, userId) {
      const supabase = getSupabaseAdminClient();
      const { data, error } = await supabase
        .from('workspace_members')
        .select('role')
        .eq('workspace_id', workspaceId)
        .eq('user_id', userId)
        .maybeSingle();
      if (error) {
        throw new BriefReadyError({
          code: 'PERSISTENCE_UNAVAILABLE',
          message: 'Failed to check workspace role.',
          status: 503,
          retryable: true,
        });
      }
      if (!data) return null;
      const parsed = WorkspaceRoleSchema.safeParse(data.role);
      return parsed.success ? parsed.data : null;
    },

    async listUserWorkspaces(userId) {
      const supabase = getSupabaseAdminClient();
      const { data: memberships, error } = await supabase
        .from('workspace_members')
        .select('workspace_id, role')
        .eq('user_id', userId);
      if (error) {
        throw new BriefReadyError({
          code: 'PERSISTENCE_UNAVAILABLE',
          message: 'Failed to list workspace memberships.',
          status: 503,
          retryable: true,
        });
      }
      if (!memberships || memberships.length === 0) return [];

      const roleByWorkspace = new Map<string, WorkspaceRole>();
      for (const m of memberships) {
        roleByWorkspace.set(String(m.workspace_id), WorkspaceRoleSchema.parse(m.role));
      }

      const workspaceIds = Array.from(roleByWorkspace.keys());
      const { data: workspaces, error: wsError } = await supabase
        .from('workspaces')
        .select('id, name, created_by, personal_owner_id, created_at')
        .in('id', workspaceIds)
        .order('created_at', { ascending: true });
      if (wsError) {
        throw new BriefReadyError({
          code: 'PERSISTENCE_UNAVAILABLE',
          message: 'Failed to load workspaces.',
          status: 503,
          retryable: true,
        });
      }

      return (workspaces ?? []).map((ws) =>
        WorkspaceSummarySchema.parse({
          id: ws.id,
          name: ws.name,
          created_by: ws.created_by,
          personal_owner_id: ws.personal_owner_id,
          role: roleByWorkspace.get(String(ws.id)) ?? 'viewer',
          created_at: ws.created_at,
        })
      );
    },

    async listWorkspaceMembers(workspaceId) {
      const supabase = getSupabaseAdminClient();
      const { data: members, error } = await supabase
        .from('workspace_members')
        .select('workspace_id, user_id, role, created_at')
        .eq('workspace_id', workspaceId)
        .order('created_at', { ascending: true });
      if (error) {
        throw new BriefReadyError({
          code: 'PERSISTENCE_UNAVAILABLE',
          message: 'Failed to list workspace members.',
          status: 503,
          retryable: true,
        });
      }
      if (!members || members.length === 0) return [];

      const userIds = members.map((m) => String(m.user_id));
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, display_name, avatar_url')
        .in('id', userIds);

      const profileMap = new Map<string, { display_name: string | null; avatar_url: string | null }>();
      for (const p of profiles ?? []) {
        profileMap.set(String(p.id), {
          display_name: p.display_name ?? null,
          avatar_url: p.avatar_url ?? null,
        });
      }

      return members.map((m) => {
        const profile = profileMap.get(String(m.user_id));
        return WorkspaceMemberSchema.parse({
          workspace_id: m.workspace_id,
          user_id: m.user_id,
          display_name: profile?.display_name ?? null,
          avatar_url: profile?.avatar_url ?? null,
          role: m.role,
          created_at: m.created_at,
        });
      });
    },

    async updateMemberRole(workspaceId, userId, role) {
      const supabase = getSupabaseAdminClient();
      const { error } = await supabase
        .from('workspace_members')
        .update({ role })
        .eq('workspace_id', workspaceId)
        .eq('user_id', userId);
      if (error) {
        throw new BriefReadyError({
          code: 'PERSISTENCE_UNAVAILABLE',
          message: 'Failed to update member role.',
          status: 503,
          retryable: true,
        });
      }
    },

    async deleteMember(workspaceId, userId) {
      const supabase = getSupabaseAdminClient();
      const { error } = await supabase
        .from('workspace_members')
        .delete()
        .eq('workspace_id', workspaceId)
        .eq('user_id', userId);
      if (error) {
        throw new BriefReadyError({
          code: 'PERSISTENCE_UNAVAILABLE',
          message: 'Failed to remove workspace member.',
          status: 503,
          retryable: true,
        });
      }
    },

    async listWorkspaceInvites(workspaceId) {
      const supabase = getSupabaseAdminClient();
      const { data, error } = await supabase
        .from('workspace_invites')
        .select('id, workspace_id, email, role, status, invited_by, created_at, expires_at')
        .eq('workspace_id', workspaceId)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });
      if (error) {
        throw new BriefReadyError({
          code: 'PERSISTENCE_UNAVAILABLE',
          message: 'Failed to list workspace invites.',
          status: 503,
          retryable: true,
        });
      }
      return (data ?? []).map((row) => WorkspaceInviteSchema.parse(row));
    },

    async findPendingInvitesByEmail(email) {
      const supabase = getSupabaseAdminClient();
      const { data, error } = await supabase
        .from('workspace_invites')
        .select('id, workspace_id, email, role, status, invited_by, created_at, expires_at')
        .eq('status', 'pending')
        .ilike('email', email);
      if (error) {
        throw new BriefReadyError({
          code: 'PERSISTENCE_UNAVAILABLE',
          message: 'Failed to check pending invites.',
          status: 503,
          retryable: true,
        });
      }
      return (data ?? []).map((row) => WorkspaceInviteSchema.parse(row));
    },

    async findPendingInvite(workspaceId, email) {
      const supabase = getSupabaseAdminClient();
      const { data, error } = await supabase
        .from('workspace_invites')
        .select('id, workspace_id, email, role, status, invited_by, created_at, expires_at')
        .eq('workspace_id', workspaceId)
        .eq('status', 'pending')
        .ilike('email', email)
        .maybeSingle();
      if (error) {
        throw new BriefReadyError({
          code: 'PERSISTENCE_UNAVAILABLE',
          message: 'Failed to check invite.',
          status: 503,
          retryable: true,
        });
      }
      return data ? WorkspaceInviteSchema.parse(data) : null;
    },

    async expireStaleInvites(workspaceId, email) {
      const supabase = getSupabaseAdminClient();
      const { data, error } = await supabase
        .from('workspace_invites')
        .update({ status: 'expired' })
        .eq('workspace_id', workspaceId)
        .eq('status', 'pending')
        .ilike('email', email)
        .lte('expires_at', new Date().toISOString())
        .select('id');
      if (error) {
        throw new BriefReadyError({
          code: 'PERSISTENCE_UNAVAILABLE',
          message: 'Failed to expire stale invites.',
          status: 503,
          retryable: true,
        });
      }
      return (data ?? []).length;
    },

    async revokePendingInvitesByCreator(input) {
      const supabase = getSupabaseAdminClient();
      let query = supabase
        .from('workspace_invites')
        .update({
          status: 'revoked',
          revoked_at: new Date().toISOString(),
          revocation_reason: input.reason,
        })
        .eq('invited_by', input.invitedBy)
        .eq('status', 'pending');

      if (input.workspaceId) {
        query = query.eq('workspace_id', input.workspaceId);
      }

      const { data, error } = await query.select('id');
      if (error) {
        throw new BriefReadyError({
          code: 'PERSISTENCE_UNAVAILABLE',
          message: 'Failed to revoke pending invites.',
          status: 503,
          retryable: true,
        });
      }
      return (data ?? []).length;
    },

    async acceptInvitesForUser(userId, verifiedEmail) {
      const supabase = getSupabaseAdminClient();
      const { data, error } = await supabase.rpc('accept_workspace_invites_for_user', {
        p_user_id: userId,
        p_verified_email: verifiedEmail,
      });
      if (error) {
        throw new BriefReadyError({
          code: 'PERSISTENCE_UNAVAILABLE',
          message: 'Failed to accept pending workspace invites.',
          status: 503,
          retryable: true,
        });
      }
      if (!Array.isArray(data)) return [];
      return data
        .filter(
          (row): row is { workspace_id: string; role: InviteRole } =>
            Boolean(row && typeof row === 'object' && 'workspace_id' in row && 'role' in row)
        )
        .map((row) => ({
          workspace_id: String(row.workspace_id),
          role: InviteRoleSchema.parse(row.role),
        }));
    },

    async createInvite(input) {
      const supabase = getSupabaseAdminClient();
      const { data, error } = await supabase
        .from('workspace_invites')
        .insert({
          workspace_id: input.workspace_id,
          email: input.email,
          role: input.role,
          invited_by: input.invited_by,
          ...(input.token_hash ? { token_hash: input.token_hash } : {}),
          status: 'pending',
        })
        .select('id, workspace_id, email, role, status, invited_by, created_at, expires_at')
        .single();
      if (error || !data) {
        throw new BriefReadyError({
          code: 'PERSISTENCE_UNAVAILABLE',
          message: 'Failed to create workspace invite.',
          status: 503,
          retryable: true,
        });
      }
      return WorkspaceInviteSchema.parse(data);
    },

    async updateInviteStatus(inviteId, workspaceId, status, options) {
      const supabase = getSupabaseAdminClient();
      const patch: Record<string, unknown> = { status };
      if (status === 'revoked') {
        patch.revoked_at = new Date().toISOString();
        if (options?.revocationReason) {
          patch.revocation_reason = options.revocationReason;
        }
      }
      const { data, error } = await supabase
        .from('workspace_invites')
        .update(patch)
        .eq('id', inviteId)
        .eq('workspace_id', workspaceId)
        .select('id');
      if (error) {
        throw new BriefReadyError({
          code: 'PERSISTENCE_UNAVAILABLE',
          message: 'Failed to update invite status.',
          status: 503,
          retryable: true,
        });
      }
      return (data ?? []).length > 0;
    },

    async transferWorkspaceOwnership(workspaceId, callerId, newOwnerId) {
      const supabase = getSupabaseAdminClient();
      const { data, error } = await supabase.rpc('transfer_workspace_ownership', {
        p_workspace_id: workspaceId,
        p_caller_id: callerId,
        p_new_owner_id: newOwnerId,
      });
      if (error) {
        throw new BriefReadyError({
          code: 'CONFLICT',
          message: error.message || 'Failed to transfer workspace ownership.',
          status: 409,
          retryable: false,
        });
      }
      const rec = (data ?? {}) as Record<string, unknown>;
      return {
        workspace_id: String(rec.workspace_id ?? workspaceId),
        previous_owner_id: String(rec.previous_owner_id ?? callerId),
        new_owner_id: String(rec.new_owner_id ?? newOwnerId),
      };
    },

    async appendAuditEvent(input) {
      const supabase = getSupabaseAdminClient();
      await supabase.from('audit_events').insert({
        workspace_id: input.workspace_id,
        actor_user_id: input.actor_user_id,
        event_type: input.event_type,
        target_type: input.target_type ?? null,
        target_id: input.target_id ?? null,
        metadata: input.metadata ?? {},
      });
    },

    async findPendingOutboxEvent(userId, eventType) {
      const supabase = getSupabaseAdminClient();
      const { data, error } = await supabase
        .schema('private')
        .from('outbox_events')
        .select('id, payload')
        .eq('aggregate_user_id', userId)
        .eq('event_type', eventType)
        .in('status', ['pending', 'processing'])
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) {
        throw new BriefReadyError({
          code: 'PERSISTENCE_UNAVAILABLE',
          message: 'Failed to check pending deletion saga events.',
          status: 503,
          retryable: true,
        });
      }
      if (!data) return null;
      return {
        id: String(data.id),
        payload: (data.payload ?? {}) as Record<string, unknown>,
      };
    },

    async enqueueOutboxEvent(input) {
      const supabase = getSupabaseAdminClient();
      const { data, error } = await supabase
        .schema('private')
        .from('outbox_events')
        .insert({
          event_type: input.event_type,
          aggregate_user_id: input.aggregate_user_id,
          payload: input.payload,
          status: 'processing',
          attempts: 1,
        })
        .select('id')
        .single();
      if (error || !data) {
        throw new BriefReadyError({
          code: 'PERSISTENCE_UNAVAILABLE',
          message: 'Failed to record deletion saga event.',
          status: 503,
          retryable: true,
        });
      }
      return String(data.id);
    },

    async completeOutboxEvent(eventId) {
      const supabase = getSupabaseAdminClient();
      await supabase
        .schema('private')
        .from('outbox_events')
        .update({ status: 'completed', processed_at: new Date().toISOString() })
        .eq('id', eventId);
    },

    async deleteAuthUser(userId) {
      const supabase = getSupabaseAdminClient();
      const { error } = await supabase.auth.admin.deleteUser(userId);
      if (error) {
        throw new BriefReadyError({
          code: 'PERSISTENCE_UNAVAILABLE',
          message: 'Failed to delete authentication account.',
          status: 503,
          retryable: true,
        });
      }
    },
  };
}

export function createMongoStoreAdapter(): MongoStoreAdapter {
  return {
    async listBriefsByWorkspace(workspaceId) {
      const db = await getMongoDb();
      const docs = await db
        .collection<MongoBriefRecord>('briefs')
        .find({ workspace_id: workspaceId })
        .sort({ pinned: -1, updated_at: -1 })
        .toArray();
      return docs;
    },

    async findBrief(workspaceId, briefId) {
      const db = await getMongoDb();
      return db
        .collection<MongoBriefRecord>('briefs')
        .findOne({ workspace_id: workspaceId, brief_id: briefId });
    },

    async findBriefByCreationRequestId(workspaceId, creationRequestId) {
      const db = await getMongoDb();
      return db
        .collection<MongoBriefRecord>('briefs')
        .findOne({ workspace_id: workspaceId, creation_request_id: creationRequestId });
    },

    async insertBrief(doc) {
      const db = await getMongoDb();
      await db.collection<MongoBriefRecord>('briefs').insertOne(doc);
    },

    async replaceBriefWithVersion(workspaceId, briefId, expectedVersion, updatedDoc) {
      const db = await getMongoDb();
      const result = await db
        .collection<MongoBriefRecord>('briefs')
        .replaceOne(
          { workspace_id: workspaceId, brief_id: briefId, version: expectedVersion },
          updatedDoc
        );
      return result.matchedCount > 0;
    },

    async deleteBriefCascade(workspaceId, briefId) {
      const db = await getMongoDb();
      const result = await db
        .collection<MongoBriefRecord>('briefs')
        .deleteOne({ workspace_id: workspaceId, brief_id: briefId });
      if (result.deletedCount === 0) return false;
      await Promise.all([
        db.collection('baseline_snapshots').deleteMany({ workspace_id: workspaceId, brief_id: briefId }),
        db.collection('change_orders').deleteMany({ workspace_id: workspaceId, brief_id: briefId }),
        db.collection('decision_gate_events').deleteMany({ workspace_id: workspaceId, brief_id: briefId }),
      ]);
      return true;
    },

    async getLatestSnapshotVersion(workspaceId, briefId) {
      const db = await getMongoDb();
      const latest = await db
        .collection<MongoBaselineSnapshotRecord>('baseline_snapshots')
        .find({ workspace_id: workspaceId, brief_id: briefId })
        .sort({ version: -1 })
        .limit(1)
        .toArray();
      return latest[0]?.version ?? 0;
    },

    async findBaselineSnapshot(workspaceId, snapshotId) {
      const db = await getMongoDb();
      return db
        .collection<MongoBaselineSnapshotRecord>('baseline_snapshots')
        .findOne({ workspace_id: workspaceId, snapshot_id: snapshotId });
    },

    async insertBaselineSnapshot(doc) {
      const db = await getMongoDb();
      await db.collection<MongoBaselineSnapshotRecord>('baseline_snapshots').insertOne(doc);
    },

    async findChangeOrder(workspaceId, briefId, changeOrderId) {
      const db = await getMongoDb();
      return db.collection<MongoChangeOrderRecord>('change_orders').findOne({
        workspace_id: workspaceId,
        brief_id: briefId,
        change_order_id: changeOrderId,
      });
    },

    async findChangeOrderByCreationRequestId(workspaceId, briefId, creationRequestId) {
      const db = await getMongoDb();
      return db.collection<MongoChangeOrderRecord>('change_orders').findOne({
        workspace_id: workspaceId,
        brief_id: briefId,
        creation_request_id: creationRequestId,
      });
    },

    async listChangeOrders(workspaceId, briefId, options) {
      const db = await getMongoDb();
      const filter: Record<string, unknown> = {
        workspace_id: workspaceId,
        brief_id: briefId,
      };
      const cursorDate = safeParseCursorDate(options.cursor);
      if (cursorDate) {
        filter.created_at = { $lt: cursorDate };
      }
      return db
        .collection<MongoChangeOrderRecord>('change_orders')
        .find(filter)
        .sort({ created_at: -1 })
        .limit(options.limit)
        .toArray();
    },

    async insertChangeOrder(doc) {
      const db = await getMongoDb();
      await db.collection<MongoChangeOrderRecord>('change_orders').insertOne(doc);
    },

    async updateChangeOrder(workspaceId, briefId, changeOrderId, expectedStatus, patch) {
      const db = await getMongoDb();
      const result = await db
        .collection<MongoChangeOrderRecord>('change_orders')
        .findOneAndUpdate(
          {
            workspace_id: workspaceId,
            brief_id: briefId,
            change_order_id: changeOrderId,
            status: expectedStatus,
          },
          { $set: patch },
          { returnDocument: 'after' }
        );
      return result ?? null;
    },

    async insertDecisionGateEvent(doc) {
      const db = await getMongoDb();
      await db.collection<MongoDecisionGateEventRecord>('decision_gate_events').insertOne(doc);
    },

    async listDecisionGateEvents(workspaceId, briefId, limit) {
      const db = await getMongoDb();
      return db
        .collection<MongoDecisionGateEventRecord>('decision_gate_events')
        .find({ workspace_id: workspaceId, brief_id: briefId })
        .sort({ created_at: -1 })
        .limit(limit)
        .toArray();
    },

    async deleteAllWorkspaceDocuments(workspaceId) {
      const db = await getMongoDb();
      const [briefs, snapshots, changeOrders, gateEvents] = await Promise.all([
        db.collection('briefs').deleteMany({ workspace_id: workspaceId }),
        db.collection('baseline_snapshots').deleteMany({ workspace_id: workspaceId }),
        db.collection('change_orders').deleteMany({ workspace_id: workspaceId }),
        db.collection('decision_gate_events').deleteMany({ workspace_id: workspaceId }),
      ]);
      return {
        briefs: briefs.deletedCount,
        baseline_snapshots: snapshots.deletedCount,
        change_orders: changeOrders.deletedCount,
        decision_gate_events: gateEvents.deletedCount,
      };
    },
  };
}

let cachedPersistenceService: PersistenceService | null = null;

export function getPersistenceService(): PersistenceService {
  if (!cachedPersistenceService) {
    cachedPersistenceService = new PersistenceService(
      createSupabaseStoreAdapter(),
      createMongoStoreAdapter()
    );
  }
  return cachedPersistenceService;
}
