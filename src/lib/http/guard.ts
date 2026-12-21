import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { buildCorsHeaders, withCors } from '@/lib/http/cors';
import { enforceRateLimit, type RateLimitResult, type RateLimitTier } from '@/lib/rate-limit';

export const DEFAULT_MAX_JSON_BODY_BYTES = 512 * 1024;

export function resolveRequestId(request: Request): string {
  const header = request.headers.get('x-request-id')?.trim();
  if (header && /^[A-Za-z0-9_.:-]{6,96}$/.test(header)) {
    return header;
  }
  return `req_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

export function applyStandardSecurityAndTraceHeaders<T extends Response>(
  request: Request,
  response: T,
  requestId: string,
  extraHeaders?: Record<string, string>
): T {
  withCors(request, response);
  response.headers.set('X-Request-Id', requestId);
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Cache-Control', 'no-store');
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      response.headers.set(k, v);
    }
  }
  return response;
}

export async function readBoundedJsonBody(
  request: Request,
  maxBytes = DEFAULT_MAX_JSON_BODY_BYTES
): Promise<unknown> {
  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      throw new BriefReadyError({
        code: 'REQUEST_TOO_LARGE',
        message: `Payload exceeds the ${Math.round(maxBytes / 1024)} KB JSON size limit.`,
        status: 413,
        retryable: false,
      });
    }
  }

  const rawText = await request.text();
  if (new TextEncoder().encode(rawText).byteLength > maxBytes) {
    throw new BriefReadyError({
      code: 'REQUEST_TOO_LARGE',
      message: `Payload exceeds the ${Math.round(maxBytes / 1024)} KB JSON size limit.`,
      status: 413,
      retryable: false,
    });
  }

  try {
    return JSON.parse(rawText);
  } catch {
    throw new BriefReadyError({
      code: 'INVALID_REQUEST',
      message: 'Request body must be valid JSON.',
      status: 400,
      retryable: false,
    });
  }
}

export async function guardRateLimit(input: {
  request: Request;
  requestId: string;
  tier: RateLimitTier;
  userId?: string | null;
}): Promise<{ ok: true; rateLimit: RateLimitResult } | { ok: false; response: NextResponse }> {
  const rl = await enforceRateLimit({
    request: input.request,
    tier: input.tier,
    userId: input.userId,
  });

  if (!rl.allowed) {
    const res = NextResponse.json(
      {
        error: {
          code: 'RATE_LIMITED',
          message: `Rate limit exceeded for "${input.tier}". Please retry in ${rl.retryAfterSeconds}s.`,
          retryable: true,
          retry_after_seconds: rl.retryAfterSeconds,
          request_id: input.requestId,
        },
      },
      {
        status: 429,
        headers: {
          ...buildCorsHeaders(input.request),
          ...rl.headers,
          'X-Request-Id': input.requestId,
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'no-store',
        },
      }
    );
    return { ok: false, response: res };
  }

  return { ok: true, rateLimit: rl };
}
