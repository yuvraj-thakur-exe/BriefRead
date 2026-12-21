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
import { UploadIntentRequestSchema } from '@/lib/schemas/universal-v21';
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
    const parsed = UploadIntentRequestSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid upload intent request.',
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

    const res = await getUniversalAssetService().createUploadIntent({
      projectId: parsed.data.project_id,
      workspaceId: parsed.data.workspace_id ?? null,
      ownerId,
      filename: parsed.data.filename,
      contentType: parsed.data.content_type,
      fileSize: parsed.data.file_size,
      checksumSha256: parsed.data.checksum_sha256,
      assetCategory: parsed.data.asset_category,
      workstreamId: parsed.data.workstream_id ?? null,
      deliverableId: parsed.data.deliverable_id ?? null,
      description: parsed.data.description,
      origin: parsed.data.origin,
    });

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(res, { status: 201 }),
      requestId
    );
  } catch (error) {
    const safeErr =
      error instanceof BriefReadyError
        ? error
        : new BriefReadyError({
            code: 'INTERNAL_ERROR',
            message: 'Failed to create upload intent.',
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
