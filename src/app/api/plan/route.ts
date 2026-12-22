import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { buildDeterministicTaskPlan } from '@/lib/domain/planner';
import { buildSolutionOptions } from '@/lib/domain/solution-options';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';
import { PlanApiRequestSchema } from '@/lib/schemas/plan-and-questionnaire';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'read' });
    if (!rl.ok) return rl.response;

    const raw = await readBoundedJsonBody(request, 256 * 1024);
    const parsed = PlanApiRequestSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid plan request payload.',
        status: 400,
        retryable: false,
      });
    }

    const tasks = buildDeterministicTaskPlan(parsed.data.brief);
    const solutionOptions = buildSolutionOptions(parsed.data.brief);

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        {
          request_id: requestId,
          tasks,
          solution_options: solutionOptions,
          notice:
            'Solution options are labeled AI/rule suggestions — never client commitments. Unstated budgets and dates remain To be confirmed.',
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
      'Failed to build project execution plan.'
    );
  }
}
