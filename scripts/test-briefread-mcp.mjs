#!/usr/bin/env node
/**
 * BriefRead Remote MCP Diagnostic & Verification Runner
 *
 * Usage:
 *   node scripts/test-briefread-mcp.mjs [endpoint]
 *   MCP_ACCESS_TOKEN=<token> node scripts/test-briefread-mcp.mjs [endpoint]
 *
 * Never logs or echoes any bearer token to stdout/stderr.
 */

const MCP_URL = process.argv[2] || process.env.BRIEFREAD_MCP_URL || 'https://briefread-api.vercel.app/api/mcp';
const ACCESS_TOKEN = (process.env.MCP_ACCESS_TOKEN || '').trim();

const FORBIDDEN_WRITE_TOOLS = new Set([
  'stage_confirmed_task',
  'briefready_stage_task',
  'briefready_create_document_draft',
]);

function baseOrigin(endpointUrl) {
  const u = new URL(endpointUrl);
  return u.origin;
}

function parseJsonOrSse(text) {
  const trimmed = String(text || '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return JSON.parse(trimmed);
  }
  const events = [];
  for (const line of trimmed.split(/\r?\n/)) {
    if (!line.startsWith('data:')) continue;
    const raw = line.slice(5).trim();
    if (!raw || raw === '[DONE]') continue;
    try {
      events.push(JSON.parse(raw));
    } catch {
      // skip non-JSON SSE keep-alive lines
    }
  }
  return events[events.length - 1] ?? null;
}

async function postJsonRpc(token, body, protocolVersionHeader) {
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
  };
  if (protocolVersionHeader) {
    headers['MCP-Protocol-Version'] = protocolVersionHeader;
    if (body?.method) headers['Mcp-Method'] = String(body.method);
    if (typeof body?.params?.name === 'string' && body.params.name) {
      headers['Mcp-Name'] = body.params.name;
    }
  }
  const res = await fetch(MCP_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const text = await res.text();
  const parsed = parseJsonOrSse(text);
  return { status: res.status, headers: res.headers, parsed, rawText: text };
}

function assert(cond, message) {
  if (!cond) {
    throw new Error(message);
  }
}

