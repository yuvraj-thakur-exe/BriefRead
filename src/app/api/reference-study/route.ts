import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  REA_SKILL_PRESETS,
  type ReaTargetKind,
} from '@/lib/domain/rea-skills';
import {
  buildReferenceStudyReport,
  extractFirstHttpUrl,
  fetchSafePublicWebsite,
} from '@/lib/domain/reference-study';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
  tryResolveAuthenticatedUser,
} from '@/lib/http/guard';
import { BriefReadyError } from '@/lib/ai/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ReferenceStudyRequestSchema = z.object({
  url: z.string().trim().max(500).optional(),
  query: z.string().trim().min(2, 'Enter a website URL or project goal to study.').max(1500),
  target_kind: z
    .enum(['auto', 'website', 'software_js', 'desktop_native', 'mobile_app', 'api_service', 'game_interactive'])
    .optional(),
});

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function GET(request: Request) {
  const requestId = resolveRequestId(request);
  const rl = await guardRateLimit({ request, requestId, tier: 'read' });
  if (!rl.ok) return rl.response;

  return applyStandardSecurityAndTraceHeaders(
    request,
    NextResponse.json(
      {
        skills: Object.values(REA_SKILL_PRESETS),
        supported_targets: Object.keys(REA_SKILL_PRESETS),
      },
      { status: 200 }
    ),
    requestId,
    rl.rateLimit.headers
  );
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  let userId: string | null = null;
  try {
    const user = await tryResolveAuthenticatedUser(request);
    userId = user?.id ?? null;
  } catch (error) {
    return buildApiErrorResponse(request, requestId, error, 'Authentication failed.');
  }

  const rl = await guardRateLimit({ request, requestId, tier: 'read', userId });
  if (!rl.ok) return rl.response;

  let body: unknown;
  try {
    body = await readBoundedJsonBody(request, 64 * 1024);
  } catch (error) {
    return buildApiErrorResponse(
      request,
      requestId,
      error,
      'Request body must be valid JSON.',
      rl.rateLimit.headers
    );
  }

  const parsed = ReferenceStudyRequestSchema.safeParse(body);
  if (!parsed.success) {
    return buildApiErrorResponse(
      request,
      requestId,
      new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid reference study request.',
        status: 400,
        retryable: false,
      }),
      'Invalid reference study request.',
      rl.rateLimit.headers
    );
  }

  try {
    const rawUrl = parsed.data.url || extractFirstHttpUrl(parsed.data.query);
    let observation = null;
    if (rawUrl) {
      observation = await fetchSafePublicWebsite(rawUrl);
    }

    const report = buildReferenceStudyReport({
      query: parsed.data.query,
      url: rawUrl,
      targetKind: parsed.data.target_kind as ReaTargetKind | 'auto' | undefined,
      observation,
    });

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        {
          request_id: requestId,
          ...report,
        },
        { status: 200 }
      ),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    return buildApiErrorResponse(
      request,
      requestId,
      error,
      'Reference study could not complete.',
      rl.rateLimit.headers
    );
  }
}
