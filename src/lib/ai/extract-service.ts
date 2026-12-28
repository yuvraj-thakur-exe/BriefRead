import crypto from 'node:crypto';
import {
  BriefResponseSchema,
  ExtractRequestSchema,
  MAX_REQUEST_CHARS,
  ModelExtractionOutputSchema,
  PROMPT_VERSION,
  SCHEMA_VERSION,
  type ApiErrorResponse,
  type BriefResponse,
} from '@/lib/schemas/brief';
import {
  buildDefaultScopeExclusions,
  buildDraftBoundaryClauses,
} from '@/lib/domain/scope-boundaries';
import { verifyExtractionOutput } from '@/lib/domain/quote-verifier';
import { BriefReadyError, type MediaAttachment } from '@/lib/ai/types';
import {
  EXTRACTION_JSON_SCHEMA,
  EXTRACTION_SYSTEM_PROMPT,
  buildExtractionUserPrompt,
  buildRepairUserPrompt,
  extractJsonText,
} from '@/lib/ai/prompt';
import { normalizeRawModelOutput } from '@/lib/ai/response-normalizer';
import { routeStructuredGeneration, type RouterOptions } from '@/lib/ai/router';
import { logOperationalEvent } from '@/lib/ai/logger';
import { logStructured } from '@/lib/logger';
import {
  auditExtractedClaimsWithDecision2,
  evaluateDecision2,
  resolveDecisionThresholds,
  type DecisionClientFactory,
} from '@/lib/ai/decision-gate';
import { classifyExecutionRoute } from '@/lib/ai/adaptive-router';
import { analyzeProjectPackageNeeds } from '@/lib/domain/project-packager';
import { runLocalPrecheck } from '@/lib/domain/precheck';

export function createRequestId(): string {
  return `req_${crypto.randomBytes(6).toString('hex')}`;
}

export function buildErrorResponse(
  error: BriefReadyError,
  requestId: string
): ApiErrorResponse {
  return {
    error: {
      code: error.code,
      message: error.message,
      retryable: error.retryable,
      request_id: requestId,
    },
  };
}

export interface ExecuteExtractionOptions {
  routerOptions?: RouterOptions;
  signal?: AbortSignal;
  requestId?: string;
  attachments?: MediaAttachment[];
  /** Disable repair retry only if explicitly requested by a test. */
  maxRepairAttempts?: number;
  /** Optional Decisions API test double factory (never used in production routes). */
  decisionClientFactory?: DecisionClientFactory;
}

function tryParseAndValidate(rawText: string) {
  let rawJson: unknown;
  try {
    rawJson = JSON.parse(extractJsonText(rawText));
  } catch (err) {
    return {
      ok: false as const,
      stage: 'json_parse' as const,
      diagnostic: err instanceof Error ? err.message.slice(0, 120) : 'JSON syntax error',
    };
  }

  const normalized = normalizeRawModelOutput(rawJson);
  const validated = ModelExtractionOutputSchema.safeParse(normalized);
  if (!validated.success) {
    const issuePaths = validated.error.issues
      .slice(0, 5)
      .map((i) => `${i.path.join('.') || 'root'}:${i.code}`)
      .join(', ');
    return {
      ok: false as const,
      stage: 'schema_validation' as const,
      diagnostic: issuePaths || 'Schema mismatch',
    };
  }

  return { ok: true as const, data: validated.data };
}

/**
 * Pure server extraction orchestrator testable directly with FakeProvider.
 * Never logs raw client text, prompts, outputs, or secrets.
 */
