import { NextResponse } from 'next/server';
import { z } from 'zod';
import { BriefReadyError } from '@/lib/ai/types';
import { revokeMcpToken, rotateMcpToken } from '@/lib/auth/mcp-token';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ActionSchema = z.object({
  action: z.enum(['rotate', 'revoke']).default('rotate'),
});

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ jti: string }> }
) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'write' });
    if (!rl.ok) return rl.response;

    const user = await requireAuthenticatedUser(request);
    const { jti } = await context.params;
    const cleanJti = decodeURIComponent(jti || '').trim();
    if (!cleanJti || cleanJti.length > 120) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'Invalid token ID (jti).',
        status: 400,
        retryable: false,
      });
    }

    const result = revokeMcpToken(cleanJti, user.id);
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ ...result, request_id: requestId }),
      requestId,
      { ...rl.rateLimit.headers, 'Cache-Control': 'no-store' }
    );
  } catch (err) {
    return buildApiErrorResponse(request, requestId, err, 'Failed to revoke MCP token.');
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ jti: string }> }
) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'write' });
    if (!rl.ok) return rl.response;

    const user = await requireAuthenticatedUser(request);
    const { jti } = await context.params;
    const cleanJti = decodeURIComponent(jti || '').trim();
    if (!cleanJti || cleanJti.length > 120) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'Invalid token ID (jti).',
        status: 400,
        retryable: false,
      });
    }

    const raw = await readBoundedJsonBody(request, 8 * 1024).catch(() => ({}));
    const parsed = ActionSchema.safeParse(raw);
    const action = parsed.success ? parsed.data.action : 'rotate';

    if (action === 'revoke') {
      const result = revokeMcpToken(cleanJti, user.id);
      return applyStandardSecurityAndTraceHeaders(
        request,
        NextResponse.json({ ...result, request_id: requestId }),
        requestId,
        { ...rl.rateLimit.headers, 'Cache-Control': 'no-store' }
      );
    }

    const rotated = await rotateMcpToken(cleanJti, user.id, {
      firebaseUid: user.firebaseUid,
      email: user.email,
      displayName: user.displayName,
    });

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({
        rotated_from_jti: cleanJti,
        access_token: rotated.accessToken,
        token_type: rotated.tokenType,
        expires_in: rotated.expiresIn,
        scope: rotated.claims.scope,
        jti: rotated.claims.jti,
        token: rotated.meta,
        warning: 'Old token is now invalidated. Copy the replacement token now.',
        request_id: requestId,
      }),
      requestId,
      { ...rl.rateLimit.headers, 'Cache-Control': 'no-store' }
    );
  } catch (err) {
    return buildApiErrorResponse(request, requestId, err, 'Failed to rotate MCP token.');
  }
}
