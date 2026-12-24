import { corsPreflightResponse } from '@/lib/http/cors';
import { withOpsReadRoute, withOpsWriteRoute } from '@/lib/http/ops-route';
import { CreateOpsTaskSchema } from '@/lib/schemas/ops-suite';
import { createOpsTask, listOpsTasks } from '@/services/ops-suite.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function GET(request: Request) {
  return withOpsReadRoute(request, (user, url) =>
    listOpsTasks(user, {
      workspaceId: url.searchParams.get('workspace_id'),
      projectId: url.searchParams.get('project_id'),
      status: url.searchParams.get('status'),
      priority: url.searchParams.get('priority'),
    })
  );
}

export async function POST(request: Request) {
  return withOpsWriteRoute(request, CreateOpsTaskSchema, (user, body) =>
    createOpsTask(user, body), 201
  );
}
