# BriefRead / BriefReady Remote MCP Server Setup

Production endpoint: `https://briefread-api.vercel.app/api/mcp`

## Architecture Overview

- **Package Stack:** `mcp-handler@^2` (`2.6.0`), `@modelcontextprotocol/server@^2` (`2.6.0`), `zod@^4`
- **Transport:** Stateless Streamable HTTP (`POST`, `GET`, `DELETE`, `OPTIONS`) compatible with both **MCP `2026-07-28`** (`server/discover`, `resultType`, `ttlMs`, `cacheScope`, `_meta`) and **2025-era Streamable HTTP** (`initialize` -> `notifications/initialized` -> `tools/list` -> `tools/call`).
- **Read-Only Surface (20 Tools):**
  - Projects (`projects:read`): `list_projects`, `get_project`, `search_projects`
  - Tasks (`tasks:read`): `list_tasks`, `get_task`, `search_tasks`
  - Clients (`clients:read`): `list_clients`, `get_client`, `search_clients`
  - Documents (`documents:read`): `list_documents`, `get_document`, `search_documents`
  - Briefs (`briefs:read`): `list_briefs`, `get_brief`, `get_brief_decisions`, `list_confirmed_requirements`, `get_baseline_snapshot`, `list_change_orders`
  - Workspace (`mcp:read`): `get_project_summary`, `list_workspaces`
- **Resources & Prompts:** `briefready://workspace/overview`, `briefready://workspace/scopes`, `scope_review_checklist`, `client_clarification_draft`.

## Required Server Environment Variables

Set these on Vercel (`briefread-api`) and local `.env.local`:

```bash
# Required for MCP token signing & verification (HMAC-SHA256, >= 16 characters; fails closed with 503 if absent)
MCP_TOKEN_SECRET=<strong-random-secret>
# Fallback accepted only if MCP_TOKEN_SECRET is unset:
# API_KEY_VAULT_SECRET=<strong-random-secret>

# Explicit issuer and audience validated on every MCP token
MCP_ISSUER=https://briefread-api.vercel.app
MCP_AUDIENCE=https://briefread-api.vercel.app/api/mcp

# Persistence & RBAC (required for multi-user workspaces and persisted briefs)
SUPABASE_URL=https://<project>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
MONGODB_URI=mongodb+srv://...
```

> Without `SUPABASE_URL` + `MONGODB_URI`, personal workspace metadata and ops entities (`list_projects`, `list_tasks`, `list_clients`, `list_documents`, `get_project_summary`) operate in `runtime_memory` mode, while persisted brief tools (`briefs:read`) return `PERSISTENCE_UNAVAILABLE` (`503`) cleanly.

## Issuing a Scoped MCP Access Token

1. Sign in to the BriefReady Workspace (`https://briefready-unitycodes.web.app/workspace.html#mcp`) or run an OAuth 2.1 PKCE `S256` flow via `/.well-known/oauth-authorization-server`.
2. Select strictly the read-only scopes needed (`mcp:read`, `projects:read`, `tasks:read`, `clients:read`, `documents:read`, `briefs:read`).
3. Mint the token and store it securely in your client environment — the raw token is shown once and only its SHA-256 hash is persisted.

## Client Configuration Examples

### Claude Desktop / Claude Code (`claude_desktop_config.json` / `.mcp.json`)

```json
{
  "mcpServers": {
    "briefready": {
      "type": "http",
      "url": "https://briefread-api.vercel.app/api/mcp",
      "headers": {
        "Authorization": "Bearer ${BRIEFREAD_MCP_TOKEN}"
      }
    }
  }
}
```

### Cursor / VS Code / Windsurf (`mcp.json`)

```json
{
  "mcpServers": {
    "briefready": {
      "url": "https://briefread-api.vercel.app/api/mcp",
      "transport": "streamable-http",
      "headers": {
        "Authorization": "Bearer ${BRIEFREAD_MCP_TOKEN}"
      }
    }
  }
}
```

## Verification Script

```bash
# Unauthenticated discovery & 401 probe only:
node scripts/test-briefread-mcp.mjs

# Full authenticated protocol & read-only tool check:
$env:MCP_ACCESS_TOKEN="<paste-your-newly-issued-token>"
node scripts/test-briefread-mcp.mjs
```
