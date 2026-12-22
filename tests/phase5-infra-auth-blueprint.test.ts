import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { strFromU8, unzipSync, zipSync, strToU8 } from 'fflate';
import {
  canAttemptCircuit,
  recordCircuitFailure,
  resetCircuitsForTests,
} from '@/lib/ai/circuit-breaker';
import {
  acquireHealthyKey,
  getKeyPoolsSummary,
  reportKeyFailure,
  resetKeyRotatorForTests,
  runWithRotatedKey,
} from '@/lib/ai/key-rotator';
import { BriefReadyError } from '@/lib/ai/types';
import { generateBlueprintPromptPack, OPEN_DECISION_TAG } from '@/lib/ai/blueprint-service';
import { verifyFirebaseIdToken, deleteFirebaseAuthUser } from '@/lib/auth/firebase-admin';
import { guardRateLimit } from '@/lib/http/guard';
import { redactSensitiveValue } from '@/lib/logger';
import { resetRateLimiterForTests } from '@/lib/rate-limit';
import { BLUEPRINT_SECTION_FILENAMES } from '@/lib/schemas/blueprint-prompt';
import type { BriefResponse } from '@/lib/schemas/brief';
import { PersistenceService } from '@/services/persistence.service';

function makeBrief(confirmed = true): BriefResponse {
  return {
    schema_version: '1.0',
    request_id: 'req_bp_test',
    original_request: 'Build a 3-page SaaS landing page with contact form.',
    decision_gate: {
      project_type: 'website',
      ambiguity_severity: confirmed ? 2 : 5,
      has_clear_budget: false,
      has_hard_deadline: false,
      has_target_audience: false,
      has_deliverables: confirmed,
      has_vague_adjectives: !confirmed,
      is_scope_creep_request: false,
    },
    confirmed_items: confirmed
      ? [
          {
            id: 'c1',
            category: 'Deliverable',
            detail: '3-page SaaS landing page with contact form',
            source_quote: '3-page SaaS landing page with contact form',
            verified: true,
          },
        ]
      : [],
    unclear_items: [
      {
        id: 'u1',
        term: 'modern look',
        reason: 'Visual style not specified',
        source_quote: '',
      },
    ],
    missing_decisions: [
      {
        id: 'm1',
        field: 'Budget range',
        status: 'To be confirmed',
      },
    ],
    definition_of_done: confirmed
      ? [
          {
            id: 'd1',
            text: 'Deliver 3-page landing page with contact form',
            derived_from_item_ids: ['c1'],
          },
        ]
      : [],
    client_questions: [
      {
        id: 'q1',
        question: 'What is your target budget range?',
        priority: 'high',
        reason: 'Budget stays unconfirmed',
        source_refs: ['m1'],
      },
    ],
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

describe('Phase 5 AUTH-001: Firebase Admin checkRevoked & identity bridge', () => {
  it('passes checkRevoked=true to verifyIdToken and maps decoded user claims', async () => {
    const verifySpy = vi.fn().mockResolvedValue({
      uid: 'fb_uid_12345',
      email: 'Founder@Example.com',
      email_verified: true,
      name: 'Founder',
      picture: 'https://example.com/p.png',
    });

    const mockAuth = { verifyIdToken: verifySpy } as unknown as Parameters<
      typeof verifyFirebaseIdToken
    >[1];
    const identity = await verifyFirebaseIdToken('fb.jwt.token', mockAuth);
    expect(verifySpy).toHaveBeenCalledWith('fb.jwt.token', true);
    expect(identity.firebaseUid).toBe('fb_uid_12345');
    expect(identity.email).toBe('founder@example.com');
    expect(identity.emailVerified).toBe(true);

    const revokedAuth = {
      verifyIdToken: vi.fn().mockRejectedValue(new Error('Token revoked')),
    } as unknown as Parameters<typeof verifyFirebaseIdToken>[1];
    await expect(verifyFirebaseIdToken('revoked.token', revokedAuth)).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
      status: 401,
    });
  });

  it('treats auth/user-not-found as idempotent during deleteFirebaseAuthUser', async () => {
    const err = Object.assign(new Error('missing'), { code: 'auth/user-not-found' });
    const mockAuth = {
      deleteUser: vi.fn().mockRejectedValue(err),
    } as unknown as Parameters<typeof deleteFirebaseAuthUser>[1];
    await expect(deleteFirebaseAuthUser('fb_uid_gone', mockAuth)).resolves.toBeUndefined();
  });

  it('bootstraps Firebase identity via upsertProfileForFirebase and invokes deleteFirebaseUser on deletion', async () => {
    const deleteFirebaseSpy = vi.fn().mockResolvedValue(undefined);
    const uuid = 'aaaaaaaa-1111-4111-8111-111111111111';
    const wsId = 'bbbbbbbb-2222-4222-8222-222222222222';
    const svc = new PersistenceService(
      {
        upsertProfile: vi.fn(),
        upsertProfileForFirebase: vi.fn().mockResolvedValue({
          id: uuid,
          firebase_uid: 'fb_user_99',
          display_name: 'Firebase User',
          avatar_url: null,
          status: 'active',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }),
        getProfileById: vi.fn(),
        deleteFirebaseUser: deleteFirebaseSpy,
        markProfileDeleting: vi.fn(),
        findPersonalWorkspace: vi.fn().mockResolvedValue({
          id: wsId,
          name: 'Personal Workspace',
          created_by: uuid,
          personal_owner_id: uuid,
          created_at: new Date().toISOString(),
        }),
        listPersonalWorkspaceIds: vi.fn().mockResolvedValue([wsId]),
        createWorkspace: vi.fn(),
        deleteWorkspace: vi.fn(),
        ensureMembership: vi.fn(),
        getMemberRole: vi.fn().mockResolvedValue('owner'),
        listUserWorkspaces: vi.fn().mockResolvedValue([
          {
            id: wsId,
            name: 'Personal Workspace',
            created_by: uuid,
            personal_owner_id: uuid,
            role: 'owner',
            created_at: new Date().toISOString(),
          },
        ]),
        listWorkspaceMembers: vi.fn().mockResolvedValue([
          {
            workspace_id: wsId,
            user_id: uuid,
            display_name: 'Firebase User',
            avatar_url: null,
            role: 'owner',
            created_at: new Date().toISOString(),
          },
        ]),
        updateMemberRole: vi.fn(),
        transferWorkspaceOwnership: vi.fn(),
        deleteMember: vi.fn(),
        listWorkspaceInvites: vi.fn(),
        findPendingInvitesByEmail: vi.fn(),
        findPendingInvite: vi.fn(),
        expireStaleInvites: vi.fn(),
        revokePendingInvitesByCreator: vi.fn().mockResolvedValue(0),
        acceptInvitesForUser: vi.fn().mockResolvedValue([]),
        createInvite: vi.fn(),
        updateInviteStatus: vi.fn(),
        appendAuditEvent: vi.fn(),
        enqueueOutboxEvent: vi.fn().mockResolvedValue('outbox_1'),
        findPendingOutboxEvent: vi.fn().mockResolvedValue(null),
        completeOutboxEvent: vi.fn(),
        deleteAuthUser: vi.fn(),
      },
      {
        listBriefsByWorkspace: vi.fn(),
        findBrief: vi.fn(),
        findBriefByCreationRequestId: vi.fn(),
        insertBrief: vi.fn(),
        replaceBriefWithVersion: vi.fn(),
        deleteBriefCascade: vi.fn(),
        getLatestSnapshotVersion: vi.fn(),
        findBaselineSnapshot: vi.fn(),
        insertBaselineSnapshot: vi.fn(),
        findChangeOrder: vi.fn(),
        findChangeOrderByCreationRequestId: vi.fn(),
        listChangeOrders: vi.fn(),
        insertChangeOrder: vi.fn(),
        updateChangeOrder: vi.fn(),
        insertDecisionGateEvent: vi.fn(),
        listDecisionGateEvents: vi.fn(),
        deleteAllWorkspaceDocuments: vi.fn().mockResolvedValue({
          briefs: 0,
          baseline_snapshots: 0,
          change_orders: 0,
          decision_gate_events: 0,
        }),
      }
    );

    const boot = await svc.bootstrapUserWorkspaces({
      id: '',
      firebaseUid: 'fb_user_99',
      authProvider: 'firebase',
      email: 'fb@example.com',
      emailVerified: true,
      displayName: 'Firebase User',
      avatarUrl: null,
      profile: null,
    });
    expect(boot.profile.id).toBe(uuid);
    expect(boot.active_workspace_id).toBe(wsId);

    const deleted = await svc.deleteAccountCascade({
      id: uuid,
      firebaseUid: 'fb_user_99',
      authProvider: 'firebase',
      email: 'fb@example.com',
      emailVerified: true,
      displayName: 'Firebase User',
      avatarUrl: null,
      profile: boot.profile,
    });
    expect(deleted.deleted).toBe(true);
    expect(deleteFirebaseSpy).toHaveBeenCalledWith('fb_user_99');
  });
});

