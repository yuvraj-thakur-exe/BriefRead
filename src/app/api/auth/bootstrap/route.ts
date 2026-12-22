import { NextResponse } from 'next/server';
import { z } from 'zod';
import { BriefReadyError } from '@/lib/ai/types';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  resolveRequestId,
} from '@/lib/http/guard';
import { getPersistenceService } from '@/services/persistence.service';
import { UUIDSchema } from '@/lib/schemas/persistence';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const BootstrapBodySchema = z
  .object({
    preferred_workspace_id: UUIDSchema.optional(),
  })
  .optional();

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const user = await requireAuthenticatedUser(request, { allowMissingProfile: true });
    const rl = await guardRateLimit({
      request,
      requestId,
      tier: 'write',
      userId: user.id || user.firebaseUid || null,
    });
    if (!rl.ok) return rl.response;

    let preferredWorkspaceId: string | undefined;
    const rawText = await request.text();
    if (Buffer.byteLength(rawText, 'utf8') > 16 * 1024) {
      throw new BriefReadyError({
        code: 'REQUEST_TOO_LARGE',
        message: 'Bootstrap payload exceeds 16 KB limit.',
        status: 413,
        retryable: false,
      });
    }
    if (rawText.trim().length > 0) {
      let json: unknown;
      try {
        json = JSON.parse(rawText);
      } catch {
        throw new BriefReadyError({
          code: 'INVALID_REQUEST',
          message: 'Request body must be valid JSON.',
          status: 400,
          retryable: false,
        });
      }
      const parsed = BootstrapBodySchema.safeParse(json);
      if (!parsed.success) {
        throw new BriefReadyError({
          code: 'INVALID_REQUEST',
          message: 'Invalid bootstrap options.',
          status: 400,
          retryable: false,
        });
      }
      preferredWorkspaceId = parsed.data?.preferred_workspace_id;
    }

    const result = await getPersistenceService().bootstrapUserWorkspaces(user, {
      preferredWorkspaceId,
    });
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(result, { status: 200 }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    return buildApiErrorResponse(
      request,
      requestId,
      error,
      'Failed to initialize workspace session.'
    );
  }
}
