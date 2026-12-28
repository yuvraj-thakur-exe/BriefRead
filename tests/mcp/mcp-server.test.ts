import { createHmac, randomUUID } from 'node:crypto';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { GET, POST, DELETE, OPTIONS, createMcpRouteHandlers } from '@/app/api/mcp/route';
import { issueScopedMcpAccessToken, signStandardMcpJwt } from '@/lib/auth/mcp-token';
import type { McpAuthDependencies } from '@/lib/mcp/auth';
import { REGISTERED_MCP_TOOL_NAMES } from '@/lib/mcp/tools';
import { ALL_MCP_SCOPES } from '@/lib/mcp/types';
import {
  createOpsClient,
  createOpsDocument,
  createOpsProject,
  createOpsTask,
} from '@/services/ops-suite.service';
import type { AuthenticatedUser } from '@/lib/auth/request-auth';

const TEST_SIGNING_SECRET = 'test-only-ephemeral-signing-key-unit-suite-01';
const TEST_ISSUER = 'https://briefread-api.vercel.app';
const TEST_AUDIENCE = 'https://briefread-api.vercel.app/api/mcp';
const MCP_URL = TEST_AUDIENCE;

function encodeB64Url(input: unknown): string {
  return Buffer.from(JSON.stringify(input), 'utf8').toString('base64url');
}

function makeTestUser(uid = 'uid_alpha'): AuthenticatedUser {
  return {
    id: uid,
    firebaseUid: uid,
    authProvider: 'firebase',
    email: `${uid}@example.test`,
    emailVerified: true,
    displayName: 'Test Owner',
    avatarUrl: null,
    profile: null,
  };
}

async function parseMcpResponseBody(res: Response) {
  const text = await res.text();
  if (text.trim().startsWith('{')) {
    return JSON.parse(text);
  }
  const dataLines = text
    .split(/\r?\n/)
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).trim())
    .filter(Boolean);
  for (let i = dataLines.length - 1; i >= 0; i--) {
    const line = dataLines[i];
    if (!line) continue;
    try {
      return JSON.parse(line);
    } catch {
      // continue scanning SSE events
    }
  }
  return { rawText: text };
}

function modernPost(token: string, method: string, params: Record<string, unknown> = {}, id: string | number = 1) {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
    'MCP-Protocol-Version': '2026-07-28',
    'Mcp-Method': method,
  };
  if (typeof params.name === 'string' && params.name) {
    headers['Mcp-Name'] = params.name;
  }
  return new Request(MCP_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      jsonrpc: '2.0',
      id,
      method,
      params: {
        ...params,
        _meta: {
          'io.modelcontextprotocol/protocolVersion': '2026-07-28',
          'io.modelcontextprotocol/clientCapabilities': {
            tools: {},
            resources: {},
            prompts: {},
          },
          'io.modelcontextprotocol/clientInfo': {
            name: 'vitest-mcp-client',
            version: '1.0.0',
          },
        },
      },
    }),
  });
}

function legacyPost(token: string, method: string, params: Record<string, unknown> = {}, id: string | number = 1) {
  return new Request(MCP_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id,
      method,
      params,
    }),
  });
}

function buildMcpJwt(
  overrides: Partial<Parameters<typeof signStandardMcpJwt>[0]> & {
    sub: string;
    workspace_id: string;
    scope: string;
    iat: number;
    exp: number;
  }
) {
  return signStandardMcpJwt({
    typ: 'mcp_access',
    jti: randomUUID(),
    email: `${overrides.sub}@example.test`,
    display_name: 'Test Owner',
    iss: TEST_ISSUER,
    aud: TEST_AUDIENCE,
    ...overrides,
  });
}

async function issueAllReadToken(userId = 'uid_alpha', workspaceId?: string) {
  const issued = issueScopedMcpAccessToken({
    sub: userId,
    firebaseUid: userId,
    email: `${userId}@example.test`,
    displayName: 'Test Owner',
    workspaceId: workspaceId ?? `personal:${userId}`,
    label: 'Vitest All-Read Client',
    scope: ALL_MCP_SCOPES.join(' '),
    issuer: TEST_ISSUER,
    audience: TEST_AUDIENCE,
    ttlSeconds: 7 * 24 * 3600,
  });
  return { access_token: issued.accessToken, record: issued.meta };
}

