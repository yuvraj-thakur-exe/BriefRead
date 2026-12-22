import { NextResponse } from 'next/server';
import { requireAuthenticatedUser, requireWorkspaceRole } from '@/lib/auth/request-auth';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  resolveRequestId,
  tryResolveAuthenticatedUser,
} from '@/lib/http/guard';
import { ensureCmsKeysHydrated } from '@/services/key-cms.service';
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
    await ensureCmsKeysHydrated();
    const optUser = await tryResolveAuthenticatedUser(request);
    const rl = await guardRateLimit({
      request,
      requestId,
      tier: 'ai_extract',
      userId: optUser?.id ?? null,
    });
    if (!rl.ok) return rl.response;

    const { assetId } = await context.params;
    const svc = getUniversalAssetService();
    const ownerWorkspaceId = await svc.findAssetOwnerWorkspaceId(assetId);
    if (ownerWorkspaceId) {
      const user = optUser ?? (await requireAuthenticatedUser(request));
      await requireWorkspaceRole(user, ownerWorkspaceId, ['owner', 'admin', 'editor']);
    }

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
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    return buildApiErrorResponse(
      request,
      requestId,
      error,
      'Asset analysis retry failed.'
    );
  }
}
