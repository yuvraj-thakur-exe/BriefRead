import { NextResponse } from 'next/server';
import { z } from 'zod';
import { BriefReadyError } from '@/lib/ai/types';
import { buildErrorResponse } from '@/lib/ai/extract-service';
import { generateUniversalPromptSpec } from '@/lib/domain/universal-engine';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';
import { UniversalAnalysisResultSchema } from '@/lib/schemas/universal';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RequestSchema = z.object({
  analysis: UniversalAnalysisResultSchema,
  title: z.string().max(180).optional(),
  approved_ids: z.array(z.string()).default([]),
  rejected_ids: z.array(z.string()).default([]),
  deferred_ids: z.array(z.string()).default([]),
  human_decisions: z.array(z.string()).default([]),
});

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'ai_prompt_gen' });
    if (!rl.ok) return rl.response;

    const raw = await readBoundedJsonBody(request);
    const parsed = RequestSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid universal prompt payload.',
        status: 400,
        retryable: false,
      });
    }

    const spec = generateUniversalPromptSpec({
      analysis: parsed.data.analysis,
      title: parsed.data.title,
      approvedIds: parsed.data.approved_ids,
      rejectedIds: parsed.data.rejected_ids,
      deferredIds: parsed.data.deferred_ids,
      humanDecisions: parsed.data.human_decisions,
    });

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ spec }, { status: 200 }),
      requestId
    );
  } catch (error) {
    const safeErr =
      error instanceof BriefReadyError
        ? error
        : new BriefReadyError({
            code: 'INTERNAL_ERROR',
            message: 'Universal prompt generation failed.',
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
