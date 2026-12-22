import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  acquireHealthyKey,
  getPoolPolicy,
  resetKeyRotatorForTests,
  rotatePoolCursor,
  runWithRotatedKey,
  setVaultRuntimeKeys,
} from '@/lib/ai/key-rotator';
import { resetCircuitsForTests } from '@/lib/ai/circuit-breaker';
import { BriefReadyError } from '@/lib/ai/types';
import {
  DEFAULT_CMS_OWNER_EMAIL,
  authorizeCmsOwnerRequest,
} from '@/lib/auth/cms-auth';
import { resolveAllowedOrigin } from '@/lib/http/cors';
import { decryptApiKey, encryptApiKey, hashApiKeyForDedup } from '@/lib/security/key-vault';
import {
  addOrReplaceCmsKey,
  bulkImportCmsKeys,
  getCmsDashboard,
  parseBulkApiKeysText,
  patchCmsKey,
  probeCmsPool,
} from '@/services/key-cms.service';

describe('Key Vault AES-256-GCM encryption', () => {
  beforeEach(() => {
    vi.stubEnv('API_KEY_VAULT_SECRET', 'test-vault-secret-key-at-least-32-chars!');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('encrypts and decrypts secrets cleanly, computes deterministic dedup hashes, and rejects tampered envelopes', () => {
    const raw = 'fake_provider_secret_value_123456';
    const enc = encryptApiKey(raw);
    expect(enc.ciphertext).not.toContain(raw);
    expect(decryptApiKey(enc)).toBe(raw);
    expect(hashApiKeyForDedup(raw)).toBe(hashApiKeyForDedup(`  ${raw}  `));
    expect(hashApiKeyForDedup(raw)).not.toBe(hashApiKeyForDedup(`${raw}_other`));

    expect(() =>
      decryptApiKey({ ...enc, authTag: Buffer.from('tampered-tag-1234').toString('base64') })
    ).toThrow();
    expect(() =>
      decryptApiKey({ ...enc, iv: Buffer.from('short').toString('base64') })
    ).toThrow();
  });
});

describe('Strict Owner-Only CMS Authorization Gate', () => {
  beforeEach(() => {
    vi.stubEnv('CMS_OWNER_EMAIL', '');
    vi.stubEnv('CMS_ADMIN_TOKEN', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('defaults owner email strictly to yuvrajlaptop2008@gmail.com', () => {
    expect(DEFAULT_CMS_OWNER_EMAIL).toBe('yuvrajlaptop2008@gmail.com');
  });

  it('rejects anonymous requests with 401', async () => {
    const req = new Request('http://127.0.0.1:3000/api/cms/keys');
    await expect(authorizeCmsOwnerRequest(req)).rejects.toMatchObject({ status: 401 });
  });

  it('rejects other authenticated Google accounts with 403', async () => {
    const req = new Request('http://127.0.0.1:3000/api/cms/keys', {
      headers: { Authorization: 'Bearer fake-token' },
    });
    await expect(
      authorizeCmsOwnerRequest(req, {
        verifyIdToken: async () => ({
          firebaseUid: 'uid_other',
          email: 'other-account@example.com',
          emailVerified: true,
        }),
      })
    ).rejects.toMatchObject({ status: 403 });
  });

  it('rejects unverified owner email with 403', async () => {
    const req = new Request('http://127.0.0.1:3000/api/cms/keys', {
      headers: { Authorization: 'Bearer fake-token' },
    });
    await expect(
      authorizeCmsOwnerRequest(req, {
        verifyIdToken: async () => ({
          firebaseUid: 'uid_owner',
          email: 'yuvrajlaptop2008@gmail.com',
          emailVerified: false,
        }),
      })
    ).rejects.toMatchObject({ status: 403 });
  });

  it('grants access strictly to verified yuvrajlaptop2008@gmail.com', async () => {
    const req = new Request('http://127.0.0.1:3000/api/cms/keys', {
      headers: { Authorization: 'Bearer valid-owner-token' },
    });
    const res = await authorizeCmsOwnerRequest(req, {
      verifyIdToken: async () => ({
        firebaseUid: 'uid_owner',
        email: 'YuvrajLaptop2008@gmail.com',
        emailVerified: true,
      }),
    });
    expect(res.authMode).toBe('owner_google');
    expect(res.email).toBe('yuvrajlaptop2008@gmail.com');
  });

  it('supports optional constant-time CMS_ADMIN_TOKEN for headless operations', async () => {
    vi.stubEnv('CMS_ADMIN_TOKEN', 'super-secret-admin-token-987654');
    const badReq = new Request('http://127.0.0.1:3000/api/cms/keys', {
      headers: { 'x-cms-admin-token': 'wrong-token' },
    });
    await expect(authorizeCmsOwnerRequest(badReq)).rejects.toMatchObject({ status: 403 });

    const goodReq = new Request('http://127.0.0.1:3000/api/cms/keys', {
      headers: { 'x-cms-admin-token': 'super-secret-admin-token-987654' },
    });
    const ok = await authorizeCmsOwnerRequest(goodReq);
    expect(ok.authMode).toBe('token');
  });
});

describe('3-Key Decision & 5-Key LLM Pool Rotation + Bulk CMS Operations', () => {
  beforeEach(() => {
    resetKeyRotatorForTests();
    resetCircuitsForTests();
    vi.stubEnv('UPSTASH_REDIS_REST_URL', '');
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', '');
    vi.stubEnv('API_KEY_VAULT_SECRET', '');
    vi.stubEnv('SUPABASE_URL', '');
    vi.stubEnv('MONGODB_URI', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    resetKeyRotatorForTests();
    resetCircuitsForTests();
  });

  it('configures 3 target slots for decision and 5 target slots for extraction & prompt_gen', () => {
    expect(getPoolPolicy('decision').target_slots).toBe(3);
    expect(getPoolPolicy('extraction').target_slots).toBe(5);
    expect(getPoolPolicy('prompt_gen').target_slots).toBe(5);
  });

  it('rotates strictly round-robin across 3 decision keys and 5 LLM keys', async () => {
    setVaultRuntimeKeys('decision', [
      { id: 'd1', pool: 'decision', slot: 1, label: 'D1', apiKey: 'dec_key_1111', enabled: true, source: 'cms', updatedAt: '' },
      { id: 'd2', pool: 'decision', slot: 2, label: 'D2', apiKey: 'dec_key_2222', enabled: true, source: 'cms', updatedAt: '' },
      { id: 'd3', pool: 'decision', slot: 3, label: 'D3', apiKey: 'dec_key_3333', enabled: true, source: 'cms', updatedAt: '' },
    ]);
    const d1 = await acquireHealthyKey('decision');
    const d2 = await acquireHealthyKey('decision');
    const d3 = await acquireHealthyKey('decision');
    const d4 = await acquireHealthyKey('decision');
    expect([d1?.slot, d2?.slot, d3?.slot, d4?.slot]).toEqual([1, 2, 3, 1]);

    setVaultRuntimeKeys('extraction', [
      { id: 'e1', pool: 'extraction', slot: 1, label: 'E1', apiKey: 'llm_key_0001', enabled: true, source: 'cms', updatedAt: '' },
      { id: 'e2', pool: 'extraction', slot: 2, label: 'E2', apiKey: 'llm_key_0002', enabled: true, source: 'cms', updatedAt: '' },
      { id: 'e3', pool: 'extraction', slot: 3, label: 'E3', apiKey: 'llm_key_0003', enabled: true, source: 'cms', updatedAt: '' },
      { id: 'e4', pool: 'extraction', slot: 4, label: 'E4', apiKey: 'llm_key_0004', enabled: true, source: 'cms', updatedAt: '' },
      { id: 'e5', pool: 'extraction', slot: 5, label: 'E5', apiKey: 'llm_key_0005', enabled: true, source: 'cms', updatedAt: '' },
    ]);
    const e1 = await acquireHealthyKey('extraction');
    const e2 = await acquireHealthyKey('extraction');
    const e3 = await acquireHealthyKey('extraction');
    const e4 = await acquireHealthyKey('extraction');
    const e5 = await acquireHealthyKey('extraction');
    const e6 = await acquireHealthyKey('extraction');
    expect([e1?.slot, e2?.slot, e3?.slot, e4?.slot, e5?.slot, e6?.slot]).toEqual([1, 2, 3, 4, 5, 1]);
  });

  it('fails over through ALL 5 LLM keys (no cap at 4) and reports earliest retryAfterMs when all cool down', async () => {
    await bulkImportCmsKeys(
      {
        pool: 'extraction',
        mode: 'replace_pool',
        rawKeysText: [
          'key_slot_one_1111',
          'key_slot_two_2222',
          'key_slot_three_3333',
          'key_slot_four_4444',
          'key_slot_five_5555',
        ].join('\n'),
      },
      'yuvrajlaptop2008@gmail.com'
    );

    const attempted: number[] = [];
    const ok = await runWithRotatedKey('extraction', async (lease) => {
      attempted.push(lease.slot);
      if (lease.slot < 5) {
        throw new BriefReadyError({
          code: 'RATE_LIMITED',
          message: '429',
          status: 429,
          retryable: true,
          retryAfterMs: 12_000,
        });
      }
      return 'recovered-on-slot-5';
    });
    expect(ok).toBe('recovered-on-slot-5');
    expect(attempted).toEqual([1, 2, 3, 4, 5]);

    // Exhaust key #5 too -> subsequent call should throw with retryAfterMs populated
    await expect(
      runWithRotatedKey('extraction', async () => {
        throw new BriefReadyError({
          code: 'RATE_LIMITED',
          message: '429',
          status: 429,
          retryable: true,
          retryAfterMs: 15_000,
        });
      })
    ).rejects.toMatchObject({ status: 429 });

    await expect(
      runWithRotatedKey('extraction', async () => 'unreachable')
    ).rejects.toSatisfy((err: unknown) => {
      return err instanceof BriefReadyError && typeof err.retryAfterMs === 'number' && err.retryAfterMs > 0;
    });
  });

  it('blocks duplicate keys in the same pool and keeps cooldown tracking aligned when Slot #1 is paused', async () => {
    await addOrReplaceCmsKey(
      { pool: 'decision', slot: 1, label: 'D1', apiKey: 'dec_unique_1111' },
      'yuvrajlaptop2008@gmail.com'
    );
    await addOrReplaceCmsKey(
      { pool: 'decision', slot: 2, label: 'D2', apiKey: 'dec_unique_2222' },
      'yuvrajlaptop2008@gmail.com'
    );

    // Duplicate key rejected with 409 CONFLICT
    await expect(
      addOrReplaceCmsKey(
        { pool: 'decision', slot: 3, label: 'D3', apiKey: 'dec_unique_1111' },
        'yuvrajlaptop2008@gmail.com'
      )
    ).rejects.toMatchObject({ status: 409 });

    const dash1 = await getCmsDashboard({ authMode: 'rbac', mutationsAllowed: true, actor: 'owner' });
    const d1Id = dash1.pools.find((p) => p.policy.pool === 'decision')!.keys.find((k) => k.slot === 1)!.id;
    const d2Id = dash1.pools.find((p) => p.policy.pool === 'decision')!.keys.find((k) => k.slot === 2)!.id;

    // Pause Slot #1 so Slot #2 shifts to array index 0 -> fingerprint must STILL be slot #2!
    await patchCmsKey(d1Id, { action: 'toggle', enabled: false }, 'owner');
    const lease = await acquireHealthyKey('decision');
    expect(lease?.slot).toBe(2);
    expect(lease?.fingerprint).toBe('decision:key_#2_...2222');

    // Cooldown reset on Slot #2 clears the exact right state
    const afterReset = await patchCmsKey(d2Id, { action: 'reset_cooldown' }, 'owner');
    expect(afterReset.keys.find((k) => k.slot === 2)?.status).toBe('healthy');
  });

  it('parses bulk paste formats, deduplicates batches, supports pool testing, and protects replace with verifyBeforeSave', async () => {
    const parsed = parseBulkApiKeysText(
      `# comment\nKEY_1="alpha_key_1111"\nbeta_key_2222, alpha_key_1111\ngamma_key_3333`
    );
    expect(parsed.keys).toEqual(['alpha_key_1111', 'beta_key_2222', 'gamma_key_3333']);
    expect(parsed.duplicateCount).toBe(1);

    const imp = await bulkImportCmsKeys(
      {
        pool: 'decision',
        mode: 'replace_pool',
        rawKeysText: 'alpha_key_1111\nbeta_key_2222\ngamma_key_3333',
      },
      'yuvrajlaptop2008@gmail.com'
    );
    expect(imp.imported_count).toBe(3);
    expect(imp.pool.active_count).toBe(3);

    // Mock fetch for Test-All pool probe and verifyBeforeSave abort
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      const headers = (init?.headers ?? {}) as Record<string, string>;
      if (headers['x-goog-api-key'] === 'broken_key_9999') {
        return new Response('{}', { status: 401 });
      }
      return new Response('{}', { status: 200 });
    });

    const probe = await probeCmsPool('decision', 'owner');
    expect(probe.healthy_count).toBe(3);
    expect(probe.total_count).toBe(3);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    const slot1Id = imp.pool.keys.find((k) => k.slot === 1)!.id;
    await expect(
      patchCmsKey(
        slot1Id,
        { action: 'replace', apiKey: 'broken_key_9999', verifyBeforeSave: true },
        'owner'
      )
    ).rejects.toMatchObject({ status: 422 });

    // Existing healthy Slot #1 was NOT overwritten!
    const dash = await getCmsDashboard({ authMode: 'rbac', mutationsAllowed: true, actor: 'owner' });
    expect(
      dash.pools.find((p) => p.policy.pool === 'decision')?.keys.find((k) => k.slot === 1)?.masked_suffix
    ).toBe('1111');

    const rotated = rotatePoolCursor('decision', 'owner');
    expect(rotated.cursor_index).toBeGreaterThanOrEqual(0);
  });

  it('supports comma-separated multi-origin CORS_ALLOWED_ORIGIN allowlist', () => {
    vi.stubEnv('CORS_ALLOWED_ORIGIN', 'https://staging.example.com, https://preview.example.com');
    expect(
      resolveAllowedOrigin(new Request('http://localhost', { headers: { origin: 'https://preview.example.com' } }))
    ).toBe('https://preview.example.com');
    expect(
      resolveAllowedOrigin(new Request('http://localhost', { headers: { origin: 'https://evil.example.com' } }))
    ).toBeNull();
  });
});
