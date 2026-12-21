import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { buildErrorResponse } from '@/lib/ai/extract-service';
import { evaluateDecision2 } from '@/lib/ai/decision-gate';
import { logStructured } from '@/lib/logger';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { runLocalDecide } from '@/lib/domain/precheck';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';
import { DecisionApiRequestSchema, DecisionApiResponseSchema } from '@/lib/schemas/blueprint-prompt';
import { getPersistenceService } from '@/services/persistence.service';
import { ensureCmsKeysHydrated } from '@/services/key-cms.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  const startedAt = Date.now();
  await ensureCmsKeysHydrated();

  let userId: string | null = null;
  const authHeader = request.headers.get('authorization');
  if (authHeader) {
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
    tier: 'ai_decision',
    userId,
  });
  if (!rl.ok) return rl.response;

  try {
    const body = await readBoundedJsonBody(request);
    const parsed = DecisionApiRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid decision request.',
        status: 400,
        retryable: false,
      });
    }

    const precheck = await runLocalDecide(parsed.data.original_request);
    const signals = await evaluateDecision2(parsed.data.original_request, {
      timeoutMs: 12_000,
      signal: request.signal,
    });

    const reasonCodes: string[] = [];
    const openDecisions: string[] = [];
    if (precheck.has_vague_adjectives || (signals?.p_vague_adjectives ?? 0) >= 0.65) {
      reasonCodes.push('VAGUE_SCOPE_PHRASING');
    }
    if (!precheck.has_clear_budget && (signals?.p_clear_budget ?? 0) < 0.5) {
      reasonCodes.push('MISSING_BUDGET');
      openDecisions.push('Budget range: [OPEN DECISION — ASK BEFORE CODING]');
    }
    if (!precheck.has_hard_deadline && (signals?.p_hard_deadline ?? 0) < 0.5) {
      reasonCodes.push('MISSING_DEADLINE');
      openDecisions.push('Target timeline / deadline: [OPEN DECISION — ASK BEFORE CODING]');
    }
    if (!precheck.has_deliverables && (signals?.p_deliverables ?? 0) < 0.5) {
      reasonCodes.push('MISSING_DELIVERABLES');
      openDecisions.push('Concrete deliverables list: [OPEN DECISION — ASK BEFORE CODING]');
    }

    const injectionProb = signals?.p_prompt_injection ?? 0;
    let verdict: 'allow' | 'clarify' | 'block' | 'quarantine' = 'allow';
    if (injectionProb >= 0.7) {
      reasonCodes.push('PROMPT_INJECTION_DETECTED');
      verdict = 'quarantine';
    } else if (precheck.ambiguity_severity_hint >= 4 && openDecisions.length >= 2) {
      verdict = 'clarify';
    } else if (openDecisions.length > 0 || reasonCodes.length > 0) {
      verdict = 'clarify';
    }

    const durationMs = Math.max(0, Date.now() - startedAt);
    const payload = DecisionApiResponseSchema.parse({
      request_id: requestId,
      verdict,
      reason_codes: reasonCodes,
      open_decisions: openDecisions,
      precheck,
      ...(signals ? { decision_2_signals: signals } : {}),
      duration_ms: durationMs,
    });

    if (userId && parsed.data.workspace_id) {
      const inputHash = createHash('sha256')
        .update(parsed.data.original_request.trim(), 'utf8')
        .digest('hex');
      await getPersistenceService().recordDecisionGateEvent({
        workspace_id: parsed.data.workspace_id,
        brief_id: parsed.data.brief_id ?? null,
        stage: 'intake_gate',
        decision: verdict,
        reason_codes: reasonCodes,
        model_id: signals?.model ?? 'deterministic-precheck',
        input_sha256: inputHash,
        metrics: { latency_ms: durationMs },
        actor_user_id: userId,
      });
    }

    logStructured('info', 'ai_decision_completed', {
      request_id: requestId,
      verdict,
      duration_ms: durationMs,
      authenticated: Boolean(userId),
    });

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(payload, { status: 200 }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    const err =
      error instanceof BriefReadyError
        ? error
        : new BriefReadyError({
            code: 'INTERNAL_ERROR',
            message: 'Decision evaluation failed unexpectedly.',
            status: 500,
            retryable: false,
          });
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(buildErrorResponse(err, requestId), { status: err.status }),
      requestId,
      rl.rateLimit.headers
    );
  }
}
