import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { buildStructuredQuestionnaire } from '@/lib/domain/questionnaire';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';
import { QuestionnaireApiRequestSchema } from '@/lib/schemas/plan-and-questionnaire';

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
    const parsed = QuestionnaireApiRequestSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid questionnaire payload.',
        status: 400,
        retryable: false,
      });
    }

    const built = buildStructuredQuestionnaire(parsed.data.brief);
    const selectedFormat = parsed.data.format ?? 'standard_questionnaire';

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        {
          request_id: requestId,
          format: selectedFormat,
          formatted_text: built.formats[selectedFormat],
          formats: built.formats,
          questions: built.questions,
          draft_only: true,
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
      'Failed to build client questionnaire.'
    );
  }
}
