import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import {
  requireAuthenticatedUser,
  type AuthenticatedUser,
} from '@/lib/auth/request-auth';
import { buildCorsHeaders, withCors } from '@/lib/http/cors';
import { enforceRateLimit, type RateLimitResult, type RateLimitTier } from '@/lib/rate-limit';

export const DEFAULT_MAX_JSON_BODY_BYTES = 512 * 1024;
const IDEMPOTENCY_KEY_REGEX = /^[A-Za-z0-9_.:-]{8,128}$/;
const REQUEST_START_TIMES = new WeakMap<Request, number>();

export function resolveRequestId(request: Request): string {
  if (!REQUEST_START_TIMES.has(request)) {
    REQUEST_START_TIMES.set(request, Date.now());
  }
  const header = request.headers.get('x-request-id')?.trim();
  if (header && /^[A-Za-z0-9_.:-]{6,96}$/.test(header)) {
    return header;
  }
  return `req_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

export function getRequestLatencyMs(request: Request): number {
  const startedAt = REQUEST_START_TIMES.get(request);
  if (!startedAt) return 1;
  return Math.max(1, Date.now() - startedAt);
}

/**
 * Validates optional `Idempotency-Key` header format so malformed/oversized keys
 * cannot pollute database unique indexes.
 */
export function resolveIdempotencyKey(request: Request): string | undefined {
  const raw = request.headers.get('idempotency-key')?.trim();
  if (!raw) return undefined;
  if (!IDEMPOTENCY_KEY_REGEX.test(raw)) {
    throw new BriefReadyError({
      code: 'INVALID_REQUEST',
      message: 'Idempotency-Key must be 8–128 ASCII characters (letters, digits, _, ., :, -).',
      status: 400,
      retryable: false,
    });
  }
  return raw;
}

/**
 * Resolves an authenticated user ONLY when an `Authorization` header is present.
 * Allows stateless guest AI routes to keep working even when persistence/Auth backend
 * env vars are not yet provisioned (returns null on PERSISTENCE_UNAVAILABLE), while
 * still rejecting invalid/revoked tokens strictly on configured deployments.
 */
export async function tryResolveAuthenticatedUser(
  request: Request
): Promise<AuthenticatedUser | null> {
  if (!request.headers.get('authorization')?.trim()) {
    return null;
  }
  try {
    return await requireAuthenticatedUser(request);
  } catch (err) {
    if (err instanceof BriefReadyError && err.code === 'PERSISTENCE_UNAVAILABLE') {
      return null;
    }
    throw err;
  }
}

export function applyStandardSecurityAndTraceHeaders<T extends Response>(
  request: Request,
  response: T,
  requestId: string,
  extraHeaders?: Record<string, string>
): T {
  withCors(request, response);
  response.headers.set('X-Request-Id', requestId);
  response.headers.set('X-Response-Time-Ms', String(getRequestLatencyMs(request)));
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Cache-Control', 'no-store');
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      response.headers.set(k, v);
    }
  }
  return response;
}

export function buildApiErrorResponse(
  request: Request,
  requestId: string,
  error: unknown,
  fallbackMessage: string,
  extraHeaders?: Record<string, string>
): NextResponse {
  const safeErr =
    error instanceof BriefReadyError
      ? error
      : new BriefReadyError({
          code: 'INTERNAL_ERROR',
          message: fallbackMessage,
          status: 500,
          retryable: false,
        });

  const body: Record<string, unknown> = {
    error: {
      code: safeErr.code,
      message: safeErr.message,
      retryable: safeErr.retryable,
      request_id: requestId,
    },
  };
  if (safeErr.latestVersion !== undefined) {
    body.latest_version = safeErr.latestVersion;
  }
  if (safeErr.details?.blocking_workspaces !== undefined) {
    body.blocking_workspaces = safeErr.details.blocking_workspaces;
  } else if (safeErr.details) {
    body.details = safeErr.details;
  }

  return applyStandardSecurityAndTraceHeaders(
    request,
    NextResponse.json(body, { status: safeErr.status }),
    requestId,
    extraHeaders
  );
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
          'Referrer-Policy': 'strict-origin-when-cross-origin',
          'Cache-Control': 'no-store',
        },
      }
    );
    return { ok: false, response: res };
  }

  return { ok: true, rateLimit: rl };
}
