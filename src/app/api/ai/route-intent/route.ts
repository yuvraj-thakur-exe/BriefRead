import { NextResponse } from 'next/server';
import { z } from 'zod';
import { BriefReadyError } from '@/lib/ai/types';
import { classifyExecutionRoute } from '@/lib/ai/adaptive-router';
import { evaluateDecision2 } from '@/lib/ai/decision-gate';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';
import { ensureCmsKeysHydrated } from '@/services/key-cms.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RouteIntentRequestSchema = z.object({
  text: z.string().max(20_000).default(''),
  has_attachments: z.boolean().optional(),
  has_active_brief: z.boolean().optional(),
  task_hint: z.enum(['auto', 'extract', 'chat', 'triage', 'blueprint']).optional(),
  execute_decision_if_selected: z.boolean().optional(),
});

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'read' });
    if (!rl.ok) return rl.response;

    const raw = await readBoundedJsonBody(request, 64 * 1024);
    const parsed = RouteIntentRequestSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid route-intent payload.',
        status: 400,
        retryable: false,
      });
    }

    const decision = classifyExecutionRoute({
      text: parsed.data.text,
      has_attachments: parsed.data.has_attachments,
      has_active_brief: parsed.data.has_active_brief,
      task_hint: parsed.data.task_hint,
      multimodal_decision_enabled: process.env.DECISION_ALLOW_MULTIMODAL === 'true',
    });

    let decisionSignals = null;
    if (
      parsed.data.execute_decision_if_selected &&
      decision.route === 'decision_only' &&
      parsed.data.text.trim().length >= 3
    ) {
      await ensureCmsKeysHydrated();
      decisionSignals = await evaluateDecision2(parsed.data.text, {
        timeoutMs: 10_000,
        signal: request.signal,
      });
    }

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        {
          request_id: requestId,
          ...decision,
          ...(decisionSignals ? { decision_2_signals: decisionSignals } : {}),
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
      'Adaptive routing evaluation failed.'
    );
  }
}
