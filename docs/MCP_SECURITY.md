# BriefRead / BriefReady MCP Security Model

## Authentication & Token Verification

- **Strict Token Isolation:** `/api/mcp` accepts only BriefReady-issued MCP access tokens (`typ: "mcp_access"`), verified cryptographically with `HS256` HMAC-SHA256 (`src/lib/auth/mcp-token.ts` + `src/lib/mcp/auth.ts`).
- **No Interchangeable User Tokens:** Firebase ID tokens and Supabase user session JWTs are intentionally rejected on `/api/mcp` (`401 Unauthorized`), preventing broad browser session tokens from being replayed directly against the MCP interface.
- **No Unsigned or Fallback Secrets:**
  - `alg: "none"` and non-`HS256` algorithms are unconditionally rejected.
  - Missing `MCP_TOKEN_SECRET` / `API_KEY_VAULT_SECRET` fails closed with `503 AUTH_NOT_CONFIGURED`; ephemeral in-memory random secrets are never generated.
- **Mandatory Claims Check:** `iss`, `aud` (`/api/mcp`), `exp`, `iat` (max 60s future skew), `nbf`, `sub`, `jti` (revocation list + SHA-256 hash lookup), and `workspace_id` are verified on every request.
- **Header-Only Bearer Transport:** Query parameters (`?token=`, `?access_token=`, `?api_key=`) are rejected with `401` to avoid leaking credentials into HTTP access logs and browser history.

## User & Workspace Authorization

- **Active User Check:** When Supabase is configured, `profiles` is queried per verified `sub`/`firebase_uid`; deleted, suspended, or missing users are rejected (`401`/`403`).
- **Strict Tenant Isolation:**
  - Personal workspaces must match `personal:${claims.sub}` identically.
  - Shared/team UUID workspaces verify membership in `workspace_members` (fail-closed `503` if Supabase is unconfigured).
  - Tool calls accepting `workspace_id` enforce `args.workspace_id === ctx.workspaceId` and otherwise always derive scope exclusively from the verified token claim.

## Strict Per-Resource Read-Only Scopes

- `mcp:read` grants summary/discovery tools (`get_project_summary`, `list_workspaces`, resources, prompts) and **does not** wildcard `projects:read`, `tasks:read`, `clients:read`, `documents:read`, or `briefs:read`.
- Every tool checks its exact domain scope via `assertReadScope(ctx, '<resource>:read')`.
- **Read-Only Surface:** No mutation tools or write scopes (`mcp:write`, `tasks:stage_confirmed`, `briefs:write`) are registered on the MCP endpoint or advertised in `/.well-known/oauth-*`.

## Operational Controls

- **Size & Schema Bounds:** POST payloads are capped at 64 KB (`413 REQUEST_TOO_LARGE`); malformed JSON returns `400`; tool parameters are validated with Zod schemas at runtime.
- **Rate Limiting & Headers:** Per-client/IP `read` tier rate limiting (`429`), strict `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Request-Id`, and origin-restricted CORS headers.
- **Redacted Error & Audit Hygiene:** Only sanitized error codes/messages reach MCP clients; raw bearer tokens, signing keys, and connection strings are never logged or echoed in error payloads or operational audit records (`mcp_audit_events`).
