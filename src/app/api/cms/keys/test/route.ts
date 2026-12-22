import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { corsPreflightResponse } from '@/lib/http/cors';
import { PRIVATE_CMS_HEADERS, handleCmsError } from '@/lib/http/cms-response';
import {
  applyStandardSecurityAndTraceHeaders,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';
import { TestCmsKeySchema } from '@/lib/schemas/key-cms';
import {
  authorizeCmsRequest,
  probeCmsApiKey,
  probeCmsPool,
} from '@/services/key-cms.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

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
    const parsed = TestCmsKeySchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'Invalid test key request.',
        status: 400,
        retryable: false,
      });
    }

    if ('testPool' in parsed.data) {
      const poolProbe = await probeCmsPool(parsed.data.testPool, auth.actor);
      return applyStandardSecurityAndTraceHeaders(
        request,
        NextResponse.json({ ...poolProbe, request_id: requestId }),
        requestId,
        { ...PRIVATE_CMS_HEADERS, ...rl.rateLimit.headers }
      );
    }

    const result = await probeCmsApiKey(parsed.data, auth.actor);
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ ...result, request_id: requestId }),
      requestId,
      { ...PRIVATE_CMS_HEADERS, ...rl.rateLimit.headers }
    );
  } catch (err) {
    return handleCmsError(request, requestId, err, 'Key probe failed.');
  }
}
