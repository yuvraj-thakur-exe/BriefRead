import { NextResponse } from 'next/server';
import { corsPreflightResponse } from '@/lib/http/cors';
import { ALL_MCP_SCOPES } from '@/lib/mcp/types';
import {
  applyStandardSecurityAndTraceHeaders,
  guardRateLimit,
  resolveRequestId,
} from '@/lib/http/guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

/**
 * RFC 9728 OAuth 2.1 Protected Resource Metadata for BriefReady MCP endpoint.
 * Lets compatible MCP clients discover supported Bearer transport and exact scopes
 * without scraping or guessing.
 */
export async function GET(request: Request) {
  const requestId = resolveRequestId(request);
  const rl = await guardRateLimit({ request, requestId, tier: 'read' });
  if (!rl.ok) return rl.response;

  const origin = new URL(request.url).origin;
  const payload = {
    resource: `${origin}/api/mcp`,
    resource_name: 'BriefReady Workspace MCP Server',
    resource_documentation: `${origin}/policies`,
    authorization_servers: [origin],
    bearer_methods_supported: ['header'],
    scopes_supported: [...ALL_MCP_SCOPES],
    token_introspection_note:
      'Requires a verified BriefReady scoped MCP access token (typ: mcp_access). Read-only per-resource scopes enforced.',
  };

  return applyStandardSecurityAndTraceHeaders(
    request,
    NextResponse.json(payload, {
      status: 200,
      headers: { 'Cache-Control': 'public, max-age=300' },
    }),
    requestId,
    rl.rateLimit.headers
  );
}
