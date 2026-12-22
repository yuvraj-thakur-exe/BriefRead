import { NextResponse } from 'next/server';
import { generateBlueprintPromptPack } from '@/lib/ai/blueprint-service';
import { buildErrorResponse } from '@/lib/ai/extract-service';
import { BriefReadyError } from '@/lib/ai/types';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';
import { logStructured } from '@/lib/logger';
import { GenerateBlueprintRequestSchema } from '@/lib/schemas/blueprint-prompt';
import { ensureCmsKeysHydrated } from '@/services/key-cms.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  await ensureCmsKeysHydrated();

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
    const parsed = GenerateBlueprintRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid blueprint generation request.',
        status: 400,
        retryable: false,
      });
    }

    const pack = await generateBlueprintPromptPack({
      requestId,
      brief: parsed.data.brief,
      lockedBaseline: parsed.data.locked_baseline ?? null,
      preset: parsed.data.preset,
      gateMode: parsed.data.gate_mode,
      stack: parsed.data.stack,
      projectTitle: parsed.data.project_title,
      preferAi: parsed.data.prefer_ai,
      preferredProvider: parsed.data.preferred_provider,
      allowCloudFallback: parsed.data.allow_cloud_fallback,
      signal: request.signal,
    });

    logStructured('info', 'blueprint_prompt_generated', {
      request_id: requestId,
      generation_mode: pack.generation_mode,
      gate_verdict: pack.gate_verdict,
      confirmed_count: pack.verified_requirement_count,
      open_decision_count: pack.open_decision_count,
      duration_ms: pack.provider_metadata.duration_ms,
    });

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(pack, { status: 200 }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    if (error instanceof BriefReadyError) {
      return applyStandardSecurityAndTraceHeaders(
        request,
        NextResponse.json(
          {
            ...buildErrorResponse(error, requestId),
            ...(error.details ? { details: error.details } : {}),
          },
          { status: error.status }
        ),
        requestId,
        rl.rateLimit.headers
      );
    }

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        buildErrorResponse(
          new BriefReadyError({
            code: 'INTERNAL_ERROR',
            message: 'Blueprint prompt generation failed unexpectedly.',
            status: 500,
            retryable: false,
          }),
          requestId
        ),
        { status: 500 }
      ),
      requestId,
      rl.rateLimit.headers
    );
  }
}
