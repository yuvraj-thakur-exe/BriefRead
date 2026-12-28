import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { BriefReadyError } from '@/lib/ai/types';
import { getMongoDb, isMongoConfigured } from '@/lib/mongodb/client';

export const ALLOWED_MCP_SIGNING_ALG = 'HS256' as const;

export interface ScopedMcpTokenClaims {
  alg?: string;
  typ: 'mcp_access';
  jti: string;
  sub: string;
  firebase_uid?: string | null;
  email: string | null;
  display_name: string | null;
  scope: string;
  workspace_id: string;
  iss: string;
  aud: string | string[];
  iat: number;
  nbf?: number;
  exp: number;
}

export interface PkceAuthCodeClaims {
  alg?: string;
  typ: 'mcp_code';
  jti: string;
  sub: string;
  firebase_uid?: string | null;
  email: string | null;
  display_name: string | null;
  client_id: string;
  redirect_uri: string;
  scope: string;
  code_challenge: string;
  code_challenge_method: 'S256';
  workspace_id: string;
  iss: string;
  iat: number;
  exp: number;
}

export interface McpTokenRecord {
  jti: string;
  token_hash: string;
  sub: string;
  firebase_uid: string | null;
  email: string | null;
  workspace_id: string;
  label: string;
  scope: string;
  issuer: string;
  audience: string;
  status: 'active' | 'revoked' | 'rotated';
  last_used_at: string | null;
  created_at: string;
  expires_at: string;
  revoked_at: string | null;
  replaced_by_jti: string | null;
}

const DEFAULT_MCP_ISSUER = 'https://briefread-api.vercel.app';
const CLOCK_SKEW_SECONDS = 60;

export function resolveMcpIssuer(): string {
  return (process.env.MCP_ISSUER ?? process.env.NEXT_PUBLIC_API_BASE_URL ?? DEFAULT_MCP_ISSUER)
    .trim()
    .replace(/\/+$/, '');
}

export function resolveMcpAudience(requestOrigin?: string): string {
  const configured = (process.env.MCP_AUDIENCE ?? '').trim().replace(/\/+$/, '');
  if (configured) return configured;
  if (requestOrigin) return `${requestOrigin.replace(/\/+$/, '')}/api/mcp`;
  return `${resolveMcpIssuer()}/api/mcp`;
}

export function isMcpSigningConfigured(): boolean {
  const configured = (process.env.MCP_TOKEN_SECRET ?? process.env.API_KEY_VAULT_SECRET ?? '').trim();
  return configured.length >= 16;
}

export function hashMcpToken(rawToken: string): string {
  return createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

const globalForMcpTokens = globalThis as unknown as {
  __briefreadyRevokedMcpJtis?: Set<string>;
  __briefreadyIssuedMcpMeta?: Map<string, McpTokenRecord>;
};

function getRevokedJtiSet(): Set<string> {
  if (!globalForMcpTokens.__briefreadyRevokedMcpJtis) {
    globalForMcpTokens.__briefreadyRevokedMcpJtis = new Set<string>();
  }
  return globalForMcpTokens.__briefreadyRevokedMcpJtis;
}

export function getIssuedMcpTokenMetaMap(): Map<string, McpTokenRecord> {
  if (!globalForMcpTokens.__briefreadyIssuedMcpMeta) {
    globalForMcpTokens.__briefreadyIssuedMcpMeta = new Map();
  }
  return globalForMcpTokens.__briefreadyIssuedMcpMeta;
}

function resolveSigningSecret(): string {
  const configured = (process.env.MCP_TOKEN_SECRET ?? process.env.API_KEY_VAULT_SECRET ?? '').trim();
  if (configured.length < 16) {
    throw new BriefReadyError({
      code: 'AUTH_NOT_CONFIGURED',
      message: 'MCP signing secret is not configured (set MCP_TOKEN_SECRET or API_KEY_VAULT_SECRET).',
      status: 503,
      retryable: false,
    });
  }
  return createHash('sha256').update(`briefready-mcp:${configured}`, 'utf8').digest('hex');
}

function signPayload(payloadObj: object): string {
  const payload = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = createHmac('sha256', resolveSigningSecret()).update(payload, 'utf8').digest('base64url');
  return `${payload}.${sig}`;
}

export function signStandardMcpJwt(claims: ScopedMcpTokenClaims): string {
  const header = Buffer.from(JSON.stringify({ alg: ALLOWED_MCP_SIGNING_ALG, typ: 'JWT' }), 'utf8').toString('base64url');
  const payload = Buffer.from(JSON.stringify({ ...claims, alg: ALLOWED_MCP_SIGNING_ALG }), 'utf8').toString('base64url');
  const signingInput = `${header}.${payload}`;
  const sig = createHmac('sha256', resolveSigningSecret()).update(signingInput, 'utf8').digest('base64url');
  return `${signingInput}.${sig}`;
}

function safeTimingEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, 'utf8');
  const bBuf = Buffer.from(b, 'utf8');
  return aBuf.length === bBuf.length && timingSafeEqual(aBuf, bBuf);
}

