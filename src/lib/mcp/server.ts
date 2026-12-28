import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { fromMcpAuthInfo } from '@/lib/mcp/auth';
import { assertReadScope } from '@/lib/mcp/permissions';
import { registerBriefReadyTools, MCP_TOOLS_COUNT } from '@/lib/mcp/tools';
import { ALL_MCP_SCOPES } from '@/lib/mcp/types';
import { getOpsOverview } from '@/services/ops-suite.service';

export function registerBriefReadyMcpSurface(server: McpServer): void {
  const getAuthCtx = (extra?: { http?: { authInfo?: Parameters<typeof fromMcpAuthInfo>[0] } }) =>
    fromMcpAuthInfo(extra?.http?.authInfo);

  registerBriefReadyTools(server, getAuthCtx);

  server.registerResource(
    'workspace-overview',
    'briefready://workspace/overview',
    {
      title: 'Workspace Overview',
      description: 'Read-only live counts, project timeline, and storage mode for the token-bound workspace.',
      mimeType: 'application/json',
    },
    async (uri, extra) => {
      const ctx = getAuthCtx(extra);
      assertReadScope(ctx, 'mcp:read');
      const overview = await getOpsOverview(ctx.user, ctx.workspaceId);
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: 'application/json',
            text: JSON.stringify(
              {
                workspace_id: ctx.workspaceId,
                scopes: Array.from(ctx.scopes),
                tools_count: MCP_TOOLS_COUNT,
                overview,
              },
              null,
              2
            ),
          },
        ],
      };
    }
  );

  server.registerResource(
    'workspace-scopes',
    'briefready://workspace/scopes',
    {
      title: 'Granted MCP Scopes',
      description: 'Supported read-only MCP scopes and the active token permissions.',
      mimeType: 'application/json',
    },
    async (uri, extra) => {
      const ctx = getAuthCtx(extra);
      assertReadScope(ctx, 'mcp:read');
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: 'application/json',
            text: JSON.stringify(
              {
                workspace_id: ctx.workspaceId,
                granted_scopes: Array.from(ctx.scopes),
                supported_scopes: [...ALL_MCP_SCOPES],
                read_only: true,
              },
              null,
              2
            ),
          },
        ],
      };
    }
  );

  server.registerPrompt(
    'scope_review_checklist',
    {
      title: 'Scope Review Checklist',
      description: 'Structured read-only checklist to audit confirmed evidence before committing client deliverables.',
      argsSchema: z.object({
        project_name: z.string().trim().min(1).max(160).optional(),
      }),
    },
    async ({ project_name }, extra) => {
      const ctx = getAuthCtx(extra);
      assertReadScope(ctx, 'mcp:read');
      const target = project_name?.trim() || 'the active project';
      return {
        messages: [
          {
            role: 'user' as const,
            content: {
              type: 'text' as const,
              text: [
                `Review ${target} in workspace ${ctx.workspaceId} using BriefReady MCP read-only tools:`,
                '1. Call list_projects or list_briefs to inspect active records.',
                '2. Check list_confirmed_requirements to verify verbatim source quotes exist.',
                '3. Check get_brief_decisions to surface unresolved gaps, contradictions, and open questions.',
                '4. Check list_tasks and list_documents to confirm milestones match confirmed scope.',
              ].join('\n'),
            },
          },
        ],
      };
    }
  );

  server.registerPrompt(
    'client_clarification_draft',
    {
      title: 'Client Clarification Draft',
      description: 'Draft a non-binding client follow-up message from open decisions for human review.',
      argsSchema: z.object({
        client_name: z.string().trim().min(1).max(120).optional(),
        channel: z.enum(['email', 'whatsapp', 'slack']).optional(),
      }),
    },
    async ({ client_name, channel }, extra) => {
      const ctx = getAuthCtx(extra);
      assertReadScope(ctx, 'mcp:read');
      return {
        messages: [
          {
            role: 'user' as const,
            content: {
              type: 'text' as const,
              text: [
                `Prepare a polite ${channel || 'email'} clarification draft for ${client_name || 'the client'} (workspace ${ctx.workspaceId}).`,
                'Pull only open decisions via get_brief_decisions.',
                'Do not invent unstated dates, prices, or deliverables. Keep it ready for human review before sending.',
              ].join('\n'),
            },
          },
        ],
      };
    }
  );
}
