export type StructuredLogLevel = 'debug' | 'info' | 'warn' | 'error';

const SENSITIVE_KEY_PATTERN =
  /(?:api[_-]?key|token|secret|password|authorization|cookie|raw[_-]?request|original[_-]?request|followup[_-]?input[_-]?raw|followup[_-]?request|prompt|client[_-]?text|source[_-]?text|private[_-]?key|ciphertext|auth[_-]?tag|mongodb[_-]?uri|connection[_-]?string|service[_-]?role|client[_-]?email)/i;

const SAFE_NUMERIC_TOKEN_COUNT_KEY =
  /^(?:input|output|total|prompt|completion|cached)_tokens$/i;

const RAW_SECRET_VALUE_PATTERN =
  /\b(?:AIza[0-9A-Za-z_-]{20,}|sk-or-v1-[0-9a-zA-Z]{16,}|gsk_[0-9A-Za-z]{16,}|sbp_[0-9A-Za-z]{16,}|sb_secret_[0-9A-Za-z_-]{16,}|Bearer\s+[0-9A-Za-z._-]{16,}|eyJ[0-9A-Za-z_-]{16,}\.[0-9A-Za-z_-]{16,}\.[0-9A-Za-z_-]{16,}|mongodb(?:\+srv)?:\/\/[^\s"'`]+|-----BEGIN\s+[A-Z ]*PRIVATE KEY-----)/g;

export function redactSensitiveValue(value: unknown, depth = 0): unknown {
  if (depth > 6) return '[MAX_DEPTH]';
  if (value === null || value === undefined) return value;

  if (typeof value === 'string') {
    const cleaned = value.replace(RAW_SECRET_VALUE_PATTERN, '[REDACTED_SECRET]');
    return cleaned.length > 300 ? `${cleaned.slice(0, 300)}...[truncated]` : cleaned;
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }

  if (Array.isArray(value)) {
    return value.slice(0, 25).map((item) => redactSensitiveValue(item, depth + 1));
  }

  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SAFE_NUMERIC_TOKEN_COUNT_KEY.test(key) && typeof val === 'number' && Number.isFinite(val)) {
        out[key] = val;
      } else if (SENSITIVE_KEY_PATTERN.test(key)) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = redactSensitiveValue(val, depth + 1);
      }
    }
    return out;
  }

  return String(value);
}

export function logStructured(
  level: StructuredLogLevel,
  event: string,
  meta: Record<string, unknown> = {}
): void {
  const configured = (process.env.BRIEFREADY_LOG_LEVEL ?? 'info').toLowerCase();
  const rank: Record<StructuredLogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3 };
  if ((rank[level] ?? 1) < (rank[configured as StructuredLogLevel] ?? 1)) {
    return;
  }

  const sanitizedMeta = redactSensitiveValue(meta) as Record<string, unknown>;
  const entry = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    event,
    ...sanitizedMeta,
  });

  if (level === 'error') {
    console.error(entry);
  } else if (level === 'warn') {
    console.warn(entry);
  } else {
    console.log(entry);
  }
}
