import { NextResponse } from 'next/server';
import { z } from 'zod';
import { BriefReadyError } from '@/lib/ai/types';
import { issuePkceAuthorizationCode } from '@/lib/auth/mcp-token';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';
import { sanitizeRequestedScopes } from '@/lib/mcp/permissions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const AuthorizeRequestSchema = z.object({
  client_id: z.string().trim().min(2).max(120),
  redirect_uri: z.string().url().max(400),
  scope: z.string().trim().max(240).default('mcp:read projects:read tasks:read clients:read documents:read briefs:read'),
  state: z.string().max(200).optional(),
  code_challenge: z.string().trim().min(32).max(160),
  code_challenge_method: z.literal('S256'),
  approved: z.literal(true),
  workspace_id: z.string().trim().max(120).optional(),
});

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = url.origin;
  const target = new URL('/workspace.html', origin);
  target.hash = 'mcp';
  for (const k of ['client_id', 'redirect_uri', 'scope', 'state', 'code_challenge', 'code_challenge_method']) {
    const val = url.searchParams.get(k);
    if (val) target.searchParams.set(`oauth_${k}`, val);
  }
  return NextResponse.redirect(target, 302);
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'write' });
    if (!rl.ok) return rl.response;

    const user = await requireAuthenticatedUser(request);
    const raw = await readBoundedJsonBody(request, 32 * 1024);
    const parsed = AuthorizeRequestSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid OAuth 2.1 PKCE authorization request.',
        status: 400,
        retryable: false,
      });
    }

    const origin = new URL(request.url).origin.replace(/\/+$/, '');
    const safeScopes = sanitizeRequestedScopes(parsed.data.scope).join(' ');
    const code = issuePkceAuthorizationCode({
      sub: user.id,
      firebaseUid: user.firebaseUid,
      email: user.email,
      displayName: user.displayName,
      clientId: parsed.data.client_id,
      redirectUri: parsed.data.redirect_uri,
      scope: safeScopes,
      codeChallenge: parsed.data.code_challenge,
      workspaceId: `personal:${user.id}`,
      issuer: origin,
    });

    const redirectUrl = new URL(parsed.data.redirect_uri);
    redirectUrl.searchParams.set('code', code);
    if (parsed.data.state) redirectUrl.searchParams.set('state', parsed.data.state);

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        {
          request_id: requestId,
          code,
          redirect_to: redirectUrl.toString(),
          expires_in: 300,
        },
        { status: 200 }
      ),
      requestId,
      rl.rateLimit.headers
    );
  } catch (err) {
    return buildApiErrorResponse(request, requestId, err, 'OAuth authorization failed.');
  }
}