async function run() {
  const origin = baseOrigin(MCP_URL);
  console.log(`Target MCP endpoint: ${MCP_URL}`);

  // 1. Unauthenticated request must fail closed with 401 + WWW-Authenticate
  const unauthRes = await fetch(MCP_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 'probe-unauth', method: 'tools/list', params: {} }),
  });
  assert(unauthRes.status === 401, `Expected 401 for unauthenticated POST, got ${unauthRes.status}`);
  const wwwAuth = unauthRes.headers.get('www-authenticate') || '';
  assert(
    wwwAuth.includes('oauth-protected-resource'),
    `Missing OAuth protected resource hint in WWW-Authenticate: ${wwwAuth}`
  );
  console.log('PASS [security] Unauthenticated POST -> 401 with WWW-Authenticate discovery hint');

  // 2. OAuth metadata must be strictly read-only
  const metaRes = await fetch(`${origin}/.well-known/oauth-protected-resource`);
  assert(metaRes.status === 200, `Expected 200 on protected resource metadata, got ${metaRes.status}`);
  const metaJson = await metaRes.json();
  assert(Array.isArray(metaJson.scopes_supported), 'Metadata missing scopes_supported');
  assert(
    !metaJson.scopes_supported.includes('mcp:write') &&
      !metaJson.scopes_supported.includes('tasks:stage_confirmed') &&
      !metaJson.scopes_supported.includes('briefs:write'),
    `Metadata still advertises write scopes: ${metaJson.scopes_supported.join(', ')}`
  );
  console.log(`PASS [discovery] Protected resource metadata read-only scopes: ${metaJson.scopes_supported.join(', ')}`);

  if (!ACCESS_TOKEN) {
    console.log('INFO [auth] MCP_ACCESS_TOKEN not supplied; skipping authenticated checks (exiting clean for unauthenticated probe).');
    return;
  }

  // 3. Modern 2026-07-28 server/discover
  const discover = await postJsonRpc(
    ACCESS_TOKEN,
    {
      jsonrpc: '2.0',
      id: 'discover-2026',
      method: 'server/discover',
      params: {
        _meta: {
          'io.modelcontextprotocol/protocolVersion': '2026-07-28',
          'io.modelcontextprotocol/clientCapabilities': { tools: {}, resources: {}, prompts: {} },
          'io.modelcontextprotocol/clientInfo': { name: 'briefread-mcp-verifier', version: '1.0.0' },
        },
      },
    },
    '2026-07-28'
  );
  assert(discover.status === 200, `Expected 200 on 2026-07-28 server/discover, got ${discover.status}`);
  assert(
    discover.parsed?.result?.resultType === 'complete',
    `Unexpected server/discover resultType: ${JSON.stringify(discover.parsed?.result)}`
  );
  assert(
    typeof discover.parsed?.result?.ttlMs === 'number' && discover.parsed?.result?.cacheScope === 'public',
    'server/discover missing SEP-2549 ttlMs / cacheScope fields'
  );
  console.log('PASS [2026-07-28] server/discover -> complete + cache hints');

  // 4. Legacy 2025-11-25 initialize -> notifications/initialized compatibility
  const init2025 = await postJsonRpc(
    ACCESS_TOKEN,
    {
      jsonrpc: '2.0',
      id: 'init-2025',
      method: 'initialize',
      params: {
        protocolVersion: '2025-11-25',
        capabilities: {},
        clientInfo: { name: 'briefread-mcp-verifier-legacy', version: '1.0.0' },
      },
    }
  );
  assert(init2025.status === 200, `Expected 200 on 2025-11-25 initialize, got ${init2025.status}`);
  assert(
    init2025.parsed?.result?.serverInfo?.name === 'briefready-mcp',
    `Unexpected serverInfo.name: ${init2025.parsed?.result?.serverInfo?.name}`
  );
  console.log('PASS [2025-11-25] legacy initialize handshake');

  // 5. tools/list & strict read-only tool verification
  const toolsList = await postJsonRpc(
    ACCESS_TOKEN,
    {
      jsonrpc: '2.0',
      id: 'tools-list',
      method: 'tools/list',
      params: {
        _meta: {
          'io.modelcontextprotocol/protocolVersion': '2026-07-28',
          'io.modelcontextprotocol/clientCapabilities': { tools: {} },
        },
      },
    },
    '2026-07-28'
  );
  assert(toolsList.status === 200, `Expected 200 on tools/list, got ${toolsList.status}`);
  const tools = toolsList.parsed?.result?.tools;
  assert(Array.isArray(tools) && tools.length >= 20, `Expected >=20 read-only tools, got ${tools?.length}`);
  for (const tool of tools) {
    assert(!FORBIDDEN_WRITE_TOOLS.has(tool.name), `Write tool leaked into tools/list: ${tool.name}`);
  }
  console.log(`PASS [tools/list] ${tools.length} strictly read-only tools listed`);

  // 6. Safe read-only tool call
  const summaryCall = await postJsonRpc(
    ACCESS_TOKEN,
    {
      jsonrpc: '2.0',
      id: 'summary-call',
      method: 'tools/call',
      params: {
        name: 'get_project_summary',
        arguments: {},
        _meta: {
          'io.modelcontextprotocol/protocolVersion': '2026-07-28',
          'io.modelcontextprotocol/clientCapabilities': { tools: {} },
        },
      },
    },
    '2026-07-28'
  );
  assert(summaryCall.status === 200, `Expected 200 on tools/call get_project_summary, got ${summaryCall.status}`);
  assert(summaryCall.parsed?.result?.isError !== true, `get_project_summary returned tool error: ${JSON.stringify(summaryCall.parsed)}`);
  console.log('PASS [tools/call] get_project_summary succeeded');
}

run().catch((err) => {
  console.error('FAIL:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