describe('Phase 5 RL-001: Distributed rate-limiter fallback & 429 headers', () => {
  beforeEach(() => {
    resetRateLimiterForTests();
    vi.stubEnv('UPSTASH_REDIS_REST_URL', '');
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', '');
    vi.stubEnv('BRIEFREADY_DISABLE_RATE_LIMIT', 'false');
    vi.stubEnv('RATE_LIMIT_AI_DECISION_GUEST_RPM', '2');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetRateLimiterForTests();
  });

  it('enforces tier limit and returns 429 with Retry-After and X-RateLimit-* headers', async () => {
    const makeReq = () =>
      new Request('http://127.0.0.1:3000/api/ai/decision', {
        method: 'POST',
        headers: { 'x-forwarded-for': '203.0.113.10' },
      });

    const r1 = await guardRateLimit({ request: makeReq(), requestId: 'req_1', tier: 'ai_decision' });
    const r2 = await guardRateLimit({ request: makeReq(), requestId: 'req_2', tier: 'ai_decision' });
    const r3 = await guardRateLimit({ request: makeReq(), requestId: 'req_3', tier: 'ai_decision' });

    expect(r1.ok).toBe(true);
    expect(r2.ok).toBe(true);
    expect(r3.ok).toBe(false);
    if (!r3.ok) {
      expect(r3.response.status).toBe(429);
      expect(r3.response.headers.get('retry-after')).toBeTruthy();
      expect(r3.response.headers.get('x-ratelimit-limit')).toBe('2');
      expect(r3.response.headers.get('x-ratelimit-remaining')).toBe('0');
      expect(r3.response.headers.get('x-request-id')).toBe('req_3');
    }
  });
});

