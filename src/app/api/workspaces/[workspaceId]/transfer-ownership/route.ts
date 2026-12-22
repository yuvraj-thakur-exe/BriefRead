import { NextResponse } from 'next/server';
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
import { TransferOwnershipRequestSchema, UUIDSchema } from '@/lib/schemas/persistence';
import { getPersistenceService } from '@/services/persistence.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ workspaceId: string }> }
) {
  const requestId = resolveRequestId(request);
  try {
    const user = await requireAuthenticatedUser(request);
    const rl = await guardRateLimit({ request, requestId, tier: 'write', userId: user.id });
    if (!rl.ok) return rl.response;

    const { workspaceId } = await context.params;
    const parsedWs = UUIDSchema.safeParse(workspaceId);
    if (!parsedWs.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'Invalid workspaceId.',
        status: 400,
        retryable: false,
      });
    }

    const body = await readBoundedJsonBody(request, 64 * 1024);
    const parsed = TransferOwnershipRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'A valid new_owner_user_id UUID is required.',
        status: 400,
        retryable: false,
      });
    }

    const result = await getPersistenceService().transferWorkspaceOwnership(
      user,
      parsedWs.data,
      parsed.data.new_owner_user_id
    );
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
      'Ownership transfer failed unexpectedly.'
    );
  }
}
