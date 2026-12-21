import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { requireAuthenticatedUser, type AuthenticatedUser } from '@/lib/auth/request-auth';
import { BriefReadyError } from '@/lib/ai/types';
import type { BriefResponse } from '@/lib/schemas/brief';
import type {
  UserProfile,
  WorkspaceInvite,
  WorkspaceMember,
  WorkspaceRole,
  WorkspaceSummary,
} from '@/lib/schemas/persistence';
import {
  PersistenceService,
  REDACTED_REQUEST_PLACEHOLDER,
  type MongoBaselineSnapshotRecord,
  type MongoBriefRecord,
  type MongoChangeOrderRecord,
  type MongoDecisionGateEventRecord,
  type MongoStoreAdapter,
  type SupabaseStoreAdapter,
} from '@/services/persistence.service';

const USER_OWNER_ID = '11111111-1111-4111-8111-111111111111';
const USER_ADMIN_ID = '22222222-2222-4222-8222-222222222222';
const USER_VIEWER_ID = '33333333-3333-4333-8333-333333333333';
const WORKSPACE_TEAM_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

function makeAuthUser(id: string, email: string, displayName: string): AuthenticatedUser {
  return {
    id,
    email,
    emailVerified: true,
    displayName,
    avatarUrl: null,
    profile: {
      id,
      display_name: displayName,
      avatar_url: null,
      status: 'active',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  };
}

function makeSampleBrief(originalRequest: string): BriefResponse {
  return {
    schema_version: '1.0',
    request_id: 'req_test_1',
    original_request: originalRequest,
    decision_gate: {
      project_type: 'website',
      ambiguity_severity: 2,
      has_clear_budget: false,
      has_hard_deadline: false,
      has_target_audience: true,
      has_deliverables: true,
      has_vague_adjectives: false,
      is_scope_creep_request: false,
    },
    confirmed_items: [
      {
        id: 'c1',
        category: 'Deliverable',
        detail: 'Marketing website with 3 pages',
        source_quote: '3-page marketing website',
        verified: true,
      },
    ],
    unclear_items: [],
    missing_decisions: [
      {
        id: 'm1',
        field: 'Budget range',
        status: 'To be confirmed',
      },
    ],
    definition_of_done: [
      {
        id: 'd1',
        text: 'Deliver 3 marketing pages',
        derived_from_item_ids: ['c1'],
      },
    ],
    client_questions: [],
    risk_alerts: [],
    conflicts: [],
    validation_warnings: [],
    provider_metadata: {
      provider: 'fake',
      model: 'fake-v1',
      schema_version: '1.0',
    },
  };
}

function createInMemoryAdapters() {
  const callLog: string[] = [];
  const profiles = new Map<string, UserProfile>();
  const workspaces = new Map<
    string,
    { id: string; name: string; created_by: string | null; personal_owner_id: string | null; created_at: string }
  >();
  const members = new Map<string, WorkspaceMember[]>();
  const invites = new Map<string, WorkspaceInvite[]>();
  const auditEvents: Array<Record<string, unknown>> = [];
  const outboxEvents = new Map<string, { event_type: string; status: string; payload: Record<string, unknown> }>();

  const briefs = new Map<string, MongoBriefRecord>();
  const snapshots = new Map<string, MongoBaselineSnapshotRecord[]>();
  const changeOrders = new Map<string, MongoChangeOrderRecord>();
  const gateEvents: MongoDecisionGateEventRecord[] = [];

  let wsSeq = 1;
  let invSeq = 1;
  let outboxSeq = 1;

  const supabase: SupabaseStoreAdapter = {
    async upsertProfile(input) {
      const existing = profiles.get(input.id);
      if (existing) return existing;
      const now = new Date().toISOString();
      const created: UserProfile = {
        id: input.id,
        display_name: input.display_name,
        avatar_url: input.avatar_url,
        status: 'active',
        created_at: now,
        updated_at: now,
      };
      profiles.set(input.id, created);
      return created;
    },
    async getProfileById(userId) {
      return profiles.get(userId) ?? null;
    },
    async markProfileDeleting(userId) {
      callLog.push('markProfileDeleting');
      const existing = profiles.get(userId);
      if (existing) {
        profiles.set(userId, { ...existing, status: 'deleting', updated_at: new Date().toISOString() });
      }
    },
    async findPersonalWorkspace(userId) {
      for (const ws of workspaces.values()) {
        if (ws.personal_owner_id === userId) return ws;
      }
      return null;
    },
    async listPersonalWorkspaceIds(userId) {
      const ids: string[] = [];
      for (const ws of workspaces.values()) {
        if (ws.personal_owner_id === userId) ids.push(ws.id);
      }
      return ids;
    },
    async createWorkspace(input) {
      const id = `99999999-9999-4999-8999-${String(wsSeq++).padStart(12, '0')}`;
      const ws = {
        id,
        name: input.name,
        created_by: input.created_by,
        personal_owner_id: input.personal_owner_id,
        created_at: new Date().toISOString(),
      };
      workspaces.set(id, ws);
      return ws;
    },
    async deleteWorkspace(workspaceId) {
      callLog.push(`deleteWorkspace:${workspaceId}`);
      workspaces.delete(workspaceId);
      members.delete(workspaceId);
    },
    async ensureMembership(workspaceId, userId, role) {
      const list = members.get(workspaceId) ?? [];
      if (!list.some((m) => m.user_id === userId)) {
        list.push({
          workspace_id: workspaceId,
          user_id: userId,
          display_name: profiles.get(userId)?.display_name ?? null,
          avatar_url: null,
          role,
          created_at: new Date().toISOString(),
        });
        members.set(workspaceId, list);
      }
    },
    async getMemberRole(workspaceId, userId) {
      const list = members.get(workspaceId) ?? [];
      return list.find((m) => m.user_id === userId)?.role ?? null;
    },
    async listUserWorkspaces(userId) {
      const result: WorkspaceSummary[] = [];
      for (const [wsId, list] of members.entries()) {
        const membership = list.find((m) => m.user_id === userId);
        const ws = workspaces.get(wsId);
        if (membership && ws) {
          result.push({
            id: ws.id,
            name: ws.name,
            created_by: ws.created_by,
            personal_owner_id: ws.personal_owner_id,
            role: membership.role,
            created_at: ws.created_at,
          });
        }
      }
      return result;
    },
    async listWorkspaceMembers(workspaceId) {
      return [...(members.get(workspaceId) ?? [])];
    },
    async updateMemberRole(workspaceId, userId, role) {
      const list = members.get(workspaceId) ?? [];
      members.set(
        workspaceId,
        list.map((m) => (m.user_id === userId ? { ...m, role } : m))
      );
    },
    async deleteMember(workspaceId, userId) {
      const list = members.get(workspaceId) ?? [];
      members.set(
        workspaceId,
        list.filter((m) => m.user_id !== userId)
      );
    },
    async listWorkspaceInvites(workspaceId) {
      return (invites.get(workspaceId) ?? []).filter((i) => i.status === 'pending');
    },
    async findPendingInvitesByEmail(email) {
      const matched: WorkspaceInvite[] = [];
      for (const list of invites.values()) {
        for (const inv of list) {
          if (inv.status === 'pending' && inv.email.toLowerCase() === email.toLowerCase()) {
            matched.push(inv);
          }
        }
      }
      return matched;
    },
    async findPendingInvite(workspaceId, email) {
      return (
        (invites.get(workspaceId) ?? []).find(
          (i) => i.status === 'pending' && i.email.toLowerCase() === email.toLowerCase()
        ) ?? null
      );
    },
    async expireStaleInvites(workspaceId, email) {
      const list = invites.get(workspaceId) ?? [];
      let count = 0;
      const nowMs = Date.now();
      invites.set(
        workspaceId,
        list.map((inv) => {
          if (
            inv.status === 'pending' &&
            inv.email.toLowerCase() === email.toLowerCase() &&
            Date.parse(inv.expires_at) <= nowMs
          ) {
            count += 1;
            return { ...inv, status: 'expired' };
          }
          return inv;
        })
      );
      return count;
    },
    async revokePendingInvitesByCreator(input) {
      let count = 0;
      const nowIso = new Date().toISOString();
      for (const [wsId, list] of invites.entries()) {
        if (input.workspaceId && wsId !== input.workspaceId) continue;
        invites.set(
          wsId,
          list.map((inv) => {
            if (inv.status === 'pending' && inv.invited_by === input.invitedBy) {
              count += 1;
              return { ...inv, status: 'revoked', revoked_at: nowIso, revocation_reason: input.reason };
            }
            return inv;
          })
        );
      }
      return count;
    },
    async acceptInvitesForUser(userId, verifiedEmail) {
      const accepted: Array<{ workspace_id: string; role: WorkspaceInvite['role'] }> = [];
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      for (const [wsId, list] of invites.entries()) {
        invites.set(
          wsId,
          list.map((inv) => {
            if (inv.status !== 'pending' || inv.email.toLowerCase() !== verifiedEmail.toLowerCase()) {
              return inv;
            }
            if (Date.parse(inv.expires_at) <= nowMs) {
              return { ...inv, status: 'expired' };
            }
            const wsMembers = members.get(wsId) ?? [];
            if (!wsMembers.some((m) => m.user_id === userId)) {
              wsMembers.push({
                workspace_id: wsId,
                user_id: userId,
                display_name: profiles.get(userId)?.display_name ?? null,
                avatar_url: null,
                role: inv.role,
                created_at: nowIso,
              });
              members.set(wsId, wsMembers);
            }
            accepted.push({ workspace_id: wsId, role: inv.role });
            return { ...inv, status: 'accepted', accepted_by: userId, accepted_at: nowIso };
          })
        );
      }
      return accepted;
    },
    async createInvite(input) {
      const id = `88888888-8888-4888-8888-${String(invSeq++).padStart(12, '0')}`;
      const invite: WorkspaceInvite = {
        id,
        workspace_id: input.workspace_id,
        email: input.email,
        role: input.role,
        status: 'pending',
        invited_by: input.invited_by,
        created_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 7 * 86400_000).toISOString(),
      };
      const list = invites.get(input.workspace_id) ?? [];
      list.push(invite);
      invites.set(input.workspace_id, list);
      return invite;
    },
    async updateInviteStatus(inviteId, workspaceId, status, options) {
      const list = invites.get(workspaceId) ?? [];
      let changed = false;
      invites.set(
        workspaceId,
        list.map((inv) => {
          if (inv.id === inviteId) {
            changed = true;
            return {
              ...inv,
              status,
              ...(status === 'revoked'
                ? {
                    revoked_at: new Date().toISOString(),
                    ...(options?.revocationReason ? { revocation_reason: options.revocationReason } : {}),
                  }
                : {}),
            };
          }
          return inv;
        })
      );
      return changed;
    },
    async transferWorkspaceOwnership(workspaceId, callerId, newOwnerId) {
      const list = members.get(workspaceId) ?? [];
      members.set(
        workspaceId,
        list.map((m) => {
          if (m.user_id === newOwnerId) return { ...m, role: 'owner' };
          if (m.user_id === callerId) return { ...m, role: 'admin' };
          return m;
        })
      );
      return {
        workspace_id: workspaceId,
        previous_owner_id: callerId,
        new_owner_id: newOwnerId,
      };
    },
    async appendAuditEvent(input) {
      auditEvents.push({ ...input });
    },
    async findPendingOutboxEvent(_userId, eventType) {
      for (const [id, ev] of outboxEvents.entries()) {
        if (ev.event_type === eventType && (ev.status === 'pending' || ev.status === 'processing')) {
          return { id, payload: ev.payload };
        }
      }
      return null;
    },
    async enqueueOutboxEvent(input) {
      callLog.push(`enqueueOutboxEvent:${input.event_type}`);
      const id = `77777777-7777-4777-8777-${String(outboxSeq++).padStart(12, '0')}`;
      outboxEvents.set(id, { event_type: input.event_type, status: 'processing', payload: input.payload });
      return id;
    },
    async completeOutboxEvent(eventId) {
      callLog.push(`completeOutboxEvent:${eventId}`);
      const ev = outboxEvents.get(eventId);
      if (ev) ev.status = 'completed';
    },
    async deleteAuthUser(userId) {
      callLog.push(`deleteAuthUser:${userId}`);
    },
  };

  const mongo: MongoStoreAdapter = {
    async listBriefsByWorkspace(workspaceId) {
      return Array.from(briefs.values()).filter((b) => b.workspace_id === workspaceId);
    },
    async findBrief(workspaceId, briefId) {
      return briefs.get(`${workspaceId}::${briefId}`) ?? null;
    },
    async findBriefByCreationRequestId(workspaceId, creationRequestId) {
      for (const b of briefs.values()) {
        if (b.workspace_id === workspaceId && b.creation_request_id === creationRequestId) {
          return b;
        }
      }
      return null;
    },
    async insertBrief(doc) {
      briefs.set(`${doc.workspace_id}::${doc.brief_id}`, doc);
    },
    async replaceBriefWithVersion(workspaceId, briefId, expectedVersion, updatedDoc) {
      const key = `${workspaceId}::${briefId}`;
      const existing = briefs.get(key);
      if (!existing || existing.version !== expectedVersion) return false;
      briefs.set(key, updatedDoc);
      return true;
    },
    async deleteBriefCascade(workspaceId, briefId) {
      const key = `${workspaceId}::${briefId}`;
      if (!briefs.has(key)) return false;
      briefs.delete(key);
      snapshots.delete(key);
      return true;
    },
    async getLatestSnapshotVersion(workspaceId, briefId) {
      const list = snapshots.get(`${workspaceId}::${briefId}`) ?? [];
      return list.reduce((max, s) => Math.max(max, s.version), 0);
    },
    async findBaselineSnapshot(workspaceId, snapshotId) {
      for (const list of snapshots.values()) {
        const match = list.find(
          (s) => s.workspace_id === workspaceId && s.snapshot_id === snapshotId
        );
        if (match) return match;
      }
      return null;
    },
    async insertBaselineSnapshot(doc) {
      const key = `${doc.workspace_id}::${doc.brief_id}`;
      const list = snapshots.get(key) ?? [];
      list.push(doc);
      snapshots.set(key, list);
    },
    async findChangeOrder(workspaceId, briefId, changeOrderId) {
      return changeOrders.get(`${workspaceId}::${briefId}::${changeOrderId}`) ?? null;
    },
    async findChangeOrderByCreationRequestId(workspaceId, briefId, creationRequestId) {
      for (const co of changeOrders.values()) {
        if (
          co.workspace_id === workspaceId &&
          co.brief_id === briefId &&
          co.creation_request_id === creationRequestId
        ) {
          return co;
        }
      }
      return null;
    },
    async listChangeOrders(workspaceId, briefId, options) {
      const cursorMs = options.cursor ? Date.parse(options.cursor) : null;
      return Array.from(changeOrders.values())
        .filter((co) => {
          if (co.workspace_id !== workspaceId || co.brief_id !== briefId) return false;
          if (cursorMs !== null && Number.isFinite(cursorMs)) {
            return co.created_at.getTime() < cursorMs;
          }
          return true;
        })
        .sort((a, b) => b.created_at.getTime() - a.created_at.getTime())
        .slice(0, options.limit);
    },
    async insertChangeOrder(doc) {
      changeOrders.set(`${doc.workspace_id}::${doc.brief_id}::${doc.change_order_id}`, doc);
    },
    async updateChangeOrder(workspaceId, briefId, changeOrderId, expectedStatus, patch) {
      const key = `${workspaceId}::${briefId}::${changeOrderId}`;
      const existing = changeOrders.get(key);
      if (!existing || existing.status !== expectedStatus) return null;
      const next = { ...existing, ...patch };
      changeOrders.set(key, next);
      return next;
    },
    async insertDecisionGateEvent(doc) {
      gateEvents.push(doc);
    },
    async listDecisionGateEvents(workspaceId, briefId, limit) {
      return gateEvents
        .filter((e) => e.workspace_id === workspaceId && e.brief_id === briefId)
        .sort((a, b) => b.created_at.getTime() - a.created_at.getTime())
        .slice(0, limit);
    },
    async deleteAllWorkspaceDocuments(workspaceId) {
      callLog.push(`deleteAllWorkspaceDocuments:${workspaceId}`);
      let deletedBriefs = 0;
      let deletedSnapshots = 0;
      for (const [key, b] of Array.from(briefs.entries())) {
        if (b.workspace_id === workspaceId) {
          briefs.delete(key);
          deletedBriefs += 1;
        }
      }
      for (const [key, list] of Array.from(snapshots.entries())) {
        if (key.startsWith(`${workspaceId}::`)) {
          deletedSnapshots += list.length;
          snapshots.delete(key);
        }
      }
      return {
        briefs: deletedBriefs,
        baseline_snapshots: deletedSnapshots,
        change_orders: 0,
        decision_gate_events: 0,
      };
    },
  };

  const seedTeamWorkspace = async () => {
    workspaces.set(WORKSPACE_TEAM_ID, {
      id: WORKSPACE_TEAM_ID,
      name: 'Acme Team',
      created_by: USER_OWNER_ID,
      personal_owner_id: null,
      created_at: new Date().toISOString(),
    });
    await supabase.upsertProfile({ id: USER_OWNER_ID, display_name: 'Owner', avatar_url: null });
    await supabase.upsertProfile({ id: USER_ADMIN_ID, display_name: 'Admin', avatar_url: null });
    await supabase.upsertProfile({ id: USER_VIEWER_ID, display_name: 'Viewer', avatar_url: null });
    await supabase.ensureMembership(WORKSPACE_TEAM_ID, USER_OWNER_ID, 'owner');
    await supabase.ensureMembership(WORKSPACE_TEAM_ID, USER_ADMIN_ID, 'admin');
    await supabase.ensureMembership(WORKSPACE_TEAM_ID, USER_VIEWER_ID, 'viewer');
  };

  return {
    service: new PersistenceService(supabase, mongo),
    supabase,
    mongo,
    profiles,
    auditEvents,
    callLog,
    briefs,
    seedTeamWorkspace,
  };
}

