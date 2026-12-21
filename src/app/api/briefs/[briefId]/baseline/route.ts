import { NextResponse } from 'next/server';
import { z } from 'zod';
import { BriefReadyError } from '@/lib/ai/types';
import { buildErrorResponse, createRequestId } from '@/lib/ai/extract-service';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { corsPreflightResponse, withCors } from '@/lib/http/cors';
import { LockBaselineRequestSchema, UUIDSchema } from '@/lib/schemas/persistence';
import { getPersistenceService } from '@/services/persistence.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UnlockBaselineBodySchema = z.object({
  workspace_id: UUIDSchema,
  reason: z.string().trim().min(1).max(500),
});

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
          message: 'Baseline operation failed unexpectedly.',
          status: 500,
          retryable: false,
        }),
        requestId
      ),
      { status: 500 }
    )
  );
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

    const parsed = LockBaselineRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'Invalid baseline lock payload.',
        status: 400,
        retryable: false,
      });
    }

    const result = await getPersistenceService().lockWorkspaceBriefBaseline(
      user,
      briefId,
      parsed.data
    );
    return withCors(request, NextResponse.json(result, { status: 201 }));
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

    const url = new URL(request.url);
    let candidate: unknown = {
      workspace_id: url.searchParams.get('workspace_id') ?? undefined,
      reason: url.searchParams.get('reason') ?? undefined,
    };

    if (
      !(candidate as { workspace_id?: string }).workspace_id ||
      !(candidate as { reason?: string }).reason
    ) {
      const rawText = await request.text();
      if (rawText.trim().length > 0) {
        try {
          candidate = JSON.parse(rawText);
        } catch {
          throw new BriefReadyError({
            code: 'INVALID_REQUEST',
            message: 'Request body must be valid JSON.',
            status: 400,
            retryable: false,
          });
        }
      }
    }

    const parsed = UnlockBaselineBodySchema.safeParse(candidate);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'Provide a valid workspace_id and reason to unlock the baseline.',
        status: 400,
        retryable: false,
      });
    }

    const brief = await getPersistenceService().unlockWorkspaceBriefBaseline(
      user,
      parsed.data.workspace_id,
      briefId,
      parsed.data.reason
    );
    return withCors(request, NextResponse.json({ brief }, { status: 200 }));
  } catch (error) {
    return errorResponse(request, requestId, error);
  }
}
