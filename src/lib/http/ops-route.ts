import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { requireAuthenticatedUser, type AuthenticatedUser } from '@/lib/auth/request-auth';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  getRequestLatencyMs,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';
import { isMongoConfigured } from '@/lib/mongodb/client';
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
    const storageMode = isMongoConfigured() ? 'durable_db' : 'runtime_memory';
    const latencyMs = getRequestLatencyMs(request);
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ data, request_id: requestId, storage_mode: storageMode, latency_ms: latencyMs }),
      requestId,
      { ...rl.rateLimit.headers, 'X-Storage-Mode': storageMode }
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
    const storageMode = isMongoConfigured() ? 'durable_db' : 'runtime_memory';
    const latencyMs = getRequestLatencyMs(request);
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        { data, request_id: requestId, storage_mode: storageMode, latency_ms: latencyMs },
        { status }
      ),
      requestId,
      { ...rl.rateLimit.headers, 'X-Storage-Mode': storageMode }
    );
  } catch (err) {
    return buildApiErrorResponse(request, requestId, err, 'Workspace operation failed.');
  }
}
