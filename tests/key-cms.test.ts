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
import { decryptApiKey, encryptApiKey } from '@/lib/security/key-vault';
import {
  addOrReplaceCmsKey,
  getCmsDashboard,
  patchCmsKey,
} from '@/services/key-cms.service';

describe('Key Vault AES-256-GCM encryption', () => {
  beforeEach(() => {
    vi.stubEnv('API_KEY_VAULT_SECRET', 'test-vault-secret-key-at-least-32-chars!');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('encrypts and decrypts secrets cleanly and rejects tampered ciphertext', () => {
    const raw = 'fake_provider_secret_value_123456';
    const enc = encryptApiKey(raw);
    expect(enc.ciphertext).not.toContain(raw);
    expect(decryptApiKey(enc)).toBe(raw);

    expect(() =>
      decryptApiKey({ ...enc, authTag: Buffer.from('tampered-tag-1234').toString('base64') })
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

  it('defaults owner email strictly to yuvrajlaptop2000@gmail.com', () => {
    expect(DEFAULT_CMS_OWNER_EMAIL).toBe('yuvrajlaptop2000@gmail.com');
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
          email: 'yuvrajlaptop2008@gmail.com',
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
          email: 'yuvrajlaptop2000@gmail.com',
          emailVerified: false,
        }),
      })
    ).rejects.toMatchObject({ status: 403 });
  });

  it('grants access strictly to verified yuvrajlaptop2000@gmail.com', async () => {
    const req = new Request('http://127.0.0.1:3000/api/cms/keys', {
      headers: { Authorization: 'Bearer valid-owner-token' },
    });
    const res = await authorizeCmsOwnerRequest(req, {
      verifyIdToken: async () => ({
        firebaseUid: 'uid_owner',
        email: 'YuvrajLaptop2000@gmail.com',
        emailVerified: true,
      }),
    });
    expect(res.authMode).toBe('owner_google');
    expect(res.email).toBe('yuvrajlaptop2000@gmail.com');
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

describe('2-Key Decision & 4-Key LLM Pool Rotation + CMS Replacement', () => {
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
    resetKeyRotatorForTests();
    resetCircuitsForTests();
  });

  it('configures 2 target slots for decision and 4 target slots for extraction & prompt_gen', () => {
    expect(getPoolPolicy('decision').target_slots).toBe(2);
    expect(getPoolPolicy('extraction').target_slots).toBe(4);
    expect(getPoolPolicy('prompt_gen').target_slots).toBe(4);
  });

  it('rotates strictly round-robin across 2 decision keys and 4 LLM keys', async () => {
    setVaultRuntimeKeys('decision', [
      { id: 'd1', pool: 'decision', slot: 1, label: 'D1', apiKey: 'dec_key_1111', enabled: true, source: 'cms', updatedAt: '' },
      { id: 'd2', pool: 'decision', slot: 2, label: 'D2', apiKey: 'dec_key_2222', enabled: true, source: 'cms', updatedAt: '' },
    ]);
    const a1 = await acquireHealthyKey('decision');
    const a2 = await acquireHealthyKey('decision');
    const a3 = await acquireHealthyKey('decision');
    expect([a1?.slot, a2?.slot, a3?.slot]).toEqual([1, 2, 1]);

    setVaultRuntimeKeys('extraction', [
      { id: 'e1', pool: 'extraction', slot: 1, label: 'E1', apiKey: 'llm_key_0001', enabled: true, source: 'cms', updatedAt: '' },
      { id: 'e2', pool: 'extraction', slot: 2, label: 'E2', apiKey: 'llm_key_0002', enabled: true, source: 'cms', updatedAt: '' },
      { id: 'e3', pool: 'extraction', slot: 3, label: 'E3', apiKey: 'llm_key_0003', enabled: true, source: 'cms', updatedAt: '' },
      { id: 'e4', pool: 'extraction', slot: 4, label: 'E4', apiKey: 'llm_key_0004', enabled: true, source: 'cms', updatedAt: '' },
    ]);
    const e1 = await acquireHealthyKey('extraction');
    const e2 = await acquireHealthyKey('extraction');
    const e3 = await acquireHealthyKey('extraction');
    const e4 = await acquireHealthyKey('extraction');
    const e5 = await acquireHealthyKey('extraction');
    expect([e1?.slot, e2?.slot, e3?.slot, e4?.slot, e5?.slot]).toEqual([1, 2, 3, 4, 1]);
  });

  it('automatically rotates across keys on 429 rate limits and supports key replacement without leaking secrets', async () => {
    await addOrReplaceCmsKey(
      { pool: 'extraction', slot: 1, label: 'Primary 1', apiKey: 'secret_llm_alpha_AAAA' },
      'yuvrajlaptop2000@gmail.com'
    );
    await addOrReplaceCmsKey(
      { pool: 'extraction', slot: 2, label: 'Backup 2', apiKey: 'secret_llm_beta_BBBB' },
      'yuvrajlaptop2000@gmail.com'
    );

    const usedSlots: number[] = [];
    const result = await runWithRotatedKey('extraction', async (lease) => {
      usedSlots.push(lease.slot);
      if (lease.slot === 1) {
        throw new BriefReadyError({
          code: 'RATE_LIMITED',
          message: '429',
          status: 429,
          retryable: true,
        });
      }
      return 'ok-from-slot-2';
    });

    expect(result).toBe('ok-from-slot-2');
    expect(usedSlots).toEqual([1, 2]);

    const dashboard = await getCmsDashboard({
      authMode: 'rbac',
      mutationsAllowed: true,
      actor: 'yuvrajlaptop2000@gmail.com',
    });
    const serialized = JSON.stringify(dashboard);
    expect(serialized).not.toContain('secret_llm_alpha_AAAA');
    expect(serialized).not.toContain('secret_llm_beta_BBBB');

    const slot1 = dashboard.pools
      .find((p) => p.policy.pool === 'extraction')
      ?.keys.find((k) => k.slot === 1);
    expect(slot1?.status).toBe('cooling_down');
    expect(slot1?.rate_limit_hits).toBe(1);

    const updated = await patchCmsKey(
      slot1!.id,
      { action: 'replace', apiKey: 'secret_llm_gamma_CCCC' },
      'yuvrajlaptop2000@gmail.com'
    );
    const replaced = updated.keys.find((k) => k.slot === 1);
    expect(replaced?.masked_suffix).toBe('CCCC');
    expect(replaced?.status).toBe('healthy');

    const rotated = rotatePoolCursor('extraction', 'yuvrajlaptop2000@gmail.com');
    expect(rotated.cursor_index).toBeGreaterThanOrEqual(0);
  });
});
