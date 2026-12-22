import { NextResponse } from 'next/server';
import { ExtractRequestSchema, MAX_REQUEST_CHARS } from '@/lib/schemas/brief';
import { runLocalDecide } from '@/lib/domain/precheck';
import { evaluateDecision2 } from '@/lib/ai/decision-gate';
import { ensureCmsKeysHydrated } from '@/services/key-cms.service';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
  tryResolveAuthenticatedUser,
} from '@/lib/http/guard';

export const runtime = 'nodejs';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  let userId: string | null = null;
  try {
    const user = await tryResolveAuthenticatedUser(request);
    userId = user?.id ?? null;
  } catch (error) {
    return buildApiErrorResponse(request, requestId, error, 'Authentication failed.');
  }

  const rl = await guardRateLimit({ request, requestId, tier: 'ai_decision', userId });
  if (!rl.ok) return rl.response;
  await ensureCmsKeysHydrated();

  let body: unknown;
  try {
    body = await readBoundedJsonBody(request);
  } catch (error) {
    return buildApiErrorResponse(
      request,
      requestId,
      error,
      'Request body must be valid JSON.',
      rl.rateLimit.headers
    );
  }

  if (
    body &&
    typeof body === 'object' &&
    'original_request' in body &&
    typeof (body as { original_request?: unknown }).original_request === 'string' &&
    (body as { original_request: string }).original_request.length > MAX_REQUEST_CHARS
  ) {
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        {
          error: {
            code: 'REQUEST_TOO_LARGE',
            message: `Client request exceeds the ${MAX_REQUEST_CHARS.toLocaleString()} character limit.`,
            retryable: false,
            request_id: requestId,
          },
        },
        { status: 413 }
      ),
      requestId,
      rl.rateLimit.headers
    );
  }

  const parsed = ExtractRequestSchema.safeParse(body);
  if (!parsed.success) {
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        {
          error: {
            code: 'INVALID_REQUEST',
            message: parsed.error.issues[0]?.message ?? 'Invalid request payload.',
            retryable: false,
            request_id: requestId,
          },
        },
        { status: 400 }
      ),
      requestId,
      rl.rateLimit.headers
    );
  }

  const result = await runLocalDecide(parsed.data.original_request);
  const decision2Signals = await evaluateDecision2(parsed.data.original_request, {
    timeoutMs: 6_000,
    signal: request.signal,
  });

  return applyStandardSecurityAndTraceHeaders(
    request,
    NextResponse.json({
      ...result,
      ...(decision2Signals ? { decision_2_signals: decision2Signals } : {}),
    }),
    requestId,
    rl.rateLimit.headers
  );
}
