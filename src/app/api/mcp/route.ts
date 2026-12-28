import type { AuthInfo } from '@modelcontextprotocol/server';
import { OAuthError, OAuthErrorCode } from '@modelcontextprotocol/server';
import { createMcpHandler, withMcpAuth } from 'mcp-handler';
import { BriefReadyError } from '@/lib/ai/types';
import { recordMcpAuditEvent } from '@/lib/auth/mcp-token';
import { buildCorsHeaders, corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  getRequestLatencyMs,
  guardRateLimit,
  resolveRequestId,
} from '@/lib/http/guard';
import {
  authenticateMcpRequest,
  toMcpAuthInfo,
  type McpAuthDependencies,
} from '@/lib/mcp/auth';
import { registerBriefReadyMcpSurface } from '@/lib/mcp/server';
import type { McpAuthContext } from '@/lib/mcp/types';
import { isMongoConfigured } from '@/lib/mongodb/client';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MCP_SERVER_VERSION = '2.6.0';
const MAX_MCP_BODY_BYTES = 64 * 1024;

function extractMethodAndToolName(parsedBody: unknown): {
  method: string;
  toolName: string | null;
} {
  if (!parsedBody || typeof parsedBody !== 'object') {
    return { method: 'http_request', toolName: null };
  }
  const obj = parsedBody as Record<string, unknown>;
  const method = typeof obj.method === 'string' ? obj.method : 'http_request';
  const params = obj.params as Record<string, unknown> | undefined;
  const toolName =
    method === 'tools/call' && typeof params?.name === 'string' ? params.name : null;
  return { method, toolName };
}

function withAcceptedLegacyHeaders(request: Request, parsedBody: unknown): Request {
  if (request.method !== 'POST') return request;
  const protoHeader = request.headers.get('mcp-protocol-version');
  const params = (parsedBody as Record<string, unknown> | null)?.params as
    | Record<string, unknown>
    | undefined;
  const hasModernEnvelope =
    Boolean(params && typeof params._meta === 'object' && params._meta !== null) ||
    protoHeader === '2026-07-28';

  if (hasModernEnvelope) {
    return request;
  }

  const accept = (request.headers.get('accept') ?? '').toLowerCase();
  if (accept.includes('application/json') && accept.includes('text/event-stream')) {
    return request;
  }

  const headers = new Headers(request.headers);
  headers.set('Accept', 'application/json, text/event-stream');
  const auth = (request as Request & { auth?: AuthInfo }).auth;
  const patched = new Request(request, { headers });
  if (auth) {
    Object.defineProperty(patched, 'auth', { value: auth, enumerable: false });
  }
  return patched;
}

