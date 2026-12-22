import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { requireAuthenticatedUser, requireWorkspaceRole } from '@/lib/auth/request-auth';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
  tryResolveAuthenticatedUser,
} from '@/lib/http/guard';
import { SaveRequirementsRequestSchema } from '@/lib/schemas/decision-workflow';
import { getDecisionWorkflowService } from '@/services/decision-workflow.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

async function handleSave(
  request: Request,
  context: { params: Promise<{ briefId: string }> }
) {
  const requestId = resolveRequestId(request);
  try {
    const optUser = await tryResolveAuthenticatedUser(request);
    const rl = await guardRateLimit({
      request,
      requestId,
      tier: 'write',
      userId: optUser?.id ?? null,
    });
    if (!rl.ok) return rl.response;

    const { briefId } = await context.params;
    const rawBody = await readBoundedJsonBody(request);
    const parsed = SaveRequirementsRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid requirement update payload.',
        status: 400,
        retryable: false,
      });
    }

    const svc = getDecisionWorkflowService();
    const ownerWorkspaceId = await svc.findOwnerWorkspaceId(briefId);
    const effectiveWorkspaceId = parsed.data.workspace_id ?? ownerWorkspaceId;
    let actor: { id?: string | null; name?: string | null } = { id: null, name: 'Local Reviewer' };

    if (effectiveWorkspaceId) {
      const user = optUser ?? (await requireAuthenticatedUser(request));
      await requireWorkspaceRole(user, effectiveWorkspaceId, ['owner', 'admin', 'editor']);
      if (
        ownerWorkspaceId &&
        parsed.data.workspace_id &&
        ownerWorkspaceId !== parsed.data.workspace_id
      ) {
        throw new BriefReadyError({
          code: 'FORBIDDEN',
          message: 'Brief does not belong to the requested workspace.',
          status: 403,
          retryable: false,
        });
      }
      actor = { id: user.id, name: user.displayName ?? user.email ?? user.id };
    }

    const state = await svc.applyRequirementOperations({
      briefId,
      workspaceId: effectiveWorkspaceId,
      brief: parsed.data.brief,
      projectName: parsed.data.project_name,
      operations: parsed.data.operations,
      actor,
    });

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ state }, { status: 200 }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    return buildApiErrorResponse(
      request,
      requestId,
      error,
      'Requirement operation failed unexpectedly.'
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ briefId: string }> }
) {
  return handleSave(request, context);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ briefId: string }> }
) {
  return handleSave(request, context);
}
