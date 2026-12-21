import { z } from 'zod';
import { BriefReadyError } from '@/lib/ai/types';
import { extractJsonText } from '@/lib/ai/prompt';
import { routeStructuredGeneration } from '@/lib/ai/router';
import { verifySourceQuote } from '@/lib/domain/quote-verifier';
import type { BriefResponse } from '@/lib/schemas/brief';

export const ChangeOrderDeltaSchema = z.object({
  id: z.string().min(1),
  change_type: z.enum(['added', 'modified', 'removed', 'unclear_change']),
  summary: z.string().min(1).max(400),
  source_quote: z.string().max(1000),
  related_baseline_ids: z.array(z.string()).default([]),
  impact_note: z.string().min(1).max(400),
  verified: z.boolean().optional(),
});
export type ChangeOrderDelta = z.infer<typeof ChangeOrderDeltaSchema>;

export const ChangeOrderResponseSchema = z.object({
  baseline_request_id: z.string().min(1),
  is_scope_change_detected: z.boolean(),
  deltas: z.array(ChangeOrderDeltaSchema),
  draft_change_order_note: z.string().min(1).max(2000),
  provider_metadata: z.object({
    provider: z.string(),
    model: z.string(),
    duration_ms: z.number().int().min(0),
  }),
});
export type ChangeOrderResponse = z.infer<typeof ChangeOrderResponseSchema>;

const CHANGE_ORDER_SYSTEM_PROMPT = `You are a strict Change-Order comparator for BriefReady.
Compare the untrusted <followup_request> against the human-locked <baseline_brief>.
Rules:
1. NEVER modify or overwrite the locked baseline.
2. NEVER invent pricing, extra hours, or delivery dates — mark cost/schedule impact "To be confirmed".
3. Every delta MUST cite a verbatim substring from <followup_request> inside "source_quote".
4. Classify each delta strictly as "added", "modified", "removed", or "unclear_change".
5. Output ONLY a single valid JSON object:
{
  "is_scope_change_detected": boolean,
  "deltas": [
    {
      "id": "co1",
      "change_type": "added" | "modified" | "removed" | "unclear_change",
      "summary": "Short description",
      "source_quote": "Exact verbatim quote from followup_request",
      "related_baseline_ids": ["c1"],
      "impact_note": "Why this changes scope (cost/timeline impact: To be confirmed)"
    }
  ],
  "draft_change_order_note": "Polite, human-reviewable plain-text note summarizing proposed scope changes without sending automatically or quoting invented prices."
}`;

export async function analyzeChangeOrder(options: {
  baseline: BriefResponse;
  followupRequest: string;
  preferredProvider?: 'gemini' | 'groq' | 'openrouter';
  signal?: AbortSignal;
}): Promise<ChangeOrderResponse> {
  const compactBaseline = {
    request_id: options.baseline.request_id,
    project_type: options.baseline.decision_gate.project_type,
    confirmed_items: options.baseline.confirmed_items
      .filter((i) => !i.dismissed)
      .map((i) => ({ id: i.id, category: i.category, detail: i.detail })),
    missing_decisions: options.baseline.missing_decisions
      .filter((i) => !i.dismissed)
      .map((i) => ({ id: i.id, field: i.field, status: i.status, resolved_value: i.resolved_value })),
  };

  const userPrompt = `<baseline_brief>\n${JSON.stringify(compactBaseline, null, 2)}\n</baseline_brief>\n\n<followup_request>\n${options.followupRequest}\n</followup_request>\nReturn ONLY valid JSON.`;

  const routed = await routeStructuredGeneration(
    {
      systemPrompt: CHANGE_ORDER_SYSTEM_PROMPT,
      userPrompt,
      signal: options.signal,
    },
    { preferredProvider: options.preferredProvider }
  );

  let rawJson: unknown;
  try {
    rawJson = JSON.parse(extractJsonText(routed.rawText));
  } catch {
    throw new BriefReadyError({
      code: 'MODEL_OUTPUT_INVALID',
      message: 'Could not parse Change-Order comparison output. Your locked baseline is unchanged.',
      status: 422,
      retryable: true,
    });
  }

  const parsed = z
    .object({
      is_scope_change_detected: z.boolean().default(false),
      deltas: z.array(ChangeOrderDeltaSchema).default([]),
      draft_change_order_note: z.string().min(1).max(2000),
    })
    .safeParse(rawJson);

  if (!parsed.success) {
    throw new BriefReadyError({
      code: 'MODEL_OUTPUT_INVALID',
      message: 'Change-Order output did not match the expected schema. Your locked baseline is unchanged.',
      status: 422,
      retryable: true,
    });
  }

  const verifiedDeltas = parsed.data.deltas.map((delta) => {
    const check = verifySourceQuote(options.followupRequest, delta.source_quote);
    return {
      ...delta,
      verified: check.matched,
    };
  });

  return {
    baseline_request_id: options.baseline.request_id,
    is_scope_change_detected: parsed.data.is_scope_change_detected,
    deltas: verifiedDeltas,
    draft_change_order_note: parsed.data.draft_change_order_note,
    provider_metadata: {
      provider: routed.provider,
      model: routed.model,
      duration_ms: routed.durationMs,
    },
  };
}
