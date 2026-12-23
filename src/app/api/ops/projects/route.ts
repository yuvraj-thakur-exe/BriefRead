import { corsPreflightResponse } from '@/lib/http/cors';
import { withOpsReadRoute, withOpsWriteRoute } from '@/lib/http/ops-route';
import { CreateOpsProjectSchema } from '@/lib/schemas/ops-suite';
import { createOpsProject, listOpsProjects } from '@/services/ops-suite.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function GET(request: Request) {
  return withOpsReadRoute(request, (user, url) =>
    listOpsProjects(user, url.searchParams.get('workspace_id'))
  );
}

export async function POST(request: Request) {
  return withOpsWriteRoute(request, CreateOpsProjectSchema, (user, body) =>
    createOpsProject(user, body), 201
  );
}
