import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { BriefReadyError } from '@/lib/ai/types';
import { proposeResolutionsFromClientReply } from '@/lib/domain/questionnaire';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';
import { BriefResponseSchema } from '@/lib/schemas/brief';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface InboxMessageRecord {
  id: string;
  channel: 'whatsapp' | 'email' | 'instagram' | 'telegram' | 'manual_import';
  sender: string;
  text: string;
  received_at: string;
}

/**
 * Transient server-side client message queue (max 30 entries) for explicitly imported
 * client replies or authorized webhook snippets. Never scrapes private accounts.
 */
const globalInbox = globalThis as unknown as {
  __briefreadClientInbox?: InboxMessageRecord[];
};
function getInbox(): InboxMessageRecord[] {
  if (!globalInbox.__briefreadClientInbox) {
    globalInbox.__briefreadClientInbox = [];
  }
  return globalInbox.__briefreadClientInbox;
}

const PostInboxSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('enqueue'),
    channel: z.enum(['whatsapp', 'email', 'instagram', 'telegram', 'manual_import']).default('manual_import'),
    sender: z.string().trim().min(1).max(120),
    text: z.string().trim().min(2).max(12_000),
  }),
  z.object({
    mode: z.literal('fetch_and_match'),
    brief: BriefResponseSchema.optional(),
  }),
]);

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function GET(request: Request) {
  const requestId = resolveRequestId(request);
  const rl = await guardRateLimit({ request, requestId, tier: 'read' });
  if (!rl.ok) return rl.response;

  const permission = request.headers.get('x-briefread-client-permission');
  if (permission !== 'granted') {
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        {
          request_id: requestId,
          requires_permission: 'allow_client_fetch',
          message:
            'Explicit user permission is required before the AI assistant can read queued client messages.',
          messages: [],
        },
        { status: 403 }
      ),
      requestId,
      rl.rateLimit.headers
    );
  }

  return applyStandardSecurityAndTraceHeaders(
    request,
    NextResponse.json(
      {
        request_id: requestId,
        storage_mode: 'transient_imported_queue',
        honest_notice:
          'Contains only messages explicitly imported by you or an authorized webhook — BriefReady never scrapes private WhatsApp, Instagram, or Gmail accounts.',
        messages: getInbox(),
      },
      { status: 200 }
    ),
    requestId,
    rl.rateLimit.headers
  );
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'write' });
    if (!rl.ok) return rl.response;

    const raw = await readBoundedJsonBody(request, 256 * 1024);
    const parsed = PostInboxSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid inbox request.',
        status: 400,
        retryable: false,
      });
    }

    if (parsed.data.mode === 'enqueue') {
      const record: InboxMessageRecord = {
        id: `msg_${randomUUID().replace(/-/g, '').slice(0, 10)}`,
        channel: parsed.data.channel,
        sender: parsed.data.sender,
        text: parsed.data.text,
        received_at: new Date().toISOString(),
      };
      const inbox = getInbox();
      inbox.unshift(record);
      if (inbox.length > 30) inbox.length = 30;
      return applyStandardSecurityAndTraceHeaders(
        request,
        NextResponse.json({ request_id: requestId, message: record, total: inbox.length }, { status: 201 }),
        requestId,
        rl.rateLimit.headers
      );
    }

    // fetch_and_match requires explicit consent header
    const permission = request.headers.get('x-briefread-client-permission');
    if (permission !== 'granted') {
      return applyStandardSecurityAndTraceHeaders(
        request,
        NextResponse.json(
          {
            request_id: requestId,
            requires_permission: 'allow_client_fetch',
            message: 'Grant client inbox permission before AI can read and match messages.',
            messages: [],
            proposals: [],
          },
          { status: 403 }
        ),
        requestId,
        rl.rateLimit.headers
      );
    }

    const inbox = getInbox();
    const combinedText = inbox.map((m) => m.text).join('\n');
    const matched =
      parsed.data.brief && combinedText.trim().length >= 3
        ? proposeResolutionsFromClientReply(parsed.data.brief, combinedText)
        : { proposals: [], unmatched_lines: [], requires_human_approval: true as const };

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        {
          request_id: requestId,
          storage_mode: 'transient_imported_queue',
          messages: inbox,
          proposals: matched.proposals,
          unmatched_lines: matched.unmatched_lines,
          requires_human_approval: true,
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
      'Client inbox operation failed.'
    );
  }
}

export async function DELETE(request: Request) {
  const requestId = resolveRequestId(request);
  const rl = await guardRateLimit({ request, requestId, tier: 'write' });
  if (!rl.ok) return rl.response;

  globalInbox.__briefreadClientInbox = [];
  return applyStandardSecurityAndTraceHeaders(
    request,
    NextResponse.json({ request_id: requestId, cleared: true }, { status: 200 }),
    requestId,
    rl.rateLimit.headers
  );
}