function validateVerifiedClaims<
  T extends {
    alg?: unknown;
    typ?: unknown;
    jti?: unknown;
    iss?: unknown;
    aud?: unknown;
    iat?: unknown;
    nbf?: unknown;
    exp?: unknown;
  },
>(
  parsed: T,
  expectedTyp: string,
  expected?: { expectedIssuer?: string; expectedIssuers?: string[]; expectedAudiences?: string[]; requireAlgClaim?: boolean }
): T {
  if (expected?.requireAlgClaim && parsed.alg !== ALLOWED_MCP_SIGNING_ALG) {
    throw new BriefReadyError({
      code: 'UNAUTHORIZED',
      message: 'Unsupported or missing signing algorithm claim.',
      status: 401,
      retryable: false,
    });
  }
  if (parsed.alg !== undefined && parsed.alg !== ALLOWED_MCP_SIGNING_ALG) {
    throw new BriefReadyError({
      code: 'UNAUTHORIZED',
      message: 'Invalid MCP token signing algorithm.',
      status: 401,
      retryable: false,
    });
  }
  if (parsed.typ !== expectedTyp || typeof parsed.jti !== 'string' || !parsed.jti.trim()) {
    throw new BriefReadyError({
      code: 'UNAUTHORIZED',
      message: 'Invalid MCP token type or token ID.',
      status: 401,
      retryable: false,
    });
  }
  if (typeof parsed.exp !== 'number' || !Number.isFinite(parsed.exp)) {
    throw new BriefReadyError({
      code: 'UNAUTHORIZED',
      message: 'MCP token is missing a valid expiration claim.',
      status: 401,
      retryable: false,
    });
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (nowSec >= parsed.exp) {
    throw new BriefReadyError({
      code: 'UNAUTHORIZED',
      message: 'MCP token has expired.',
      status: 401,
      retryable: false,
    });
  }
  if (parsed.iat !== undefined) {
    if (typeof parsed.iat !== 'number' || !Number.isFinite(parsed.iat) || parsed.iat > nowSec + CLOCK_SKEW_SECONDS) {
      throw new BriefReadyError({
        code: 'UNAUTHORIZED',
        message: 'MCP token issued-at (iat) claim is invalid or in the future.',
        status: 401,
        retryable: false,
      });
    }
  }
  if (parsed.nbf !== undefined) {
    if (typeof parsed.nbf !== 'number' || !Number.isFinite(parsed.nbf) || nowSec + CLOCK_SKEW_SECONDS < parsed.nbf) {
      throw new BriefReadyError({
        code: 'UNAUTHORIZED',
        message: 'MCP token is not active yet (nbf).',
        status: 401,
        retryable: false,
      });
    }
  }
  if (getRevokedJtiSet().has(parsed.jti)) {
    throw new BriefReadyError({
      code: 'UNAUTHORIZED',
      message: 'MCP token has been revoked.',
      status: 401,
      retryable: false,
    });
  }

  const rawIss = typeof parsed.iss === 'string' ? parsed.iss.trim().replace(/\/+$/, '') : '';
  if (expected?.expectedIssuer) {
    const cleanExpIss = expected.expectedIssuer.trim().replace(/\/+$/, '');
    if (!rawIss || rawIss !== cleanExpIss) {
      throw new BriefReadyError({ code: 'UNAUTHORIZED', message: 'Invalid MCP token issuer.', status: 401, retryable: false });
    }
  }
  if (expected?.expectedIssuers?.length) {
    if (!rawIss || !expected.expectedIssuers.some((i) => i.trim().replace(/\/+$/, '') === rawIss)) {
      throw new BriefReadyError({ code: 'UNAUTHORIZED', message: 'Invalid MCP token issuer.', status: 401, retryable: false });
    }
  }
  if (expected?.expectedAudiences?.length) {
    const audList = Array.isArray(parsed.aud)
      ? parsed.aud.filter((a): a is string => typeof a === 'string')
      : typeof parsed.aud === 'string'
        ? [parsed.aud]
        : [];
    const normalizedExpected = expected.expectedAudiences.map((a) => a.trim().replace(/\/+$/, ''));
    const matchedAud = audList.some((a) => normalizedExpected.includes(a.trim().replace(/\/+$/, '')));
    if (!matchedAud) {
      throw new BriefReadyError({ code: 'UNAUTHORIZED', message: 'MCP token audience mismatch.', status: 401, retryable: false });
    }
  }
  return parsed;
}

function verifySignedPayload<
  T extends {
    alg?: unknown;
    typ?: unknown;
    jti?: unknown;
    iss?: unknown;
    aud?: unknown;
    iat?: unknown;
    nbf?: unknown;
    exp?: unknown;
  },
>(
  tokenBody: string,
  expectedTyp: string,
  expected?: { expectedIssuer?: string; expectedIssuers?: string[]; expectedAudiences?: string[] }
): T {
  const dotIdx = tokenBody.indexOf('.');
  if (dotIdx <= 0) {
    throw new BriefReadyError({ code: 'UNAUTHORIZED', message: 'Malformed MCP token.', status: 401, retryable: false });
  }
  const payload = tokenBody.slice(0, dotIdx);
  const sig = tokenBody.slice(dotIdx + 1);
  const expectedSig = createHmac('sha256', resolveSigningSecret()).update(payload, 'utf8').digest('base64url');

  if (!safeTimingEqual(sig, expectedSig)) {
    throw new BriefReadyError({ code: 'UNAUTHORIZED', message: 'Invalid MCP token signature.', status: 401, retryable: false });
  }

  let parsed: T;
  try {
    parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as T;
  } catch {
    throw new BriefReadyError({ code: 'UNAUTHORIZED', message: 'Unreadable MCP token claims.', status: 401, retryable: false });
  }

  return validateVerifiedClaims(parsed, expectedTyp, expected);
}

function verifyStandardCompactJwt(
  jwtToken: string,
  expected?: { expectedIssuer?: string; expectedIssuers?: string[]; expectedAudiences?: string[] }
): ScopedMcpTokenClaims {
  const parts = jwtToken.split('.');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    throw new BriefReadyError({ code: 'UNAUTHORIZED', message: 'Malformed MCP bearer JWT.', status: 401, retryable: false });
  }
  const [headerB64, payloadB64, sigB64] = parts;

  let headerObj: { alg?: unknown; typ?: unknown };
  try {
    headerObj = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as { alg?: unknown; typ?: unknown };
  } catch {
    throw new BriefReadyError({ code: 'UNAUTHORIZED', message: 'Unreadable MCP JWT header.', status: 401, retryable: false });
  }
  if (headerObj.alg !== ALLOWED_MCP_SIGNING_ALG) {
    throw new BriefReadyError({
      code: 'UNAUTHORIZED',
      message: 'Unsupported JWT signing algorithm; only HS256 is permitted.',
      status: 401,
      retryable: false,
    });
  }

  const expectedSig = createHmac('sha256', resolveSigningSecret())
    .update(`${headerB64}.${payloadB64}`, 'utf8')
    .digest('base64url');
  if (!safeTimingEqual(sigB64, expectedSig)) {
    throw new BriefReadyError({ code: 'UNAUTHORIZED', message: 'Invalid MCP JWT signature.', status: 401, retryable: false });
  }

  let parsed: ScopedMcpTokenClaims;
  try {
    parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as ScopedMcpTokenClaims;
  } catch {
    throw new BriefReadyError({ code: 'UNAUTHORIZED', message: 'Unreadable MCP JWT claims.', status: 401, retryable: false });
  }

  return validateVerifiedClaims(parsed, 'mcp_access', expected);
}

