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
import { getPersistenceService } from '@/services/persistence.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CreateWorkspaceBodySchema = z.object({
  name: z.string().trim().min(1).max(120),
});

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function GET(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const user = await requireAuthenticatedUser(request);
    const rl = await guardRateLimit({ request, requestId, tier: 'read', userId: user.id });
    if (!rl.ok) return rl.response;

    const result = await getPersistenceService().bootstrapUserWorkspaces(user);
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
      'Workspace operation failed unexpectedly.'
    );
  }
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const user = await requireAuthenticatedUser(request);
    const rl = await guardRateLimit({ request, requestId, tier: 'write', userId: user.id });
    if (!rl.ok) return rl.response;

    const body = await readBoundedJsonBody(request, 64 * 1024);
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
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ workspace }, { status: 201 }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    return buildApiErrorResponse(
      request,
      requestId,
      error,
      'Workspace operation failed unexpectedly.'
    );
  }
}
