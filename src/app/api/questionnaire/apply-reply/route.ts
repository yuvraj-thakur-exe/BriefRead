import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { proposeResolutionsFromClientReply } from '@/lib/domain/questionnaire';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';
import { ApplyReplyRequestSchema } from '@/lib/schemas/plan-and-questionnaire';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'write' });
    if (!rl.ok) return rl.response;

    const raw = await readBoundedJsonBody(request, 256 * 1024);
    const parsed = ApplyReplyRequestSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid client reply payload.',
        status: 400,
        retryable: false,
      });
    }

    const result = proposeResolutionsFromClientReply(
      parsed.data.brief,
      parsed.data.client_reply_text
    );

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ request_id: requestId, ...result }, { status: 200 }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    return buildApiErrorResponse(
      request,
      requestId,
      error,
      'Failed to match client reply against open brief decisions.'
    );
  }
}
