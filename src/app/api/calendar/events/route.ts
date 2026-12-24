import { NextResponse } from 'next/server';
import { z } from 'zod';
import { BriefReadyError } from '@/lib/ai/types';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  getRequestLatencyMs,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CreateCalendarEventSchema = z.object({
  title: z.string().trim().min(1).max(160),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD.'),
  time: z.string().regex(/^\d{2}:\d{2}$/, 'Time must be HH:MM.'),
  duration_minutes: z.number().int().min(15).max(240).default(30),
  time_zone: z.string().trim().min(2).max(80).default('UTC'),
  agenda: z.string().max(4000).default(''),
  attendee_email: z.string().trim().email().max(160).optional().or(z.literal('')),
});

function buildIcsContent(input: {
  title: string;
  startIsoUtc: string;
  endIsoUtc: string;
  agenda: string;
}) {
  const esc = (v: string) =>
    v.replace(/\\/g, '\\\\').replace(/,/g, '\\,').replace(/;/g, '\\;').replace(/\r?\n/g, '\\n');
  const stamp = (iso: string) => iso.replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BriefReady//Calendar Integration//EN',
    'BEGIN:VEVENT',
    `UID:briefready-${Date.now()}@briefready.app`,
    `DTSTAMP:${stamp(new Date().toISOString())}`,
    `DTSTART:${stamp(input.startIsoUtc)}`,
    `DTEND:${stamp(input.endIsoUtc)}`,
    `SUMMARY:${esc(input.title)}`,
    `DESCRIPTION:${esc(input.agenda)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function GET(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'read' });
    if (!rl.ok) return rl.response;

    const gcalToken = (request.headers.get('x-google-calendar-token') ?? '').trim();
    if (!gcalToken) {
      return applyStandardSecurityAndTraceHeaders(
        request,
        NextResponse.json(
          {
            request_id: requestId,
            connected: false,
            events: [],
            latency_ms: getRequestLatencyMs(request),
            message: 'Connect Google Calendar in Workspace to list or sync live calendar events.',
          },
          { status: 200 }
        ),
        requestId,
        rl.rateLimit.headers
      );
    }

    const url = new URL('https://www.googleapis.com/calendar/v3/calendars/primary/events');
    url.searchParams.set('timeMin', new Date().toISOString());
    url.searchParams.set('maxResults', '12');
    url.searchParams.set('singleEvents', 'true');
    url.searchParams.set('orderBy', 'startTime');

    const gRes = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${gcalToken}` },
      signal: AbortSignal.timeout(10_000),
    });

    if (gRes.status === 401 || gRes.status === 403) {
      throw new BriefReadyError({
        code: 'UNAUTHORIZED',
        message: 'Google Calendar authorization expired or lacks calendar.events permission. Reconnect Google Calendar.',
        status: 401,
        retryable: false,
      });
    }
    if (!gRes.ok) {
      throw new BriefReadyError({
        code: 'AI_PROVIDER_UNAVAILABLE',
        message: `Google Calendar returned HTTP ${gRes.status}.`,
        status: 502,
        retryable: true,
      });
    }

    const json = (await gRes.json()) as {
      items?: Array<{
        id?: string;
        summary?: string;
        htmlLink?: string;
        status?: string;
        start?: { dateTime?: string; date?: string };
        end?: { dateTime?: string; date?: string };
      }>;
    };

    const events = (json.items ?? []).map((ev) => ({
      id: ev.id || '',
      summary: ev.summary || '(Untitled event)',
      html_link: ev.htmlLink || '',
      status: ev.status || 'confirmed',
      start: ev.start?.dateTime || ev.start?.date || '',
      end: ev.end?.dateTime || ev.end?.date || '',
    }));

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({
        request_id: requestId,
        connected: true,
        events,
        latency_ms: getRequestLatencyMs(request),
      }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (err) {
    return buildApiErrorResponse(request, requestId, err, 'Failed to load Google Calendar events.');
  }
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'write' });
    if (!rl.ok) return rl.response;

    const raw = await readBoundedJsonBody(request, 32 * 1024);
    const parsed = CreateCalendarEventSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid calendar event payload.',
        status: 400,
        retryable: false,
      });
    }

    const { title, date, time, duration_minutes, time_zone, agenda, attendee_email } = parsed.data;
    const localStartStr = `${date}T${time}:00`;
    const parsedStart = new Date(`${localStartStr}Z`);
    if (!Number.isFinite(parsedStart.getTime())) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'Invalid calendar event date or time.',
        status: 400,
        retryable: false,
      });
    }
    const endDate = new Date(parsedStart.getTime() + duration_minutes * 60_000);
    const localEndStr = endDate.toISOString().slice(0, 19);

    const gcalToken = (request.headers.get('x-google-calendar-token') ?? '').trim();
    if (gcalToken) {
      const eventBody: Record<string, unknown> = {
        summary: title,
        description: agenda,
        start: { dateTime: localStartStr, timeZone: time_zone },
        end: { dateTime: localEndStr, timeZone: time_zone },
      };
      if (attendee_email) {
        eventBody.attendees = [{ email: attendee_email }];
      }

      const gRes = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${gcalToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(eventBody),
        signal: AbortSignal.timeout(10_000),
      });

      if (gRes.status === 401 || gRes.status === 403) {
        throw new BriefReadyError({
          code: 'UNAUTHORIZED',
          message: 'Google Calendar authorization expired or denied. Reconnect Google Calendar.',
          status: 401,
          retryable: false,
        });
      }
      if (!gRes.ok) {
        throw new BriefReadyError({
          code: 'AI_PROVIDER_UNAVAILABLE',
          message: `Google Calendar API returned HTTP ${gRes.status}.`,
          status: 502,
          retryable: true,
        });
      }

      const created = (await gRes.json()) as {
        id?: string;
        htmlLink?: string;
        summary?: string;
        start?: { dateTime?: string };
        end?: { dateTime?: string };
      };

      return applyStandardSecurityAndTraceHeaders(
        request,
        NextResponse.json(
          {
            request_id: requestId,
            created: true,
            mode: 'google_calendar_api',
            event: {
              id: created.id || '',
              html_link: created.htmlLink || '',
              summary: created.summary || title,
              start: created.start?.dateTime || localStartStr,
              end: created.end?.dateTime || localEndStr,
            },
            latency_ms: getRequestLatencyMs(request),
          },
          { status: 201 }
        ),
        requestId,
        rl.rateLimit.headers
      );
    }

    const templateUrl = new URL('https://calendar.google.com/calendar/render');
    templateUrl.searchParams.set('action', 'TEMPLATE');
    templateUrl.searchParams.set('text', title);
    templateUrl.searchParams.set('details', agenda);
    templateUrl.searchParams.set(
      'dates',
      `${localStartStr.replace(/[-:]/g, '')}/${localEndStr.replace(/[-:]/g, '')}`
    );
    templateUrl.searchParams.set('ctz', time_zone);

    const ics = buildIcsContent({
      title,
      startIsoUtc: parsedStart.toISOString(),
      endIsoUtc: endDate.toISOString(),
      agenda,
    });

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        {
          request_id: requestId,
          created: false,
          mode: 'draft_fallback',
          template_url: templateUrl.toString(),
          ics_content: ics,
          latency_ms: getRequestLatencyMs(request),
        },
        { status: 200 }
      ),
      requestId,
      rl.rateLimit.headers
    );
  } catch (err) {
    return buildApiErrorResponse(request, requestId, err, 'Failed to create Google Calendar event.');
  }
}
