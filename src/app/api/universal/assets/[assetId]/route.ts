import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { buildErrorResponse } from '@/lib/ai/extract-service';
import { requireAuthenticatedUser, requireWorkspaceRole } from '@/lib/auth/request-auth';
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

function handleError(request: Request, requestId: string, error: unknown) {
  const safeErr =
    error instanceof BriefReadyError
      ? error
      : new BriefReadyError({
          code: 'INTERNAL_ERROR',
          message: 'Asset operation failed.',
          status: 500,
          retryable: false,
        });
  return applyStandardSecurityAndTraceHeaders(
    request,
    NextResponse.json(buildErrorResponse(safeErr, requestId), { status: safeErr.status }),
    requestId
  );
}

export async function GET(
  request: Request,
  context: { params: Promise<{ assetId: string }> }
) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'read' });
    if (!rl.ok) return rl.response;

    const { assetId } = await context.params;
    const url = new URL(request.url);
    const projectId = url.searchParams.get('project_id')?.trim() || null;
    const workspaceId = url.searchParams.get('workspace_id')?.trim() || null;

    let ownerId: string | null = null;
    if (workspaceId) {
      const user = await requireAuthenticatedUser(request);
      await requireWorkspaceRole(user, workspaceId, ['owner', 'admin', 'editor', 'viewer']);
      ownerId = user.id;
    }

    const res = await getUniversalAssetService().getAssetWithSignedUrl({
      assetId,
      projectId,
      workspaceId,
      ownerId,
    });
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(res, { status: 200 }),
      requestId
    );
  } catch (error) {
    return handleError(request, requestId, error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ assetId: string }> }
) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'write' });
    if (!rl.ok) return rl.response;

    const { assetId } = await context.params;
    const url = new URL(request.url);
    const projectId = url.searchParams.get('project_id')?.trim() || null;
    const workspaceId = url.searchParams.get('workspace_id')?.trim() || null;

    let ownerId: string | null = null;
    if (workspaceId) {
      const user = await requireAuthenticatedUser(request);
      await requireWorkspaceRole(user, workspaceId, ['owner', 'admin', 'editor']);
      ownerId = user.id;
    }

    const asset = await getUniversalAssetService().deleteAsset({
      assetId,
      projectId,
      ownerId,
    });
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ asset, deleted: true }, { status: 200 }),
      requestId
    );
  } catch (error) {
    return handleError(request, requestId, error);
  }
}
