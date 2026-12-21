import { afterEach, describe, expect, it } from 'vitest';
import type { BriefResponse } from '@/lib/schemas/brief';
import {
  clearExplicitLocalFallbackStorage,
  LOCAL_FALLBACK_STORAGE_KEY,
  LOCAL_REDACTED_PLACEHOLDER,
  MAX_LOCAL_FALLBACK_BRIEFS,
  readLocalFallbackPayload,
  saveExplicitLocalFallbackBrief,
} from '@/lib/local-fallback-storage';

function sampleBrief(originalRequest: string): BriefResponse {
  return {
    schema_version: '1.0',
    request_id: 'req_fallback_1',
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
    confirmed_items: [],
    unclear_items: [],
    missing_decisions: [],
    definition_of_done: [],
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

function installMockWindowStorage(options: { throwQuotaAfter?: number } = {}) {
  const store = new Map<string, string>();
  let writes = 0;

  const mockWindow = {
    localStorage: {
      getItem(key: string) {
        return store.get(key) ?? null;
      },
      setItem(key: string, value: string) {
        writes += 1;
        if (options.throwQuotaAfter !== undefined && writes > options.throwQuotaAfter) {
          throw new Error('QuotaExceededError');
        }
        store.set(key, value);
      },
      removeItem(key: string) {
        store.delete(key);
      },
    },
  };

  Object.defineProperty(globalThis, 'window', {
    value: mockWindow,
    configurable: true,
    writable: true,
  });

  return store;
}

describe('explicit opt-in local fallback storage', () => {
  afterEach(() => {
    delete (globalThis as { window?: unknown }).window;
  });

  it('starts empty and only persists on explicit opt-in while redacting raw request by default', async () => {
    const store = installMockWindowStorage();
    expect(readLocalFallbackPayload().briefs).toHaveLength(0);
    expect(store.has(LOCAL_FALLBACK_STORAGE_KEY)).toBe(false);

    const saved = await saveExplicitLocalFallbackBrief({
      title: 'Secret Brief',
      storeRawRequest: false,
      brief: sampleBrief('Top secret client request text.'),
    });

    expect(saved.ok).toBe(true);
    expect(saved.record?.brief.original_request).toBe(LOCAL_REDACTED_PLACEHOLDER);
    expect(saved.record?.raw_request_sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(readLocalFallbackPayload().briefs).toHaveLength(1);

    clearExplicitLocalFallbackStorage();
    expect(readLocalFallbackPayload().briefs).toHaveLength(0);
  });

  it('enforces MAX_LOCAL_FALLBACK_BRIEFS LRU eviction and degrades cleanly on QuotaExceededError', async () => {
    installMockWindowStorage();
    for (let i = 0; i < MAX_LOCAL_FALLBACK_BRIEFS + 3; i += 1) {
      const res = await saveExplicitLocalFallbackBrief({
        localId: `local_${i}`,
        title: `Brief ${i}`,
        storeRawRequest: false,
        brief: sampleBrief(`Client request #${i}`),
      });
      expect(res.ok).toBe(true);
    }

    const stored = readLocalFallbackPayload().briefs;
    expect(stored).toHaveLength(MAX_LOCAL_FALLBACK_BRIEFS);

    installMockWindowStorage({ throwQuotaAfter: 0 });
    const quotaRes = await saveExplicitLocalFallbackBrief({
      title: 'Overflow Brief',
      storeRawRequest: false,
      brief: sampleBrief('Overflow test'),
    });
    expect(quotaRes.ok).toBe(false);
    expect(quotaRes.error).toContain('QuotaExceededError');
  });
});
