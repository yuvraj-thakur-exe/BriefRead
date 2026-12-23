import { corsPreflightResponse } from '@/lib/http/cors';
import { withOpsReadRoute } from '@/lib/http/ops-route';
import { getOpsOverview } from '@/services/ops-suite.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function GET(request: Request) {
  return withOpsReadRoute(request, (user, url) =>
    getOpsOverview(user, url.searchParams.get('workspace_id'))
  );
}
