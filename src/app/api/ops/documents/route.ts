import { corsPreflightResponse } from '@/lib/http/cors';
import { withOpsReadRoute, withOpsWriteRoute } from '@/lib/http/ops-route';
import { CreateOpsDocumentSchema } from '@/lib/schemas/ops-suite';
import { createOpsDocument, listOpsDocuments } from '@/services/ops-suite.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function GET(request: Request) {
  return withOpsReadRoute(request, (user, url) =>
    listOpsDocuments(user, {
      workspaceId: url.searchParams.get('workspace_id'),
      docType: url.searchParams.get('doc_type'),
    })
  );
}

export async function POST(request: Request) {
  return withOpsWriteRoute(request, CreateOpsDocumentSchema, (user, body) =>
    createOpsDocument(user, body), 201
  );
}
