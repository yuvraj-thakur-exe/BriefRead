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
import { getStorageConfigurationStatus } from '@/lib/storage/adapter';
import { getUniversalAssetService } from '@/services/universal-persistence.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function GET(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'read' });
    if (!rl.ok) return rl.response;

    const url = new URL(request.url);
    const projectId = url.searchParams.get('project_id')?.trim() ?? '';
    const workspaceId = url.searchParams.get('workspace_id')?.trim() || null;

    if (workspaceId) {
      const user = await requireAuthenticatedUser(request);
      await requireWorkspaceRole(user, workspaceId, ['owner', 'admin', 'editor', 'viewer']);
    }

    const storageStatus = getStorageConfigurationStatus();
    if (!projectId) {
      return applyStandardSecurityAndTraceHeaders(
        request,
        NextResponse.json({ assets: [], storage: storageStatus }, { status: 200 }),
        requestId
      );
    }

    const assets = await getUniversalAssetService().listProjectAssets(projectId, workspaceId);
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ assets, storage: storageStatus }, { status: 200 }),
      requestId
    );
  } catch (error) {
    const safeErr =
      error instanceof BriefReadyError
        ? error
        : new BriefReadyError({
            code: 'INTERNAL_ERROR',
            message: 'Failed to list project assets.',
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
