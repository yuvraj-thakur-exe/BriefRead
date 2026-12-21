import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { buildErrorResponse, createRequestId } from '@/lib/ai/extract-service';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { corsPreflightResponse, withCors } from '@/lib/http/cors';
import { UpdateChangeOrderStatusRequestSchema } from '@/lib/schemas/persistence';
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
          message: 'Change-order status update failed unexpectedly.',
          status: 500,
          retryable: false,
        }),
        requestId
      ),
      { status: 500 }
    )
  );
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ briefId: string; changeOrderId: string }> }
) {
  const requestId = createRequestId();
  try {
    const user = await requireAuthenticatedUser(request);
    const { briefId, changeOrderId } = await context.params;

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

    const parsed = UpdateChangeOrderStatusRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid change-order update payload.',
        status: 400,
        retryable: false,
      });
    }

    const result = await getPersistenceService().updateChangeOrderStatus(
      user,
      briefId,
      changeOrderId,
      parsed.data
    );
    return withCors(request, NextResponse.json(result, { status: 200 }));
  } catch (error) {
    return errorResponse(request, requestId, error);
  }
}
