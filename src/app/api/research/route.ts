import { NextResponse } from 'next/server';
import { z } from 'zod';
import { searchDuckDuckGoFree } from '@/lib/domain/web-research';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
  tryResolveAuthenticatedUser,
} from '@/lib/http/guard';
import { BriefReadyError } from '@/lib/ai/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

const ResearchRequestSchema = z.object({
  query: z.string().min(2, 'Enter a search topic.').max(200),
  max_results: z.number().int().min(1).max(10).optional(),
});

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  let userId: string | null = null;
  try {
    const user = await tryResolveAuthenticatedUser(request);
    userId = user?.id ?? null;
  } catch (error) {
    return buildApiErrorResponse(request, requestId, error, 'Authentication failed.');
  }

  const rl = await guardRateLimit({ request, requestId, tier: 'read', userId });
  if (!rl.ok) return rl.response;

  let body: unknown;
  try {
    body = await readBoundedJsonBody(request, 64 * 1024);
  } catch (error) {
    return buildApiErrorResponse(
      request,
      requestId,
      error,
      'Request body must be valid JSON.',
      rl.rateLimit.headers
    );
  }

  const parsed = ResearchRequestSchema.safeParse(body);
  if (!parsed.success) {
    return buildApiErrorResponse(
      request,
      requestId,
      new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid research query.',
        status: 400,
        retryable: false,
      }),
      'Invalid research query.',
      rl.rateLimit.headers
    );
  }

  const result = await searchDuckDuckGoFree(
    parsed.data.query,
    parsed.data.max_results ?? 6
  );

  return applyStandardSecurityAndTraceHeaders(
    request,
    NextResponse.json(result, { status: 200 }),
    requestId,
    rl.rateLimit.headers
  );
}