describe('Phase 5 ROT-001: Role-isolated key rotation, cooldowns, and circuit breaker', () => {
  beforeEach(() => {
    resetKeyRotatorForTests();
    resetCircuitsForTests();
    vi.stubEnv('UPSTASH_REDIS_REST_URL', '');
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', '');
    vi.stubEnv('DECISION_API_KEYS', 'dec_secret_aaaa1111,dec_secret_bbbb2222');
    vi.stubEnv('PROMPT_GEN_API_KEYS', 'pg_secret_cccc3333');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetKeyRotatorForTests();
    resetCircuitsForTests();
  });

  it('isolates pools, rotates on 429 to healthy key #2, quarantines 401, and never leaks raw keys', async () => {
    const l1 = await acquireHealthyKey('decision');
    expect(l1?.fingerprint).toBe('decision:key_#1_...1111');
    const summaryText = JSON.stringify(getKeyPoolsSummary());
    expect(summaryText).not.toContain('dec_secret_aaaa1111');
    expect(summaryText).not.toContain('pg_secret_cccc3333');

    let calls = 0;
    const output = await runWithRotatedKey('decision', async (lease) => {
      calls += 1;
      if (calls === 1) {
        throw new BriefReadyError({
          code: 'RATE_LIMITED',
          message: 'Quota exceeded',
          status: 429,
          retryable: true,
        });
      }
      return lease.fingerprint;
    });
    expect(calls).toBe(2);
    expect(output).toMatch(/^decision:key_#/);

    const pgLease = await acquireHealthyKey('prompt_gen');
    expect(pgLease).not.toBeNull();
    await reportKeyFailure(pgLease!, 'auth_rejected');
    const pgAfter = getKeyPoolsSummary().find((p) => p.pool === 'prompt_gen');
    expect(pgAfter?.degraded_count).toBe(1);
    expect(pgAfter?.healthy_count).toBe(0);

    vi.stubEnv('EXTRACTION_API_KEYS', 'ext_single_dddd4444');
    const extLease = await acquireHealthyKey('extraction');
    expect(extLease).not.toBeNull();
    await reportKeyFailure(extLease!, 'unavailable', 10_000);
    const extAfter = getKeyPoolsSummary(10_000).find((p) => p.pool === 'extraction');
    expect(extAfter?.fingerprints[0]?.cooldown_remaining_ms).toBe(300);
  });

  it('GET /api/health returns 200 with CORS, X-Request-Id, and key pools without ESM loader errors', async () => {
    const mod = await import('@/app/api/health/route');
    const req = new Request('http://127.0.0.1:3000/api/health', {
      method: 'GET',
      headers: { origin: 'https://briefready-unitycodes.web.app' },
    });
    const res = await mod.GET(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('access-control-allow-origin')).toBe(
      'https://briefready-unitycodes.web.app'
    );
    expect(res.headers.get('x-request-id')).toBeTruthy();
    const json = (await res.json()) as {
      status: string;
      ai_key_pools: Array<{ pool: string; healthy: boolean; fingerprints?: unknown }>;
    };
    expect(json.status).toBe('ok');
    expect(json.ai_key_pools).toHaveLength(3);
    expect(json.ai_key_pools[0]?.fingerprints).toBeUndefined();
    expect(JSON.stringify(json)).not.toContain('key_#');
  });

  it('opens circuit breaker after threshold failures', () => {
    for (let i = 0; i < 4; i += 1) {
      recordCircuitFailure('extraction', { failureThreshold: 4, cooldownMs: 10_000, nowMs: 1_000 });
    }
    expect(canAttemptCircuit('extraction', 5_000)).toEqual({ allowed: false, state: 'OPEN' });
    expect(canAttemptCircuit('extraction', 12_000)).toEqual({ allowed: true, state: 'HALF_OPEN' });
  });
});

describe('Phase 5 AI-001 & EXP-001 & SEC-LOG-001: Blueprint Compiler, Decision API, ZIP Export & Redaction', () => {
  beforeEach(() => {
    vi.stubEnv('BRIEFREADY_DISABLE_RATE_LIMIT', 'true');
    vi.stubEnv('PROMPT_GEN_API_KEYS', '');
    vi.stubEnv('GEMINI_API_KEYS', '');
    vi.stubEnv('GEMINI_API_KEY', '');
    vi.stubEnv('DECISION_API_KEYS', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('compiles all 17 blueprint starter files (including README.md, MEMORY.md, AGENTS.md, DECISIONS.md, TASKS.md, TESTING.md), honors Strict Gate blocking, and tags open decisions', async () => {
    await expect(
      generateBlueprintPromptPack({
        requestId: 'req_strict_block',
        brief: makeBrief(false),
        lockedBaseline: null,
        preset: 'universal',
        gateMode: 'strict',
        stack: {},
        preferAi: false,
      })
    ).rejects.toMatchObject({ code: 'QUOTE_VALIDATION_FAILED', status: 422 });

    const pack = await generateBlueprintPromptPack({
      requestId: 'req_bp_ok',
      brief: makeBrief(true),
      lockedBaseline: makeBrief(true),
      preset: 'multi_file_zip',
      gateMode: 'allow_open_placeholders',
      stack: { frontend: 'Next.js 16', database: 'Supabase + MongoDB' },
      projectTitle: 'SaaS Portal',
      preferAi: false,
    });

    expect(pack.sections.map((s) => s.filename)).toEqual([...BLUEPRINT_SECTION_FILENAMES]);
    expect(pack.sections.map((s) => s.filename)).toContain('README.md');
    expect(pack.sections.map((s) => s.filename)).toContain('MEMORY.md');
    expect(pack.sections.map((s) => s.filename)).toContain('AGENTS.md');
    expect(pack.sections.map((s) => s.filename)).toContain('DECISIONS.md');
    expect(pack.sections.map((s) => s.filename)).toContain('TASKS.md');
    expect(pack.sections.map((s) => s.filename)).toContain('TESTING.md');
    expect(pack.master_prompt_markdown).toContain(OPEN_DECISION_TAG);
    expect(pack.generation_mode).toBe('deterministic');
    expect(pack.verified_requirement_count).toBe(1);

    const files: Record<string, Uint8Array> = {
      'MASTER_IDE_PROMPT.md': strToU8(pack.master_prompt_markdown),
    };
    for (const sec of pack.sections) {
      files[`docs/${sec.filename}`] = strToU8(sec.content);
    }
    const zipped = zipSync(files, { level: 0 });
    const unzipped = unzipSync(zipped);
    expect(Object.keys(unzipped)).toHaveLength(18);
    expect(strFromU8(unzipped['docs/01-AGENT-CONTRACT.md']!)).toContain('SaaS Portal');
  });

  it('POST /api/ai/decision returns structured verdict and open_decisions', async () => {
    const mod = await import('@/app/api/ai/decision/route');
    const req = new Request('http://127.0.0.1:3000/api/ai/decision', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ original_request: 'Build a modern fast website ASAP' }),
    });
    const res = await mod.POST(req);
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      verdict: string;
      reason_codes: string[];
      open_decisions: string[];
    };
    expect(['clarify', 'block', 'quarantine', 'allow']).toContain(json.verdict);
    expect(json.reason_codes).toContain('VAGUE_SCOPE_PHRASING');
    expect(json.open_decisions.some((d) => d.includes(OPEN_DECISION_TAG))).toBe(true);
    expect(res.headers.get('x-request-id')).toBeTruthy();
  });

  it('redacts API keys, tokens, and raw user text in structured logger', () => {
    const sanitized = redactSensitiveValue({
      api_key: 'AIzaSyFakeKey1234567890123456789012',
      original_request: 'Confidential client note',
      note: 'Using Bearer abcdef1234567890abcdef and sk-or-v1-12345678901234567890',
      safe_count: 3,
    }) as Record<string, unknown>;

    expect(sanitized.api_key).toBe('[REDACTED]');
    expect(sanitized.original_request).toBe('[REDACTED]');
    expect(String(sanitized.note)).not.toContain('sk-or-v1-');
    expect(String(sanitized.note)).not.toContain('abcdef1234567890');
    expect(sanitized.safe_count).toBe(3);
  });
});
