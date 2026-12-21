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
          message: 'Brief persistence operation failed unexpectedly.',
          status: 500,
          retryable: false,
        }),
        requestId
      ),
      { status: 500 }
    )
  );
}

export async function GET(request: Request) {
  const requestId = createRequestId();
  try {
    const user = await requireAuthenticatedUser(request);
    const url = new URL(request.url);
    const workspaceId = url.searchParams.get('workspace_id') ?? '';
    const parsedWorkspace = UUIDSchema.safeParse(workspaceId);
    if (!parsedWorkspace.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'A valid workspace_id query parameter is required.',
        status: 400,
        retryable: false,
      });
    }

    const briefs = await getPersistenceService().listWorkspaceBriefs(user, parsedWorkspace.data);
    return withCors(request, NextResponse.json({ briefs }, { status: 200 }));
  } catch (error) {
    return errorResponse(request, requestId, error);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const user = await requireAuthenticatedUser(request);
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

    const parsed = SaveBriefRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'Invalid brief save payload.',
        status: 400,
        retryable: false,
      });
    }

    const idempotencyKey = request.headers.get('idempotency-key') ?? undefined;
    const saved = await getPersistenceService().saveWorkspaceBrief(
      user,
      parsed.data,
      idempotencyKey
    );
    return withCors(request, NextResponse.json({ brief: saved }, { status: 201 }));
  } catch (error) {
    return errorResponse(request, requestId, error);
  }
}
