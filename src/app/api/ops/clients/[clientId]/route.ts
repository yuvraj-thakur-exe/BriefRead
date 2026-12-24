import { corsPreflightResponse } from '@/lib/http/cors';
import { withOpsWriteRoute } from '@/lib/http/ops-route';
import { PatchClientSchema } from '@/lib/schemas/ops-suite';
import { deleteOpsClient, patchOpsClient } from '@/services/ops-suite.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ clientId: string }> }
) {
  const { clientId } = await context.params;
  return withOpsWriteRoute(request, PatchClientSchema, (user, body) =>
    patchOpsClient(user, clientId, body)
  );
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ clientId: string }> }
) {
  const { clientId } = await context.params;
  return withOpsWriteRoute(request, null, (user, _body, url) =>
    deleteOpsClient(user, clientId, url.searchParams.get('workspace_id'))
  );
}
