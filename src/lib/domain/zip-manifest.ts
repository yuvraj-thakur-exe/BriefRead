import { strToU8, unzipSync, zipSync } from 'fflate';

export interface ManifestZipEntry {
  path: string;
  content: string;
}

const SECRET_PATTERNS: readonly RegExp[] = [
  /\bAIza[0-9A-Za-z\-_]{30,}\b/,
  /\bsk-(?:proj-|or-v1-)?[0-9A-Za-z\-_]{20,}\b/,
  /\bgsk_[0-9A-Za-z]{20,}\b/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\bAuthorization:\s*Bearer\s+[A-Za-z0-9\-._~+/]{20,}/i,
  /\bSUPABASE_SERVICE_ROLE_KEY\s*=\s*["']?[^\s"'#]{16,}/i,
  /\bMONGODB_URI\s*=\s*["']?mongodb(\+srv)?:\/\/[^\s"'#]+/i,
];

/**
 * Normalizes a manifest path into a safe relative POSIX path with zero traversal.
 * Rejects absolute paths, drive letters, null bytes, and `..` segments.
 */
export function sanitizeArchivePath(rawPath: string): string {
  const cleaned = String(rawPath ?? '')
    .replaceAll('\0', '')
    .replace(/\\/g, '/')
    .replace(/^[a-zA-Z]:/, '')
    .trim();

  if (!cleaned || cleaned.startsWith('/')) {
    throw new Error(`Unsafe archive path rejected: ${rawPath}`);
  }

  const segments = cleaned
    .split('/')
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s !== '.');

  if (segments.length === 0 || segments.some((s) => s === '..')) {
    throw new Error(`Path traversal rejected: ${rawPath}`);
  }

  const safeSegments = segments.map((s) => s.replace(/[<>:"|?*]/g, '_'));
  return safeSegments.join('/');
}

/**
 * Detects whether any text contains accidental secret/credential patterns.
 */
export function detectSecretMatch(content: string): boolean {
  return SECRET_PATTERNS.some((rx) => rx.test(content));
}

/**
 * Redacts accidental secrets before archiving while preserving placeholders.
 */
export function stripSecretsFromContent(content: string): string {
  let out = String(content ?? '');
  out = out.replace(/\bAIza[0-9A-Za-z\-_]{30,}\b/g, '[REDACTED_API_KEY]');
  out = out.replace(/\bsk-(?:proj-|or-v1-)?[0-9A-Za-z\-_]{20,}\b/g, '[REDACTED_API_KEY]');
  out = out.replace(/\bgsk_[0-9A-Za-z]{20,}\b/g, '[REDACTED_API_KEY]');
  out = out.replace(
    /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
    '[REDACTED_PRIVATE_KEY]'
  );
  out = out.replace(
    /\b(Authorization:\s*Bearer\s+)[A-Za-z0-9\-._~+/]{20,}/gi,
    '$1[REDACTED_TOKEN]'
  );
  out = out.replace(
    /\b(SUPABASE_SERVICE_ROLE_KEY\s*=\s*["']?)[^\s"'#]{16,}/gi,
    '$1[REDACTED_SECRET]'
  );
  out = out.replace(
    /\b(MONGODB_URI\s*=\s*["']?)mongodb(?:\+srv)?:\/\/[^\s"'#]+/gi,
    '$1[REDACTED_MONGODB_URI]'
  );
  return out;
}

/**
 * Builds a verified ZIP byte archive directly from a single manifest array.
 * Path normalization, deduplication, and secret stripping apply uniformly.
 */
export function buildSafeZipFromManifest(entries: readonly ManifestZipEntry[]): Uint8Array {
  const archiveMap: Record<string, Uint8Array> = {};
  const seen = new Set<string>();

  for (const entry of entries) {
    const safePath = sanitizeArchivePath(entry.path);
    if (seen.has(safePath)) continue;
    seen.add(safePath);
    archiveMap[safePath] = strToU8(stripSecretsFromContent(entry.content));
  }

  return zipSync(archiveMap, { level: 6 });
}

/**
 * Programmatically reads back a generated ZIP buffer for parity verification tests.
 */
export function readZipManifest(zipBytes: Uint8Array): ManifestZipEntry[] {
  const files = unzipSync(zipBytes);
  const decoder = new TextDecoder();
  return Object.entries(files)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, bytes]) => ({
      path,
      content: decoder.decode(bytes),
    }));
}
