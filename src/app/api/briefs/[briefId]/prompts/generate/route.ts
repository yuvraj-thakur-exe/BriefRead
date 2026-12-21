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
import { GeneratePromptRequestSchema } from '@/lib/schemas/decision-workflow';
import { getDecisionWorkflowService } from '@/services/decision-workflow.service';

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
    const rl = await guardRateLimit({ request, requestId, tier: 'ai_prompt_gen' });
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

    let actor: { id?: string | null; name?: string | null } = { id: null, name: 'Local Reviewer' };
    const workspaceId = parsed.data.workspace_id ?? null;
    if (workspaceId) {
      const user = await requireAuthenticatedUser(request);
      await requireWorkspaceRole(user, workspaceId, ['owner', 'admin', 'editor']);
      actor = { id: user.id, name: user.displayName ?? user.email ?? user.id };
    }

    const result = await getDecisionWorkflowService().generatePromptVersion({
      briefId,
      workspaceId,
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
      requestId
    );
  } catch (error) {
    const safeErr =
      error instanceof BriefReadyError
        ? error
        : new BriefReadyError({
            code: 'INTERNAL_ERROR',
            message: 'LLM prompt generation failed unexpectedly.',
            status: 500,
            retryable: true,
          });
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(buildErrorResponse(safeErr, requestId), { status: safeErr.status }),
      requestId
    );
  }
}
