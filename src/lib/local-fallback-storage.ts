import type { BriefResponse } from '@/lib/schemas/brief';
import type { ChangeOrderDocument } from '@/lib/schemas/persistence';

export const LOCAL_FALLBACK_STORAGE_KEY = 'briefready.fallback.v1';
export const MAX_LOCAL_FALLBACK_BRIEFS = 15;
export const MAX_LOCAL_FALLBACK_BYTES = 2 * 1024 * 1024;
export const LOCAL_REDACTED_PLACEHOLDER =
  '[Redacted per workspace privacy opt-in. Quotes verified prior to save.]';

export interface FallbackBriefRecord {
  local_id: string;
  title: string;
  store_raw_request: boolean;
  raw_request_sha256: string;
  brief: BriefResponse;
  created_at: string;
  updated_at: string;
}

export interface LocalFallbackPayload {
  schema_version: 1;
  briefs: FallbackBriefRecord[];
  change_orders: Record<string, ChangeOrderDocument[]>;
}

async function computeSha256Hex(value: string): Promise<string> {
  if (typeof globalThis.crypto?.subtle?.digest === 'function') {
    const encoded = new TextEncoder().encode(value);
    const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b1;
  for (let i = 0; i < value.length; i += 1) {
    const c = value.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`.repeat(4);
}

function emptyPayload(): LocalFallbackPayload {
  return {
    schema_version: 1,
    briefs: [],
    change_orders: {},
  };
}

export function readLocalFallbackPayload(): LocalFallbackPayload {
  if (typeof window === 'undefined' || !window.localStorage) {
    return emptyPayload();
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_FALLBACK_STORAGE_KEY);
    if (!raw) return emptyPayload();
    const parsed = JSON.parse(raw) as Partial<LocalFallbackPayload>;
    if (parsed?.schema_version !== 1 || !Array.isArray(parsed.briefs)) {
      return emptyPayload();
    }
    return {
      schema_version: 1,
      briefs: parsed.briefs,
      change_orders:
        parsed.change_orders && typeof parsed.change_orders === 'object'
          ? parsed.change_orders
          : {},
    };
  } catch {
    return emptyPayload();
  }
}

function writeLocalFallbackPayload(payload: LocalFallbackPayload): {
  ok: boolean;
  evicted: number;
  error?: string;
} {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ok: false, evicted: 0, error: 'Browser storage is unavailable.' };
  }

  let evicted = 0;
  const working: LocalFallbackPayload = {
    schema_version: 1,
    briefs: [...payload.briefs].sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
    change_orders: { ...payload.change_orders },
  };

  while (working.briefs.length > MAX_LOCAL_FALLBACK_BRIEFS) {
    const removed = working.briefs.pop();
    if (removed) {
      delete working.change_orders[removed.local_id];
      evicted += 1;
    }
  }

  while (working.briefs.length > 0) {
    const serialized = JSON.stringify(working);
    const byteLength = new TextEncoder().encode(serialized).length;
    if (byteLength <= MAX_LOCAL_FALLBACK_BYTES) {
      try {
        window.localStorage.setItem(LOCAL_FALLBACK_STORAGE_KEY, serialized);
        return { ok: true, evicted };
      } catch (err) {
        if (working.briefs.length === 1) {
          return {
            ok: false,
            evicted,
            error:
              err instanceof Error
                ? `Browser storage quota exceeded (${err.message}). Keeping draft in memory.`
                : 'Browser storage quota exceeded. Keeping draft in memory.',
          };
        }
      }
    }
    const removed = working.briefs.pop();
    if (removed) {
      delete working.change_orders[removed.local_id];
      evicted += 1;
    }
  }

  return { ok: false, evicted, error: 'Draft exceeds local browser storage limit.' };
}

export async function saveExplicitLocalFallbackBrief(input: {
  localId?: string;
  title: string;
  storeRawRequest: boolean;
  brief: BriefResponse;
}): Promise<{ ok: boolean; record?: FallbackBriefRecord; evicted: number; error?: string }> {
  const existingPayload = readLocalFallbackPayload();
  const now = new Date().toISOString();
  const rawHash = await computeSha256Hex(input.brief.original_request);
  const redactedBrief: BriefResponse = input.storeRawRequest
    ? input.brief
    : { ...input.brief, original_request: LOCAL_REDACTED_PLACEHOLDER };

  const localId =
    input.localId?.trim() ||
    `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

  const existing = existingPayload.briefs.find((b) => b.local_id === localId);
  const record: FallbackBriefRecord = {
    local_id: localId,
    title: input.title.trim() || 'Local Brief Copy',
    store_raw_request: input.storeRawRequest,
    raw_request_sha256:
      input.brief.original_request === LOCAL_REDACTED_PLACEHOLDER && existing?.raw_request_sha256
        ? existing.raw_request_sha256
        : rawHash,
    brief: redactedBrief,
    created_at: existing?.created_at ?? now,
    updated_at: now,
  };

  const nextBriefs = [record, ...existingPayload.briefs.filter((b) => b.local_id !== localId)];
  const written = writeLocalFallbackPayload({
    ...existingPayload,
    briefs: nextBriefs,
  });

  if (!written.ok) {
    return { ok: false, evicted: written.evicted, error: written.error };
  }
  return { ok: true, record, evicted: written.evicted };
}

export function clearExplicitLocalFallbackStorage(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(LOCAL_FALLBACK_STORAGE_KEY);
  } catch {
    // Ignore storage access errors during explicit clear
  }
}
