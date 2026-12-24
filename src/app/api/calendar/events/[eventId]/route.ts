import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  getRequestLatencyMs,
  guardRateLimit,
  resolveRequestId,
} from '@/lib/http/guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ eventId: string }> }
) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'write' });
    if (!rl.ok) return rl.response;

    const gcalToken = (request.headers.get('x-google-calendar-token') ?? '').trim();
    if (!gcalToken) {
      throw new BriefReadyError({
        code: 'UNAUTHORIZED',
        message: 'Connect Google Calendar first to delete calendar events.',
        status: 401,
        retryable: false,
      });
    }

    const { eventId } = await context.params;
    const cleanId = decodeURIComponent(eventId || '').trim();
    if (!cleanId || !/^[a-zA-Z0-9_-]{4,200}$/.test(cleanId)) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'Invalid calendar event ID.',
        status: 400,
        retryable: false,
      });
    }

    const gRes = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(cleanId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${gcalToken}` },
        signal: AbortSignal.timeout(10_000),
      }
    );

    if (gRes.status === 401 || gRes.status === 403) {
      throw new BriefReadyError({
        code: 'UNAUTHORIZED',
        message: 'Google Calendar authorization expired or denied.',
        status: 401,
        retryable: false,
      });
    }
    if (!gRes.ok && gRes.status !== 404 && gRes.status !== 410) {
      throw new BriefReadyError({
        code: 'AI_PROVIDER_UNAVAILABLE',
        message: `Google Calendar delete returned HTTP ${gRes.status}.`,
        status: 502,
        retryable: true,
      });
    }

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({
        request_id: requestId,
        deleted: true,
        id: cleanId,
        latency_ms: getRequestLatencyMs(request),
      }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (err) {
    return buildApiErrorResponse(request, requestId, err, 'Failed to delete calendar event.');
  }
}
