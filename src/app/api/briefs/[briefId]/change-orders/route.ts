import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { analyzeChangeOrder } from '@/lib/ai/change-order-service';
import { requireAuthenticatedUser, requireWorkspaceRole } from '@/lib/auth/request-auth';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  readBoundedJsonBody,
  resolveIdempotencyKey,
  resolveRequestId,
} from '@/lib/http/guard';
import { CreateChangeOrderRequestSchema, UUIDSchema } from '@/lib/schemas/persistence';
import { ensureCmsKeysHydrated } from '@/services/key-cms.service';
import { getPersistenceService } from '@/services/persistence.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function GET(
  request: Request,
  context: { params: Promise<{ briefId: string }> }
) {
  const requestId = resolveRequestId(request);
  try {
    const user = await requireAuthenticatedUser(request);
    const rl = await guardRateLimit({ request, requestId, tier: 'read', userId: user.id });
    if (!rl.ok) return rl.response;

    const { briefId } = await context.params;
    const url = new URL(request.url);
    const workspaceIdRaw = url.searchParams.get('workspace_id');
    const parsedWs = UUIDSchema.safeParse(workspaceIdRaw);
    if (!parsedWs.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'A valid workspace_id query parameter is required.',
        status: 400,
        retryable: false,
      });
    }

    const limitParam = url.searchParams.get('limit');
    const limit = limitParam ? Number(limitParam) : undefined;
    const cursor = url.searchParams.get('cursor') ?? undefined;

    const result = await getPersistenceService().listChangeOrders(
      user,
      parsedWs.data,
      briefId,
      { limit: Number.isFinite(limit) ? limit : undefined, cursor }
    );
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(result, { status: 200 }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    return buildApiErrorResponse(
      request,
      requestId,
      error,
      'Change-order request failed unexpectedly.'
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ briefId: string }> }
) {
  const requestId = resolveRequestId(request);
  try {
    const user = await requireAuthenticatedUser(request);
    const rl = await guardRateLimit({ request, requestId, tier: 'write', userId: user.id });
    if (!rl.ok) return rl.response;
    await ensureCmsKeysHydrated();

    const { briefId } = await context.params;
    const body = await readBoundedJsonBody(request, 1024 * 1024);

    const parsed = CreateChangeOrderRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid change-order payload.',
        status: 400,
        retryable: false,
      });
    }

    await requireWorkspaceRole(user, parsed.data.workspace_id, ['owner', 'admin', 'editor']);
    const service = getPersistenceService();
    let computedAnalysis = parsed.data.analysis;

    if (!computedAnalysis) {
      const { snapshot } = await service.getWorkspaceBriefWithSnapshot(
        user,
        parsed.data.workspace_id,
        briefId
      );
      if (!snapshot) {
        throw new BriefReadyError({
          code: 'CONFLICT',
          message: 'Lock a baseline before creating a change order.',
          status: 409,
          retryable: false,
        });
      }
      computedAnalysis = await analyzeChangeOrder({
        baseline: snapshot.snapshot_payload,
        followupRequest: parsed.data.followup_request,
        signal: request.signal,
      });
    }

    const idempotencyKey = resolveIdempotencyKey(request);
    const result = await service.createChangeOrder(
      user,
      briefId,
      parsed.data,
      idempotencyKey,
      computedAnalysis
    );

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(result, { status: result.created ? 201 : 200 }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    return buildApiErrorResponse(
      request,
      requestId,
      error,
      'Change-order request failed unexpectedly.'
    );
  }
}
