import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';
import { AddCmsKeySchema } from '@/lib/schemas/key-cms';
import {
  addOrReplaceCmsKey,
  authorizeCmsRequest,
  getCmsDashboard,
} from '@/services/key-cms.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PRIVATE_CMS_HEADERS = {
  'Cache-Control': 'no-store, private',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
};

function handleCmsError(request: Request, requestId: string, err: unknown) {
  if (err instanceof BriefReadyError) {
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        {
          error: {
            code: err.code,
            message: err.message,
            retryable: err.retryable,
            request_id: requestId,
          },
        },
        { status: err.status }
      ),
      requestId,
      PRIVATE_CMS_HEADERS
    );
  }
  return applyStandardSecurityAndTraceHeaders(
    request,
    NextResponse.json(
      {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Private CMS operation failed.',
          retryable: false,
          request_id: requestId,
        },
      },
      { status: 500 }
    ),
    requestId,
    PRIVATE_CMS_HEADERS
  );
}

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function GET(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'ai_decision' });
    if (!rl.ok) return rl.response;

    const auth = await authorizeCmsRequest(request);
    const dashboard = await getCmsDashboard(auth);
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(dashboard),
      requestId,
      { ...PRIVATE_CMS_HEADERS, ...rl.rateLimit.headers }
    );
  } catch (err) {
    return handleCmsError(request, requestId, err);
  }
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'ai_decision' });
    if (!rl.ok) return rl.response;

    const auth = await authorizeCmsRequest(request);
    const rawBody = await readBoundedJsonBody(request, 32 * 1024);
    const parsed = AddCmsKeySchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'Invalid API key payload.',
        status: 400,
        retryable: false,
      });
    }

    const pool = await addOrReplaceCmsKey(parsed.data, auth.actor);
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ pool, request_id: requestId }, { status: 201 }),
      requestId,
      { ...PRIVATE_CMS_HEADERS, ...rl.rateLimit.headers }
    );
  } catch (err) {
    return handleCmsError(request, requestId, err);
  }
}
