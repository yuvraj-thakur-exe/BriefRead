import type { AuthenticatedUser } from '@/lib/auth/request-auth';

export const ALL_MCP_SCOPES = [
  'mcp:read',
  'projects:read',
  'tasks:read',
  'clients:read',
  'documents:read',
  'briefs:read',
] as const;

export type McpScope = (typeof ALL_MCP_SCOPES)[number];

export interface McpAuthContext {
  user: AuthenticatedUser;
  workspaceId: string;
  scopes: Set<string>;
  tokenJti: string | null;
  tokenType: 'mcp_access';
  requestId: string;
  issuer: string;
  audience: string;
  expiresAt: number;
}

export interface McpToolExecutionMeta {
  storage_mode: 'durable_db' | 'runtime_memory';
  workspace_id: string;
  count?: number;
  total?: number;
  offset?: number;
  limit?: number;
}
