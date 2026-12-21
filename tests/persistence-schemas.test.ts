import { describe, expect, it } from 'vitest';
import {
  LockBaselineRequestSchema,
  RBAC_PERMISSION_MATRIX,
  SaveBriefRequestSchema,
  WorkspaceInviteSchema,
  WorkspaceSummarySchema,
} from '@/lib/schemas/persistence';

const VALID_UUID = '11111111-1111-4111-8111-111111111111';

describe('persistence schemas & RBAC matrix', () => {
  it('enforces least privilege in RBAC_PERMISSION_MATRIX', () => {
    expect(RBAC_PERMISSION_MATRIX.owner.canUnlockOrDeleteBrief).toBe(true);
    expect(RBAC_PERMISSION_MATRIX.owner.canDeleteWorkspace).toBe(true);

    expect(RBAC_PERMISSION_MATRIX.admin.canManageMembers).toBe(true);
    expect(RBAC_PERMISSION_MATRIX.admin.canUnlockOrDeleteBrief).toBe(false);
    expect(RBAC_PERMISSION_MATRIX.admin.canDeleteWorkspace).toBe(false);

    expect(RBAC_PERMISSION_MATRIX.editor.canEditBrief).toBe(true);
    expect(RBAC_PERMISSION_MATRIX.editor.canLockBaseline).toBe(false);
    expect(RBAC_PERMISSION_MATRIX.editor.canManageMembers).toBe(false);

    expect(RBAC_PERMISSION_MATRIX.viewer.canViewBrief).toBe(true);
    expect(RBAC_PERMISSION_MATRIX.viewer.canEditBrief).toBe(false);
    expect(RBAC_PERMISSION_MATRIX.viewer.canLockBaseline).toBe(false);
  });

  it('rejects owner invites in WorkspaceInviteSchema', () => {
    const parsed = WorkspaceInviteSchema.safeParse({
      id: VALID_UUID,
      workspace_id: VALID_UUID,
      email: 'member@example.com',
      role: 'owner',
      status: 'pending',
      created_at: new Date().toISOString(),
      expires_at: new Date().toISOString(),
    });
    expect(parsed.success).toBe(false);
  });

  it('validates WorkspaceSummarySchema and LockBaselineRequestSchema', () => {
    const ws = WorkspaceSummarySchema.safeParse({
      id: VALID_UUID,
      name: 'Team We Code Coders',
      created_by: VALID_UUID,
      personal_owner_id: null,
      role: 'owner',
      member_count: 4,
      created_at: new Date().toISOString(),
    });
    expect(ws.success).toBe(true);

    const lock = LockBaselineRequestSchema.safeParse({
      workspace_id: VALID_UUID,
      expected_version: 2,
    });
    expect(lock.success).toBe(true);
  });

  it('requires explicit store_raw_request boolean in SaveBriefRequestSchema', () => {
    const missingToggle = SaveBriefRequestSchema.safeParse({
      workspace_id: VALID_UUID,
      title: 'Website Scope',
      brief: {},
    });
    expect(missingToggle.success).toBe(false);
  });
});
