import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  PRIVATE_CMS_HEADERS,
  decodeSafePathParam,
  handleCmsError,
} from '@/lib/http/cms-response';
import {
  applyStandardSecurityAndTraceHeaders,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';
import { PatchCmsKeySchema } from '@/lib/schemas/key-cms';
import {
  authorizeCmsRequest,
  deleteCmsKey,
  patchCmsKey,
} from '@/services/key-cms.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ keyId: string }> }
) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'ai_decision' });
    if (!rl.ok) return rl.response;

    const auth = await authorizeCmsRequest(request);
    const { keyId } = await context.params;
    const rawBody = await readBoundedJsonBody(request, 32 * 1024);
    const parsed = PatchCmsKeySchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'Invalid key update payload.',
        status: 400,
        retryable: false,
      });
    }

    const pool = await patchCmsKey(decodeSafePathParam(keyId, 'keyId'), parsed.data, auth.actor);
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ pool, request_id: requestId }),
      requestId,
      { ...PRIVATE_CMS_HEADERS, ...rl.rateLimit.headers }
    );
  } catch (err) {
    return handleCmsError(request, requestId, err, 'Private CMS update failed.');
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ keyId: string }> }
) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'ai_decision' });
    if (!rl.ok) return rl.response;

    const auth = await authorizeCmsRequest(request);
    const { keyId } = await context.params;
    const pool = await deleteCmsKey(decodeSafePathParam(keyId, 'keyId'), auth.actor);
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ pool, request_id: requestId }),
      requestId,
      { ...PRIVATE_CMS_HEADERS, ...rl.rateLimit.headers }
    );
  } catch (err) {
    return handleCmsError(request, requestId, err, 'Private CMS delete failed.');
  }
}
