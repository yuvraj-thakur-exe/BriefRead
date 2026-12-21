export type SafeLogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface SafeOperationalLog {
  event: string;
  request_id?: string;
  provider?: string;
  model?: string;
  status_class?: string;
  error_code?: string;
  duration_ms?: number;
  attempts?: number;
  confirmed_count?: number;
  unclear_count?: number;
  missing_count?: number;
  validation_warning_count?: number;
  schema_valid?: boolean;
}

/**
 * Safe metadata-only logger. NEVER accepts or prints raw client request text,
 * extracted brief text, prompts, API keys, cookies, or upstream error bodies.
 */
export function logOperationalEvent(level: SafeLogLevel, payload: SafeOperationalLog): void {
  const configured = (process.env.BRIEFREADY_LOG_LEVEL ?? 'info').toLowerCase();
  const rank: Record<SafeLogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3 };
  if ((rank[level] ?? 1) < (rank[configured as SafeLogLevel] ?? 1)) {
    return;
  }

  const line = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    event: payload.event,
    ...(payload.request_id ? { request_id: payload.request_id } : {}),
    ...(payload.provider ? { provider: payload.provider } : {}),
    ...(payload.model ? { model: payload.model } : {}),
    ...(payload.status_class ? { status_class: payload.status_class } : {}),
    ...(payload.error_code ? { error_code: payload.error_code } : {}),
    ...(typeof payload.duration_ms === 'number' ? { duration_ms: payload.duration_ms } : {}),
    ...(typeof payload.attempts === 'number' ? { attempts: payload.attempts } : {}),
    ...(typeof payload.confirmed_count === 'number' ? { confirmed_count: payload.confirmed_count } : {}),
    ...(typeof payload.unclear_count === 'number' ? { unclear_count: payload.unclear_count } : {}),
    ...(typeof payload.missing_count === 'number' ? { missing_count: payload.missing_count } : {}),
    ...(typeof payload.validation_warning_count === 'number'
      ? { validation_warning_count: payload.validation_warning_count }
      : {}),
    ...(typeof payload.schema_valid === 'boolean' ? { schema_valid: payload.schema_valid } : {}),
  });

  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}
