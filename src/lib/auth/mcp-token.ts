import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { BriefReadyError } from '@/lib/ai/types';

export interface ScopedMcpTokenClaims {
  typ: 'mcp_access';
  jti: string;
  sub: string;
  firebase_uid?: string | null;
  email: string | null;
  display_name: string | null;
  scope: string;
  workspace_id: string;
  iat: number;
  exp: number;
}

export interface PkceAuthCodeClaims {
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
  iat: number;
  exp: number;
}

const globalForMcpTokens = globalThis as unknown as {
  __briefreadyEphemeralMcpSecret?: string;
  __briefreadyRevokedMcpJtis?: Set<string>;
  __briefreadyIssuedMcpMeta?: Map<string, { jti: string; sub: string; scope: string; created_at: string; expires_at: string; label: string }>;
};

function getRevokedJtiSet(): Set<string> {
  if (!globalForMcpTokens.__briefreadyRevokedMcpJtis) {
    globalForMcpTokens.__briefreadyRevokedMcpJtis = new Set<string>();
  }
  return globalForMcpTokens.__briefreadyRevokedMcpJtis;
}

export function getIssuedMcpTokenMetaMap() {
  if (!globalForMcpTokens.__briefreadyIssuedMcpMeta) {
    globalForMcpTokens.__briefreadyIssuedMcpMeta = new Map();
  }
  return globalForMcpTokens.__briefreadyIssuedMcpMeta;
}

function resolveSigningSecret(): string {
  const configured = (process.env.API_KEY_VAULT_SECRET ?? process.env.MCP_TOKEN_SECRET ?? '').trim();
  if (configured.length >= 16) {
    return createHash('sha256').update(`briefready-mcp:${configured}`, 'utf8').digest('hex');
  }
  if (!globalForMcpTokens.__briefreadyEphemeralMcpSecret) {
    globalForMcpTokens.__briefreadyEphemeralMcpSecret = randomBytes(32).toString('hex');
  }
  return globalForMcpTokens.__briefreadyEphemeralMcpSecret;
}

function signPayload(payloadObj: object): string {
  const payload = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = createHmac('sha256', resolveSigningSecret()).update(payload, 'utf8').digest('base64url');
  return `${payload}.${sig}`;
}

function verifySignedPayload<T extends { exp?: number; jti?: string; typ?: string }>(
  tokenBody: string,
  expectedTyp: string
): T {
  const dotIdx = tokenBody.indexOf('.');
  if (dotIdx <= 0) {
    throw new BriefReadyError({ code: 'UNAUTHORIZED', message: 'Malformed MCP token.', status: 401, retryable: false });
  }
  const payload = tokenBody.slice(0, dotIdx);
  const sig = tokenBody.slice(dotIdx + 1);
  const expectedSig = createHmac('sha256', resolveSigningSecret()).update(payload, 'utf8').digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    throw new BriefReadyError({ code: 'UNAUTHORIZED', message: 'Invalid MCP token signature.', status: 401, retryable: false });
  }

  let parsed: T;
  try {
    parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as T;
  } catch {
    throw new BriefReadyError({ code: 'UNAUTHORIZED', message: 'Unreadable MCP token claims.', status: 401, retryable: false });
  }

  if (parsed.typ !== expectedTyp || !parsed.jti || !parsed.exp) {
    throw new BriefReadyError({ code: 'UNAUTHORIZED', message: 'Invalid MCP token claims.', status: 401, retryable: false });
  }
  if (Math.floor(Date.now() / 1000) >= parsed.exp) {
    throw new BriefReadyError({ code: 'UNAUTHORIZED', message: 'MCP token has expired.', status: 401, retryable: false });
  }
  if (getRevokedJtiSet().has(parsed.jti)) {
    throw new BriefReadyError({ code: 'UNAUTHORIZED', message: 'MCP token has been revoked.', status: 401, retryable: false });
  }
  return parsed;
}

export function issueScopedMcpAccessToken(input: {
  sub: string;
  firebaseUid?: string | null;
  email: string | null;
  displayName: string | null;
  scope?: string;
  workspaceId?: string;
  ttlSeconds?: number;
  label?: string;
}) {
  const nowSec = Math.floor(Date.now() / 1000);
  const ttlSeconds = Math.max(300, Math.min(30 * 24 * 3600, input.ttlSeconds ?? 30 * 24 * 3600));
  const jti = `mcp_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const scope = (input.scope || 'mcp:read mcp:write').trim();
  const claims: ScopedMcpTokenClaims = {
    typ: 'mcp_access',
    jti,
    sub: input.sub,
    firebase_uid: input.firebaseUid ?? null,
    email: input.email,
    display_name: input.displayName,
    scope,
    workspace_id: input.workspaceId || `personal:${input.sub}`,
    iat: nowSec,
    exp: nowSec + ttlSeconds,
  };
  const accessToken = `brmcp_${signPayload(claims)}`;
  const meta = {
    jti,
    sub: input.sub,
    scope,
    label: input.label || 'Workspace MCP client',
    created_at: new Date(nowSec * 1000).toISOString(),
    expires_at: new Date((nowSec + ttlSeconds) * 1000).toISOString(),
  };
  getIssuedMcpTokenMetaMap().set(jti, meta);
  return { accessToken, tokenType: 'Bearer' as const, expiresIn: ttlSeconds, claims, meta };
}

export function verifyScopedMcpAccessToken(token: string): ScopedMcpTokenClaims {
  if (!token.startsWith('brmcp_')) {
    throw new BriefReadyError({ code: 'UNAUTHORIZED', message: 'Invalid MCP token prefix.', status: 401, retryable: false });
  }
  return verifySignedPayload<ScopedMcpTokenClaims>(token.slice('brmcp_'.length), 'mcp_access');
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
}): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const claims: PkceAuthCodeClaims = {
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
}) {
  if (!input.code.startsWith('brmcpcode_')) {
    throw new BriefReadyError({ code: 'INVALID_REQUEST', message: 'Invalid authorization code.', status: 400, retryable: false });
  }
  const claims = verifySignedPayload<PkceAuthCodeClaims>(input.code.slice('brmcpcode_'.length), 'mcp_code');
  if (claims.client_id !== input.clientId || claims.redirect_uri !== input.redirectUri) {
    throw new BriefReadyError({ code: 'INVALID_REQUEST', message: 'Client ID or redirect URI mismatch.', status: 400, retryable: false });
  }
  const computedChallenge = createHash('sha256').update(input.codeVerifier, 'utf8').digest('base64url');
  const a = Buffer.from(computedChallenge, 'utf8');
  const b = Buffer.from(claims.code_challenge, 'utf8');
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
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
    label: `OAuth client (${claims.client_id})`,
  });
}

export function revokeMcpToken(tokenOrJti: string): { revoked: boolean; jti: string } {
  const trimmed = tokenOrJti.trim();
  if (!trimmed) {
    throw new BriefReadyError({ code: 'INVALID_REQUEST', message: 'Token or JTI is required.', status: 400, retryable: false });
  }
  let jti = trimmed;
  if (trimmed.startsWith('brmcp_')) {
    const verified = verifySignedPayload<ScopedMcpTokenClaims>(trimmed.slice('brmcp_'.length), 'mcp_access');
    jti = verified.jti;
  }
  getRevokedJtiSet().add(jti);
  getIssuedMcpTokenMetaMap().delete(jti);
  return { revoked: true, jti };
}
