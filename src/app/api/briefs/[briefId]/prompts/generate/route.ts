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
import { GeneratePromptRequestSchema } from '@/lib/schemas/decision-workflow';
import { getDecisionWorkflowService } from '@/services/decision-workflow.service';
import { ensureCmsKeysHydrated } from '@/services/key-cms.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ briefId: string }> }
) {
  const requestId = resolveRequestId(request);
  try {
    await ensureCmsKeysHydrated();
    const optUser = await tryResolveAuthenticatedUser(request);
    const rl = await guardRateLimit({
      request,
      requestId,
      tier: 'ai_prompt_gen',
      userId: optUser?.id ?? null,
    });
    if (!rl.ok) return rl.response;

    const { briefId } = await context.params;
    const rawBody = await readBoundedJsonBody(request, 1024 * 1024);
    const parsed = GeneratePromptRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid prompt generation request.',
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

    const result = await svc.generatePromptVersion({
      briefId,
      workspaceId: effectiveWorkspaceId,
      brief: parsed.data.brief,
      workflowStateOverride: parsed.data.workflow_state,
      projectName: parsed.data.project_name,
      mode: parsed.data.mode,
      additionalInstructions: parsed.data.additional_instructions,
      technicalPreferences: parsed.data.technical_preferences,
      targetSectionId: parsed.data.target_section_id,
      baseVersionId: parsed.data.base_version_id,
      persist: parsed.data.persist,
      routerOptions: {
        preferredProvider: parsed.data.preferred_provider,
        allowCloudFallback: parsed.data.allow_cloud_fallback,
      },
      actor,
    });

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        {
          version: result.version,
          state: result.state,
          regenerated_once: result.regeneratedOnce,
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
      'LLM prompt generation failed unexpectedly.'
    );
  }
}
