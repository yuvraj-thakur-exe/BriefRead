import { NextResponse } from 'next/server';
import { z } from 'zod';
import { BriefReadyError } from '@/lib/ai/types';
import {
  buildDefaultScopeExclusions,
  buildDraftBoundaryClauses,
  generateChangeOrderPushbackScripts,
} from '@/lib/domain/scope-boundaries';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';
import { BriefResponseSchema } from '@/lib/schemas/brief';
import { ChangeOrderDeltaSchema } from '@/lib/schemas/change-order';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const BoundariesRequestSchema = z.object({
  brief: BriefResponseSchema,
  deltas: z.array(ChangeOrderDeltaSchema).max(100).optional(),
});

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'read' });
    if (!rl.ok) return rl.response;

    const raw = await readBoundedJsonBody(request, 256 * 1024);
    const parsed = BoundariesRequestSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid boundaries request.',
        status: 400,
        retryable: false,
      });
    }

    const { brief, deltas } = parsed.data;
    const confirmedDetails = brief.confirmed_items
      .filter((c) => !c.dismissed && c.verified)
      .map((c) => c.detail);

    const exclusions =
      brief.exclusions && brief.exclusions.length > 0
        ? brief.exclusions
        : buildDefaultScopeExclusions(brief.decision_gate.project_type, confirmedDetails);

    const boundaryClauses =
      brief.boundary_clauses && brief.boundary_clauses.length > 0
        ? brief.boundary_clauses
        : buildDraftBoundaryClauses({
            confirmed_items: brief.confirmed_items,
            exclusions,
          });

    const pushbackScripts = generateChangeOrderPushbackScripts(deltas ?? []);

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        {
          request_id: requestId,
          exclusions,
          boundary_clauses: boundaryClauses,
          pushback_scripts: pushbackScripts,
          draft_only: true,
          not_legal_advice: true,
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
      'Failed to compute scope boundaries and clauses.'
    );
  }
}
