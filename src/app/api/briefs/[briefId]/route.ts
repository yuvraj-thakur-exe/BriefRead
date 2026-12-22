import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  readBoundedJsonBody,
  resolveIdempotencyKey,
  resolveRequestId,
} from '@/lib/http/guard';
import { SaveBriefRequestSchema, UUIDSchema } from '@/lib/schemas/persistence';
import { getPersistenceService } from '@/services/persistence.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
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
  const requestId = resolveRequestId(request);
  try {
    const user = await requireAuthenticatedUser(request);
    const rl = await guardRateLimit({ request, requestId, tier: 'read', userId: user.id });
    if (!rl.ok) return rl.response;

    const { briefId } = await context.params;
    const workspaceId = parseWorkspaceQuery(request);
    const { brief, snapshot } = await getPersistenceService().getWorkspaceBriefWithSnapshot(
      user,
      workspaceId,
      briefId
    );
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ brief, snapshot }, { status: 200 }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    return buildApiErrorResponse(
      request,
      requestId,
      error,
      'Brief operation failed unexpectedly.'
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ briefId: string }> }
) {
  const requestId = resolveRequestId(request);
  try {
    const user = await requireAuthenticatedUser(request);
    const rl = await guardRateLimit({ request, requestId, tier: 'write', userId: user.id });
    if (!rl.ok) return rl.response;

    const { briefId } = await context.params;
    const body = await readBoundedJsonBody(request, 1024 * 1024);

    const parsed = SaveBriefRequestSchema.safeParse({
      ...(typeof body === 'object' && body !== null ? body : {}),
      brief_id: briefId,
    });
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid brief update payload.',
        status: 400,
        retryable: false,
      });
    }

    const idempotencyKey = resolveIdempotencyKey(request);
    const updated = await getPersistenceService().saveWorkspaceBrief(
      user,
      parsed.data,
      idempotencyKey,
      { requireExisting: true }
    );
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ brief: updated }, { status: 200 }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    return buildApiErrorResponse(
      request,
      requestId,
      error,
      'Brief operation failed unexpectedly.'
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ briefId: string }> }
) {
  const requestId = resolveRequestId(request);
  try {
    const user = await requireAuthenticatedUser(request);
    const rl = await guardRateLimit({ request, requestId, tier: 'write', userId: user.id });
    if (!rl.ok) return rl.response;

    const { briefId } = await context.params;
    const workspaceId = parseWorkspaceQuery(request);
    const result = await getPersistenceService().deleteWorkspaceBrief(user, workspaceId, briefId);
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
      'Brief operation failed unexpectedly.'
    );
  }
}
