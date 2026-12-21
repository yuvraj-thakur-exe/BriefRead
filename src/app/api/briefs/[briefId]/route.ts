import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { buildErrorResponse, createRequestId } from '@/lib/ai/extract-service';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { corsPreflightResponse, withCors } from '@/lib/http/cors';
import { SaveBriefRequestSchema, UUIDSchema } from '@/lib/schemas/persistence';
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
          message: 'Brief operation failed unexpectedly.',
          status: 500,
          retryable: false,
        }),
        requestId
      ),
      { status: 500 }
    )
  );
}

function parseWorkspaceQuery(request: Request): string {
  const url = new URL(request.url);
  const workspaceId = url.searchParams.get('workspace_id') ?? '';
  const parsed = UUIDSchema.safeParse(workspaceId);
  if (!parsed.success) {
    throw new BriefReadyError({
      code: 'INVALID_REQUEST',
      message: 'A valid workspace_id query parameter is required.',
      status: 400,
      retryable: false,
    });
  }
  return parsed.data;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ briefId: string }> }
) {
  const requestId = createRequestId();
  try {
    const user = await requireAuthenticatedUser(request);
    const { briefId } = await context.params;
    const workspaceId = parseWorkspaceQuery(request);
    const { brief, snapshot } = await getPersistenceService().getWorkspaceBriefWithSnapshot(
      user,
      workspaceId,
      briefId
    );
    return withCors(request, NextResponse.json({ brief, snapshot }, { status: 200 }));
  } catch (error) {
    return errorResponse(request, requestId, error);
  }
}

export async function PATCH(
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

    const parsed = SaveBriefRequestSchema.safeParse({
      ...(typeof body === 'object' && body !== null ? body : {}),
      brief_id: briefId,
    });
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'Invalid brief update payload.',
        status: 400,
        retryable: false,
      });
    }

    const idempotencyKey = request.headers.get('idempotency-key') ?? undefined;
    const updated = await getPersistenceService().saveWorkspaceBrief(
      user,
      parsed.data,
      idempotencyKey,
      { requireExisting: true }
    );
    return withCors(request, NextResponse.json({ brief: updated }, { status: 200 }));
  } catch (error) {
    return errorResponse(request, requestId, error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ briefId: string }> }
) {
  const requestId = createRequestId();
  try {
    const user = await requireAuthenticatedUser(request);
    const { briefId } = await context.params;
    const workspaceId = parseWorkspaceQuery(request);
    const result = await getPersistenceService().deleteWorkspaceBrief(user, workspaceId, briefId);
    return withCors(request, NextResponse.json(result, { status: 200 }));
  } catch (error) {
    return errorResponse(request, requestId, error);
  }
}
