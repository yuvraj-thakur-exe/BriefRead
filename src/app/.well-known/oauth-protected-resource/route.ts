import { NextResponse } from 'next/server';
import { corsPreflightResponse } from '@/lib/http/cors';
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
    scopes_supported: [
      'mcp:read',
      'mcp:write',
      'projects:read',
      'tasks:read',
      'tasks:stage_confirmed',
      'clients:read',
      'documents:read',
    ],
    token_introspection_note:
      'Requires a verified BriefReady Firebase or Supabase user Bearer token; task writes also require human_confirmed: true.',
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
