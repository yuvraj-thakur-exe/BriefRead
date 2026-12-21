import { NextResponse } from 'next/server';
import { buildErrorResponse, createRequestId } from '@/lib/ai/extract-service';
import { BriefReadyError } from '@/lib/ai/types';

export const runtime = 'nodejs';

export async function POST() {
  const requestId = createRequestId();
  const enabled = (process.env.BRIEFREADY_ENABLE_STUDIO ?? 'false').toLowerCase() === 'true';

  if (!enabled) {
    return NextResponse.json(
      buildErrorResponse(
        new BriefReadyError({
          code: 'STUDIO_DISABLED',
          message:
            'Preview Studio is disabled in Phase 1 MVP. Core brief review, questions, DoD, and export remain fully available.',
          status: 503,
          retryable: false,
        }),
        requestId
      ),
      { status: 503 }
    );
  }

  return NextResponse.json(
    buildErrorResponse(
      new BriefReadyError({
        code: 'STUDIO_DISABLED',
        message: 'Three-shell Studio hydration is scheduled for Phase 3.',
        status: 501,
        retryable: false,
      }),
      requestId
    ),
    { status: 501 }
  );
}
