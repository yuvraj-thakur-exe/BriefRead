import { randomUUID } from 'node:crypto';
import { getMongoDb, isMongoConfigured } from '@/lib/mongodb/client';
import { logStructured } from '@/lib/logger';
import { PROMPT_VERSION, type Decision2Signals } from '@/lib/schemas/brief';
import type { DecisionGateDecision, DecisionGateStage } from '@/lib/schemas/persistence';
import { getSupabaseAdminClient, isSupabaseServerConfigured } from '@/lib/supabase/server';

export interface RecordDecisionEvaluationInput {
  workspace_id: string | null;
  brief_id: string | null;
  actor_user_id: string | null;
  stage: DecisionGateStage;
  input_sha256: string;
  verdict: DecisionGateDecision;
  reason_codes: string[];
  signals: Decision2Signals | null;
  latency_ms: number;
}

/**
 * Best-effort durable audit writer for zero-raw-text Decisions API evaluations.
 * Writes strictly structured probabilities, rubric scores, thresholds, and SHA-256 hash —
 * NEVER stores or logs raw client request text.
 */
export async function recordDecisionEvaluation(
  input: RecordDecisionEvaluationInput
): Promise<void> {
  if (!/^[a-f0-9]{64}$/i.test(input.input_sha256)) return;

  const id = `deval_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const model = input.signals?.model ?? 'deterministic-precheck';
  const noulSignals = input.signals
    ? {
        p_clear_budget: input.signals.p_clear_budget,
        p_hard_deadline: input.signals.p_hard_deadline,
        p_target_audience: input.signals.p_target_audience,
        p_deliverables: input.signals.p_deliverables,
        p_vague_adjectives: input.signals.p_vague_adjectives,
        p_prompt_injection: input.signals.p_prompt_injection,
        ...(input.signals.in_scope_probability !== undefined
          ? { in_scope_probability: input.signals.in_scope_probability }
          : {}),
        ...(input.signals.p_has_conflicting_statements !== undefined
          ? { p_has_conflicting_statements: input.signals.p_has_conflicting_statements }
          : {}),
        ...(input.signals.p_has_assets_or_content_plan !== undefined
          ? { p_has_assets_or_content_plan: input.signals.p_has_assets_or_content_plan }
          : {}),
        ...(input.signals.p_has_acceptance_or_revisions !== undefined
          ? { p_has_acceptance_or_revisions: input.signals.p_has_acceptance_or_revisions }
          : {}),
      }
    : {};

  const choiceSignals = input.signals
    ? {
        project_type: input.signals.project_type,
        project_type_confidence: input.signals.project_type_confidence,
        ...(input.signals.project_type_probabilities
          ? { project_type_probabilities: input.signals.project_type_probabilities }
          : {}),
      }
    : {};

  const rubricScores = input.signals
    ? {
        ...(input.signals.ambiguity_score ? { ambiguity_score: input.signals.ambiguity_score } : {}),
        ...(input.signals.quote_readiness_score
          ? { quote_readiness_score: input.signals.quote_readiness_score }
          : {}),
        ...(input.signals.scope_risk_score ? { scope_risk_score: input.signals.scope_risk_score } : {}),
      }
    : {};

  const now = new Date();
  const payload = {
    id,
    workspace_id: input.workspace_id,
    brief_id: input.brief_id,
    actor_user_id: input.actor_user_id,
    stage: input.stage,
    model,
    prompt_version: PROMPT_VERSION,
    input_sha256: input.input_sha256.toLowerCase(),
    verdict: input.verdict,
    reason_codes: input.reason_codes,
    noul_signals: noulSignals,
    choice_signals: choiceSignals,
    rubric_scores: rubricScores,
    prompt_feedback: input.signals?.prompt_feedback ?? null,
    thresholds_applied: input.signals?.calibrated_thresholds ?? {},
    token_usage: input.signals?.usage ?? {},
    latency_ms: Math.max(0, Math.round(input.latency_ms)),
    created_at: now,
  };

  if (isMongoConfigured()) {
    try {
      const db = await getMongoDb();
      await db.collection('decision_evaluations').insertOne(payload);
    } catch {
      logStructured('warn', 'decision_evaluation_mongo_write_failed', { stage: input.stage });
    }
  } else if (isSupabaseServerConfigured() && input.workspace_id) {
    try {
      const supabase = getSupabaseAdminClient();
      await supabase.from('decision_evaluations').insert({
        ...payload,
        created_at: now.toISOString(),
      });
    } catch {
      logStructured('warn', 'decision_evaluation_supabase_write_failed', { stage: input.stage });
    }
  }
}
