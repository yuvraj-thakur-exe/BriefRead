import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  resolveRequestId,
  tryResolveAuthenticatedUser,
} from '@/lib/http/guard';
import { getMongoDb, isMongoConfigured } from '@/lib/mongodb/client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function hashShareToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function GET(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'read' });
    if (!rl.ok) return rl.response;

    const { token } = await context.params;
    if (!token || token.length < 16 || token.length > 128) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'Invalid share token.',
        status: 400,
        retryable: false,
      });
    }

    if (!isMongoConfigured()) {
      throw new BriefReadyError({
        code: 'PERSISTENCE_UNAVAILABLE',
        message: 'Share links require server database storage, which is not configured on this server.',
        status: 503,
        retryable: false,
      });
    }

    const db = await getMongoDb();
    const doc = await db.collection('shared_snapshots').findOne({ token_hash: hashShareToken(token) });
    if (!doc) {
      throw new BriefReadyError({
        code: 'NOT_FOUND',
        message: 'Share link not found.',
        status: 404,
        retryable: false,
      });
    }

    if (doc.revoked) {
      throw new BriefReadyError({
        code: 'CONFLICT',
        message: 'This share link has been revoked by its owner.',
        status: 410,
        retryable: false,
      });
    }

    if (doc.expires_at && new Date(doc.expires_at).getTime() <= Date.now()) {
      throw new BriefReadyError({
        code: 'CONFLICT',
        message: 'This share link has expired.',
        status: 410,
        retryable: false,
      });
    }

    if (doc.visibility === 'private') {
      const user = await tryResolveAuthenticatedUser(request);
      if (!user) {
        throw new BriefReadyError({
          code: 'UNAUTHORIZED',
          message: 'Sign in with an authorized account to view this private share link.',
          status: 401,
          retryable: false,
        });
      }
      if (doc.created_by_user_id && doc.created_by_user_id !== user.id) {
        throw new BriefReadyError({
          code: 'FORBIDDEN',
          message: 'You do not have access to this private share link.',
          status: 403,
          retryable: false,
        });
      }
    }

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        {
          request_id: requestId,
          title: doc.title,
          visibility: doc.visibility,
          sections: doc.sections,
          include_source_request: Boolean(doc.include_source_request),
          expires_at: doc.expires_at ? new Date(doc.expires_at).toISOString() : null,
          snapshot: doc.snapshot,
        },
        { status: 200 }
      ),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    return buildApiErrorResponse(request, requestId, error, 'Could not load share link.');
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'write' });
    if (!rl.ok) return rl.response;

    const { token } = await context.params;
    if (!token || token.length < 16 || token.length > 128) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'Invalid share token.',
        status: 400,
        retryable: false,
      });
    }

    if (!isMongoConfigured()) {
      throw new BriefReadyError({
        code: 'PERSISTENCE_UNAVAILABLE',
        message: 'Share links require server database storage, which is not configured on this server.',
        status: 503,
        retryable: false,
      });
    }

    const db = await getMongoDb();
    const tokenHash = hashShareToken(token);
    const doc = await db.collection('shared_snapshots').findOne({ token_hash: tokenHash });
    if (!doc) {
      throw new BriefReadyError({
        code: 'NOT_FOUND',
        message: 'Share link not found.',
        status: 404,
        retryable: false,
      });
    }

    if (doc.created_by_user_id) {
      const user = await tryResolveAuthenticatedUser(request);
      if (!user) {
        throw new BriefReadyError({
          code: 'UNAUTHORIZED',
          message: 'Sign in as the share owner to revoke this link.',
          status: 401,
          retryable: false,
        });
      }
      if (doc.created_by_user_id !== user.id) {
        throw new BriefReadyError({
          code: 'FORBIDDEN',
          message: 'Only the creator can revoke this share link.',
          status: 403,
          retryable: false,
        });
      }
    }

    await db.collection('shared_snapshots').updateOne(
      { token_hash: tokenHash },
      { $set: { revoked: true, revoked_at: new Date() } }
    );

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        {
          request_id: requestId,
          revoked: true,
        },
        { status: 200 }
      ),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    return buildApiErrorResponse(request, requestId, error, 'Could not revoke share link.');
  }
}
