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
import { getUniversalAssetService } from '@/services/universal-persistence.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function GET(
  request: Request,
  context: { params: Promise<{ assetId: string }> }
) {
  const requestId = resolveRequestId(request);
  try {
    const optUser = await tryResolveAuthenticatedUser(request);
    const rl = await guardRateLimit({
      request,
      requestId,
      tier: 'read',
      userId: optUser?.id ?? null,
    });
    if (!rl.ok) return rl.response;

    const { assetId } = await context.params;
    const url = new URL(request.url);
    const projectId = url.searchParams.get('project_id')?.trim() || null;
    const requestedWorkspaceId = url.searchParams.get('workspace_id')?.trim() || null;

    const svc = getUniversalAssetService();
    const ownerWorkspaceId = await svc.findAssetOwnerWorkspaceId(assetId);
    const effectiveWorkspaceId = requestedWorkspaceId ?? ownerWorkspaceId;

    let ownerId: string | null = null;
    if (effectiveWorkspaceId) {
      const user = optUser ?? (await requireAuthenticatedUser(request));
      await requireWorkspaceRole(user, effectiveWorkspaceId, [
        'owner',
        'admin',
        'editor',
        'viewer',
      ]);
      ownerId = user.id;
    }

    const res = await svc.getAssetWithSignedUrl({
      assetId,
      projectId,
      workspaceId: effectiveWorkspaceId,
      ownerId,
    });
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(res, { status: 200 }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    return buildApiErrorResponse(request, requestId, error, 'Asset operation failed.');
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ assetId: string }> }
) {
  const requestId = resolveRequestId(request);
  try {
    const optUser = await tryResolveAuthenticatedUser(request);
    const rl = await guardRateLimit({
      request,
      requestId,
      tier: 'write',
      userId: optUser?.id ?? null,
    });
    if (!rl.ok) return rl.response;

    const { assetId } = await context.params;
    const url = new URL(request.url);
    const projectId = url.searchParams.get('project_id')?.trim() || null;
    const requestedWorkspaceId = url.searchParams.get('workspace_id')?.trim() || null;

    const svc = getUniversalAssetService();
    const ownerWorkspaceId = await svc.findAssetOwnerWorkspaceId(assetId);
    const effectiveWorkspaceId = requestedWorkspaceId ?? ownerWorkspaceId;

    let ownerId: string | null = null;
    if (effectiveWorkspaceId) {
      const user = optUser ?? (await requireAuthenticatedUser(request));
      await requireWorkspaceRole(user, effectiveWorkspaceId, ['owner', 'admin', 'editor']);
      ownerId = user.id;
    }

    const asset = await svc.deleteAsset({
      assetId,
      projectId,
      ownerId,
    });
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ asset, deleted: true }, { status: 200 }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    return buildApiErrorResponse(request, requestId, error, 'Asset operation failed.');
  }
}
