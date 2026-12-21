import { NextResponse } from 'next/server';
import { z } from 'zod';
import { searchDuckDuckGoFree } from '@/lib/domain/web-research';
import { createRequestId } from '@/lib/ai/extract-service';
import { corsPreflightResponse, withCors } from '@/lib/http/cors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

const ResearchRequestSchema = z.object({
  query: z.string().min(2, 'Enter a search topic.').max(200),
  max_results: z.number().int().min(1).max(10).optional(),
});

export async function POST(request: Request) {
  const requestId = createRequestId();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return withCors(
      request,
      NextResponse.json(
        {
          error: {
            code: 'INVALID_REQUEST',
            message: 'Request body must be valid JSON.',
            retryable: false,
            request_id: requestId,
          },
        },
        { status: 400 }
      )
    );
  }

  const parsed = ResearchRequestSchema.safeParse(body);
  if (!parsed.success) {
    return withCors(
      request,
      NextResponse.json(
        {
          error: {
            code: 'INVALID_REQUEST',
            message: parsed.error.issues[0]?.message ?? 'Invalid research query.',
            retryable: false,
            request_id: requestId,
          },
        },
        { status: 400 }
      )
    );
  }

  const result = await searchDuckDuckGoFree(
    parsed.data.query,
    parsed.data.max_results ?? 6
  );

  return withCors(request, NextResponse.json(result, { status: 200 }));
}
