import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { BriefReadyError } from '@/lib/ai/types';
import type { ChangeOrderResponse } from '@/lib/ai/change-order-service';
import type { AuthenticatedUser } from '@/lib/auth/request-auth';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import type { BriefResponse } from '@/lib/schemas/brief';
import type {
  InviteRole,
  UserProfile,
  WorkspaceInvite,
  WorkspaceMember,
  WorkspaceSummary,
} from '@/lib/schemas/persistence';
import {
  PersistenceService,
  type MongoBaselineSnapshotRecord,
  type MongoBriefRecord,
  type MongoChangeOrderRecord,
  type MongoDecisionGateEventRecord,
  type MongoStoreAdapter,
  type SupabaseStoreAdapter,
} from '@/services/persistence.service';

const USER_OWNER_ID = '11111111-1111-4111-8111-111111111111';
const USER_ADMIN_ID = '22222222-2222-4222-8222-222222222222';
const USER_EDITOR_ID = '33333333-3333-4333-8333-333333333333';
const USER_VIEWER_ID = '44444444-4444-4444-8444-444444444444';
const USER_OUTSIDER_ID = '55555555-5555-4555-8555-555555555555';
const USER_INVITEE_ID = '66666666-6666-4666-8666-666666666666';

const WS_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const WS_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

