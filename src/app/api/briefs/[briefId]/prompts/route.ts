import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { buildErrorResponse } from '@/lib/ai/extract-service';
import { requireAuthenticatedUser, requireWorkspaceRole } from '@/lib/auth/request-auth';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';
import { EditPromptVersionRequestSchema } from '@/lib/schemas/decision-workflow';
import { getDecisionWorkflowService } from '@/services/decision-workflow.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

function handleError(request: Request, requestId: string, error: unknown) {
  const safeErr =
    error instanceof BriefReadyError
      ? error
      : new BriefReadyError({
          code: 'INTERNAL_ERROR',
          message: 'Prompt version request failed unexpectedly.',
          status: 500,
          retryable: false,
        });
  return applyStandardSecurityAndTraceHeaders(
    request,
    NextResponse.json(buildErrorResponse(safeErr, requestId), { status: safeErr.status }),
    requestId
  );
}

export async function GET(
  request: Request,
  context: { params: Promise<{ briefId: string }> }
) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'read' });
    if (!rl.ok) return rl.response;

    const { briefId } = await context.params;
    const url = new URL(request.url);
    const workspaceId = url.searchParams.get('workspace_id')?.trim() || null;

    if (workspaceId) {
      const user = await requireAuthenticatedUser(request);
      await requireWorkspaceRole(user, workspaceId, ['owner', 'admin', 'editor', 'viewer']);
    }

    const state = await getDecisionWorkflowService().getOrInitializeState({
      briefId,
      workspaceId,
    });

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        {
          versions: state.prompt_versions,
          generations: state.prompt_generations,
          state,
        },
        { status: 200 }
      ),
      requestId
    );
  } catch (error) {
    return handleError(request, requestId, error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ briefId: string }> }
) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'write' });
    if (!rl.ok) return rl.response;

    const { briefId } = await context.params;
    const rawBody = await readBoundedJsonBody(request, 1024 * 1024);
    const parsed = EditPromptVersionRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid prompt edit payload.',
        status: 400,
        retryable: false,
      });
    }

    let actor: { id?: string | null; name?: string | null } = { id: null, name: 'Local Reviewer' };
    const workspaceId = parsed.data.workspace_id ?? null;
    if (workspaceId) {
      const user = await requireAuthenticatedUser(request);
      await requireWorkspaceRole(user, workspaceId, ['owner', 'admin', 'editor']);
      actor = { id: user.id, name: user.displayName ?? user.email ?? user.id };
    }

    const state = await getDecisionWorkflowService().editPromptVersion({
      briefId,
      workspaceId,
      versionId: parsed.data.version_id,
      sections: parsed.data.sections,
      actor,
    });

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        {
          versions: state.prompt_versions,
          state,
        },
        { status: 200 }
      ),
      requestId
    );
  } catch (error) {
    return handleError(request, requestId, error);
  }
}
