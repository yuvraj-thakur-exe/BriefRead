import { NextResponse } from 'next/server';
import { z } from 'zod';
import { BriefReadyError } from '@/lib/ai/types';
import { buildErrorResponse, createRequestId } from '@/lib/ai/extract-service';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { corsPreflightResponse, withCors } from '@/lib/http/cors';
import { getPersistenceService } from '@/services/persistence.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CreateWorkspaceBodySchema = z.object({
  name: z.string().trim().min(1).max(120),
});

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

function errorResponse(request: Request, requestId: string, error: unknown) {
  if (error instanceof BriefReadyError) {
    return withCors(
      request,
      NextResponse.json(buildErrorResponse(error, requestId), { status: error.status })
    );
  }
  return withCors(
    request,
    NextResponse.json(
      buildErrorResponse(
        new BriefReadyError({
          code: 'INTERNAL_ERROR',
          message: 'Workspace operation failed unexpectedly.',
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
    const result = await getPersistenceService().bootstrapUserWorkspaces(user);
    return withCors(request, NextResponse.json(result, { status: 200 }));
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

    const parsed = CreateWorkspaceBodySchema.safeParse(body);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'Workspace name must be between 1 and 120 characters.',
        status: 400,
        retryable: false,
      });
    }

    const workspace = await getPersistenceService().createTeamWorkspace(user, parsed.data.name);
    return withCors(request, NextResponse.json({ workspace }, { status: 201 }));
  } catch (error) {
    return errorResponse(request, requestId, error);
  }
}
