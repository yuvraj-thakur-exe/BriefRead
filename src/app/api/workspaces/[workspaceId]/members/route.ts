import { NextResponse } from 'next/server';
import { z } from 'zod';
import { BriefReadyError } from '@/lib/ai/types';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';
import {
  InviteRoleSchema,
  UUIDSchema,
  WorkspaceRoleSchema,
} from '@/lib/schemas/persistence';
import { getPersistenceService } from '@/services/persistence.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const InviteMemberBodySchema = z.object({
  email: z.string().email().max(320),
  role: InviteRoleSchema,
});

const UpdateMemberRoleBodySchema = z.object({
  user_id: UUIDSchema,
  role: WorkspaceRoleSchema,
});

const RemoveTargetBodySchema = z
  .object({
    user_id: UUIDSchema.optional(),
    invite_id: UUIDSchema.optional(),
  })
  .refine((value) => Boolean(value.user_id) || Boolean(value.invite_id), {
    message: 'Provide either user_id or invite_id.',
  });

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

function parseWorkspaceId(raw: string): string {
  const parsed = UUIDSchema.safeParse(raw);
  if (!parsed.success) {
    throw new BriefReadyError({
      code: 'INVALID_REQUEST',
      message: 'Invalid workspaceId parameter.',
      status: 400,
      retryable: false,
    });
  }
  return parsed.data;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ workspaceId: string }> }
) {
  const requestId = resolveRequestId(request);
  try {
    const user = await requireAuthenticatedUser(request);
    const rl = await guardRateLimit({ request, requestId, tier: 'read', userId: user.id });
    if (!rl.ok) return rl.response;

    const { workspaceId } = await context.params;
    const validWorkspaceId = parseWorkspaceId(workspaceId);
    const result = await getPersistenceService().listWorkspaceMembersAndInvites(
      user,
      validWorkspaceId
    );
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
      'Workspace member operation failed unexpectedly.'
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ workspaceId: string }> }
) {
  const requestId = resolveRequestId(request);
  try {
    const user = await requireAuthenticatedUser(request);
    const rl = await guardRateLimit({ request, requestId, tier: 'write', userId: user.id });
    if (!rl.ok) return rl.response;

    const { workspaceId } = await context.params;
    const validWorkspaceId = parseWorkspaceId(workspaceId);
    const body = await readBoundedJsonBody(request, 64 * 1024);

    const parsed = InviteMemberBodySchema.safeParse(body);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'Provide a valid email and role (admin, editor, or viewer).',
        status: 400,
        retryable: false,
      });
    }

    const invite = await getPersistenceService().inviteWorkspaceMember(
      user,
      validWorkspaceId,
      parsed.data.email,
      parsed.data.role
    );
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ invite }, { status: 201 }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    return buildApiErrorResponse(
      request,
      requestId,
      error,
      'Workspace member operation failed unexpectedly.'
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ workspaceId: string }> }
) {
  const requestId = resolveRequestId(request);
  try {
    const user = await requireAuthenticatedUser(request);
    const rl = await guardRateLimit({ request, requestId, tier: 'write', userId: user.id });
    if (!rl.ok) return rl.response;

    const { workspaceId } = await context.params;
    const validWorkspaceId = parseWorkspaceId(workspaceId);
    const body = await readBoundedJsonBody(request, 64 * 1024);

    const parsed = UpdateMemberRoleBodySchema.safeParse(body);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'Provide a valid user_id and role.',
        status: 400,
        retryable: false,
      });
    }

    const updated = await getPersistenceService().updateMemberRole(
      user,
      validWorkspaceId,
      parsed.data.user_id,
      parsed.data.role
    );
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(updated, { status: 200 }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    return buildApiErrorResponse(
      request,
      requestId,
      error,
      'Workspace member operation failed unexpectedly.'
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ workspaceId: string }> }
) {
  const requestId = resolveRequestId(request);
  try {
    const user = await requireAuthenticatedUser(request);
    const rl = await guardRateLimit({ request, requestId, tier: 'write', userId: user.id });
    if (!rl.ok) return rl.response;

    const { workspaceId } = await context.params;
    const validWorkspaceId = parseWorkspaceId(workspaceId);

    const url = new URL(request.url);
    let candidate: unknown = {
      user_id: url.searchParams.get('user_id') ?? undefined,
      invite_id: url.searchParams.get('invite_id') ?? undefined,
    };

    if (
      !candidate ||
      (!(candidate as { user_id?: string }).user_id &&
        !(candidate as { invite_id?: string }).invite_id)
    ) {
      candidate = await readBoundedJsonBody(request, 64 * 1024);
    }

    const parsed = RemoveTargetBodySchema.safeParse(candidate);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'Provide either user_id or invite_id to remove.',
        status: 400,
        retryable: false,
      });
    }

    const result = await getPersistenceService().removeMemberOrInvite(user, validWorkspaceId, {
      member_user_id: parsed.data.user_id,
      invite_id: parsed.data.invite_id,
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
      'Workspace member operation failed unexpectedly.'
    );
  }
}
