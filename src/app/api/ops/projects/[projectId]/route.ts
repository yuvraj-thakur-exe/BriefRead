import { corsPreflightResponse } from '@/lib/http/cors';
import { withOpsWriteRoute } from '@/lib/http/ops-route';
import { PatchOpsProjectSchema } from '@/lib/schemas/ops-suite';
import { deleteOpsProject, patchOpsProject } from '@/services/ops-suite.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  const { projectId } = await context.params;
  return withOpsWriteRoute(request, PatchOpsProjectSchema, (user, body) =>
    patchOpsProject(user, projectId, body)
  );
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  const { projectId } = await context.params;
  return withOpsWriteRoute(request, null, (user, _body, url) =>
    deleteOpsProject(user, projectId, url.searchParams.get('workspace_id'))
  );
}
