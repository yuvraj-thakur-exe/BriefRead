import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  resolveRequestId,
} from '@/lib/http/guard';
import { UUIDSchema } from '@/lib/schemas/persistence';
import { getPersistenceService } from '@/services/persistence.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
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
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ events }, { status: 200 }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    return buildApiErrorResponse(
      request,
      requestId,
      error,
      'Failed to load decision gate events.'
    );
  }
}
