import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { buildErrorResponse, createRequestId } from '@/lib/ai/extract-service';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { corsPreflightResponse, withCors } from '@/lib/http/cors';
import { UUIDSchema } from '@/lib/schemas/persistence';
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
          message: 'Failed to load decision gate events.',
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
    const limit = limitParam ? Number(limitParam) : 50;

    const events = await getPersistenceService().listDecisionGateEvents(
      user,
      parsedWs.data,
      briefId,
      Number.isFinite(limit) ? limit : 50
    );
    return withCors(request, NextResponse.json({ events }, { status: 200 }));
  } catch (error) {
    return errorResponse(request, requestId, error);
  }
}