export async function executeExtraction(
  rawBody: unknown,
  options: ExecuteExtractionOptions = {}
): Promise<BriefResponse> {
  const requestId = options.requestId ?? createRequestId();

  if (
    rawBody &&
    typeof rawBody === 'object' &&
    'original_request' in rawBody &&
    typeof (rawBody as { original_request?: unknown }).original_request === 'string' &&
    (rawBody as { original_request: string }).original_request.length > MAX_REQUEST_CHARS
  ) {
    throw new BriefReadyError({
      code: 'REQUEST_TOO_LARGE',
      message: `Client request exceeds the ${MAX_REQUEST_CHARS.toLocaleString()} character limit.`,
      status: 413,
      retryable: false,
    });
  }

  const parsedRequest = ExtractRequestSchema.safeParse(rawBody);
  if (!parsedRequest.success) {
    const firstIssue = parsedRequest.error.issues[0]?.message ?? 'Invalid request payload.';
    throw new BriefReadyError({
      code: 'INVALID_REQUEST',
      message: firstIssue,
      status: 400,
      retryable: false,
    });
  }

  const { original_request: originalRequest, options: reqOptions } = parsedRequest.data;
  const deterministicPrecheck = runLocalPrecheck(originalRequest);
  const userPrompt = buildExtractionUserPrompt(
    originalRequest,
    reqOptions?.project_context,
    {
      project_type_hint: deterministicPrecheck.project_type_hint,
      has_clear_budget: deterministicPrecheck.has_clear_budget,
      has_hard_deadline: deterministicPrecheck.has_hard_deadline,
      has_target_audience: deterministicPrecheck.has_target_audience,
      has_deliverables: deterministicPrecheck.has_deliverables,
      matched_vague_terms: deterministicPrecheck.matched_terms.slice(0, 12),
      missing_category_hints: deterministicPrecheck.missing_category_hints,
    }
  );
  const routeDecision = classifyExecutionRoute({
    text: originalRequest,
    has_attachments: Boolean(options.attachments?.length),
    task_hint: 'extract',
    multimodal_decision_enabled: process.env.DECISION_ALLOW_MULTIMODAL === 'true',
  });
  const runDecision2 =
    Boolean(options.decisionClientFactory) ||
    (!options.routerOptions?.providers?.fake && routeDecision.use_decision_model);
  const maxRepairAttempts = options.maxRepairAttempts ?? 1;

  logStructured('info', 'adaptive_route_selected', {
    request_id: requestId,
    route: routeDecision.route,
    use_decision_model: runDecision2,
    use_llm_model: routeDecision.use_llm_model,
    complexity_score: routeDecision.signals.complexity_score,
  });

  let decision2Signals = null;
  const decisionPromise = runDecision2
    ? evaluateDecision2(originalRequest, {
        timeoutMs: 8_000,
        signal: options.signal,
        attachments: options.attachments,
        clientFactory: options.decisionClientFactory,
      })
    : Promise.resolve(null);

  let routed;
  let validatedData = null;
  let totalAttempts = 0;
  let totalDurationMs = 0;
  let lastStage: 'json_parse' | 'schema_validation' = 'json_parse';
  let lastDiagnostic = 'json_parse';

  for (let repairIdx = 0; repairIdx <= maxRepairAttempts; repairIdx += 1) {
    const promptForAttempt =
      repairIdx === 0
        ? userPrompt
        : buildRepairUserPrompt(originalRequest, `${lastStage}: ${lastDiagnostic}`);

    try {
      routed = await routeStructuredGeneration(
        {
          systemPrompt: EXTRACTION_SYSTEM_PROMPT,
          userPrompt: promptForAttempt,
          signal: options.signal,
          attachments: options.attachments,
          jsonSchema: EXTRACTION_JSON_SCHEMA,
        },
        {
          preferredProvider: reqOptions?.preferred_provider,
          allowCloudFallback: reqOptions?.allow_cloud_fallback,
          ...options.routerOptions,
        }
      );
      totalAttempts += routed.attempts;
      totalDurationMs += routed.durationMs;
    } catch (err) {
      const safeErr =
        err instanceof BriefReadyError
          ? err
          : new BriefReadyError({
              code: 'INTERNAL_ERROR',
              message: 'Analysis failed unexpectedly. Your original request is preserved.',
              status: 500,
              retryable: false,
            });
      logOperationalEvent('warn', {
        event: 'extract_provider_error',
        request_id: requestId,
        error_code: safeErr.code,
        status_class: `${Math.floor(safeErr.status / 100)}xx`,
      });
      throw safeErr;
    }

    const attemptCheck = tryParseAndValidate(routed.rawText);
    if (attemptCheck.ok) {
      validatedData = attemptCheck.data;
      break;
    }

    lastStage = attemptCheck.stage;
    lastDiagnostic = attemptCheck.diagnostic.slice(0, 120);
    logOperationalEvent('warn', {
      event:
        attemptCheck.stage === 'json_parse'
          ? 'extract_invalid_json'
          : 'extract_schema_invalid',
      request_id: requestId,
      provider: routed.provider,
      model: routed.model,
      duration_ms: routed.durationMs,
      attempts: totalAttempts,
      schema_valid: false,
    });
  }

  decision2Signals = await decisionPromise;

  if (decision2Signals?.prompt_feedback?.blocked) {
    throw new BriefReadyError({
      code: 'SAFETY_BLOCKED',
      message:
        'Input was blocked by safety filters before extraction. Remove prohibited content and retry.',
      status: 422,
      retryable: false,
      details: {
        block_reason: decision2Signals.prompt_feedback.block_reason ?? 'SAFETY',
      },
    });
  }

  if (!validatedData || !routed) {
    throw new BriefReadyError({
      code: 'MODEL_OUTPUT_INVALID',
      message:
        lastStage === 'json_parse'
          ? 'The AI model returned malformed JSON even after a repair attempt. Try switching provider or shortening the input — your original request is preserved.'
          : 'The AI model response did not match the BriefReady schema after repair. Your original request is preserved.',
      status: 422,
      retryable: true,
    });
  }

  const verified = verifyExtractionOutput(originalRequest, validatedData);

  // Second-pass single-call Decisions API semantic entailment auditor (0 output tokens!).
  // Addresses AGENTS.md rule: substring matching proves a quote exists, NOT full entailment.
  let finalConfirmed = verified.confirmed_items;
  let finalUnclear = verified.unclear_items;
  let finalDod = verified.definition_of_done;
  const finalWarnings = [...verified.validation_warnings];

  const entailmentAudit =
    runDecision2 && (finalConfirmed.length > 0 || finalDod.length > 0)
      ? await auditExtractedClaimsWithDecision2({
          originalRequest,
          confirmedItems: finalConfirmed,
          definitionOfDone: finalDod,
          timeoutMs: 6_500,
          signal: options.signal,
          clientFactory: options.decisionClientFactory,
        })
      : null;

  if (entailmentAudit) {
    const flaggedSet = new Set([
      ...entailmentAudit.flaggedItemIds,
      ...entailmentAudit.overbroadItemIds,
    ]);
    const downgradedIds: string[] = [];
    const seenUnclear = new Set(finalUnclear.map((u) => u.id));
    const keptConfirmed = [];

    for (const item of finalConfirmed) {
      if (!flaggedSet.has(item.id)) {
        keptConfirmed.push(item);
        continue;
      }

      const isUnentailed = entailmentAudit.flaggedItemIds.includes(item.id);
      const score = entailmentAudit.itemScores[item.id];
      const baseId = `se_${item.id}`;
      const newId = seenUnclear.has(baseId) ? `${baseId}_${finalUnclear.length + 1}` : baseId;
      seenUnclear.add(newId);
      downgradedIds.push(item.id);

      finalUnclear = [
        ...finalUnclear,
        {
          id: newId,
          term: item.detail.slice(0, 120),
          reason: isUnentailed
            ? `Downgraded by semantic boundary audit (entailment P=${Math.round(
                (score?.p_entailed ?? 0) * 100
              )}%). Detail asserted scope broader than its verbatim quote.`
            : `Downgraded by semantic boundary audit (subjective wording P=${Math.round(
                (score?.p_overbroad ?? 0) * 100
              )}%). Clarify measurable criteria before confirming.`,
          source_quote: item.source_quote,
          span: item.span,
          downgraded_from_confirmed: true,
        },
      ];

      finalWarnings.push({
        item_id: item.id,
        original_section: 'confirmed_items',
        action: 'downgraded_to_unclear',
        code: 'SEMANTIC_OVERREACH',
        message: isUnentailed
          ? `Confirmed item "${item.id}" was downgraded because the Decisions API entailment audit flagged unstated assumptions beyond its cited quote.`
          : `Confirmed item "${item.id}" was downgraded because it contains subjective/unmeasurable language.`,
      });
    }

    const survivingConfirmedIds = new Set(keptConfirmed.map((c) => c.id));
    const dodFlaggedSet = new Set(entailmentAudit.dodFlaggedIds);
    const keptDod = [];

    for (const dod of finalDod) {
      const validRefs = dod.derived_from_item_ids.filter((id) => survivingConfirmedIds.has(id));
      if (validRefs.length === 0) {
        finalWarnings.push({
          item_id: dod.id,
          original_section: 'definition_of_done',
          action: 'rejected',
          code: 'INVALID_DOD_REF',
          message: `DoD item "${dod.id}" was removed because its referenced confirmed items were downgraded during semantic verification.`,
        });
        continue;
      }
      if (dodFlaggedSet.has(dod.id)) {
        finalWarnings.push({
          item_id: dod.id,
          original_section: 'definition_of_done',
          action: 'rejected',
          code: 'UNSUPPORTED_DOD',
          message: `DoD item "${dod.id}" was removed because it introduced unstated metrics, dates, or deliverables beyond its referenced confirmed items.`,
        });
        continue;
      }
      keptDod.push({ ...dod, derived_from_item_ids: validRefs });
    }

    finalConfirmed = keptConfirmed;
    finalDod = keptDod;

    if (decision2Signals) {
      decision2Signals = {
        ...decision2Signals,
        claim_entailment: {
          evaluated_count: entailmentAudit.evaluatedCount,
          flagged_item_ids: entailmentAudit.flaggedItemIds,
          downgraded_item_ids: downgradedIds,
          dod_flagged_ids: entailmentAudit.dodFlaggedIds,
          duration_ms: entailmentAudit.durationMs,
        },
      };
    }
  }

  const decisionGate = {
    ...validatedData.decision_gate,
    is_scope_creep_request: reqOptions?.baseline_brief_id
      ? validatedData.decision_gate.is_scope_creep_request
      : false,
  };

  const thresholds = resolveDecisionThresholds(decision2Signals?.model);
  const riskAlerts = [...validatedData.risk_alerts];
  if (decision2Signals && decision2Signals.p_prompt_injection >= thresholds.prompt_injection_block) {
    riskAlerts.unshift({
      id: 'r_decision2_injection',
      title: 'Possible prompt-injection content detected',
      severity: 'high',
      reason: `Decisions API flagged elevated instruction-override risk (P=${Math.round(
        decision2Signals.p_prompt_injection * 100
      )}%). All client text was treated strictly as untrusted data.`,
    });
  }
  if (
    decision2Signals?.ambiguity_score?.is_bimodal ||
    decision2Signals?.quote_readiness_score?.is_bimodal ||
    decision2Signals?.scope_risk_score?.is_bimodal
  ) {
    riskAlerts.push({
      id: 'r_decision2_bimodal',
      title: 'Mixed / polarized clarity signals detected',
      severity: 'medium',
      reason:
        'Rubric probability mass split across distant levels. Review individual sections manually instead of relying on an average score.',
    });
  }

  const defaultExclusions = buildDefaultScopeExclusions(
    decisionGate.project_type,
    finalConfirmed.filter((c) => c.verified && !c.dismissed).map((c) => c.detail)
  );
  const draftBoundaryClauses = buildDraftBoundaryClauses({
    confirmed_items: finalConfirmed,
    exclusions: defaultExclusions,
  });
  const packageProfile = analyzeProjectPackageNeeds({
    request_id: requestId,
    original_request: originalRequest,
    decision_gate: decisionGate,
    confirmed_items: finalConfirmed,
    unclear_items: finalUnclear,
    missing_decisions: validatedData.missing_decisions,
    definition_of_done: finalDod,
    client_questions: validatedData.client_questions,
    risk_alerts: riskAlerts,
    exclusions: defaultExclusions,
  });

  const response: BriefResponse = {
    schema_version: SCHEMA_VERSION,
    request_id: requestId,
    original_request: originalRequest,
    decision_gate: decisionGate,
    ...(decision2Signals ? { decision_2_signals: decision2Signals } : {}),
    confirmed_items: finalConfirmed,
    unclear_items: finalUnclear,
    missing_decisions: validatedData.missing_decisions.map((m) => ({
      ...m,
      status: 'To be confirmed' as const,
    })),
    definition_of_done: finalDod,
    client_questions: validatedData.client_questions,
    risk_alerts: riskAlerts,
    conflicts: validatedData.conflicts,
    exclusions: defaultExclusions,
    boundary_clauses: draftBoundaryClauses,
    package_profile: packageProfile,
    validation_warnings: finalWarnings,
    provider_metadata: {
      provider: routed.provider,
      model: routed.model,
      schema_version: SCHEMA_VERSION,
      prompt_version: PROMPT_VERSION,
      duration_ms: totalDurationMs,
      attempts: totalAttempts,
    },
  };

  const finalCheck = BriefResponseSchema.safeParse(response);
  if (!finalCheck.success) {
    throw new BriefReadyError({
      code: 'INTERNAL_ERROR',
      message: 'Internal validation error preparing brief. Your original request is preserved.',
      status: 500,
      retryable: false,
    });
  }

  logOperationalEvent('info', {
    event: 'extract_success',
    request_id: requestId,
    provider: routed.provider,
    model: routed.model,
    duration_ms: totalDurationMs,
    attempts: totalAttempts,
    schema_valid: true,
    confirmed_count: finalConfirmed.length,
    unclear_count: finalUnclear.length,
    missing_count: response.missing_decisions.length,
    validation_warning_count: finalWarnings.length,
  });

  return finalCheck.data;
}
