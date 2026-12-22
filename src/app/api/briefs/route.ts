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
import {
  computeRequestPayloadHash,
  lookupIdempotencyRecord,
  storeIdempotencyRecord,
} from '@/services/idempotency.service';
import { getPersistenceService } from '@/services/persistence.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function GET(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const user = await requireAuthenticatedUser(request);
    const rl = await guardRateLimit({ request, requestId, tier: 'read', userId: user.id });
    if (!rl.ok) return rl.response;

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
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ briefs }, { status: 200 }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    return buildApiErrorResponse(
      request,
      requestId,
      error,
      'Brief persistence operation failed unexpectedly.'
    );
  }
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const user = await requireAuthenticatedUser(request);
    const rl = await guardRateLimit({ request, requestId, tier: 'write', userId: user.id });
    if (!rl.ok) return rl.response;

    const body = await readBoundedJsonBody(request, 1024 * 1024);
    const parsed = SaveBriefRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid brief save payload.',
        status: 400,
        retryable: false,
      });
    }

    const idempotencyKey = resolveIdempotencyKey(request);
    const idempotencyScope = `briefs.save:${user.id}`;
    const requestHash = idempotencyKey ? computeRequestPayloadHash(parsed.data) : '';
    if (idempotencyKey) {
      const replayed = await lookupIdempotencyRecord(idempotencyScope, idempotencyKey, requestHash);
      if (replayed) {
        return applyStandardSecurityAndTraceHeaders(
          request,
          NextResponse.json(replayed.body, { status: replayed.statusCode }),
          requestId,
          { ...rl.rateLimit.headers, 'X-Idempotency-Replayed': 'true' }
        );
      }
    }

    const saved = await getPersistenceService().saveWorkspaceBrief(
      user,
      parsed.data,
      idempotencyKey
    );
    const responseBody = { brief: saved };
    if (idempotencyKey) {
      await storeIdempotencyRecord({
        scope: idempotencyScope,
        idempotencyKey,
        requestSha256: requestHash,
        statusCode: 201,
        responseBody,
      });
    }
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(responseBody, { status: 201 }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    return buildApiErrorResponse(
      request,
      requestId,
      error,
      'Brief persistence operation failed unexpectedly.'
    );
  }
}
