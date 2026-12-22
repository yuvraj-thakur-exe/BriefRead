import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { evaluateDecision2, resolveDecisionThresholds } from '@/lib/ai/decision-gate';
import { logStructured } from '@/lib/logger';
import { requireWorkspaceRole } from '@/lib/auth/request-auth';
import { runLocalDecide } from '@/lib/domain/precheck';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
  tryResolveAuthenticatedUser,
} from '@/lib/http/guard';
import { DecisionApiRequestSchema, DecisionApiResponseSchema } from '@/lib/schemas/blueprint-prompt';
import { recordDecisionEvaluation } from '@/services/decision-evaluation.service';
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

  let authedUser = null;
  try {
    authedUser = await tryResolveAuthenticatedUser(request);
  } catch (error) {
    return buildApiErrorResponse(request, requestId, error, 'Authentication failed.');
  }

  const rl = await guardRateLimit({
    request,
    requestId,
    tier: 'ai_decision',
    userId: authedUser?.id ?? null,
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

    // Security / IDOR guard: verify workspace membership BEFORE writing telemetry to any workspace_id
    if (parsed.data.workspace_id) {
      if (!authedUser) {
        throw new BriefReadyError({
          code: 'UNAUTHORIZED',
          message: 'Sign in required to attach decision telemetry to a workspace.',
          status: 401,
          retryable: false,
        });
      }
      await requireWorkspaceRole(authedUser, parsed.data.workspace_id, [
        'owner',
        'admin',
        'editor',
        'viewer',
      ]);
    }

    // Official Decisions API best practice: deterministic checks FIRST, model evaluation second.
    const precheck = await runLocalDecide(parsed.data.original_request);
    const signals = await evaluateDecision2(parsed.data.original_request, {
      timeoutMs: 12_000,
      signal: request.signal,
    });
    const thresholds = resolveDecisionThresholds(signals?.model);

    const reasonCodes: string[] = [];
    const openDecisions: string[] = [];

    if (signals?.prompt_feedback?.blocked) {
      reasonCodes.push('SAFETY_FILTER_BLOCKED');
    }

    if (precheck.has_vague_adjectives || (signals?.p_vague_adjectives ?? 0) >= thresholds.vague_phrasing) {
      reasonCodes.push('VAGUE_SCOPE_PHRASING');
    }
    if (!precheck.has_clear_budget && (signals?.p_clear_budget ?? 0) < thresholds.present_field) {
      reasonCodes.push('MISSING_BUDGET');
      openDecisions.push('Budget range: [OPEN DECISION — ASK BEFORE CODING]');
    }
    if (!precheck.has_hard_deadline && (signals?.p_hard_deadline ?? 0) < thresholds.present_field) {
      reasonCodes.push('MISSING_DEADLINE');
      openDecisions.push('Target timeline / deadline: [OPEN DECISION — ASK BEFORE CODING]');
    }
    if (!precheck.has_deliverables && (signals?.p_deliverables ?? 0) < thresholds.present_field) {
      reasonCodes.push('MISSING_DELIVERABLES');
      openDecisions.push('Concrete deliverables list: [OPEN DECISION — ASK BEFORE CODING]');
    }
    if (
      signals?.p_has_conflicting_statements !== undefined &&
      signals.p_has_conflicting_statements >= thresholds.present_field
    ) {
      reasonCodes.push('POTENTIAL_CONFLICT');
    }
    if (
      signals?.p_has_assets_or_content_plan !== undefined &&
      signals.p_has_assets_or_content_plan < thresholds.present_field
    ) {
      reasonCodes.push('MISSING_CONTENT_OWNERSHIP');
      openDecisions.push('Content & asset ownership: [OPEN DECISION — ASK BEFORE CODING]');
    }
    if (
      signals?.p_has_acceptance_or_revisions !== undefined &&
      signals.p_has_acceptance_or_revisions < thresholds.present_field
    ) {
      reasonCodes.push('MISSING_ACCEPTANCE_CRITERIA');
      openDecisions.push('Revision cap & acceptance criteria: [OPEN DECISION — ASK BEFORE CODING]');
    }
    if (
      signals?.in_scope_probability !== undefined &&
      signals.in_scope_probability < thresholds.in_scope_min
    ) {
      reasonCodes.push('OUT_OF_SCOPE_CATEGORY');
    }
    if (
      signals?.ambiguity_score?.is_bimodal ||
      signals?.quote_readiness_score?.is_bimodal ||
      signals?.scope_risk_score?.is_bimodal
    ) {
      reasonCodes.push('BIMODAL_RUBRIC_DISAGREEMENT');
    }

    const injectionProb = signals?.p_prompt_injection ?? 0;
    let verdict: 'allow' | 'clarify' | 'block' | 'quarantine' = 'allow';
    let recommendedAction: 'proceed' | 'clarify_first' | 'block_safety' | 'review_injection' =
      'proceed';

    if (signals?.prompt_feedback?.blocked) {
      verdict = 'block';
      recommendedAction = 'block_safety';
    } else if (injectionProb >= thresholds.prompt_injection_block) {
      reasonCodes.push('PROMPT_INJECTION_DETECTED');
      verdict = 'quarantine';
      recommendedAction = 'review_injection';
    } else if (openDecisions.length > 0 || reasonCodes.length > 0) {
      verdict = 'clarify';
      recommendedAction = 'clarify_first';
    }

    const durationMs = Math.max(0, Date.now() - startedAt);
    const payload = DecisionApiResponseSchema.parse({
      request_id: requestId,
      verdict,
      reason_codes: reasonCodes,
      open_decisions: openDecisions,
      precheck,
      ...(signals ? { decision_2_signals: signals } : {}),
      recommended_action: recommendedAction,
      deterministic_first_applied: true,
      duration_ms: durationMs,
    });

    if (authedUser && parsed.data.workspace_id) {
      const inputHash = createHash('sha256')
        .update(parsed.data.original_request.trim(), 'utf8')
        .digest('hex');
      await Promise.all([
        getPersistenceService().recordDecisionGateEvent({
          workspace_id: parsed.data.workspace_id,
          brief_id: parsed.data.brief_id ?? null,
          stage: 'intake_gate',
          decision: verdict,
          reason_codes: reasonCodes,
          model_id: signals?.model ?? 'deterministic-precheck',
          input_sha256: inputHash,
          metrics: {
            latency_ms: durationMs,
            ...(signals?.usage?.total_input_tokens !== undefined
              ? { input_tokens: signals.usage.total_input_tokens }
              : {}),
            ...(signals?.usage?.total_output_tokens !== undefined
              ? { output_tokens: signals.usage.total_output_tokens }
              : {}),
          },
          actor_user_id: authedUser.id,
        }),
        recordDecisionEvaluation({
          workspace_id: parsed.data.workspace_id,
          brief_id: parsed.data.brief_id ?? null,
          actor_user_id: authedUser.id,
          stage: 'intake_gate',
          input_sha256: inputHash,
          verdict,
          reason_codes: reasonCodes,
          signals,
          latency_ms: durationMs,
        }),
      ]);
    }

    logStructured('info', 'ai_decision_completed', {
      request_id: requestId,
      verdict,
      recommended_action: recommendedAction,
      duration_ms: durationMs,
      authenticated: Boolean(authedUser),
    });

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(payload, { status: 200 }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    return buildApiErrorResponse(
      request,
      requestId,
      error,
      'Decision evaluation failed unexpectedly.',
      rl.rateLimit.headers
    );
  }
}
