import { NextResponse } from 'next/server';
import { z } from 'zod';
import { BriefReadyError } from '@/lib/ai/types';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';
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

export async function POST(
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
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(result, { status: 201 }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    return buildApiErrorResponse(
      request,
      requestId,
      error,
      'Baseline operation failed unexpectedly.'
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
    const url = new URL(request.url);
    let candidate: unknown = {
      workspace_id: url.searchParams.get('workspace_id') ?? undefined,
      reason: url.searchParams.get('reason') ?? undefined,
    };

    if (
      !(candidate as { workspace_id?: string }).workspace_id ||
      !(candidate as { reason?: string }).reason
    ) {
      candidate = await readBoundedJsonBody(request, 64 * 1024);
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
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ brief }, { status: 200 }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    return buildApiErrorResponse(
      request,
      requestId,
      error,
      'Baseline operation failed unexpectedly.'
    );
  }
}