async function persistTokenRecord(record: McpTokenRecord): Promise<void> {
  getIssuedMcpTokenMetaMap().set(record.jti, record);
  if (!isMongoConfigured()) return;
  try {
    const db = await getMongoDb();
    await db.collection('mcp_tokens').updateOne(
      { jti: record.jti },
      { $set: record },
      { upsert: true }
    );
  } catch {
    // Non-fatal fallback to in-memory registry when DB is unavailable
  }
}

export async function isMcpTokenRevokedDurable(jti: string): Promise<boolean> {
  if (getRevokedJtiSet().has(jti)) return true;
  const mem = getIssuedMcpTokenMetaMap().get(jti);
  if (mem && mem.status !== 'active') return true;
  if (!isMongoConfigured()) return false;
  try {
    const db = await getMongoDb();
    const doc = await db.collection('mcp_tokens').findOne({ jti });
    if (doc && doc.status !== 'active') {
      getRevokedJtiSet().add(jti);
      return true;
    }
  } catch {
    // Cryptographic validation already succeeded; DB latency/reachability falls back cleanly
  }
  return false;
}

export async function markMcpTokenUsed(jti: string): Promise<void> {
  const nowIso = new Date().toISOString();
  const mem = getIssuedMcpTokenMetaMap().get(jti);
  if (mem) mem.last_used_at = nowIso;
  if (!isMongoConfigured()) return;
  try {
    const db = await getMongoDb();
    await db.collection('mcp_tokens').updateOne({ jti }, { $set: { last_used_at: nowIso } });
  } catch {
    // Best effort telemetry update
  }
}

