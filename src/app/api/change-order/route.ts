import { NextResponse } from 'next/server';
import { z } from 'zod';
import { BriefResponseSchema, MAX_REQUEST_CHARS } from '@/lib/schemas/brief';
import { analyzeChangeOrder } from '@/lib/ai/change-order-service';
import { BriefReadyError } from '@/lib/ai/types';
import { buildErrorResponse, createRequestId } from '@/lib/ai/extract-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ChangeOrderRequestSchema = z.object({
  baseline: BriefResponseSchema,
  followup_request: z
    .string()
    .refine((v) => v.trim().length > 0, 'Paste a follow-up client message.')
    .refine((v) => v.length <= MAX_REQUEST_CHARS, 'Follow-up message exceeds character limit.'),
  preferred_provider: z.enum(['gemini', 'groq', 'openrouter']).optional(),
});

export async function POST(request: Request) {
  const requestId = createRequestId();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      buildErrorResponse(
        new BriefReadyError({
          code: 'INVALID_REQUEST',
          message: 'Request body must be valid JSON.',
          status: 400,
          retryable: false,
        }),
        requestId
      ),
      { status: 400 }
    );
  }

  const parsed = ChangeOrderRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      buildErrorResponse(
        new BriefReadyError({
          code: 'INVALID_REQUEST',
          message: parsed.error.issues[0]?.message ?? 'Invalid change-order request.',
          status: 400,
          retryable: false,
        }),
        requestId
      ),
      { status: 400 }
    );
  }

  try {
    const result = await analyzeChangeOrder({
      baseline: parsed.data.baseline,
      followupRequest: parsed.data.followup_request,
      preferredProvider: parsed.data.preferred_provider,
      signal: request.signal,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof BriefReadyError) {
      return NextResponse.json(buildErrorResponse(error, requestId), { status: error.status });
    }
    return NextResponse.json(
      buildErrorResponse(
        new BriefReadyError({
          code: 'INTERNAL_ERROR',
          message: 'Change-Order check failed. Your locked baseline is unchanged.',
          status: 500,
          retryable: false,
        }),
        requestId
      ),
      { status: 500 }
    );
  }
}
