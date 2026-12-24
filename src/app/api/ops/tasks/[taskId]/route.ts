import { corsPreflightResponse } from '@/lib/http/cors';
import { withOpsWriteRoute } from '@/lib/http/ops-route';
import { PatchOpsTaskSchema } from '@/lib/schemas/ops-suite';
import { deleteOpsTask, patchOpsTask } from '@/services/ops-suite.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ taskId: string }> }
) {
  const { taskId } = await context.params;
  return withOpsWriteRoute(request, PatchOpsTaskSchema, (user, body) =>
    patchOpsTask(user, taskId, body)
  );
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ taskId: string }> }
) {
  const { taskId } = await context.params;
  return withOpsWriteRoute(request, null, (user, _body, url) =>
    deleteOpsTask(user, taskId, url.searchParams.get('workspace_id'))
  );
}
