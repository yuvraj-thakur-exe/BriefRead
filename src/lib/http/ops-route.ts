import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { requireAuthenticatedUser, type AuthenticatedUser } from '@/lib/auth/request-auth';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';
import type { ZodType } from 'zod';

export async function withOpsReadRoute(
  request: Request,
  handler: (user: AuthenticatedUser, url: URL) => Promise<unknown>
) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'read' });
    if (!rl.ok) return rl.response;

    const user = await requireAuthenticatedUser(request);
    const data = await handler(user, new URL(request.url));
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ data, request_id: requestId }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (err) {
    return buildApiErrorResponse(request, requestId, err, 'Workspace operation failed.');
  }
}

export async function withOpsWriteRoute<T>(
  request: Request,
  schema: ZodType<T> | null,
  handler: (user: AuthenticatedUser, body: T, url: URL) => Promise<unknown>,
  status = 200
) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'write' });
    if (!rl.ok) return rl.response;

    const user = await requireAuthenticatedUser(request);
    let parsedBody = undefined as T;
    if (schema) {
      const raw = await readBoundedJsonBody(request, 256 * 1024);
      const parsed = schema.safeParse(raw);
      if (!parsed.success) {
        throw new BriefReadyError({
          code: 'INVALID_REQUEST',
          message: parsed.error.issues[0]?.message || 'Invalid request payload.',
          status: 400,
          retryable: false,
        });
      }
      parsedBody = parsed.data;
    }

    const data = await handler(user, parsedBody, new URL(request.url));
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ data, request_id: requestId }, { status }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (err) {
    return buildApiErrorResponse(request, requestId, err, 'Workspace operation failed.');
  }
}
