import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { buildErrorResponse } from '@/lib/ai/extract-service';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  guardRateLimit,
  resolveRequestId,
} from '@/lib/http/guard';
import { getUniversalAssetService } from '@/services/universal-persistence.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

/**
 * Triggers honest content-analysis state transition for an uploaded asset.
 * Never marks video/image/audio/doc as `analyzed` unless an extractor actually executed.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ assetId: string }> }
) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'ai_extract' });
    if (!rl.ok) return rl.response;

    const { assetId } = await context.params;
    const svc = getUniversalAssetService();
    await svc.markAssetAnalysisState(assetId, 'analyzing');

    // Honest lifecycle: server-side multimodal binary processing requires downloading the signed object;
    // mark `failed` with clear reason when binary extraction pipeline isn't executed here rather than fabricating success.
    const asset = await svc.markAssetAnalysisState(
      assetId,
      'failed',
      'Automated background media extraction is not configured for this storage bucket yet. Attach the file directly on the Analysis composer for immediate extraction.'
    );

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ asset }, { status: 200 }),
      requestId
    );
  } catch (error) {
    const safeErr =
      error instanceof BriefReadyError
        ? error
        : new BriefReadyError({
            code: 'INTERNAL_ERROR',
            message: 'Asset analysis retry failed.',
            status: 500,
            retryable: true,
          });
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(buildErrorResponse(safeErr, requestId), { status: safeErr.status }),
      requestId
    );
  }
}
