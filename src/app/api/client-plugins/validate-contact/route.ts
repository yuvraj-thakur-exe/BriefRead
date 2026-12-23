import { NextResponse } from 'next/server';
import { z } from 'zod';
import { BriefReadyError } from '@/lib/ai/types';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ValidateContactSchema = z.object({
  channel: z.enum(['whatsapp', 'instagram', 'telegram', 'email']),
  address: z.string().trim().min(1).max(200),
  message: z.string().max(4000).default(''),
});

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'read' });
    if (!rl.ok) return rl.response;

    const raw = await readBoundedJsonBody(request, 32 * 1024);
    const parsed = ValidateContactSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid contact payload.',
        status: 400,
        retryable: false,
      });
    }

    const { channel, address, message } = parsed.data;
    const encodedMsg = encodeURIComponent(message);
    let normalized: string | null = null;
    let safeUrl: string | null = null;
    let copyFirstRequired = false;

    if (channel === 'whatsapp') {
      const digits = address.replace(/[\s()+-]/g, '');
      if (/^[1-9]\d{7,14}$/.test(digits)) {
        normalized = digits;
        safeUrl = `https://wa.me/${digits}${message ? `?text=${encodedMsg}` : ''}`;
      }
    } else if (channel === 'email') {
      if (/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(address)) {
        normalized = address.toLowerCase();
        const subject = encodeURIComponent('Project clarification questions');
        safeUrl = `mailto:${encodeURIComponent(normalized).replace('%40', '@')}?subject=${subject}${message ? `&body=${encodedMsg}` : ''}`;
      }
    } else if (channel === 'telegram') {
      const handle = address.replace(/^@+/, '');
      if (/^[a-zA-Z][a-zA-Z0-9_]{4,31}$/.test(handle)) {
        normalized = handle;
        safeUrl = `https://t.me/${encodeURIComponent(handle)}`;
        copyFirstRequired = true;
      }
    } else if (channel === 'instagram') {
      const handle = address.replace(/^@+/, '');
      if (/^[a-zA-Z0-9._]{1,30}$/.test(handle)) {
        normalized = handle;
        safeUrl = `https://ig.me/m/${encodeURIComponent(handle)}`;
        copyFirstRequired = true;
      }
    }

    if (!normalized || !safeUrl) {
      return applyStandardSecurityAndTraceHeaders(
        request,
        NextResponse.json(
          {
            request_id: requestId,
            valid: false,
            channel,
            normalized_address: null,
            safe_url: null,
            copy_first_required: copyFirstRequired,
            zero_auto_send: true,
            error: `Invalid ${channel} contact format.`,
          },
          { status: 400 }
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
          valid: true,
          channel,
          normalized_address: normalized,
          safe_url: safeUrl,
          copy_first_required: copyFirstRequired,
          zero_auto_send: true,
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
      'Failed to validate client plugin contact.'
    );
  }
}
