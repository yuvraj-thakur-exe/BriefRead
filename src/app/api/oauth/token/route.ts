import { NextResponse } from 'next/server';
import { z } from 'zod';
import { BriefReadyError } from '@/lib/ai/types';
import {
  exchangePkceAuthorizationCode,
  issueScopedMcpAccessToken,
  resolveMcpAudience,
} from '@/lib/auth/mcp-token';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  getRequestLatencyMs,
  guardRateLimit,
  resolveRequestId,
} from '@/lib/http/guard';
import { sanitizeRequestedScopes } from '@/lib/mcp/permissions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const AuthorizationCodeGrantSchema = z.object({
  grant_type: z.literal('authorization_code'),
  code: z.string().trim().min(10).max(1200),
  client_id: z.string().trim().min(2).max(120),
  redirect_uri: z.string().url().max(400),
  code_verifier: z.string().trim().min(32).max(200),
});

const PersonalTokenGrantSchema = z.object({
  grant_type: z.literal('personal_access_token'),
  label: z.string().trim().min(1).max(80).default('MCP Client'),
  scope: z.string().trim().max(240).default('mcp:read projects:read tasks:read clients:read documents:read briefs:read'),
  workspace_id: z.string().trim().max(120).optional(),
});

async function readTokenPayload(request: Request): Promise<Record<string, unknown>> {
  const ct = (request.headers.get('content-type') || '').toLowerCase();
  const raw = await request.text();
  if (raw.length > 32 * 1024) {
    throw new BriefReadyError({ code: 'REQUEST_TOO_LARGE', message: 'Token request too large.', status: 413, retryable: false });
  }
  if (ct.includes('application/x-www-form-urlencoded')) {
    return Object.fromEntries(new URLSearchParams(raw).entries());
  }
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    throw new BriefReadyError({ code: 'INVALID_REQUEST', message: 'Invalid token payload.', status: 400, retryable: false });
  }
}

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'write' });
    if (!rl.ok) return rl.response;

    const payload = await readTokenPayload(request);
    if (payload.grant_type === 'personal_access_token') {
      const user = await requireAuthenticatedUser(request);
      const parsed = PersonalTokenGrantSchema.safeParse(payload);
      if (!parsed.success) {
        throw new BriefReadyError({
          code: 'INVALID_REQUEST',
          message: parsed.error.issues[0]?.message ?? 'Invalid personal token request.',
          status: 400,
          retryable: false,
        });
      }
      const origin = new URL(request.url).origin.replace(/\/+$/, '');
      const lockedWorkspaceId = `personal:${user.id}`;
      const safeScopes = sanitizeRequestedScopes(parsed.data.scope).join(' ');
      const issued = issueScopedMcpAccessToken({
        sub: user.id,
        firebaseUid: user.firebaseUid,
        email: user.email,
        displayName: user.displayName,
        scope: safeScopes,
        workspaceId: lockedWorkspaceId,
        label: parsed.data.label,
        issuer: origin,
        audience: resolveMcpAudience(origin),
      });
      return applyStandardSecurityAndTraceHeaders(
        request,
        NextResponse.json({
          access_token: issued.accessToken,
          token_type: issued.tokenType,
          expires_in: issued.expiresIn,
          scope: issued.claims.scope,
          jti: issued.claims.jti,
          expires_at: issued.meta.expires_at,
          latency_ms: getRequestLatencyMs(request),
          request_id: requestId,
        }),
        requestId,
        { ...rl.rateLimit.headers, 'Cache-Control': 'no-store' }
      );
    }

    const parsedCode = AuthorizationCodeGrantSchema.safeParse(payload);
    if (!parsedCode.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsedCode.error.issues[0]?.message ?? 'Unsupported or invalid OAuth grant request.',
        status: 400,
        retryable: false,
      });
    }

    const origin = new URL(request.url).origin.replace(/\/+$/, '');
    const exchanged = exchangePkceAuthorizationCode({
      code: parsedCode.data.code,
      clientId: parsedCode.data.client_id,
      redirectUri: parsedCode.data.redirect_uri,
      codeVerifier: parsedCode.data.code_verifier,
      issuer: origin,
      audience: resolveMcpAudience(origin),
    });

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({
        access_token: exchanged.accessToken,
        token_type: exchanged.tokenType,
        expires_in: exchanged.expiresIn,
        scope: exchanged.claims.scope,
        jti: exchanged.claims.jti,
        latency_ms: getRequestLatencyMs(request),
        request_id: requestId,
      }),
      requestId,
      { ...rl.rateLimit.headers, 'Cache-Control': 'no-store' }
    );
  } catch (err) {
    return buildApiErrorResponse(request, requestId, err, 'OAuth token issuance failed.');
  }
}
