import { NextResponse } from 'next/server';
import { z } from 'zod';
import { BriefReadyError } from '@/lib/ai/types';
import {
  issueScopedMcpAccessToken,
  listMcpTokensForOwner,
  resolveMcpAudience,
} from '@/lib/auth/mcp-token';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';
import { sanitizeRequestedScopes } from '@/lib/mcp/permissions';
import { ALL_MCP_SCOPES } from '@/lib/mcp/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CreateTokenSchema = z.object({
  label: z.string().trim().min(1).max(80).default('MCP Client'),
  scopes: z.union([z.array(z.string()), z.string()]).optional(),
  scope: z.string().trim().max(400).optional(),
  ttl_days: z.number().int().min(1).max(90).default(30),
});

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function GET(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'read' });
    if (!rl.ok) return rl.response;

    const user = await requireAuthenticatedUser(request);
    const workspaceId = `personal:${user.id}`;
    const tokens = await listMcpTokensForOwner(user.id, workspaceId);

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({
        workspace_id: workspaceId,
        available_scopes: ALL_MCP_SCOPES,
        tokens,
        request_id: requestId,
      }),
      requestId,
      { ...rl.rateLimit.headers, 'Cache-Control': 'no-store' }
    );
  } catch (err) {
    return buildApiErrorResponse(request, requestId, err, 'Failed to list MCP tokens.');
  }
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'write' });
    if (!rl.ok) return rl.response;

    const user = await requireAuthenticatedUser(request);
    const raw = await readBoundedJsonBody(request, 16 * 1024);
    const parsed = CreateTokenSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid MCP token request.',
        status: 400,
        retryable: false,
      });
    }

    const origin = new URL(request.url).origin.replace(/\/+$/, '');
    const requestedScopes = parsed.data.scopes ?? parsed.data.scope ?? ['mcp:read'];
    const safeScopes = sanitizeRequestedScopes(requestedScopes);
    const workspaceId = `personal:${user.id}`;
    const issued = issueScopedMcpAccessToken({
      sub: user.id,
      firebaseUid: user.firebaseUid,
      email: user.email,
      displayName: user.displayName,
      scope: safeScopes.join(' '),
      workspaceId,
      ttlSeconds: parsed.data.ttl_days * 24 * 3600,
      label: parsed.data.label,
      issuer: origin,
      audience: resolveMcpAudience(origin),
    });

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        {
          access_token: issued.accessToken,
          token_type: issued.tokenType,
          expires_in: issued.expiresIn,
          scope: issued.claims.scope,
          scopes: safeScopes,
          jti: issued.claims.jti,
          token: issued.meta,
          warning: 'Copy this token now. BriefReady stores only its SHA-256 hash and will not show it again.',
          request_id: requestId,
        },
        { status: 201 }
      ),
      requestId,
      { ...rl.rateLimit.headers, 'Cache-Control': 'no-store' }
    );
  } catch (err) {
    return buildApiErrorResponse(request, requestId, err, 'Failed to create MCP token.');
  }
}