describe('requireAuthenticatedUser', () => {
  it('rejects missing Bearer token with 401 UNAUTHORIZED', async () => {
    const req = new Request('http://localhost:3000/api/briefs');
    await expect(requireAuthenticatedUser(req)).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
      status: 401,
    });
  });

  it('rejects invalid JWT with 401 UNAUTHORIZED', async () => {
    const req = new Request('http://localhost:3000/api/briefs', {
      headers: { authorization: 'Bearer invalid-token' },
    });
    await expect(
      requireAuthenticatedUser(req, {
        verifyToken: async () => {
          throw new BriefReadyError({
            code: 'UNAUTHORIZED',
            message: 'Invalid token',
            status: 401,
            retryable: false,
          });
        },
      })
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED', status: 401 });
  });

  it('rejects a profile with status deleting with 403 FORBIDDEN', async () => {
    const req = new Request('http://localhost:3000/api/briefs', {
      headers: { authorization: 'Bearer valid-token' },
    });
    await expect(
      requireAuthenticatedUser(req, {
        verifyToken: async () => ({
          id: USER_OWNER_ID,
          email: 'owner@example.com',
          emailVerified: true,
          displayName: 'Owner',
          avatarUrl: null,
        }),
        getProfileById: async (id) => ({
          id,
          display_name: 'Owner',
          avatar_url: null,
          status: 'deleting',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }),
      })
    ).rejects.toMatchObject({ code: 'FORBIDDEN', status: 403 });
  });
});

