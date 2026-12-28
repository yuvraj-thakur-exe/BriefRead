import { NextResponse } from 'next/server';
import { z } from 'zod';
import { BriefReadyError } from '@/lib/ai/types';
import { revokeMcpToken } from '@/lib/auth/mcp-token';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  getRequestLatencyMs,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RevokeSchema = z.object({
  token: z.string().trim().min(3).max(2000),
});

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'write' });
    if (!rl.ok) return rl.response;

    const user = await requireAuthenticatedUser(request);
    const raw = await readBoundedJsonBody(request, 16 * 1024);
    const parsed = RevokeSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'A valid token or token ID (jti) is required.',
        status: 400,
        retryable: false,
      });
    }

    const res = revokeMcpToken(parsed.data.token, user.id);
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ ...res, latency_ms: getRequestLatencyMs(request), request_id: requestId }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (err) {
    return buildApiErrorResponse(request, requestId, err, 'Token revocation failed.');
  }
}
