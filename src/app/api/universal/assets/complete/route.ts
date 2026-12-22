import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { requireAuthenticatedUser, requireWorkspaceRole } from '@/lib/auth/request-auth';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
  tryResolveAuthenticatedUser,
} from '@/lib/http/guard';
import { CompleteUploadRequestSchema } from '@/lib/schemas/universal-v21';
import { getUniversalAssetService } from '@/services/universal-persistence.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(request: Request) {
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

    const raw = await readBoundedJsonBody(request);
    const parsed = CompleteUploadRequestSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid upload completion payload.',
        status: 400,
        retryable: false,
      });
    }

    const svc = getUniversalAssetService();
    const ownerWorkspaceId = await svc.findAssetOwnerWorkspaceId(parsed.data.asset_id);
    const effectiveWorkspaceId = parsed.data.workspace_id ?? ownerWorkspaceId;

    let ownerId: string | null = null;
    if (effectiveWorkspaceId) {
      const user = optUser ?? (await requireAuthenticatedUser(request));
      await requireWorkspaceRole(user, effectiveWorkspaceId, ['owner', 'admin', 'editor']);
      ownerId = user.id;
    }

    const asset = await svc.completeUpload({
      assetId: parsed.data.asset_id,
      projectId: parsed.data.project_id,
      workspaceId: effectiveWorkspaceId,
      ownerId,
      checksumSha256: parsed.data.checksum_sha256,
      headerSampleBase64: parsed.data.header_sample_base64,
    });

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
      'Failed to complete asset upload.'
    );
  }
}
