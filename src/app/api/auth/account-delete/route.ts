import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { buildErrorResponse, createRequestId } from '@/lib/ai/extract-service';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { corsPreflightResponse, withCors } from '@/lib/http/cors';
import { AccountDeleteRequestSchema } from '@/lib/schemas/persistence';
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
          message: 'Account deletion failed unexpectedly.',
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
    const user = await requireAuthenticatedUser(request, { allowDeleting: true });

    let input: { force_delete_workspace_ids: string[] } = { force_delete_workspace_ids: [] };
    const rawText = await request.text();
    if (rawText.trim().length > 0) {
      let body: unknown;
      try {
        body = JSON.parse(rawText);
      } catch {
        throw new BriefReadyError({
          code: 'INVALID_REQUEST',
          message: 'Request body must be valid JSON.',
          status: 400,
          retryable: false,
        });
      }
      const parsed = AccountDeleteRequestSchema.safeParse(body);
      if (!parsed.success) {
        throw new BriefReadyError({
          code: 'INVALID_REQUEST',
          message: parsed.error.issues[0]?.message ?? 'Invalid account delete payload.',
          status: 400,
          retryable: false,
        });
      }
      input = parsed.data;
    }

    const result = await getPersistenceService().deleteAccountCascade(user, input);
    return withCors(request, NextResponse.json(result, { status: 200 }));
  } catch (error) {
    return errorResponse(request, requestId, error);
  }
}
