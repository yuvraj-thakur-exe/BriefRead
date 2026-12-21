import { NextResponse } from 'next/server';
import { z } from 'zod';
import { BriefReadyError } from '@/lib/ai/types';
import { buildErrorResponse, createRequestId } from '@/lib/ai/extract-service';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { corsPreflightResponse, withCors } from '@/lib/http/cors';
import { getPersistenceService } from '@/services/persistence.service';
import { UUIDSchema } from '@/lib/schemas/persistence';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const BootstrapBodySchema = z
  .object({
    preferred_workspace_id: UUIDSchema.optional(),
  })
  .optional();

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
          message: 'Failed to initialize workspace session.',
          status: 500,
          retryable: false,
        }),
        requestId
      ),
      { status: 500 }
    )
  );
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const user = await requireAuthenticatedUser(request, { allowMissingProfile: true });

    let preferredWorkspaceId: string | undefined;
    const rawText = await request.text();
    if (rawText.trim().length > 0) {
      let json: unknown;
      try {
        json = JSON.parse(rawText);
      } catch {
        throw new BriefReadyError({
          code: 'INVALID_REQUEST',
          message: 'Request body must be valid JSON.',
          status: 400,
          retryable: false,
        });
      }
      const parsed = BootstrapBodySchema.safeParse(json);
      if (!parsed.success) {
        throw new BriefReadyError({
          code: 'INVALID_REQUEST',
          message: 'Invalid bootstrap options.',
          status: 400,
          retryable: false,
        });
      }
      preferredWorkspaceId = parsed.data?.preferred_workspace_id;
    }

    const result = await getPersistenceService().bootstrapUserWorkspaces(user, {
      preferredWorkspaceId,
    });
    return withCors(request, NextResponse.json(result, { status: 200 }));
  } catch (error) {
    return errorResponse(request, requestId, error);
  }
}