export function createMcpRouteHandlers(authDeps?: McpAuthDependencies) {
  const mcpHandler = createMcpHandler(
    (server) => {
      registerBriefReadyMcpSurface(server);
    },
    {
      serverInfo: {
        name: 'briefready-mcp',
        version: MCP_SERVER_VERSION,
      },
      instructions:
        'BriefReady read-only scoping MCP server. Requires a verified mcp_access Bearer token and enforces strict workspace isolation and individual read scopes.',
      telemetry: false,
      cacheHints: {
        'server/discover': { ttlMs: 300_000, cacheScope: 'public' },
        'tools/list': { ttlMs: 60_000, cacheScope: 'private' },
        'resources/list': { ttlMs: 60_000, cacheScope: 'private' },
        'prompts/list': { ttlMs: 60_000, cacheScope: 'private' },
      },
    }
  );

  interface RequestMeta {
    requestId: string;
    authCtx?: McpAuthContext;
    authFailure?: BriefReadyError;
    method: string;
    toolName: string | null;
  }

  const metaByRequest = new WeakMap<Request, RequestMeta>();

  const guardedInnerHandler = async (req: Request): Promise<Response> => {
    const meta = metaByRequest.get(req);
    const requestId = meta?.requestId ?? resolveRequestId(req);
    let parsedBody: unknown;

    if (req.method === 'POST') {
      const contentLength = Number(req.headers.get('content-length') ?? '0');
      if (Number.isFinite(contentLength) && contentLength > MAX_MCP_BODY_BYTES) {
        return buildApiErrorResponse(
          req,
          requestId,
          new BriefReadyError({
            code: 'REQUEST_TOO_LARGE',
            message: `Payload exceeds the ${Math.round(MAX_MCP_BODY_BYTES / 1024)} KB MCP body limit.`,
            status: 413,
            retryable: false,
          }),
          'Request entity too large.'
        );
      }

      const rawText = await req.clone().text();
      if (new TextEncoder().encode(rawText).byteLength > MAX_MCP_BODY_BYTES) {
        return buildApiErrorResponse(
          req,
          requestId,
          new BriefReadyError({
            code: 'REQUEST_TOO_LARGE',
            message: `Payload exceeds the ${Math.round(MAX_MCP_BODY_BYTES / 1024)} KB MCP body limit.`,
            status: 413,
            retryable: false,
          }),
          'Request entity too large.'
        );
      }

      if (!rawText.trim()) {
        return buildApiErrorResponse(
          req,
          requestId,
          new BriefReadyError({
            code: 'INVALID_REQUEST',
            message: 'MCP POST request body must contain a JSON-RPC payload.',
            status: 400,
            retryable: false,
          }),
          'Invalid JSON-RPC payload.'
        );
      }

      try {
        parsedBody = JSON.parse(rawText);
      } catch {
        return buildApiErrorResponse(
          req,
          requestId,
          new BriefReadyError({
            code: 'INVALID_REQUEST',
            message: 'Request body must be valid JSON.',
            status: 400,
            retryable: false,
          }),
          'Invalid JSON payload.'
        );
      }

      const info = extractMethodAndToolName(parsedBody);
      if (meta) {
        meta.method = info.method;
        meta.toolName = info.toolName;
      }
    } else if (meta) {
      meta.method = req.method;
    }

    const forwardReq = withAcceptedLegacyHeaders(req, parsedBody);
    return mcpHandler(forwardReq);
  };

  const authedHandler = withMcpAuth(
    guardedInnerHandler,
    async (req) => {
      const meta = metaByRequest.get(req);
      const requestId = meta?.requestId ?? resolveRequestId(req);
      try {
        const authCtx = await authenticateMcpRequest(req, requestId, authDeps);
        if (meta) meta.authCtx = authCtx;
        const header = req.headers.get('authorization') ?? '';
        const rawToken = header.replace(/^Bearer\s+/i, '').trim();
        return toMcpAuthInfo(authCtx, rawToken);
      } catch (err) {
        const safeErr =
          err instanceof BriefReadyError
            ? err
            : new BriefReadyError({
                code: 'UNAUTHORIZED',
                message: 'Invalid MCP access token.',
                status: 401,
                retryable: false,
              });
        if (meta) meta.authFailure = safeErr;
        if (safeErr.status === 403) {
          throw new OAuthError(OAuthErrorCode.InsufficientScope, safeErr.message);
        }
        throw new OAuthError(OAuthErrorCode.InvalidToken, safeErr.message);
      }
    },
    {
      required: true,
      resourceMetadataPath: '/.well-known/oauth-protected-resource',
      requiredScopes: ['mcp:read'],
    }
  );

  async function handle(request: Request): Promise<Response> {
    const requestId = resolveRequestId(request);
    const meta: RequestMeta = {
      requestId,
      method: request.method,
      toolName: null,
    };
    metaByRequest.set(request, meta);

    const rl = await guardRateLimit({ request, requestId, tier: 'read' });
    if (!rl.ok) {
      return rl.response;
    }

    const storageMode = isMongoConfigured() ? 'durable_db' : 'runtime_memory';
    const extraHeaders = {
      ...rl.rateLimit.headers,
      'X-Storage-Mode': storageMode,
    };

    try {
      const response = await authedHandler(request);

      if (meta.authFailure && meta.authFailure.status === 503) {
        const failRes = buildApiErrorResponse(
          request,
          requestId,
          meta.authFailure,
          meta.authFailure.message,
          extraHeaders
        );
        void recordMcpAuditEvent({
          request_id: requestId,
          jti: null,
          owner_user_id: null,
          workspace_id: 'unknown',
          method: meta.method,
          tool_name: meta.toolName,
          status: 'error',
          error_code: meta.authFailure.code,
          latency_ms: getRequestLatencyMs(request),
        });
        return failRes;
      }

      if (meta.authFailure) {
        void recordMcpAuditEvent({
          request_id: requestId,
          jti: null,
          owner_user_id: null,
          workspace_id: 'unknown',
          method: meta.method,
          tool_name: meta.toolName,
          status: 'denied',
          error_code: meta.authFailure.code,
          latency_ms: getRequestLatencyMs(request),
        });
      } else if (meta.authCtx) {
        void recordMcpAuditEvent({
          request_id: requestId,
          jti: meta.authCtx.tokenJti,
          owner_user_id: meta.authCtx.user.id,
          workspace_id: meta.authCtx.workspaceId,
          method: meta.method,
          tool_name: meta.toolName,
          status: response.ok ? 'ok' : 'error',
          error_code: response.ok ? null : `HTTP_${response.status}`,
          latency_ms: getRequestLatencyMs(request),
        });
      }

      const headers = new Headers(response.headers);
      const corsHeaders = buildCorsHeaders(request);
      for (const [k, v] of Object.entries(corsHeaders)) {
        headers.set(k, v);
      }
      const nextRes = new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
      return applyStandardSecurityAndTraceHeaders(request, nextRes, requestId, extraHeaders);
    } catch (err) {
      void recordMcpAuditEvent({
        request_id: requestId,
        jti: meta.authCtx?.tokenJti ?? null,
        owner_user_id: meta.authCtx?.user.id ?? null,
        workspace_id: meta.authCtx?.workspaceId ?? 'unknown',
        method: meta.method,
        tool_name: meta.toolName,
        status: 'error',
        error_code: err instanceof BriefReadyError ? err.code : 'INTERNAL_ERROR',
        latency_ms: getRequestLatencyMs(request),
      });
      return buildApiErrorResponse(
        request,
        requestId,
        err,
        'MCP request failed.',
        extraHeaders
      );
    }
  }

  return {
    GET: handle,
    POST: handle,
    DELETE: handle,
    OPTIONS: async (request: Request) => corsPreflightResponse(request),
  };
}

const defaultHandlers = createMcpRouteHandlers();

export async function GET(request: Request) {
  return defaultHandlers.GET(request);
}

export async function POST(request: Request) {
  return defaultHandlers.POST(request);
}

export async function DELETE(request: Request) {
  return defaultHandlers.DELETE(request);
}

export async function OPTIONS(request: Request) {
  return defaultHandlers.OPTIONS(request);
}
