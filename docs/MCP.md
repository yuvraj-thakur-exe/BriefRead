# BriefReady Remote MCP Server

Production remote Model Context Protocol (MCP) server for BriefReady, built with the official `@modelcontextprotocol/sdk` (`1.32.3`) using stateless Streamable HTTP transport for Vercel serverless execution.

## Endpoint

- **Production MCP URL:** `https://briefread-api.vercel.app/api/mcp`
- **OAuth 2.1 Protected Resource Metadata (RFC 9728):** `https://briefread-api.vercel.app/.well-known/oauth-protected-resource`
- **OAuth 2.1 Authorization Server Metadata (RFC 8414):** `https://briefread-api.vercel.app/.well-known/oauth-authorization-server`

## Transport Behavior

- `POST /api/mcp` — Handles MCP JSON-RPC 2.0 requests (`initialize`, `notifications/initialized`, `tools/list`, `tools/call`, `resources/list`, `resources/read`, `prompts/list`, `prompts/get`) via `WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })`.
- `GET /api/mcp` — Returns `405 Method Not Allowed` (stateless transport; no persistent SSE stream).
- `DELETE /api/mcp` — Returns `405 Method Not Allowed` (no process-local session state).
- `OPTIONS /api/mcp` — CORS preflight.
- Max request body: `64 KB` (`413 Payload Too Large` above limit).
- Response headers include `X-Storage-Mode` (`durable_db` or `runtime_memory`), `X-Response-Time-Ms`, and `X-Request-Id`.

## Authentication & Token Lifecycle

All requests require `Authorization: Bearer <token>`. Query-string credentials (`?token=`, `?access_token=`, `?api_key=`, `?authorization=`) are rejected with `401`.

### Token Management Endpoints

Requires a signed-in BriefReady Firebase/Supabase Bearer JWT:

- `GET /api/mcp/tokens` — List token metadata (no plaintext, no `token_hash`).
- `POST /api/mcp/tokens` — Mint a scoped `brmcp_*` token (`label`, `scopes`, `ttl_days` 1–90). Returns plaintext **once** with `Cache-Control: no-store`.
- `POST /api/mcp/tokens/[jti]` — `{ "action": "rotate" }` invalidates old token and returns replacement once.
- `DELETE /api/mcp/tokens/[jti]` — Immediately revokes an owned token.

Tokens are HMAC-SHA256 signed with `iss`, `aud`, `exp`, `jti`, `sub`, `workspace_id`, and `scope`, and stored strictly as SHA-256 hashes in `public.mcp_tokens` (Supabase migration `010_mcp_tokens.sql` / `ALL_001_to_010_bundle.sql`) / MongoDB `mcp_tokens` collection (`scripts/mongo/indexes.ts`).

### Scopes

| Scope | Permission |
| --- | --- |
| `mcp:read` | General read access across read tools |
| `mcp:write` | Master write gate (must be paired with a specific write scope) |
| `projects:read` | List, get, and search projects |
| `tasks:read` | List, get, and search tasks |
| `tasks:stage_confirmed` | Stage confirmed tasks (requires `mcp:write` + `human_confirmed: true`) |
| `clients:read` | List, get, and search clients |
| `documents:read` | List, get, and search documents |
| `briefs:read` | Read briefs, decisions, confirmed requirements, baselines, and change orders |
| `briefs:write` | Create document drafts (requires `mcp:write` + `human_confirmed: true`) |

### Multi-Tenant Isolation

Every tool call locks `workspace_id` strictly to the verified authentication context (`claims.workspace_id` or `personal:${user.id}`). Callers cannot override workspace ownership via arguments or headers.

## Registered Tools, Resources & Prompts

- **Tools (28 total, including 7 backward-compat `briefready_*` aliases):** Projects (`list_projects`, `get_project`, `search_projects`), Tasks (`list_tasks`, `get_task`, `search_tasks`, `stage_confirmed_task`), Clients (`list_clients`, `get_client`, `search_clients`), Documents (`list_documents`, `get_document`, `search_documents`), Overview (`get_project_summary`, `list_workspaces`), Briefs (`list_briefs`, `get_brief`, `get_brief_decisions`, `list_confirmed_requirements`, `get_baseline_snapshot`, `list_change_orders`), plus aliases (`briefready_list_projects`, `briefready_list_tasks`, `briefready_list_clients`, `briefready_list_documents`, `briefready_get_project_summary`, `briefready_stage_task`, `briefready_create_document_draft`).
- **Resources:** `briefready://workspace/overview`, `briefready://workspace/scopes`.
- **Prompts:** `scope_review_checklist`, `client_clarification_draft`.

## Environment Variables

```env
MCP_ISSUER=https://briefread-api.vercel.app
MCP_AUDIENCE=https://briefread-api.vercel.app/api/mcp
MCP_TOKEN_SECRET=
```

*(Never commit real secrets. Falls back to `API_KEY_VAULT_SECRET` if `MCP_TOKEN_SECRET` is unset.)*

## Client Configuration (`mcp.json`)

```json
{
  "mcpServers": {
    "briefready": {
      "url": "https://briefread-api.vercel.app/api/mcp",
      "headers": {
        "Authorization": "Bearer <YOUR_SCOPED_MCP_TOKEN>"
      }
    }
  }
}
```

## Testing & Inspector

```bash
npm run test -- tests/mcp/mcp-server.test.ts tests/integrations-mcp-calendar.test.ts
npx -y @modelcontextprotocol/inspector --cli https://briefread-api.vercel.app/api/mcp --transport http --header "Authorization: Bearer <YOUR_SCOPED_MCP_TOKEN>" --method tools/list
```
