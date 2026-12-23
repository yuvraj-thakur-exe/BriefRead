import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { stripSecretsFromContent } from '@/lib/domain/zip-manifest';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
  tryResolveAuthenticatedUser,
} from '@/lib/http/guard';
import { getMongoDb, isMongoConfigured } from '@/lib/mongodb/client';
import { CreateReportRequestSchema } from '@/lib/schemas/share-report';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'write' });
    if (!rl.ok) return rl.response;

    const raw = await readBoundedJsonBody(request, 64 * 1024);
    const parsed = CreateReportRequestSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid report submission.',
        status: 400,
        retryable: false,
      });
    }

    if (!isMongoConfigured()) {
      throw new BriefReadyError({
        code: 'PERSISTENCE_UNAVAILABLE',
        message:
          'Issue reporting backend storage is not configured on this deployment yet. Please copy the details and report via the repository issues page.',
        status: 503,
        retryable: false,
      });
    }

    const user = await tryResolveAuthenticatedUser(request);
    const data = parsed.data;
    const referenceId = `RPT-${randomBytes(4).toString('hex').toUpperCase()}`;

    const db = await getMongoDb();
    await db.collection('user_reports').insertOne({
      reference_id: referenceId,
      category: data.category,
      severity: data.severity,
      description: stripSecretsFromContent(data.description),
      page_context: data.page_context ?? null,
      brief_request_id: data.brief_request_id ?? null,
      reporter_user_id: user?.id ?? null,
      contact_email: data.contact_email || null,
      diagnostics: data.include_diagnostics ? data.diagnostics ?? null : null,
      status: 'open',
      created_at: new Date(),
    });

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        {
          request_id: requestId,
          reference_id: referenceId,
          status: 'received',
          stored: true,
        },
        { status: 201 }
      ),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    return buildApiErrorResponse(request, requestId, error, 'Could not submit report.');
  }
}
