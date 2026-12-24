import { NextResponse } from 'next/server';
import { corsPreflightResponse } from '@/lib/http/cors';
import { applyStandardSecurityAndTraceHeaders, resolveRequestId } from '@/lib/http/guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function GET(request: Request) {
  const requestId = resolveRequestId(request);
  const origin = new URL(request.url).origin;

  const metadata = {
    issuer: origin,
    authorization_endpoint: `${origin}/api/oauth/authorize`,
    token_endpoint: `${origin}/api/oauth/token`,
    revocation_endpoint: `${origin}/api/oauth/revoke`,
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'personal_access_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    scopes_supported: [
      'mcp:read',
      'mcp:write',
      'projects:read',
      'tasks:read',
      'tasks:stage_confirmed',
      'clients:read',
      'documents:read',
    ],
  };

  return applyStandardSecurityAndTraceHeaders(
    request,
    NextResponse.json(metadata, {
      status: 200,
      headers: { 'Cache-Control': 'public, max-age=300' },
    }),
    requestId
  );
}
