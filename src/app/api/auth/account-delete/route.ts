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
import { AccountDeleteRequestSchema } from '@/lib/schemas/persistence';
import { getPersistenceService } from '@/services/persistence.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const user = await requireAuthenticatedUser(request, { allowDeleting: true });
    const rl = await guardRateLimit({ request, requestId, tier: 'write', userId: user.id });
    if (!rl.ok) return rl.response;

    let input: { force_delete_workspace_ids: string[] } = { force_delete_workspace_ids: [] };
    const rawText = await request.text();
    if (Buffer.byteLength(rawText, 'utf8') > 32 * 1024) {
      throw new BriefReadyError({
        code: 'REQUEST_TOO_LARGE',
        message: 'Account delete payload exceeds 32 KB limit.',
        status: 413,
        retryable: false,
      });
    }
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
      'Account deletion failed unexpectedly.'
    );
  }
}
