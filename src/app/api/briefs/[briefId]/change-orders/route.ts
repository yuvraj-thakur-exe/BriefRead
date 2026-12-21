import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { analyzeChangeOrder } from '@/lib/ai/change-order-service';
import { buildErrorResponse, createRequestId } from '@/lib/ai/extract-service';
import { requireAuthenticatedUser, requireWorkspaceRole } from '@/lib/auth/request-auth';
import { corsPreflightResponse, withCors } from '@/lib/http/cors';
import { CreateChangeOrderRequestSchema, UUIDSchema } from '@/lib/schemas/persistence';
import { getPersistenceService } from '@/services/persistence.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

function errorResponse(request: Request, requestId: string, error: unknown) {
  if (error instanceof BriefReadyError) {
    return withCors(
      request,
      NextResponse.json(
        {
          ...buildErrorResponse(error, requestId),
          ...(error.latestVersion !== undefined ? { latest_version: error.latestVersion } : {}),
          ...(error.details?.blocking_workspaces !== undefined
            ? { blocking_workspaces: error.details.blocking_workspaces }
            : {}),
        },
        { status: error.status }
      )
    );
  }
  return withCors(
    request,
    NextResponse.json(
      buildErrorResponse(
        new BriefReadyError({
          code: 'INTERNAL_ERROR',
          message: 'Change-order request failed unexpectedly.',
          status: 500,
          retryable: false,
        }),
        requestId
      ),
      { status: 500 }
    )
  );
}

export async function GET(
  request: Request,
  context: { params: Promise<{ briefId: string }> }
) {
  const requestId = createRequestId();
  try {
    const user = await requireAuthenticatedUser(request);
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
    return withCors(request, NextResponse.json(result, { status: 200 }));
  } catch (error) {
    return errorResponse(request, requestId, error);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ briefId: string }> }
) {
  const requestId = createRequestId();
  try {
    const user = await requireAuthenticatedUser(request);
    const { briefId } = await context.params;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'Request body must be valid JSON.',
        status: 400,
        retryable: false,
      });
    }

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

    const idempotencyKey = request.headers.get('idempotency-key') ?? undefined;
    const result = await service.createChangeOrder(
      user,
      briefId,
      parsed.data,
      idempotencyKey,
      computedAnalysis
    );

    return withCors(
      request,
      NextResponse.json(result, { status: result.created ? 201 : 200 })
    );
  } catch (error) {
    return errorResponse(request, requestId, error);
  }
}