describe('PersistenceService RBAC, privacy, OCC, and deletion saga', () => {
  it('blocks viewers from saving briefs or locking baselines (403)', async () => {
    const { service, seedTeamWorkspace } = createInMemoryAdapters();
    await seedTeamWorkspace();

    const owner = makeAuthUser(USER_OWNER_ID, 'owner@example.com', 'Owner');
    const viewer = makeAuthUser(USER_VIEWER_ID, 'viewer@example.com', 'Viewer');

    await expect(
      service.saveWorkspaceBrief(viewer, {
        workspace_id: WORKSPACE_TEAM_ID,
        title: 'Viewer Attempt',
        store_raw_request: false,
        policy_version: '2026-12-privacy-v1',
        brief: makeSampleBrief('Build a 3-page marketing website'),
        audit_events: [],
      })
    ).rejects.toMatchObject({ code: 'FORBIDDEN', status: 403 });

    const created = await service.saveWorkspaceBrief(owner, {
      workspace_id: WORKSPACE_TEAM_ID,
      title: 'Owner Brief',
      store_raw_request: false,
      policy_version: '2026-12-privacy-v1',
      brief: makeSampleBrief('Build a 3-page marketing website'),
      audit_events: [],
    });

    await expect(
      service.lockWorkspaceBriefBaseline(viewer, created.brief_id, {
        workspace_id: WORKSPACE_TEAM_ID,
        expected_version: created.version,
      })
    ).rejects.toMatchObject({ code: 'FORBIDDEN', status: 403 });
  });

  it('blocks admin from modifying owner or promoting anyone to owner (403)', async () => {
    const { service, seedTeamWorkspace } = createInMemoryAdapters();
    await seedTeamWorkspace();

    const admin = makeAuthUser(USER_ADMIN_ID, 'admin@example.com', 'Admin');

    await expect(
      service.updateMemberRole(admin, WORKSPACE_TEAM_ID, USER_OWNER_ID, 'editor')
    ).rejects.toMatchObject({ code: 'FORBIDDEN', status: 403 });

    await expect(
      service.updateMemberRole(admin, WORKSPACE_TEAM_ID, USER_VIEWER_ID, 'owner' as WorkspaceRole)
    ).rejects.toMatchObject({ code: 'FORBIDDEN', status: 403 });

    await expect(
      service.removeMemberOrInvite(admin, WORKSPACE_TEAM_ID, { member_user_id: USER_OWNER_ID })
    ).rejects.toMatchObject({ code: 'FORBIDDEN', status: 403 });
  });

  it('strips raw request text while keeping raw_request_sha256 and confirmed items when store_raw_request is false', async () => {
    const { service, seedTeamWorkspace } = createInMemoryAdapters();
    await seedTeamWorkspace();

    const owner = makeAuthUser(USER_OWNER_ID, 'owner@example.com', 'Owner');
    const rawText = 'CONFIDENTIAL: Build a 3-page marketing website for internal stealth launch.';
    const expectedHash = createHash('sha256').update(rawText, 'utf8').digest('hex');

    const saved = await service.saveWorkspaceBrief(owner, {
      workspace_id: WORKSPACE_TEAM_ID,
      title: 'Stealth Brief',
      store_raw_request: false,
      policy_version: '2026-12-privacy-v1',
      brief: makeSampleBrief(rawText),
      audit_events: [],
    });

    expect(saved.store_raw_request).toBe(false);
    expect(saved.raw_request_sha256).toBe(expectedHash);
    expect(saved.brief.original_request).toBe(REDACTED_REQUEST_PLACEHOLDER);
    expect(saved.brief.original_request).not.toContain('CONFIDENTIAL');
    expect(saved.brief.confirmed_items).toHaveLength(1);
    expect(saved.brief.confirmed_items[0]?.verified).toBe(true);
  });

  it('enforces OCC 409 CONFLICT on stale expected_version', async () => {
    const { service, seedTeamWorkspace } = createInMemoryAdapters();
    await seedTeamWorkspace();

    const owner = makeAuthUser(USER_OWNER_ID, 'owner@example.com', 'Owner');
    const rawBrief = makeSampleBrief('Build a 3-page marketing website');

    const v1 = await service.saveWorkspaceBrief(owner, {
      workspace_id: WORKSPACE_TEAM_ID,
      title: 'Versioned Brief',
      store_raw_request: true,
      policy_version: '2026-12-privacy-v1',
      brief: rawBrief,
      audit_events: [],
    });
    expect(v1.version).toBe(1);

    const v2 = await service.saveWorkspaceBrief(owner, {
      workspace_id: WORKSPACE_TEAM_ID,
      brief_id: v1.brief_id,
      expected_version: 1,
      title: 'Versioned Brief v2',
      store_raw_request: true,
      policy_version: '2026-12-privacy-v1',
      brief: rawBrief,
      audit_events: [],
    });
    expect(v2.version).toBe(2);

    await expect(
      service.saveWorkspaceBrief(owner, {
        workspace_id: WORKSPACE_TEAM_ID,
        brief_id: v1.brief_id,
        expected_version: 1,
        title: 'Stale Write',
        store_raw_request: true,
        policy_version: '2026-12-privacy-v1',
        brief: rawBrief,
        audit_events: [],
      })
    ).rejects.toMatchObject({ code: 'CONFLICT', status: 409 });
  });

  it('runs account deletion saga in the required order and cleans up personal workspace docs', async () => {
    const { service, callLog, briefs } = createInMemoryAdapters();
    const user = makeAuthUser(USER_OWNER_ID, 'delete-me@example.com', 'Delete Me');

    const boot = await service.bootstrapUserWorkspaces(user);
    const personalWsId = boot.active_workspace_id;

    await service.saveWorkspaceBrief(user, {
      workspace_id: personalWsId,
      title: 'Personal Draft',
      store_raw_request: false,
      policy_version: '2026-12-privacy-v1',
      brief: makeSampleBrief('Build a 3-page marketing website'),
      audit_events: [],
    });
    expect(briefs.size).toBe(1);

    const result = await service.deleteAccountCascade(user);
    expect(result.deleted).toBe(true);
    expect(result.deleted_personal_workspaces).toBe(1);
    expect(result.deleted_mongo_documents.briefs).toBe(1);
    expect(briefs.size).toBe(0);

    expect(callLog[0]).toBe('enqueueOutboxEvent:account.purge_mongo');
    expect(callLog[1]).toBe('markProfileDeleting');
    expect(callLog[2]).toBe(`deleteAllWorkspaceDocuments:${personalWsId}`);
    expect(callLog[3]).toBe(`deleteWorkspace:${personalWsId}`);
    expect(callLog[4]).toBe(`deleteAuthUser:${USER_OWNER_ID}`);
    expect(callLog[5]).toMatch(/^completeOutboxEvent:/);
  });
});
