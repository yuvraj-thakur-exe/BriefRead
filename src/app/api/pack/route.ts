import { NextResponse } from 'next/server';
import { buildErrorResponse } from '@/lib/ai/extract-service';
import { BriefReadyError } from '@/lib/ai/types';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import {
  buildTailoredProjectPack,
  PackRequestSchema,
} from '@/lib/domain/project-packager';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  const requestId = resolveRequestId(request);

  let userId: string | null = null;
  if (request.headers.get('authorization')) {
    try {
      const authed = await requireAuthenticatedUser(request);
      userId = authed.id;
    } catch (error) {
      if (error instanceof BriefReadyError) {
        return applyStandardSecurityAndTraceHeaders(
          request,
          NextResponse.json(buildErrorResponse(error, requestId), { status: error.status }),
          requestId
        );
      }
    }
  }

  const rl = await guardRateLimit({
    request,
    requestId,
    tier: 'ai_prompt_gen',
    userId,
  });
  if (!rl.ok) return rl.response;

  try {
    const body = await readBoundedJsonBody(request);
    const parsed = PackRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid project pack request.',
        status: 400,
        retryable: false,
      });
    }

    const pack = buildTailoredProjectPack(parsed.data.brief, {
      projectTitle: parsed.data.project_title,
      includeSource: parsed.data.include_source,
    });
    const latencyMs = Math.max(1, Date.now() - startedAt);
    const res = applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ pack, latency_ms: latencyMs }, { status: 200 }),
      requestId
    );
    res.headers.set('X-Response-Time-Ms', String(latencyMs));
    return res;
  } catch (error) {
    const brError =
      error instanceof BriefReadyError
        ? error
        : new BriefReadyError({
            code: 'INTERNAL_ERROR',
            message: 'Unable to compile tailored project pack.',
            status: 500,
            retryable: true,
          });
    const res = applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(buildErrorResponse(brError, requestId), { status: brError.status }),
      requestId
    );
    res.headers.set('X-Response-Time-Ms', String(Math.max(1, Date.now() - startedAt)));
    return res;
  }
}
