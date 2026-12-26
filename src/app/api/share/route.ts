import { createHash, randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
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
import { CreateShareRequestSchema } from '@/lib/schemas/share-report';
import { stripSecretsFromContent } from '@/lib/domain/zip-manifest';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function hashShareToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'write' });
    if (!rl.ok) return rl.response;

    const raw = await readBoundedJsonBody(request, 512 * 1024);
    const parsed = CreateShareRequestSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid share link request.',
        status: 400,
        retryable: false,
      });
    }

    const user = await tryResolveAuthenticatedUser(request);
    const data = parsed.data;

    if (data.visibility === 'private' && !user) {
      throw new BriefReadyError({
        code: 'UNAUTHORIZED',
        message: 'Sign in to create a private share link, or explicitly choose Unlisted link.',
        status: 401,
        retryable: false,
      });
    }

    if (!isMongoConfigured()) {
      throw new BriefReadyError({
        code: 'PERSISTENCE_UNAVAILABLE',
        message:
          'Shareable links require server database storage, which is not configured on this deployment yet. Use Markdown or JSON export instead.',
        status: 503,
        retryable: false,
      });
    }

    const db = await getMongoDb();
    const token = randomBytes(24).toString('base64url');
    const tokenHash = hashShareToken(token);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + data.expires_in_hours * 60 * 60 * 1000);

    const sanitizedSnapshot = {
      project_type: data.snapshot.project_type,
      summary: stripSecretsFromContent(data.snapshot.summary),
      ...(data.include_source_request && data.snapshot.original_request
        ? { original_request: stripSecretsFromContent(data.snapshot.original_request) }
        : {}),
      confirmed_items: data.snapshot.confirmed_items.map((item) => ({
        ...item,
        detail: stripSecretsFromContent(item.detail),
        source_quote: stripSecretsFromContent(item.source_quote),
      })),
      missing_decisions: data.snapshot.missing_decisions,
      client_questions: data.snapshot.client_questions,
      exclusions: data.snapshot.exclusions,
      definition_of_done: data.snapshot.definition_of_done,
      ...(data.sections.includes('prompt') && data.snapshot.prompt
        ? { prompt: stripSecretsFromContent(data.snapshot.prompt) }
        : {}),
      ...(data.sections.includes('readme') && data.snapshot.readme
        ? { readme: stripSecretsFromContent(data.snapshot.readme) }
        : {}),
    };

    await db.collection('shared_snapshots').insertOne({
      token_hash: tokenHash,
      brief_id: data.brief_id,
      workspace_id: data.workspace_id ?? null,
      title: data.title,
      visibility: data.visibility,
      sections: data.sections,
      include_source_request: data.include_source_request,
      snapshot: sanitizedSnapshot,
      created_by_user_id: user?.id ?? null,
      revoked: false,
      created_at: now,
      expires_at: expiresAt,
    });

    const originHeader = request.headers.get('origin') || 'https://briefready-unitycodes.web.app';
    const shareUrl = `${originHeader.replace(/\/+$/, '')}/#share/${token}`;

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        {
          request_id: requestId,
          token,
          share_url: shareUrl,
          visibility: data.visibility,
          sections: data.sections,
          include_source_request: data.include_source_request,
          expires_at: expiresAt.toISOString(),
          revoked: false,
        },
        { status: 201 }
      ),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    return buildApiErrorResponse(request, requestId, error, 'Could not create share link.');
  }
}