function makeAuthUser(
  id: string,
  email: string,
  displayName: string,
  emailVerified = true
): AuthenticatedUser {
  return {
    id,
    email,
    emailVerified,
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
    request_id: 'req_phase2_1',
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

function makeSampleAnalysis(quote = 'add a blog section'): ChangeOrderResponse {
  return {
    baseline_request_id: 'req_phase2_1',
    is_scope_change_detected: true,
    deltas: [
      {
        id: 'co_d1',
        change_type: 'added',
        summary: 'Add a blog section with 5 posts',
        source_quote: quote,
        related_baseline_ids: ['c1'],
        impact_note: 'Additional page templates required (cost/timeline: To be confirmed)',
        verified: true,
      },
    ],
    draft_change_order_note: `Client requested to ${quote}. Cost/timeline impact: To be confirmed.`,
    provider_metadata: {
      provider: 'fake',
      model: 'fake-co-v1',
      duration_ms: 42,
    },
  };
}

function createPhase2Harness() {
  const profiles = new Map<string, UserProfile>();
  const workspaces = new Map<
    string,
    { id: string; name: string; created_by: string | null; personal_owner_id: string | null; created_at: string }
  >();
  const members = new Map<string, WorkspaceMember[]>();
  const invites = new Map<string, Array<WorkspaceInvite & { token_hash?: string }>>();
  const auditEvents: Array<Record<string, unknown>> = [];
  const outboxEvents = new Map<
    string,
    { id: string; event_type: string; user_id: string; status: string; payload: Record<string, unknown> }
  >();

  const briefs = new Map<string, MongoBriefRecord>();
  const snapshots = new Map<string, MongoBaselineSnapshotRecord[]>();
  const changeOrders = new Map<string, MongoChangeOrderRecord>();
  const gateEvents: MongoDecisionGateEventRecord[] = [];
  const deletedAuthUsers: string[] = [];

  let failMongoPurgeOnceFor: string | null = null;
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
      return (members.get(workspaceId) ?? []).find((m) => m.user_id === userId)?.role ?? null;
    },
    async listUserWorkspaces(userId) {
      const result: WorkspaceSummary[] = [];
      for (const [wsId, list] of members.entries()) {
        const m = list.find((item) => item.user_id === userId);
        const ws = workspaces.get(wsId);
        if (m && ws) {
          result.push({
            id: ws.id,
            name: ws.name,
            created_by: ws.created_by,
            personal_owner_id: ws.personal_owner_id,
            role: m.role,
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
      const out: WorkspaceInvite[] = [];
      for (const list of invites.values()) {
        for (const inv of list) {
          if (inv.status === 'pending' && inv.email.toLowerCase() === email.toLowerCase()) {
            out.push(inv);
          }
        }
      }
      return out;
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
      let expired = 0;
      const nowMs = Date.now();
      invites.set(
        workspaceId,
        list.map((inv) => {
          if (
            inv.status === 'pending' &&
            inv.email.toLowerCase() === email.toLowerCase() &&
            Date.parse(inv.expires_at) <= nowMs
          ) {
            expired += 1;
            return { ...inv, status: 'expired' };
          }
          return inv;
        })
      );
      return expired;
    },
    async revokePendingInvitesByCreator(input) {
      let revoked = 0;
      const nowIso = new Date().toISOString();
      for (const [wsId, list] of invites.entries()) {
        if (input.workspaceId && wsId !== input.workspaceId) continue;
        invites.set(
          wsId,
          list.map((inv) => {
            if (inv.status === 'pending' && inv.invited_by === input.invitedBy) {
              revoked += 1;
              return { ...inv, status: 'revoked', revoked_at: nowIso, revocation_reason: input.reason };
            }
            return inv;
          })
        );
      }
      return revoked;
    },
    async acceptInvitesForUser(userId, verifiedEmail) {
      const profile = profiles.get(userId);
      if (!profile || profile.status !== 'active') return [];
      const normalized = verifiedEmail.trim().toLowerCase();
      const accepted: Array<{ workspace_id: string; role: InviteRole }> = [];
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      for (const [wsId, list] of invites.entries()) {
        invites.set(
          wsId,
          list.map((inv) => {
            if (inv.status !== 'pending' || inv.email.toLowerCase() !== normalized) {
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
                display_name: profile.display_name,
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
      const invite: WorkspaceInvite & { token_hash?: string } = {
        id,
        workspace_id: input.workspace_id,
        email: input.email,
        role: input.role,
        status: 'pending',
        invited_by: input.invited_by,
        ...(input.token_hash ? { token_hash: input.token_hash } : {}),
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
    async findPendingOutboxEvent(userId, eventType) {
      for (const ev of outboxEvents.values()) {
        if (
          ev.user_id === userId &&
          ev.event_type === eventType &&
          (ev.status === 'pending' || ev.status === 'processing')
        ) {
          return { id: ev.id, payload: ev.payload };
        }
      }
      return null;
    },
    async enqueueOutboxEvent(input) {
      const id = `77777777-7777-4777-8777-${String(outboxSeq++).padStart(12, '0')}`;
      outboxEvents.set(id, {
        id,
        event_type: input.event_type,
        user_id: input.aggregate_user_id,
        status: 'processing',
        payload: input.payload,
      });
      return id;
    },
    async completeOutboxEvent(eventId) {
      const ev = outboxEvents.get(eventId);
      if (ev) ev.status = 'completed';
    },
    async deleteAuthUser(userId) {
      deletedAuthUsers.push(userId);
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
        if (b.workspace_id === workspaceId && b.creation_request_id === creationRequestId) return b;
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
      return (snapshots.get(`${workspaceId}::${briefId}`) ?? []).reduce(
        (max, s) => Math.max(max, s.version),
        0
      );
    },
    async findBaselineSnapshot(workspaceId, snapshotId) {
      for (const list of snapshots.values()) {
        const hit = list.find((s) => s.workspace_id === workspaceId && s.snapshot_id === snapshotId);
        if (hit) return hit;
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
      if (failMongoPurgeOnceFor === workspaceId) {
        failMongoPurgeOnceFor = null;
        throw new BriefReadyError({
          code: 'PERSISTENCE_UNAVAILABLE',
          message: 'Simulated MongoDB outage during purge',
          status: 503,
          retryable: true,
        });
      }
      let dbBriefs = 0;
      let dbSnaps = 0;
      let dbCos = 0;
      let dbGates = 0;
      for (const [key, b] of Array.from(briefs.entries())) {
        if (b.workspace_id === workspaceId) {
          briefs.delete(key);
          dbBriefs += 1;
        }
      }
      for (const [key, list] of Array.from(snapshots.entries())) {
        if (key.startsWith(`${workspaceId}::`)) {
          dbSnaps += list.length;
          snapshots.delete(key);
        }
      }
      for (const [key, co] of Array.from(changeOrders.entries())) {
        if (co.workspace_id === workspaceId) {
          changeOrders.delete(key);
          dbCos += 1;
        }
      }
      for (let i = gateEvents.length - 1; i >= 0; i -= 1) {
        if (gateEvents[i]?.workspace_id === workspaceId) {
          gateEvents.splice(i, 1);
          dbGates += 1;
        }
      }
      return {
        briefs: dbBriefs,
        baseline_snapshots: dbSnaps,
        change_orders: dbCos,
        decision_gate_events: dbGates,
      };
    },
  };

  const seed = async () => {
    workspaces.set(WS_A, {
      id: WS_A,
      name: 'Workspace Alpha',
      created_by: USER_OWNER_ID,
      personal_owner_id: null,
      created_at: new Date().toISOString(),
    });
    workspaces.set(WS_B, {
      id: WS_B,
      name: 'Workspace Beta',
      created_by: USER_OUTSIDER_ID,
      personal_owner_id: null,
      created_at: new Date().toISOString(),
    });

    for (const [id, name] of [
      [USER_OWNER_ID, 'Owner'],
      [USER_ADMIN_ID, 'Admin'],
      [USER_EDITOR_ID, 'Editor'],
      [USER_VIEWER_ID, 'Viewer'],
      [USER_OUTSIDER_ID, 'Outsider'],
      [USER_INVITEE_ID, 'Invitee'],
    ] as const) {
      await supabase.upsertProfile({ id, display_name: name, avatar_url: null });
    }

    await supabase.ensureMembership(WS_A, USER_OWNER_ID, 'owner');
    await supabase.ensureMembership(WS_A, USER_ADMIN_ID, 'admin');
    await supabase.ensureMembership(WS_A, USER_EDITOR_ID, 'editor');
    await supabase.ensureMembership(WS_A, USER_VIEWER_ID, 'viewer');
    await supabase.ensureMembership(WS_B, USER_OUTSIDER_ID, 'owner');
  };

  return {
    service: new PersistenceService(supabase, mongo),
    supabase,
    mongo,
    workspaces,
    members,
    invites,
    briefs,
    snapshots,
    changeOrders,
    gateEvents,
    outboxEvents,
    deletedAuthUsers,
    auditEvents,
    setFailMongoPurgeOnce: (wsId: string) => {
      failMongoPurgeOnceFor = wsId;
    },
    seed,
  };
}

describe('Phase 2 SEC-001: Cross-workspace isolation and RBAC', () => {
  it('blocks outsider from accessing Workspace A and enforces viewer/editor restrictions', async () => {
    const h = createPhase2Harness();
    await h.seed();

    const owner = makeAuthUser(USER_OWNER_ID, 'owner@example.com', 'Owner');
    const editor = makeAuthUser(USER_EDITOR_ID, 'editor@example.com', 'Editor');
    const viewer = makeAuthUser(USER_VIEWER_ID, 'viewer@example.com', 'Viewer');
    const outsider = makeAuthUser(USER_OUTSIDER_ID, 'outsider@example.com', 'Outsider');

    const brief = await h.service.saveWorkspaceBrief(owner, {
      workspace_id: WS_A,
      title: 'Alpha Brief',
      store_raw_request: true,
      policy_version: '2026-12-privacy-v1',
      brief: makeSampleBrief('Build a 3-page marketing website'),
      audit_events: [],
    });

    // Editor cannot lock baseline
    await expect(
      h.service.lockWorkspaceBriefBaseline(editor, brief.brief_id, {
        workspace_id: WS_A,
        expected_version: brief.version,
      })
    ).rejects.toMatchObject({ code: 'FORBIDDEN', status: 403 });

    // Owner locks baseline
    const locked = await h.service.lockWorkspaceBriefBaseline(owner, brief.brief_id, {
      workspace_id: WS_A,
      expected_version: brief.version,
    });

    // Create CO as editor (allowed)
    const { change_order: co } = await h.service.createChangeOrder(
      editor,
      brief.brief_id,
      { workspace_id: WS_A, followup_request: 'Please add a blog section', analysis: makeSampleAnalysis() },
      'idem-sec-1'
    );

    // Viewer blocked on save, lock, CO create, CO apply/reject
    await expect(
      h.service.saveWorkspaceBrief(viewer, {
        workspace_id: WS_A,
        title: 'Nope',
        store_raw_request: false,
        policy_version: '2026-12-privacy-v1',
        brief: makeSampleBrief('3-page marketing website'),
        audit_events: [],
      })
    ).rejects.toMatchObject({ code: 'FORBIDDEN', status: 403 });
    await expect(
      h.service.lockWorkspaceBriefBaseline(viewer, brief.brief_id, {
        workspace_id: WS_A,
        expected_version: locked.brief.version,
      })
    ).rejects.toMatchObject({ code: 'FORBIDDEN', status: 403 });
    await expect(
      h.service.createChangeOrder(viewer, brief.brief_id, {
        workspace_id: WS_A,
        followup_request: 'Viewer change',
      })
    ).rejects.toMatchObject({ code: 'FORBIDDEN', status: 403 });
    await expect(
      h.service.updateChangeOrderStatus(viewer, brief.brief_id, co.change_order_id, {
        workspace_id: WS_A,
        status: 'applied',
        expected_brief_version: locked.brief.version,
      })
    ).rejects.toMatchObject({ code: 'FORBIDDEN', status: 403 });
    await expect(
      h.service.updateChangeOrderStatus(viewer, brief.brief_id, co.change_order_id, {
        workspace_id: WS_A,
        status: 'rejected',
      })
    ).rejects.toMatchObject({ code: 'FORBIDDEN', status: 403 });

    // Cross-workspace outsider blocked on brief, CO, gate events
    await expect(h.service.getWorkspaceBrief(outsider, WS_A, brief.brief_id)).rejects.toMatchObject({
      code: 'FORBIDDEN',
      status: 403,
    });
    await expect(h.service.listChangeOrders(outsider, WS_A, brief.brief_id)).rejects.toMatchObject({
      code: 'FORBIDDEN',
      status: 403,
    });
    await expect(
      h.service.listDecisionGateEvents(outsider, WS_A, brief.brief_id)
    ).rejects.toMatchObject({ code: 'FORBIDDEN', status: 403 });

    // Missing auth header returns 401
    await expect(
      requireAuthenticatedUser(new Request('http://localhost:3000/api/briefs'))
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED', status: 401 });
  });
});

describe('Phase 2 SEC-002: Invite RBAC and lifecycle hardening', () => {
  it('enforces admin/owner invite rules, demotion survival, removal revocation, expiry reissue, casing, unverified email, and idempotent double acceptance', async () => {
    const h = createPhase2Harness();
    await h.seed();

    const owner = makeAuthUser(USER_OWNER_ID, 'owner@example.com', 'Owner');
    const admin = makeAuthUser(USER_ADMIN_ID, 'admin@example.com', 'Admin');

    // Admin cannot invite admin (403); nobody can invite owner (400)
    await expect(
      h.service.inviteWorkspaceMember(admin, WS_A, 'newadmin@example.com', 'admin')
    ).rejects.toMatchObject({ code: 'FORBIDDEN', status: 403 });
    await expect(
      h.service.inviteWorkspaceMember(owner, WS_A, 'owner2@example.com', 'owner' as InviteRole)
    ).rejects.toMatchObject({ code: 'INVALID_REQUEST', status: 400 });

    // Email casing normalized; token_hash stored (not raw)
    const inv = await h.service.inviteWorkspaceMember(
      admin,
      WS_A,
      'User@Example.COM',
      'editor'
    );
    expect(inv.email).toBe('user@example.com');
    const storedInv = (h.invites.get(WS_A) ?? []).find((i) => i.id === inv.id);
    expect(storedInv?.token_hash).toMatch(/^[a-f0-9]{64}$/);

    // Routine inviter demotion (admin -> editor) MUST keep invite valid
    await h.service.updateMemberRole(owner, WS_A, USER_ADMIN_ID, 'editor');
    const unverifiedUser = makeAuthUser(USER_INVITEE_ID, 'user@example.com', 'Invitee', false);
    await h.service.bootstrapUserWorkspaces(unverifiedUser);
    expect(await h.supabase.getMemberRole(WS_A, USER_INVITEE_ID)).toBeNull();

    // Verified double concurrent acceptance yields single membership
    const verifiedUser = makeAuthUser(USER_INVITEE_ID, 'USER@example.com', 'Invitee', true);
    await Promise.all([
      h.service.bootstrapUserWorkspaces(verifiedUser),
      h.service.bootstrapUserWorkspaces(verifiedUser),
    ]);
    const wsAMembers = (h.members.get(WS_A) ?? []).filter((m) => m.user_id === USER_INVITEE_ID);
    expect(wsAMembers).toHaveLength(1);
    expect(wsAMembers[0]?.role).toBe('editor');

    // Removing inviter revokes their pending invites with reason 'inviter_removed'
    await h.service.updateMemberRole(owner, WS_A, USER_ADMIN_ID, 'admin');
    const pendingFromAdmin = await h.service.inviteWorkspaceMember(
      admin,
      WS_A,
      'revoke-me@example.com',
      'viewer'
    );
    await h.service.removeMemberOrInvite(owner, WS_A, { member_user_id: USER_ADMIN_ID });
    const afterRemove = (h.invites.get(WS_A) ?? []).find((i) => i.id === pendingFromAdmin.id);
    expect(afterRemove?.status).toBe('revoked');
    expect(afterRemove?.revocation_reason).toBe('inviter_removed');

    // Expired invite is marked 'expired' and re-invite succeeds with a new token_hash
    const expiring = await h.service.inviteWorkspaceMember(
      owner,
      WS_A,
      'expire@example.com',
      'viewer'
    );
    const oldTokenHash = (h.invites.get(WS_A) ?? []).find((i) => i.id === expiring.id)?.token_hash;
    // Force expiry in the past
    h.invites.set(
      WS_A,
      (h.invites.get(WS_A) ?? []).map((i) =>
        i.id === expiring.id ? { ...i, expires_at: new Date(Date.now() - 10_000).toISOString() } : i
      )
    );
    const reissued = await h.service.inviteWorkspaceMember(
      owner,
      WS_A,
      'expire@example.com',
      'viewer'
    );
    expect(reissued.id).not.toBe(expiring.id);
    const oldAfterReissue = (h.invites.get(WS_A) ?? []).find((i) => i.id === expiring.id);
    const newAfterReissue = (h.invites.get(WS_A) ?? []).find((i) => i.id === reissued.id);
    expect(oldAfterReissue?.status).toBe('expired');
    expect(newAfterReissue?.token_hash).not.toBe(oldTokenHash);
  });
});

describe('Phase 2 DATA-001: Change orders, OCC, crash recovery, privacy, gate events', () => {
  it('supports idempotency replay, two-step crash recovery, immutable snapshots, and zero raw text in gate events', async () => {
    const h = createPhase2Harness();
    await h.seed();
    const owner = makeAuthUser(USER_OWNER_ID, 'owner@example.com', 'Owner');

    // Parent brief with store_raw_request: false
    const secretText = 'TOP-SECRET-CLIENT-REQUEST: 3-page marketing website';
    const brief = await h.service.saveWorkspaceBrief(owner, {
      workspace_id: WS_A,
      title: 'Private Brief',
      store_raw_request: false,
      policy_version: '2026-12-privacy-v1',
      brief: makeSampleBrief(secretText),
      audit_events: [],
    });

    // Cannot create CO before locking baseline
    await expect(
      h.service.createChangeOrder(owner, brief.brief_id, {
        workspace_id: WS_A,
        followup_request: 'add a blog section',
      })
    ).rejects.toMatchObject({ code: 'CONFLICT', status: 409 });

    const locked = await h.service.lockWorkspaceBriefBaseline(owner, brief.brief_id, {
      workspace_id: WS_A,
      expected_version: brief.version,
    });
    const originalSnapshotHash = locked.snapshot.baseline_hash;

    // Force store_raw_request: true on CO — MUST still resolve to false because parent brief is false
    const followup = 'CONFIDENTIAL-FOLLOWUP: add a blog section';
    const expectedSha = createHash('sha256').update(followup, 'utf8').digest('hex');
    const first = await h.service.createChangeOrder(
      owner,
      brief.brief_id,
      {
        workspace_id: WS_A,
        followup_request: followup,
        store_raw_request: true,
        analysis: makeSampleAnalysis(followup),
      },
      'co-idem-1'
    );
    expect(first.created).toBe(true);
    expect(first.change_order.store_raw_request).toBe(false);
    expect(first.change_order.followup_input_raw).toBeNull();
    expect(first.change_order.followup_input_sha256).toBe(expectedSha);

    // Idempotent replay
    const replay = await h.service.createChangeOrder(
      owner,
      brief.brief_id,
      { workspace_id: WS_A, followup_request: followup },
      'co-idem-1'
    );
    expect(replay.created).toBe(false);
    expect(replay.change_order.change_order_id).toBe(first.change_order.change_order_id);
    expect(h.changeOrders.size).toBe(1);

    // Stale OCC rejected with 409 + latestVersion
    await expect(
      h.service.updateChangeOrderStatus(owner, brief.brief_id, first.change_order.change_order_id, {
        workspace_id: WS_A,
        status: 'applied',
        expected_brief_version: 1,
      })
    ).rejects.toMatchObject({ code: 'CONFLICT', status: 409, latestVersion: locked.brief.version });

    // Simulate crash between Step 1 (brief updated with last_applied_change_order_id) and Step 2 (change_order status still 'draft')
    const key = `${WS_A}::${brief.brief_id}`;
    const currentBrief = h.briefs.get(key)!;
    h.briefs.set(key, {
      ...currentBrief,
      version: currentBrief.version + 1,
      last_applied_change_order_id: first.change_order.change_order_id,
    });

    const recovered = await h.service.updateChangeOrderStatus(
      owner,
      brief.brief_id,
      first.change_order.change_order_id,
      {
        workspace_id: WS_A,
        status: 'applied',
        expected_brief_version: locked.brief.version,
      }
    );
    expect(recovered.change_order.status).toBe('applied');
    expect(recovered.change_order.applied_brief_version).toBe(currentBrief.version + 1);

    // Baseline snapshot remains immutable
    const snapAfter = await h.mongo.findBaselineSnapshot(WS_A, locked.snapshot.snapshot_id);
    expect(snapAfter?.baseline_hash).toBe(originalSnapshotHash);

    // Decision gate events contain zero raw text
    const events = await h.service.listDecisionGateEvents(owner, WS_A, brief.brief_id);
    expect(events.length).toBeGreaterThanOrEqual(3);
    const serialized = JSON.stringify(events);
    expect(serialized).not.toContain('TOP-SECRET-CLIENT-REQUEST');
    expect(serialized).not.toContain('CONFIDENTIAL-FOLLOWUP');

    // Two distinct change orders racing against the same brief version: winner advances version, loser gets 409 latestVersion
    const coA = await h.service.createChangeOrder(
      owner,
      brief.brief_id,
      { workspace_id: WS_A, followup_request: 'add dark mode', analysis: makeSampleAnalysis('add dark mode') },
      'co-race-a'
    );
    const coB = await h.service.createChangeOrder(
      owner,
      brief.brief_id,
      { workspace_id: WS_A, followup_request: 'add multi-currency', analysis: makeSampleAnalysis('add multi-currency') },
      'co-race-b'
    );
    const staleVersion = recovered.brief!.version;
    const appliedA = await h.service.updateChangeOrderStatus(
      owner,
      brief.brief_id,
      coA.change_order.change_order_id,
      { workspace_id: WS_A, status: 'applied', expected_brief_version: staleVersion }
    );
    expect(appliedA.change_order.status).toBe('applied');
    await expect(
      h.service.updateChangeOrderStatus(owner, brief.brief_id, coB.change_order.change_order_id, {
        workspace_id: WS_A,
        status: 'applied',
        expected_brief_version: staleVersion,
      })
    ).rejects.toMatchObject({ code: 'CONFLICT', status: 409, latestVersion: appliedA.brief!.version });

    // Non-fatal gate event failure after apply must NOT fail already-committed apply
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const originalInsertGate = h.mongo.insertDecisionGateEvent;
    h.mongo.insertDecisionGateEvent = async () => {
      throw new Error('Telemetry disk full');
    };
    const appliedB = await h.service.updateChangeOrderStatus(
      owner,
      brief.brief_id,
      coB.change_order.change_order_id,
      { workspace_id: WS_A, status: 'applied', expected_brief_version: appliedA.brief!.version }
    );
    expect(appliedB.change_order.status).toBe('applied');
    h.mongo.insertDecisionGateEvent = originalInsertGate;
    warnSpy.mockRestore();
  });
});

describe('Phase 2 DATA-002: Ownership transfer and sole-owner account deletion', () => {
  it('blocks sole-owner team deletion, supports ownership transfer, supports exact force_delete_workspace_ids, and resumes outbox retry', async () => {
    const h = createPhase2Harness();
    await h.seed();
    const owner = makeAuthUser(USER_OWNER_ID, 'owner@example.com', 'Owner');
    const admin = makeAuthUser(USER_ADMIN_ID, 'admin@example.com', 'Admin');

    // Create personal workspace and seed brief in WS_A
    const boot = await h.service.bootstrapUserWorkspaces(owner);
    const personalWsId = boot.active_workspace_id;
    await h.service.saveWorkspaceBrief(owner, {
      workspace_id: WS_A,
      title: 'Team Brief',
      store_raw_request: false,
      policy_version: '2026-12-privacy-v1',
      brief: makeSampleBrief('Build a 3-page marketing website'),
      audit_events: [],
    });

    // Without force_delete_workspace_ids -> 409 SOLE_OWNER_TRANSFER_REQUIRED
    try {
      await h.service.deleteAccountCascade(owner);
      throw new Error('Expected SOLE_OWNER_TRANSFER_REQUIRED');
    } catch (error) {
      expect(error).toBeInstanceOf(BriefReadyError);
      const err = error as BriefReadyError;
      expect(err.code).toBe('SOLE_OWNER_TRANSFER_REQUIRED');
      expect(err.status).toBe(409);
      const blocking = err.details?.blocking_workspaces as Array<{
        workspace_id: string;
        transfer_candidates: WorkspaceMember[];
      }>;
      expect(blocking).toHaveLength(1);
      expect(blocking[0]?.workspace_id).toBe(WS_A);
      expect(blocking[0]?.transfer_candidates.length).toBeGreaterThanOrEqual(1);
    }

    // Mismatched force_delete_workspace_ids fails
    await expect(
      h.service.deleteAccountCascade(owner, { force_delete_workspace_ids: [WS_B] })
    ).rejects.toMatchObject({ code: 'CONFLICT', status: 409 });

    // Transfer ownership to Admin -> WS_A is preserved, owner is detached, personal workspace is purged
    await h.service.transferWorkspaceOwnership(owner, WS_A, admin.id);
    expect(await h.supabase.getMemberRole(WS_A, admin.id)).toBe('owner');
    expect(await h.supabase.getMemberRole(WS_A, owner.id)).toBe('admin');

    // Simulate Mongo outage during purge, then retry via outbox resume
    h.setFailMongoPurgeOnce(personalWsId);
    await expect(h.service.deleteAccountCascade(owner)).rejects.toMatchObject({
      code: 'PERSISTENCE_UNAVAILABLE',
      status: 503,
    });
    expect(h.outboxEvents.size).toBe(1);

    const resumed = await h.service.deleteAccountCascade(owner);
    expect(resumed.deleted).toBe(true);
    expect(resumed.deleted_personal_workspaces).toBe(1);
    expect(resumed.detached_team_workspaces).toBe(1);
    expect(h.workspaces.has(WS_A)).toBe(true);
    expect(h.workspaces.has(personalWsId)).toBe(false);
    expect(h.deletedAuthUsers).toContain(owner.id);
  });

  it('force deletes sole-owner team workspace when exact blocking ID is confirmed', async () => {
    const h = createPhase2Harness();
    await h.seed();
    const owner = makeAuthUser(USER_OWNER_ID, 'owner@example.com', 'Owner');

    const result = await h.service.deleteAccountCascade(owner, {
      force_delete_workspace_ids: [WS_A],
    });
    expect(result.deleted).toBe(true);
    expect(h.workspaces.has(WS_A)).toBe(false);
  });
});

describe('Phase 2 UX-001 (Backend): Transient default on POST /api/change-order', () => {
  it('makes zero auth or DB calls when persist is omitted or false', async () => {
    const mod = await import('@/app/api/change-order/route');
    const authSpy = vi.spyOn(await import('@/lib/auth/request-auth'), 'requireAuthenticatedUser');
    const svcSpy = vi.spyOn(await import('@/services/persistence.service'), 'getPersistenceService');
    const coMod = await import('@/lib/ai/change-order-service');
    vi.spyOn(coMod, 'analyzeChangeOrder').mockResolvedValueOnce(makeSampleAnalysis());

    const req = new Request('http://localhost:3000/api/change-order', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        baseline: makeSampleBrief('Build a 3-page marketing website'),
        followup_request: 'add a blog section',
      }),
    });

    const res = await mod.POST(req);
    expect(res.status).toBe(200);
    expect(authSpy).not.toHaveBeenCalled();
    expect(svcSpy).not.toHaveBeenCalled();
  });

  it('checks workspace role BEFORE invoking LLM on POST /api/change-order with persist=true', async () => {
    const mod = await import('@/app/api/change-order/route');
    const authMod = await import('@/lib/auth/request-auth');
    const coMod = await import('@/lib/ai/change-order-service');
    const viewer = makeAuthUser(USER_VIEWER_ID, 'viewer@example.com', 'Viewer');

    vi.spyOn(authMod, 'requireAuthenticatedUser').mockResolvedValueOnce(viewer);
    vi.spyOn(authMod, 'requireWorkspaceRole').mockRejectedValueOnce(
      new BriefReadyError({
        code: 'FORBIDDEN',
        message: 'Viewers cannot create change orders.',
        status: 403,
        retryable: false,
      })
    );
    const analyzeSpy = vi.spyOn(coMod, 'analyzeChangeOrder').mockClear();

    const req = new Request('http://localhost:3000/api/change-order', {
      method: 'POST',
      headers: {
        authorization: 'Bearer token',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        baseline: makeSampleBrief('Build a 3-page marketing website'),
        followup_request: 'add a blog section',
        persist: true,
        workspace_id: WS_A,
        brief_id: 'br_test_1',
      }),
    });

    const res = await mod.POST(req);
    expect(res.status).toBe(403);
    expect(analyzeSpy).not.toHaveBeenCalled();
  });

  it('re-verifies client-supplied analysis quotes server-side so forged verified flags become false', async () => {
    const h = createPhase2Harness();
    await h.seed();
    const editor = makeAuthUser(USER_EDITOR_ID, 'editor@example.com', 'Editor');
    const owner = makeAuthUser(USER_OWNER_ID, 'owner@example.com', 'Owner');

    const briefDoc = await h.service.saveWorkspaceBrief(editor, {
      workspace_id: WS_A,
      title: 'Brief',
      store_raw_request: true,
      policy_version: '2026-12-privacy-v1',
      brief: makeSampleBrief('3-page marketing website'),
      audit_events: [],
    });
    await h.service.lockWorkspaceBriefBaseline(owner, briefDoc.brief_id, {
      workspace_id: WS_A,
      expected_version: 1,
    });

    const forged = makeSampleAnalysis('quote not present anywhere');
    if (forged.deltas[0]) {
      forged.deltas[0].verified = true;
    }

    const { change_order } = await h.service.createChangeOrder(
      editor,
      briefDoc.brief_id,
      {
        workspace_id: WS_A,
        followup_request: 'Please add dark mode only.',
        analysis: forged,
      },
      'co-forged-1'
    );

    expect(change_order.changes[0]?.verified).toBe(false);
    expect(change_order.analysis?.deltas[0]?.verified).toBe(false);
  });
});