describe('BriefReady Read-Only MCP Server (mcp-handler v2 + @modelcontextprotocol/server)', () => {
  beforeEach(() => {
    process.env.MCP_TOKEN_SECRET = TEST_SIGNING_SECRET;
    process.env.MCP_ISSUER = TEST_ISSUER;
    process.env.MCP_AUDIENCE = TEST_AUDIENCE;
    delete process.env.MONGODB_URI;
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ── 1. Authentication Security Matrix ──────────────────────────────────────

  describe('Authentication & Fail-Closed Security', () => {
    it('rejects missing Authorization header with 401 and WWW-Authenticate', async () => {
      const res = await POST(
        new Request(MCP_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
        })
      );
      expect(res.status).toBe(401);
      expect(res.headers.get('www-authenticate')).toContain('/.well-known/oauth-protected-resource');
    });

    it('rejects malformed Authorization headers and query-param tokens with 401', async () => {
      const malformed = await POST(
        new Request(MCP_URL, {
          method: 'POST',
          headers: { Authorization: 'Basic dXNlcjpwYXNz', 'Content-Type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
        })
      );
      expect(malformed.status).toBe(401);

      const { access_token } = await issueAllReadToken();
      const queryLeak = await POST(
        new Request(`${MCP_URL}?token=${encodeURIComponent(access_token)}`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
        })
      );
      expect(queryLeak.status).toBe(401);
    });

    it('rejects unsigned alg:none JWTs and tampered signatures with 401', async () => {
      const now = Math.floor(Date.now() / 1000);
      const algNoneJwt = `${encodeB64Url({ alg: 'none', typ: 'JWT' })}.${encodeB64Url({
        sub: 'uid_alpha',
        workspace_id: 'personal:uid_alpha',
        scope: 'mcp:read projects:read',
        typ: 'mcp_access',
        iss: TEST_ISSUER,
        aud: TEST_AUDIENCE,
        iat: now,
        exp: now + 3600,
        jti: randomUUID(),
      })}.`;
      const noneRes = await POST(modernPost(algNoneJwt, 'tools/list'));
      expect(noneRes.status).toBe(401);

      const validJwt = buildMcpJwt({
        sub: 'uid_alpha',
        workspace_id: 'personal:uid_alpha',
        scope: 'mcp:read projects:read',
        iat: now,
        exp: now + 3600,
      });
      const tampered = validJwt.slice(0, -4) + 'AAAA';
      const tamperedRes = await POST(modernPost(tampered, 'tools/list'));
      expect(tamperedRes.status).toBe(401);
    });

    it('rejects expired tokens, future iat tokens, and pre-nbf tokens with 401', async () => {
      const now = Math.floor(Date.now() / 1000);
      const expiredJwt = buildMcpJwt({
        sub: 'uid_alpha',
        workspace_id: 'personal:uid_alpha',
        scope: 'mcp:read',
        iat: now - 7200,
        exp: now - 10,
      });
      expect((await POST(modernPost(expiredJwt, 'tools/list'))).status).toBe(401);

      const futureIatJwt = buildMcpJwt({
        sub: 'uid_alpha',
        workspace_id: 'personal:uid_alpha',
        scope: 'mcp:read',
        iat: now + 600,
        exp: now + 3600,
      });
      expect((await POST(modernPost(futureIatJwt, 'tools/list'))).status).toBe(401);

      const earlyNbfJwt = buildMcpJwt({
        sub: 'uid_alpha',
        workspace_id: 'personal:uid_alpha',
        scope: 'mcp:read',
        iat: now,
        nbf: now + 600,
        exp: now + 3600,
      });
      expect((await POST(modernPost(earlyNbfJwt, 'tools/list'))).status).toBe(401);
    });

    it('rejects wrong issuer, wrong audience, wrong typ, missing sub, and Firebase-like user JWTs', async () => {
      const now = Math.floor(Date.now() / 1000);
      const wrongIss = buildMcpJwt({
        sub: 'uid_alpha',
        workspace_id: 'personal:uid_alpha',
        scope: 'mcp:read',
        iss: 'https://evil-issuer.example',
        iat: now,
        exp: now + 3600,
      });
      expect((await POST(modernPost(wrongIss, 'tools/list'))).status).toBe(401);

      const wrongAud = buildMcpJwt({
        sub: 'uid_alpha',
        workspace_id: 'personal:uid_alpha',
        scope: 'mcp:read',
        aud: 'https://wrong-audience.example/api/mcp',
        iat: now,
        exp: now + 3600,
      });
      expect((await POST(modernPost(wrongAud, 'tools/list'))).status).toBe(401);

      // Token with typ !== 'mcp_access' (simulating non-MCP user token signed even with HS256)
      const h = encodeB64Url({ alg: 'HS256', typ: 'JWT' });
      const pWrongTyp = encodeB64Url({
        sub: 'uid_alpha',
        workspace_id: 'personal:uid_alpha',
        scope: 'mcp:read',
        typ: 'firebase_id',
        iss: TEST_ISSUER,
        aud: TEST_AUDIENCE,
        iat: now,
        exp: now + 3600,
        jti: randomUUID(),
      });
      const sigWrongTyp = createHmac('sha256', TEST_SIGNING_SECRET).update(`${h}.${pWrongTyp}`).digest('base64url');
      expect((await POST(modernPost(`${h}.${pWrongTyp}.${sigWrongTyp}`, 'tools/list'))).status).toBe(401);

      // Standard RS256-shaped Firebase/Supabase user token must be rejected immediately
      const rsFake = `${encodeB64Url({ alg: 'RS256', kid: 'fb1' })}.${encodeB64Url({
        sub: 'uid_alpha',
        iss: 'https://securetoken.google.com/briefready',
        aud: 'briefready',
        exp: now + 3600,
      })}.fake_rsa_sig`;
      expect((await POST(modernPost(rsFake, 'tools/list'))).status).toBe(401);

      // Missing sub claim
      const pNoSub = encodeB64Url({
        sub: '',
        workspace_id: 'personal:uid_alpha',
        scope: 'mcp:read',
        typ: 'mcp_access',
        iss: TEST_ISSUER,
        aud: TEST_AUDIENCE,
        iat: now,
        exp: now + 3600,
        jti: randomUUID(),
      });
      const sigNoSub = createHmac('sha256', TEST_SIGNING_SECRET).update(`${h}.${pNoSub}`).digest('base64url');
      expect((await POST(modernPost(`${h}.${pNoSub}.${sigNoSub}`, 'tools/list'))).status).toBe(401);
    });

    it('rejects revoked tokens (401) and fails closed (503) if signing secret is unconfigured', async () => {
      const { access_token, record } = await issueAllReadToken();
      const handlers = createMcpRouteHandlers({
        isTokenRevoked: async (jti) => jti === record.jti,
      });
      const revRes = await handlers.POST(modernPost(access_token, 'tools/list'));
      expect(revRes.status).toBe(401);

      delete process.env.MCP_TOKEN_SECRET;
      delete process.env.API_KEY_VAULT_SECRET;
      const missingKeyRes = await POST(modernPost(access_token, 'tools/list'));
      expect(missingKeyRes.status).toBe(503);
      const errJson = await missingKeyRes.json();
      expect(errJson.error.code).toBe('AUTH_NOT_CONFIGURED');
    });

    it('accepts valid compact HS256 JWT tokens minted by the configured issuer', async () => {
      const now = Math.floor(Date.now() / 1000);
      const jwt = buildMcpJwt({
        sub: 'uid_compact',
        workspace_id: 'personal:uid_compact',
        scope: 'mcp:read projects:read',
        iat: now,
        exp: now + 3600,
      });
      const res = await POST(modernPost(jwt, 'tools/call', { name: 'list_projects', arguments: {} }));
      expect(res.status).toBe(200);
      const body = await parseMcpResponseBody(res);
      expect(body.result.isError).not.toBe(true);
    });
  });

  // ── 2. Protocol & Streamable HTTP Tests (2026-07-28 + 2025-*) ──────────────

  describe('MCP Streamable HTTP Protocol (2026-07-28 & 2025-era)', () => {
    it('serves 2026-07-28 server/discover with cache hints and tools/list with readOnly annotations', async () => {
      const { access_token } = await issueAllReadToken();

      const discRes = await POST(modernPost(access_token, 'server/discover'));
      expect(discRes.status).toBe(200);
      const discJson = await parseMcpResponseBody(discRes);
      expect(discJson.result.resultType).toBe('complete');
      expect(discJson.result.ttlMs).toBe(300_000);
      expect(discJson.result.cacheScope).toBe('public');
      expect(discJson.result._meta['io.modelcontextprotocol/serverInfo'].name).toBe('briefready-mcp');
      expect(discJson.result.supportedVersions).toContain('2026-07-28');

      const listRes = await POST(modernPost(access_token, 'tools/list', {}, 2));
      expect(listRes.status).toBe(200);
      const listJson = await parseMcpResponseBody(listRes);
      expect(listJson.result.ttlMs).toBe(60_000);
      expect(listJson.result.cacheScope).toBe('private');
      expect(listJson.result.tools).toHaveLength(REGISTERED_MCP_TOOL_NAMES.length);

      for (const tool of listJson.result.tools) {
        expect(tool.annotations?.readOnlyHint).toBe(true);
        expect(tool.annotations?.destructiveHint).toBe(false);
        expect(tool.name).not.toMatch(/stage_task|create_document_draft/);
      }
    });

    it('supports legacy 2025-era Client + StreamableHTTPClientTransport handshake end-to-end', async () => {
      const { access_token } = await issueAllReadToken();

      const initRes = await POST(
        legacyPost(access_token, 'initialize', {
          protocolVersion: '2025-11-25',
          capabilities: {},
          clientInfo: { name: 'legacy-probe', version: '1.0.0' },
        })
      );
      expect(initRes.status).toBe(200);
      const initJson = await parseMcpResponseBody(initRes);
      expect(initJson.result.serverInfo.name).toBe('briefready-mcp');

      const client = new Client({ name: 'sdk-compat-client', version: '1.0.0' });
      const transport = new StreamableHTTPClientTransport(new URL(MCP_URL), {
        fetch: async (url, init) => {
          const req = new Request(url, init);
          return POST(req);
        },
        requestInit: {
          headers: {
            Authorization: `Bearer ${access_token}`,
          },
        },
      });

      await client.connect(transport);
      const listed = await client.listTools();
      expect(listed.tools).toHaveLength(REGISTERED_MCP_TOOL_NAMES.length);
      const summary = await client.callTool({ name: 'get_project_summary', arguments: {} });
      expect(summary.isError).not.toBe(true);
      await client.close();
    });

    it('rejects malformed JSON (400), oversized bodies (413), unsupported protocol version (400), unknown tools, and invalid arguments', async () => {
      const { access_token } = await issueAllReadToken();

      const badJsonRes = await POST(
        new Request(MCP_URL, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${access_token}`,
            'Content-Type': 'application/json',
          },
          body: '{not-valid-json',
        })
      );
      expect(badJsonRes.status).toBe(400);

      const hugeRes = await POST(
        new Request(MCP_URL, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', padding: 'x'.repeat(70_000) }),
        })
      );
      expect(hugeRes.status).toBe(413);

      const badProtoRes = await POST(
        new Request(MCP_URL, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${access_token}`,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: 9,
            method: 'tools/list',
            params: {
              _meta: {
                'io.modelcontextprotocol/protocolVersion': '2099-01-01',
                'io.modelcontextprotocol/clientCapabilities': {},
              },
            },
          }),
        })
      );
      expect(badProtoRes.status).toBe(400);

      const unknownToolRes = await POST(
        modernPost(access_token, 'tools/call', { name: 'stage_confirmed_task', arguments: {} }, 10)
      );
      const unknownJson = await parseMcpResponseBody(unknownToolRes);
      expect(unknownJson.error?.code ?? unknownJson.result?.isError).toBeTruthy();

      const badArgsRes = await POST(
        modernPost(access_token, 'tools/call', { name: 'list_projects', arguments: { limit: -5 } }, 11)
      );
      const badArgsJson = await parseMcpResponseBody(badArgsRes);
      expect(badArgsJson.error?.code ?? badArgsJson.result?.isError).toBeTruthy();
    });

    it('handles OPTIONS preflight and authenticates GET/DELETE properly', async () => {
      const optAllowed = await OPTIONS(
        new Request(MCP_URL, {
          method: 'OPTIONS',
          headers: { Origin: 'https://briefready-unitycodes.web.app' },
        })
      );
      expect(optAllowed.status).toBe(204);
      expect(optAllowed.headers.get('access-control-allow-origin')).toBe(
        'https://briefready-unitycodes.web.app'
      );

      expect((await GET(new Request(MCP_URL, { method: 'GET' }))).status).toBe(401);
      expect((await DELETE(new Request(MCP_URL, { method: 'DELETE' }))).status).toBe(401);

      const { access_token } = await issueAllReadToken();
      const authedGet = await GET(
        new Request(MCP_URL, {
          method: 'GET',
          headers: { Authorization: `Bearer ${access_token}` },
        })
      );
      expect(authedGet.status).toBe(405);
    });
  });

  // ── 3. Scope Enforcement, User Lifecycle & Tenant Isolation ────────────────

  describe('Strict Scope Enforcement & Tenant Isolation', () => {
    it('prevents mcp:read from wildcarding resource scopes (projects, tasks, clients, documents, briefs)', async () => {
      const { accessToken } = issueScopedMcpAccessToken({
        sub: 'uid_narrow',
        firebaseUid: 'uid_narrow',
        email: 'uid_narrow@example.test',
        displayName: 'Narrow Scope User',
        workspaceId: 'personal:uid_narrow',
        label: 'Only mcp:read',
        scope: 'mcp:read',
        issuer: TEST_ISSUER,
        audience: TEST_AUDIENCE,
      });

      const okRes = await POST(
        modernPost(accessToken, 'tools/call', { name: 'get_project_summary', arguments: {} })
      );
      const okJson = await parseMcpResponseBody(okRes);
      expect(okJson.result.isError).not.toBe(true);

      for (const toolName of ['list_projects', 'list_tasks', 'list_clients', 'list_documents', 'list_briefs']) {
        const res = await POST(
          modernPost(accessToken, 'tools/call', { name: toolName, arguments: {} })
        );
        const body = await parseMcpResponseBody(res);
        expect(body.result.isError).toBe(true);
        const err = JSON.parse(body.result.content[0].text);
        expect(err.error.code).toBe('FORBIDDEN');
      }
    });

    it('rejects cross-tenant personal workspace spoofing, cross-workspace tool args, non-members, and inactive accounts', async () => {
      const now = Math.floor(Date.now() / 1000);
      const spoofedPersonal = buildMcpJwt({
        sub: 'uid_attacker',
        workspace_id: 'personal:uid_victim',
        scope: 'mcp:read projects:read',
        iat: now,
        exp: now + 3600,
      });
      expect((await POST(modernPost(spoofedPersonal, 'tools/list'))).status).toBe(403);

      const { access_token: userAToken } = await issueAllReadToken('uid_alpha');
      const crossWsCall = await POST(
        modernPost(userAToken, 'tools/call', {
          name: 'list_projects',
          arguments: { workspace_id: 'personal:uid_victim' },
        })
      );
      const crossWsJson = await parseMcpResponseBody(crossWsCall);
      expect(crossWsJson.result.isError).toBe(true);
      expect(JSON.parse(crossWsJson.result.content[0].text).error.code).toBe('FORBIDDEN');

      const teamUuid = '11111111-2222-4333-8444-555555555555';
      const deps: McpAuthDependencies = {
        getUserStatus: async (uid) =>
          uid === 'uid_disabled'
            ? { exists: true, active: false, status: 'disabled' }
            : uid === 'uid_ghost'
              ? { exists: false, active: false }
              : { exists: true, active: true, status: 'active' },
        getWorkspaceMemberRole: async (wsId, uid) =>
          wsId === teamUuid && uid === 'uid_member' ? 'viewer' : null,
      };
      const handlers = createMcpRouteHandlers(deps);

      const disabledJwt = buildMcpJwt({
        sub: 'uid_disabled',
        workspace_id: 'personal:uid_disabled',
        scope: 'mcp:read',
        iat: now,
        exp: now + 3600,
      });
      expect((await handlers.POST(modernPost(disabledJwt, 'tools/list'))).status).toBe(403);

      const ghostJwt = buildMcpJwt({
        sub: 'uid_ghost',
        workspace_id: 'personal:uid_ghost',
        scope: 'mcp:read',
        iat: now,
        exp: now + 3600,
      });
      expect((await handlers.POST(modernPost(ghostJwt, 'tools/list'))).status).toBe(401);

      const nonMemberJwt = buildMcpJwt({
        sub: 'uid_outsider',
        workspace_id: teamUuid,
        scope: 'mcp:read projects:read',
        iat: now,
        exp: now + 3600,
      });
      expect((await handlers.POST(modernPost(nonMemberJwt, 'tools/list'))).status).toBe(403);

      const memberJwt = buildMcpJwt({
        sub: 'uid_member',
        workspace_id: teamUuid,
        scope: 'mcp:read projects:read',
        iat: now,
        exp: now + 3600,
      });
      expect((await handlers.POST(modernPost(memberJwt, 'tools/call', { name: 'list_projects', arguments: {} }))).status).toBe(200);
    });
  });

  // ── 4. Data Retrieval, Pagination & Error Resilience ───────────────────────

  describe('Data Retrieval, Field Hygiene & Unconfigured Brief Persistence', () => {
    it('retrieves seeded projects, tasks, clients, and documents cleanly with workspace isolation', async () => {
      const ownerA = makeTestUser('uid_data_a');
      const ownerB = makeTestUser('uid_data_b');

      const clientA = await createOpsClient(ownerA, {
        name: 'Acme Studio',
        email: 'ops@acme.test',
        company: 'Acme',
        notes: 'Priority client',
      });
      const projA = await createOpsProject(ownerA, {
        name: 'Acme Portal',
        client_id: String(clientA.id),
        stage: 'working',
        currency: 'USD',
      });
      const taskA = await createOpsTask(ownerA, {
        project_id: String(projA.id),
        title: 'Audit auth boundaries',
        status: 'todo',
        priority: 'high',
      });
      const docA = await createOpsDocument(ownerA, {
        project_id: String(projA.id),
        client_id: String(clientA.id),
        doc_type: 'proposal',
        title: 'Acme Security Proposal',
        status: 'draft',
        currency: 'USD',
        content: '# Security Plan',
      });

      // Seed another user's project that MUST NEVER be visible to ownerA
      const secretProjB = await createOpsProject(ownerB, {
        name: 'Secret Victim Project',
        stage: 'working',
        currency: 'USD',
      });

      const { access_token } = await issueAllReadToken('uid_data_a');

      const listRes = await POST(
        modernPost(access_token, 'tools/call', {
          name: 'list_projects',
          arguments: { limit: 10, offset: 0 },
        })
      );
      const listPayload = JSON.parse((await parseMcpResponseBody(listRes)).result.content[0].text);
      expect(listPayload.ok).toBe(true);
      expect(listPayload.items.some((p: { id: string }) => p.id === projA.id)).toBe(true);
      expect(listPayload.items.some((p: { id: string }) => p.id === secretProjB.id)).toBe(false);
      expect(listPayload.items[0]._id).toBeUndefined();

      const getTaskRes = await POST(
        modernPost(access_token, 'tools/call', {
          name: 'get_task',
          arguments: { id: String(taskA.id) },
        })
      );
      const getTaskPayload = JSON.parse((await parseMcpResponseBody(getTaskRes)).result.content[0].text);
      expect(getTaskPayload.task.title).toBe('Audit auth boundaries');

      const getDocRes = await POST(
        modernPost(access_token, 'tools/call', {
          name: 'get_document',
          arguments: { id: String(docA.id) },
        })
      );
      const getDocPayload = JSON.parse((await parseMcpResponseBody(getDocRes)).result.content[0].text);
      expect(getDocPayload.document.title).toBe('Acme Security Proposal');

      const missingRes = await POST(
        modernPost(access_token, 'tools/call', {
          name: 'get_project',
          arguments: { id: 'prj_nonexistent_id' },
        })
      );
      const missingJson = await parseMcpResponseBody(missingRes);
      expect(missingJson.result.isError).toBe(true);
      expect(JSON.parse(missingJson.result.content[0].text).error.code).toBe('NOT_FOUND');

      // Trying to fetch victim project by ID returns NOT_FOUND
      const crossGetRes = await POST(
        modernPost(access_token, 'tools/call', {
          name: 'get_project',
          arguments: { id: String(secretProjB.id) },
        })
      );
      const crossGetJson = await parseMcpResponseBody(crossGetRes);
      expect(crossGetJson.result.isError).toBe(true);
      expect(JSON.parse(crossGetJson.result.content[0].text).error.code).toBe('NOT_FOUND');
    });

    it('returns clean PERSISTENCE_UNAVAILABLE for cloud briefs when DB is unconfigured and never leaks secrets', async () => {
      const { access_token } = await issueAllReadToken('uid_no_db');
      const briefRes = await POST(
        modernPost(access_token, 'tools/call', { name: 'list_briefs', arguments: {} })
      );
      const briefJson = await parseMcpResponseBody(briefRes);
      expect(briefJson.result.isError).toBe(true);
      const parsedText = briefJson.result.content[0].text;
      const errObj = JSON.parse(parsedText);
      expect(errObj.error.code).toBe('PERSISTENCE_UNAVAILABLE');
      expect(parsedText).not.toContain(TEST_SIGNING_SECRET);
      expect(parsedText).not.toContain(access_token);
    });
  });
});
