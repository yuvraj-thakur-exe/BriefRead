import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { buildErrorResponse } from '@/lib/ai/extract-service';
import { requireAuthenticatedUser, requireWorkspaceRole } from '@/lib/auth/request-auth';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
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
    const rl = await guardRateLimit({ request, requestId, tier: 'write' });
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

    let ownerId: string | null = null;
    if (parsed.data.workspace_id) {
      const user = await requireAuthenticatedUser(request);
      await requireWorkspaceRole(user, parsed.data.workspace_id, ['owner', 'admin', 'editor']);
      ownerId = user.id;
    }

    const asset = await getUniversalAssetService().completeUpload({
      assetId: parsed.data.asset_id,
      projectId: parsed.data.project_id,
      workspaceId: parsed.data.workspace_id ?? null,
      ownerId,
      checksumSha256: parsed.data.checksum_sha256,
      headerSampleBase64: parsed.data.header_sample_base64,
    });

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
            message: 'Failed to complete asset upload.',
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
