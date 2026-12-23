import { corsPreflightResponse } from '@/lib/http/cors';
import { withOpsReadRoute, withOpsWriteRoute } from '@/lib/http/ops-route';
import { CreateOpsRecordingSchema } from '@/lib/schemas/ops-suite';
import { createOpsRecording, listOpsRecordings } from '@/services/ops-suite.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function GET(request: Request) {
  return withOpsReadRoute(request, (user, url) =>
    listOpsRecordings(user, url.searchParams.get('workspace_id'))
  );
}

export async function POST(request: Request) {
  return withOpsWriteRoute(request, CreateOpsRecordingSchema, (user, body) =>
    createOpsRecording(user, body), 201
  );
}
