import type {
  CmsPoolKeyView,
  CmsPoolName,
  CmsPoolSummary,
  CmsRotationEvent,
} from '@/lib/schemas/key-cms';

export type CmsTab = 'pools' | 'telemetry' | 'system';

export interface CmsToast {
  id: string;
  tone: 'success' | 'error' | 'info' | 'warning';
  message: string;
}

export interface KeyFormatHint {
  provider: string;
  matchesPool: boolean;
  tone: 'ok' | 'warn';
  message: string;
}

export interface DeepHealthPayload {
  status?: string;
  request_id?: string;
  prompt_version?: string;
  decision_api?: {
    configured?: boolean;
    model?: string | null;
    supported_primitives?: string[];
    multimodal_enabled?: boolean;
    thresholds?: Record<string, string | number>;
  };
  auth?: {
    firebase_configured?: boolean;
    supabase_configured?: boolean;
  };
  persistence?: {
    supabase_configured?: boolean;
    mongodb_configured?: boolean;
    mongodb_ping?: { ok: boolean; latency_ms?: number; reason?: string };
    supabase_ping?: { ok: boolean; latency_ms?: number; reason?: string };
  };
  rate_limiter?: {
    backend?: string;
  };
  configured_provider?: string;
  providers?: Record<string, { configured?: boolean; model?: string | null }>;
}

export function statusPillTokens(status: CmsPoolKeyView['status']) {
  if (status === 'healthy') {
    return {
      border: 'var(--color-confirmed-border)',
      bg: 'var(--color-confirmed-soft)',
      color: 'var(--color-confirmed)',
      dot: 'var(--color-confirmed)',
      label: 'Healthy',
    };
  }
  if (status === 'cooling_down') {
    return {
      border: 'var(--color-unclear-border)',
      bg: 'var(--color-unclear-soft)',
      color: 'var(--color-unclear)',
      dot: 'var(--color-unclear)',
      label: 'Cooling',
    };
  }
  if (status === 'paused') {
    return {
      border: 'var(--color-border-strong)',
      bg: 'var(--color-surface-elevated)',
      color: 'var(--color-muted)',
      dot: 'var(--color-muted)',
      label: 'Paused',
    };
  }
  return {
    border: 'var(--color-danger-border)',
    bg: 'var(--color-danger-soft)',
    color: 'var(--color-danger)',
    dot: 'var(--color-danger)',
    label: 'Degraded',
  };
}

export function formatCooldown(ms: number): string {
  if (ms <= 0) return '0s';
  const secs = Math.ceil(ms / 1000);
  if (secs < 60) return `${secs}s`;
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
}

export function formatRelativeTime(iso: string | null, nowMs: number): string {
  if (!iso) return 'Never';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return 'Never';
  const deltaSec = Math.max(0, Math.round((nowMs - ts) / 1000));
  if (deltaSec < 10) return 'Just now';
  if (deltaSec < 60) return `${deltaSec}s ago`;
  if (deltaSec < 3600) return `${Math.floor(deltaSec / 60)}m ago`;
  if (deltaSec < 86400) return `${Math.floor(deltaSec / 3600)}h ago`;
  return `${Math.floor(deltaSec / 86400)}d ago`;
}

