import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';
import { RotateCmsPoolSchema } from '@/lib/schemas/key-cms';
import {
  authorizeCmsRequest,
  handlePoolRotationAction,
} from '@/services/key-cms.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PRIVATE_CMS_HEADERS = {
  'Cache-Control': 'no-store, private',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
};

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'ai_decision' });
    if (!rl.ok) return rl.response;

    const auth = await authorizeCmsRequest(request);
    const rawBody = await readBoundedJsonBody(request, 32 * 1024);
    const parsed = RotateCmsPoolSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'Invalid pool rotation action payload.',
        status: 400,
        retryable: false,
      });
    }

    const pool = await handlePoolRotationAction(parsed.data, auth.actor);
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ pool, request_id: requestId }),
      requestId,
      { ...PRIVATE_CMS_HEADERS, ...rl.rateLimit.headers }
    );
  } catch (err) {
    if (err instanceof BriefReadyError) {
      return applyStandardSecurityAndTraceHeaders(
        request,
        NextResponse.json(
          { error: { code: err.code, message: err.message, retryable: err.retryable, request_id: requestId } },
          { status: err.status }
        ),
        requestId,
        PRIVATE_CMS_HEADERS
      );
    }
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        { error: { code: 'INTERNAL_ERROR', message: 'Rotation action failed.', retryable: false, request_id: requestId } },
        { status: 500 }
      ),
      requestId,
      PRIVATE_CMS_HEADERS
    );
  }
}
