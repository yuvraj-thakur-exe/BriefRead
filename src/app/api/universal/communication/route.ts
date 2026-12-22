import { NextResponse } from 'next/server';
import { z } from 'zod';
import { BriefReadyError } from '@/lib/ai/types';
import { buildErrorResponse } from '@/lib/ai/extract-service';
import { generateClientCommunicationDraft } from '@/lib/domain/universal-engine';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';
import {
  CommunicationFormatSchema,
  CommunicationTypeSchema,
  UniversalAnalysisResultSchema,
} from '@/lib/schemas/universal';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RequestSchema = z.object({
  analysis: UniversalAnalysisResultSchema,
  type: CommunicationTypeSchema,
  format: CommunicationFormatSchema,
  project_title: z.string().max(180).optional(),
});

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'read' });
    if (!rl.ok) return rl.response;

    const raw = await readBoundedJsonBody(request);
    const parsed = RequestSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid communication draft request.',
        status: 400,
        retryable: false,
      });
    }

    const draft = generateClientCommunicationDraft({
      analysis: parsed.data.analysis,
      type: parsed.data.type,
      format: parsed.data.format,
      projectTitle: parsed.data.project_title,
    });

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ draft, draft_only: true }, { status: 200 }),
      requestId
    );
  } catch (error) {
    const safeErr =
      error instanceof BriefReadyError
        ? error
        : new BriefReadyError({
            code: 'INTERNAL_ERROR',
            message: 'Communication draft generation failed.',
            status: 500,
            retryable: false,
          });
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(buildErrorResponse(safeErr, requestId), { status: safeErr.status }),
      requestId
    );
  }
}
