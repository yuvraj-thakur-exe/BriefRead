import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import {
  buildErrorResponse,
  createRequestId,
  executeExtraction,
} from '@/lib/ai/extract-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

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

  try {
    const brief = await executeExtraction(body, {
      requestId,
      signal: request.signal,
    });
    return NextResponse.json(brief, { status: 200 });
  } catch (error) {
    if (error instanceof BriefReadyError) {
      return NextResponse.json(buildErrorResponse(error, requestId), {
        status: error.status,
      });
    }
    return NextResponse.json(
      buildErrorResponse(
        new BriefReadyError({
          code: 'INTERNAL_ERROR',
          message: 'Analysis failed unexpectedly. Your original request is preserved.',
          status: 500,
          retryable: false,
        }),
        requestId
      ),
      { status: 500 }
    );
  }
}
