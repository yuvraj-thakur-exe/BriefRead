import { NextResponse } from 'next/server';
import { z } from 'zod';
import { BriefReadyError } from '@/lib/ai/types';
import { buildErrorResponse } from '@/lib/ai/extract-service';
import { detectUniversalScopeChange } from '@/lib/domain/universal-engine';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';
import { UniversalDeliverableSchema } from '@/lib/schemas/universal';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UniversalChangeOrderRequestSchema = z.object({
  baseline_deliverables: z.array(UniversalDeliverableSchema),
  followup_request: z.string().trim().min(3).max(20_000),
});

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'write' });
    if (!rl.ok) return rl.response;

    const raw = await readBoundedJsonBody(request);
    const parsed = UniversalChangeOrderRequestSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid universal change-order payload.',
        status: 400,
        retryable: false,
      });
    }

    const result = detectUniversalScopeChange({
      baselineDeliverables: parsed.data.baseline_deliverables,
      followupRequest: parsed.data.followup_request,
    });

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ result }, { status: 200 }),
      requestId
    );
  } catch (error) {
    const safeErr =
      error instanceof BriefReadyError
        ? error
        : new BriefReadyError({
            code: 'INTERNAL_ERROR',
            message: 'Universal change-order detection failed.',
            status: 500,
            retryable: false,
          });
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(buildErrorResponse(safeErr, requestId), { status: safeErr.status }),
      requestId
    );
  }
}