export function parseBulkKeyPreview(raw: string): {
  tokens: string[];
  duplicateCount: number;
} {
  const cleaned = raw
    .split(/[\r\n,;]+/)
    .map((line) => line.replace(/^#.*$/, '').trim())
    .map((line) => line.replace(/^[A-Za-z0-9_-]+=\s*/, '').replace(/^["']|["']$/g, '').trim())
    .filter((token) => token.length >= 8 && token.length <= 400);

  const seen = new Set<string>();
  const tokens: string[] = [];
  let duplicateCount = 0;

  for (const token of cleaned) {
    if (seen.has(token)) {
      duplicateCount += 1;
      continue;
    }
    seen.add(token);
    tokens.push(token);
  }
  return { tokens, duplicateCount };
}

export function detectKeyFormatHint(pool: CmsPoolName, rawKey: string): KeyFormatHint | null {
  const key = rawKey.trim();
  if (key.length < 6) return null;

  let provider = 'Unknown format';
  let expectedPoolGroup: 'gemini' | 'openrouter' | 'groq' | 'unknown' = 'unknown';

  if (key.startsWith('sk-or-v1-')) {
    provider = 'OpenRouter key';
    expectedPoolGroup = 'openrouter';
  } else if (key.startsWith('gsk_')) {
    provider = 'Groq key';
    expectedPoolGroup = 'groq';
  } else if (key.startsWith('AIza') || key.startsWith('AQ.')) {
    provider = 'Google Gemini key';
    expectedPoolGroup = 'gemini';
  }

  const targetGroup =
    pool === 'openrouter' ? 'openrouter' : pool === 'groq' ? 'groq' : 'gemini';

  if (expectedPoolGroup === 'unknown') {
    return {
      provider,
      matchesPool: true,
      tone: 'warn',
      message: `Unrecognized prefix for ${pool}. Use Test Key before saving.`,
    };
  }

  if (expectedPoolGroup !== targetGroup) {
    return {
      provider,
      matchesPool: false,
      tone: 'warn',
      message: `Looks like a ${provider}, but this pool expects ${targetGroup.toUpperCase()}.`,
    };
  }

  return {
    provider,
    matchesPool: true,
    tone: 'ok',
    message: `Detected valid ${provider} prefix for "${pool}".`,
  };
}

export function gridColsForSlots(targetSlots: number): string {
  if (targetSlots === 5) return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5';
  if (targetSlots === 4) return 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4';
  if (targetSlots === 3) return 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3';
  return 'grid-cols-1 sm:grid-cols-2';
}

export function eventBadgeColors(eventType: CmsRotationEvent['event_type']) {
  switch (eventType) {
    case 'test_ok':
    case 'key_added':
    case 'key_replaced':
    case 'key_resumed':
    case 'bulk_imported':
      return {
        bg: 'var(--color-confirmed-soft)',
        border: 'var(--color-confirmed-border)',
        color: 'var(--color-confirmed)',
      };
    case 'rate_limit_hit':
    case 'test_failed':
    case 'key_degraded':
    case 'key_removed':
      return {
        bg: 'var(--color-danger-soft)',
        border: 'var(--color-danger-border)',
        color: 'var(--color-danger)',
      };
    case 'key_paused':
      return {
        bg: 'var(--color-unclear-soft)',
        border: 'var(--color-unclear-border)',
        color: 'var(--color-unclear)',
      };
    default:
      return {
        bg: 'var(--color-primary-soft)',
        border: 'var(--color-border-strong)',
        color: 'var(--color-primary)',
      };
  }
}

export function buildMaskedEnvTemplate(pools: CmsPoolSummary[]): string {
  const lines = [
    '# BriefReady Masked Rotation Pool Reference (placeholders only — zero real secrets)',
    'CMS_OWNER_EMAIL=yuvrajlaptop2008@gmail.com',
    'NEXT_PUBLIC_CMS_OWNER_EMAIL=yuvrajlaptop2008@gmail.com',
  ];
  for (const pool of pools) {
    const envName =
      pool.policy.pool === 'decision'
        ? 'DECISION_API_KEYS'
        : pool.policy.pool === 'extraction'
          ? 'EXTRACTION_API_KEYS'
          : pool.policy.pool === 'prompt_gen'
            ? 'PROMPT_GEN_API_KEYS'
            : pool.policy.pool === 'openrouter'
              ? 'OPENROUTER_API_KEYS'
              : 'GROQ_API_KEYS';
    const slots = Array.from(
      { length: pool.policy.target_slots },
      (_, idx) => `<${pool.policy.pool}_key_${idx + 1}>`
    ).join(',');
    lines.push(`${envName}=${slots}`);
  }
  return lines.join('\n');
}

export function exportEventsToCsv(events: CmsRotationEvent[]): string {
  const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const header = ['timestamp', 'pool', 'slot', 'event_type', 'fingerprint', 'actor', 'reason'].join(',');
  const rows = events.map((ev) =>
    [
      escape(ev.ts),
      escape(ev.pool),
      ev.slot === null ? '' : String(ev.slot),
      escape(ev.event_type),
      escape(ev.fingerprint),
      escape(ev.actor),
      escape(ev.reason ?? ''),
    ].join(',')
  );
  return [header, ...rows].join('\n');
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
