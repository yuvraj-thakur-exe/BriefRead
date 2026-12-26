import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { calculateUserChangeEstimate } from '@/lib/domain/scope-boundaries';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';
import { ChangeEstimateInputSchema } from '@/lib/schemas/plan-and-questionnaire';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'read' });
    if (!rl.ok) return rl.response;

    const raw = await readBoundedJsonBody(request, 32 * 1024);
    const parsed = ChangeEstimateInputSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid change estimate input.',
        status: 400,
        retryable: false,
      });
    }

    const estimate = calculateUserChangeEstimate(parsed.data);
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ request_id: requestId, ...estimate }, { status: 200 }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    return buildApiErrorResponse(
      request,
      requestId,
      error,
      'Failed to calculate user change-order estimate.'
    );
  }
}
