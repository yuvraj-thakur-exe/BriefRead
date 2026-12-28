import { BriefReadyError } from '@/lib/ai/types';
import { ALL_MCP_SCOPES, type McpAuthContext, type McpScope } from '@/lib/mcp/types';

export function parseScopeList(raw: string | string[] | undefined | null): Set<string> {
  const items = Array.isArray(raw)
    ? raw
    : String(raw ?? '')
        .split(/[\s,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
  return new Set(items);
}

export function sanitizeRequestedScopes(raw: string | string[]): McpScope[] {
  const allowed = new Set<string>(ALL_MCP_SCOPES);
  const parsed = parseScopeList(raw);
  const filtered = Array.from(parsed).filter((s): s is McpScope => allowed.has(s));
  return filtered.length > 0 ? filtered : ['mcp:read'];
}

/**
 * Enforces strict per-resource permission mapping.
 * `mcp:read` does NOT automatically grant access to specific resources
 * (projects:read, tasks:read, clients:read, documents:read, briefs:read).
 */
export function assertReadScope(ctx: McpAuthContext, specificScope: McpScope): void {
  if (ctx.scopes.has(specificScope)) return;
  throw new BriefReadyError({
    code: 'FORBIDDEN',
    message: `Insufficient MCP scope. Requires explicit "${specificScope}".`,
    status: 403,
    retryable: false,
  });
}

/**
 * Ensures caller-supplied workspace filter never widens beyond the token's bound workspace.
 */
export function assertWorkspaceScopeArg(ctx: McpAuthContext, requestedWorkspaceId?: string | null): void {
  if (!requestedWorkspaceId) return;
  if (requestedWorkspaceId.trim() !== ctx.workspaceId) {
    throw new BriefReadyError({
      code: 'FORBIDDEN',
      message: 'Cross-workspace access denied: workspace_id does not match authenticated token workspace.',
      status: 403,
      retryable: false,
    });
  }
}
