import { NextResponse } from 'next/server';
import { z } from 'zod';
import { BriefResponseSchema, MAX_REQUEST_CHARS } from '@/lib/schemas/brief';
import { UUIDSchema } from '@/lib/schemas/persistence';
import { analyzeChangeOrder } from '@/lib/ai/change-order-service';
import { BriefReadyError } from '@/lib/ai/types';
import { buildErrorResponse } from '@/lib/ai/extract-service';
import { requireAuthenticatedUser, requireWorkspaceRole } from '@/lib/auth/request-auth';
import { corsPreflightResponse, withCors } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  guardRateLimit,
  resolveRequestId,
} from '@/lib/http/guard';
import { getPersistenceService } from '@/services/persistence.service';
import { ensureCmsKeysHydrated } from '@/services/key-cms.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

const ChangeOrderRequestSchema = z.object({
  baseline: BriefResponseSchema,
  followup_request: z
    .string()
    .refine((v) => v.trim().length > 0, 'Paste a follow-up client message.')
    .refine((v) => v.length <= MAX_REQUEST_CHARS, 'Follow-up message exceeds character limit.'),
  preferred_provider: z.enum(['gemini', 'groq', 'openrouter']).optional(),
  persist: z.boolean().optional(),
  workspace_id: UUIDSchema.optional(),
  brief_id: z.string().min(1).max(120).optional(),
  store_raw_request: z.boolean().optional(),
});

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  const rl = await guardRateLimit({ request, requestId, tier: 'ai_extract' });
  if (!rl.ok) return rl.response;
  await ensureCmsKeysHydrated();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return withCors(
      request,
      NextResponse.json(
        buildErrorResponse(
          new BriefReadyError({
            code: 'INVALID_REQUEST',
            message: 'Request body must be valid JSON.',
            status: 400,
            retryable: false,
          }),
          requestId
        ),
        { status: 400 }
      )
    );
  }

  const parsed = ChangeOrderRequestSchema.safeParse(body);
  if (!parsed.success) {
    return withCors(
      request,
      NextResponse.json(
        buildErrorResponse(
          new BriefReadyError({
            code: 'INVALID_REQUEST',
            message: parsed.error.issues[0]?.message ?? 'Invalid change-order request.',
            status: 400,
            retryable: false,
          }),
          requestId
        ),
        { status: 400 }
      )
    );
  }

  try {
    const shouldPersist = parsed.data.persist === true;
    if (shouldPersist) {
      if (!parsed.data.workspace_id || !parsed.data.brief_id) {
        throw new BriefReadyError({
          code: 'INVALID_REQUEST',
          message: 'workspace_id and brief_id are required when persist is true.',
          status: 400,
          retryable: false,
        });
      }
      const user = await requireAuthenticatedUser(request);
      await requireWorkspaceRole(user, parsed.data.workspace_id, ['owner', 'admin', 'editor']);
      const result = await analyzeChangeOrder({
        baseline: parsed.data.baseline,
        followupRequest: parsed.data.followup_request,
        preferredProvider: parsed.data.preferred_provider,
        signal: request.signal,
      });
      const idempotencyKey = request.headers.get('idempotency-key') ?? undefined;
      const saved = await getPersistenceService().createChangeOrder(
        user,
        parsed.data.brief_id,
        {
          workspace_id: parsed.data.workspace_id,
          followup_request: parsed.data.followup_request,
          ...(parsed.data.store_raw_request !== undefined
            ? { store_raw_request: parsed.data.store_raw_request }
            : {}),
        },
        idempotencyKey,
        result
      );
      return withCors(
        request,
        NextResponse.json(
          {
            ...result,
            persisted: true,
            change_order_id: saved.change_order.change_order_id,
            change_order: saved.change_order,
          },
          { status: saved.created ? 201 : 200 }
        )
      );
    }

    const result = await analyzeChangeOrder({
      baseline: parsed.data.baseline,
      followupRequest: parsed.data.followup_request,
      preferredProvider: parsed.data.preferred_provider,
      signal: request.signal,
    });
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(result, { status: 200 }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    if (error instanceof BriefReadyError) {
      return withCors(
        request,
        NextResponse.json(
          {
            ...buildErrorResponse(error, requestId),
            ...(error.latestVersion !== undefined ? { latest_version: error.latestVersion } : {}),
            ...(error.details?.blocking_workspaces !== undefined
              ? { blocking_workspaces: error.details.blocking_workspaces }
              : {}),
          },
          { status: error.status }
        )
      );
    }
    return withCors(
      request,
      NextResponse.json(
        buildErrorResponse(
          new BriefReadyError({
            code: 'INTERNAL_ERROR',
            message: 'Change-Order check failed. Your locked baseline is unchanged.',
            status: 500,
            retryable: false,
          }),
          requestId
        ),
        { status: 500 }
      )
    );
  }
}
