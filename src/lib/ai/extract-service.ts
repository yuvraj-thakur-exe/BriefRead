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
import { evaluateDecision2 } from '@/lib/ai/decision-gate';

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
  const userPrompt = buildExtractionUserPrompt(originalRequest, reqOptions?.project_context);
  const runDecision2 = !options.routerOptions?.providers?.fake;
  const maxRepairAttempts = options.maxRepairAttempts ?? 1;

  let decision2Signals = null;
  const decisionPromise = runDecision2
    ? evaluateDecision2(originalRequest, { timeoutMs: 8_000, signal: options.signal })
    : Promise.resolve(null);

  let routed;
  let validatedData = null;
  let totalAttempts = 0;
  let totalDurationMs = 0;
  let lastStage: 'json_parse' | 'schema_validation' = 'json_parse';

  for (let repairIdx = 0; repairIdx <= maxRepairAttempts; repairIdx += 1) {
    const promptForAttempt =
      repairIdx === 0
        ? userPrompt
        : buildRepairUserPrompt(originalRequest, lastStage);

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

  const decisionGate = {
    ...validatedData.decision_gate,
    is_scope_creep_request: reqOptions?.baseline_brief_id
      ? validatedData.decision_gate.is_scope_creep_request
      : false,
  };

  const riskAlerts = [...validatedData.risk_alerts];
  if (decision2Signals && decision2Signals.p_prompt_injection >= 0.7) {
    riskAlerts.unshift({
      id: 'r_decision2_injection',
      title: 'Possible prompt-injection content detected',
      severity: 'high',
      reason: `gemini-decision-2 flagged elevated instruction-override risk (P=${Math.round(
        decision2Signals.p_prompt_injection * 100
      )}%). All client text was treated as untrusted data.`,
    });
  }

  const response: BriefResponse = {
    schema_version: SCHEMA_VERSION,
    request_id: requestId,
    original_request: originalRequest,
    decision_gate: decisionGate,
    ...(decision2Signals ? { decision_2_signals: decision2Signals } : {}),
    confirmed_items: verified.confirmed_items,
    unclear_items: verified.unclear_items,
    missing_decisions: validatedData.missing_decisions.map((m) => ({
      ...m,
      status: 'To be confirmed' as const,
    })),
    definition_of_done: verified.definition_of_done,
    client_questions: validatedData.client_questions,
    risk_alerts: riskAlerts,
    conflicts: validatedData.conflicts,
    validation_warnings: verified.validation_warnings,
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
    confirmed_count: verified.confirmed_items.length,
    unclear_count: verified.unclear_items.length,
    missing_count: response.missing_decisions.length,
    validation_warning_count: verified.validation_warnings.length,
  });

  return finalCheck.data;
}
