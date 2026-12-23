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

const DeliveryCheckSchema = z.object({
  deliverables: z.string().trim().min(1, 'Enter at least one deliverable line.').max(20_000),
  delivery_notes: z.string().max(20_000).default(''),
  project_title: z.string().trim().max(160).optional(),
});

function normalizeText(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'read' });
    if (!rl.ok) return rl.response;

    const raw = await readBoundedJsonBody(request, 128 * 1024);
    const parsed = DeliveryCheckSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid delivery check input.',
        status: 400,
        retryable: false,
      });
    }

    const items = parsed.data.deliverables
      .split(/\r?\n/)
      .map((s) => s.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
      .filter((s) => s.length > 0);

    const normalizedNotes = normalizeText(parsed.data.delivery_notes);
    const checks = items.map((text, index) => {
      const normItem = normalizeText(text);
      const exactMention = normItem.length > 0 && normalizedNotes.includes(normItem);
      const keywords = normItem.split(' ').filter((w) => w.length >= 4);
      const hitCount = keywords.filter((kw) => normalizedNotes.includes(kw)).length;
      const partialMatch =
        !exactMention && keywords.length > 0 && hitCount >= Math.ceil(keywords.length * 0.6);
      return {
        id: `dc_${index + 1}`,
        deliverable: text,
        mentioned: exactMention,
        partial_match: partialMatch,
        status: exactMention ? 'mentioned' : partialMatch ? 'partial_review' : 'not_mentioned',
      };
    });

    const mentionedCount = checks.filter((c) => c.mentioned).length;
    const missingItems = checks.filter((c) => c.status === 'not_mentioned').map((c) => c.deliverable);
    const coveragePercent =
      checks.length > 0 ? Math.round((mentionedCount / checks.length) * 100) : 0;

    const title = parsed.data.project_title || 'this project';
    const draftFollowup =
      missingItems.length > 0
        ? `Hi! I reviewed the delivery notes for ${title}. Could you confirm status on these item(s) not explicitly mentioned yet?\n${missingItems.map((m) => `- ${m}`).join('\n')}\n\nThank you!`
        : `All ${checks.length} listed deliverable(s) are mentioned in the delivery notes. Please perform final human quality review before signing off.`;

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        {
          request_id: requestId,
          total_deliverables: checks.length,
          mentioned_count: mentionedCount,
          coverage_percent: coveragePercent,
          checks,
          missing_items: missingItems,
          draft_followup_message: draftFollowup,
          disclaimer:
            'Literal text comparison only — cannot verify actual visual, functional, or legal completion of deliverables.',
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
      'Failed to run delivery check comparison.'
    );
  }
}
