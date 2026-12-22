import { BriefReadyError } from '@/lib/ai/types';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  buildApiErrorResponse,
  guardRateLimit,
  resolveRequestId,
} from '@/lib/http/guard';

export const runtime = 'nodejs';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  const rl = await guardRateLimit({ request, requestId, tier: 'read' });
  if (!rl.ok) return rl.response;

  const enabled = (process.env.BRIEFREADY_ENABLE_STUDIO ?? 'false').toLowerCase() === 'true';

  if (!enabled) {
    return buildApiErrorResponse(
      request,
      requestId,
      new BriefReadyError({
        code: 'STUDIO_DISABLED',
        message:
          'Preview Studio is disabled in Phase 1 MVP. Core brief review, questions, DoD, and export remain fully available.',
        status: 503,
        retryable: false,
      }),
      'Preview Studio is disabled.'
    );
  }

  return buildApiErrorResponse(
    request,
    requestId,
    new BriefReadyError({
      code: 'STUDIO_DISABLED',
      message: 'Three-shell Studio hydration is scheduled for Phase 3.',
      status: 501,
      retryable: false,
    }),
    'Preview Studio is unavailable.'
  );
}