export async function listMcpTokensForOwner(userId: string, workspaceId?: string): Promise<Omit<McpTokenRecord, 'token_hash'>[]> {
  const map = new Map<string, McpTokenRecord>();
  for (const rec of getIssuedMcpTokenMetaMap().values()) {
    if (rec.sub === userId && (!workspaceId || rec.workspace_id === workspaceId)) {
      map.set(rec.jti, rec);
    }
  }
  if (isMongoConfigured()) {
    try {
      const db = await getMongoDb();
      const query: Record<string, unknown> = { sub: userId };
      if (workspaceId) query.workspace_id = workspaceId;
      const rows = await db.collection('mcp_tokens').find(query).sort({ created_at: -1 }).limit(100).toArray();
      for (const row of rows) {
        map.set(String(row.jti), row as unknown as McpTokenRecord);
      }
    } catch {
      // Fall back to memory map
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((rec) => {
      const { token_hash: _omitted, ...safe } = rec;
      void _omitted;
      return safe;
    });
}

export function issueScopedMcpAccessToken(input: {
  sub: string;
  firebaseUid?: string | null;
  email: string | null;
  displayName: string | null;
  scope?: string;
  workspaceId?: string;
  ttlSeconds?: number;
  nbfSeconds?: number;
  label?: string;
  issuer?: string;
  audience?: string;
}) {
  const nowSec = Math.floor(Date.now() / 1000);
  const ttlSeconds = Math.max(60, Math.min(90 * 24 * 3600, input.ttlSeconds ?? 30 * 24 * 3600));
  const jti = `mcp_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const scope = (input.scope || 'mcp:read').trim();
  const issuer = (input.issuer || resolveMcpIssuer()).replace(/\/+$/, '');
  const audience = (input.audience || `${issuer}/api/mcp`).replace(/\/+$/, '');
  const workspaceId = (input.workspaceId || `personal:${input.sub}`).trim();

  const claims: ScopedMcpTokenClaims = {
    alg: ALLOWED_MCP_SIGNING_ALG,
    typ: 'mcp_access',
    jti,
    sub: input.sub,
    firebase_uid: input.firebaseUid ?? null,
    email: input.email,
    display_name: input.displayName,
    scope,
    workspace_id: workspaceId,
    iss: issuer,
    aud: audience,
    iat: nowSec,
    nbf: input.nbfSeconds ?? nowSec,
    exp: nowSec + ttlSeconds,
  };
  const accessToken = `brmcp_${signPayload(claims)}`;
  const record: McpTokenRecord = {
    jti,
    token_hash: hashMcpToken(accessToken),
    sub: input.sub,
    firebase_uid: input.firebaseUid ?? null,
    email: input.email,
    workspace_id: workspaceId,
    scope,
    label: input.label || 'Workspace MCP client',
    issuer,
    audience,
    status: 'active',
    last_used_at: null,
    created_at: new Date(nowSec * 1000).toISOString(),
    expires_at: new Date((nowSec + ttlSeconds) * 1000).toISOString(),
    revoked_at: null,
    replaced_by_jti: null,
  };
  void persistTokenRecord(record);

  const { token_hash: _omitted, ...meta } = record;
  void _omitted;
  return { accessToken, tokenType: 'Bearer' as const, expiresIn: ttlSeconds, claims, meta };
}

export function verifyScopedMcpAccessToken(
  token: string,
  expected?: { expectedIssuer?: string; expectedIssuers?: string[]; expectedAudiences?: string[] }
): ScopedMcpTokenClaims {
  if (!token || !token.trim()) {
    throw new BriefReadyError({ code: 'UNAUTHORIZED', message: 'Empty MCP bearer token.', status: 401, retryable: false });
  }
  let claims: ScopedMcpTokenClaims;
  if (token.startsWith('brmcp_')) {
    claims = verifySignedPayload<ScopedMcpTokenClaims>(
      token.slice('brmcp_'.length),
      'mcp_access',
      expected
    );
  } else if (token.split('.').length === 3) {
    claims = verifyStandardCompactJwt(token, expected);
  } else {
    throw new BriefReadyError({
      code: 'UNAUTHORIZED',
      message: 'Unsupported MCP token format.',
      status: 401,
      retryable: false,
    });
  }

  if (
    typeof claims.sub !== 'string' ||
    !claims.sub.trim() ||
    typeof claims.workspace_id !== 'string' ||
    !claims.workspace_id.trim() ||
    typeof claims.iss !== 'string' ||
    !claims.iss.trim() ||
    (!claims.aud || (Array.isArray(claims.aud) && !claims.aud.length))
  ) {
    throw new BriefReadyError({
      code: 'UNAUTHORIZED',
      message: 'MCP token is missing required identity, workspace, issuer, or audience claims.',
      status: 401,
      retryable: false,
    });
  }
  return claims;
}

export function issuePkceAuthorizationCode(input: {
  sub: string;
  firebaseUid?: string | null;
  email: string | null;
  displayName: string | null;
  clientId: string;
  redirectUri: string;
  scope: string;
  codeChallenge: string;
  workspaceId?: string;
  issuer?: string;
}): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const issuer = (input.issuer || resolveMcpIssuer()).replace(/\/+$/, '');
  const claims: PkceAuthCodeClaims = {
    alg: ALLOWED_MCP_SIGNING_ALG,
    typ: 'mcp_code',
    jti: `code_${randomUUID().replace(/-/g, '').slice(0, 14)}`,
    sub: input.sub,
    firebase_uid: input.firebaseUid ?? null,
    email: input.email,
    display_name: input.displayName,
    client_id: input.clientId,
    redirect_uri: input.redirectUri,
    scope: input.scope,
    code_challenge: input.codeChallenge,
    code_challenge_method: 'S256',
    workspace_id: input.workspaceId || `personal:${input.sub}`,
    iss: issuer,
    iat: nowSec,
    exp: nowSec + 300,
  };
  return `brmcpcode_${signPayload(claims)}`;
}

export function exchangePkceAuthorizationCode(input: {
  code: string;
  clientId: string;
  redirectUri: string;
  codeVerifier: string;
  issuer?: string;
  audience?: string;
}) {
  if (!input.code.startsWith('brmcpcode_')) {
    throw new BriefReadyError({ code: 'INVALID_REQUEST', message: 'Invalid authorization code.', status: 400, retryable: false });
  }
  const claims = verifySignedPayload<PkceAuthCodeClaims>(input.code.slice('brmcpcode_'.length), 'mcp_code');
  if (claims.client_id !== input.clientId || claims.redirect_uri !== input.redirectUri) {
    throw new BriefReadyError({ code: 'INVALID_REQUEST', message: 'Client ID or redirect URI mismatch.', status: 400, retryable: false });
  }
  const computedChallenge = createHash('sha256').update(input.codeVerifier, 'utf8').digest('base64url');
  if (!safeTimingEqual(computedChallenge, claims.code_challenge)) {
    throw new BriefReadyError({ code: 'UNAUTHORIZED', message: 'Invalid PKCE code_verifier.', status: 401, retryable: false });
  }
  // Single-use authorization code
  getRevokedJtiSet().add(claims.jti);
  return issueScopedMcpAccessToken({
    sub: claims.sub,
    firebaseUid: claims.firebase_uid,
    email: claims.email,
    displayName: claims.display_name,
    scope: claims.scope,
    workspaceId: claims.workspace_id,
    issuer: input.issuer || claims.iss,
    audience: input.audience,
    label: `OAuth client (${claims.client_id})`,
  });
}

export function revokeMcpToken(tokenOrJti: string, ownerUserId?: string): { revoked: boolean; jti: string } {
  const trimmed = tokenOrJti.trim();
  if (!trimmed) {
    throw new BriefReadyError({ code: 'INVALID_REQUEST', message: 'Token or JTI is required.', status: 400, retryable: false });
  }
  let jti = trimmed;
  if (trimmed.startsWith('brmcp_')) {
    const verified = verifySignedPayload<ScopedMcpTokenClaims>(trimmed.slice('brmcp_'.length), 'mcp_access');
    if (ownerUserId && verified.sub !== ownerUserId) {
      throw new BriefReadyError({ code: 'FORBIDDEN', message: 'Cannot revoke a token belonging to another user.', status: 403, retryable: false });
    }
    jti = verified.jti;
  } else if (ownerUserId) {
    const mem = getIssuedMcpTokenMetaMap().get(jti);
    if (mem && mem.sub !== ownerUserId) {
      throw new BriefReadyError({ code: 'FORBIDDEN', message: 'Cannot revoke a token belonging to another user.', status: 403, retryable: false });
    }
  }
  const nowIso = new Date().toISOString();
  getRevokedJtiSet().add(jti);
  const mem = getIssuedMcpTokenMetaMap().get(jti);
  if (mem) {
    mem.status = 'revoked';
    mem.revoked_at = nowIso;
  }
  if (isMongoConfigured()) {
    void getMongoDb()
      .then((db) =>
        db.collection('mcp_tokens').updateOne(
          { jti, ...(ownerUserId ? { sub: ownerUserId } : {}) },
          { $set: { status: 'revoked', revoked_at: nowIso } }
        )
      )
      .catch(() => {});
  }
  return { revoked: true, jti };
}

export async function rotateMcpToken(
  jti: string,
  ownerUserId: string,
  ownerContext: {
    firebaseUid?: string | null;
    email: string | null;
    displayName: string | null;
  }
) {
  let existing = getIssuedMcpTokenMetaMap().get(jti);
  if (!existing && isMongoConfigured()) {
    const db = await getMongoDb();
    const row = await db.collection('mcp_tokens').findOne({ jti, sub: ownerUserId });
    if (row) existing = row as unknown as McpTokenRecord;
  }
  if (!existing || existing.sub !== ownerUserId) {
    throw new BriefReadyError({ code: 'NOT_FOUND', message: 'MCP token not found.', status: 404, retryable: false });
  }
  const issued = issueScopedMcpAccessToken({
    sub: ownerUserId,
    firebaseUid: ownerContext.firebaseUid ?? existing.firebase_uid,
    email: ownerContext.email ?? existing.email,
    displayName: ownerContext.displayName,
    scope: existing.scope,
    workspaceId: existing.workspace_id,
    issuer: existing.issuer,
    audience: existing.audience,
    label: existing.label,
  });
  const nowIso = new Date().toISOString();
  getRevokedJtiSet().add(jti);
  existing.status = 'rotated';
  existing.revoked_at = nowIso;
  existing.replaced_by_jti = issued.claims.jti;
  await persistTokenRecord(existing);
  return issued;
}

export async function recordMcpAuditEvent(event: {
  request_id: string;
  jti: string | null;
  owner_user_id: string | null;
  workspace_id: string;
  method: string;
  tool_name?: string | null;
  status: 'ok' | 'error' | 'denied';
  error_code?: string | null;
  latency_ms?: number | null;
}): Promise<void> {
  if (!isMongoConfigured()) return;
  try {
    const db = await getMongoDb();
    await db.collection('mcp_audit_events').insertOne({
      ...event,
      created_at: new Date().toISOString(),
    });
  } catch {
    // Redacted operational audit is best-effort so reads never fail on telemetry outage.
  }
}
