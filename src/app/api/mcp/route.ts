import { NextResponse } from 'next/server';
import { z } from 'zod';
import { BriefReadyError } from '@/lib/ai/types';
import { requireAuthenticatedUser } from '@/lib/auth/request-auth';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  getRequestLatencyMs,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';
import { isMongoConfigured } from '@/lib/mongodb/client';
import {
  createOpsDocument,
  createOpsTask,
  getOpsOverview,
  listOpsClients,
  listOpsDocuments,
  listOpsProjects,
  listOpsTasks,
} from '@/services/ops-suite.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const JsonRpcRequestSchema = z.object({
  jsonrpc: z.literal('2.0').default('2.0'),
  id: z.union([z.string(), z.number(), z.null()]).optional(),
  method: z.string().min(1).max(100),
  params: z.record(z.string(), z.unknown()).optional(),
});

const MCP_TOOLS = [
  {
    name: 'briefready_list_projects',
    description: 'Read-only list of workspace projects, budgets, and stage progress.',
    permission: 'read',
    inputSchema: {
      type: 'object',
      properties: { workspace_id: { type: 'string' } },
    },
  },
  {
    name: 'briefready_list_tasks',
    description: 'Read-only list of project tasks filtered by status or priority.',
    permission: 'read',
    inputSchema: {
      type: 'object',
      properties: {
        workspace_id: { type: 'string' },
        project_id: { type: 'string' },
        status: { type: 'string', enum: ['todo', 'in_progress', 'in_review', 'done', 'backlog'] },
      },
    },
  },
  {
    name: 'briefready_list_clients',
    description: 'Read-only list of workspace client contacts.',
    permission: 'read',
    inputSchema: {
      type: 'object',
      properties: { workspace_id: { type: 'string' } },
    },
  },
  {
    name: 'briefready_list_documents',
    description: 'Read-only list of saved workspace briefs, proposals, invoices, and deliverables.',
    permission: 'read',
    inputSchema: {
      type: 'object',
      properties: {
        workspace_id: { type: 'string' },
        doc_type: { type: 'string', enum: ['brief', 'proposal', 'agreement', 'invoice', 'deliverables'] },
      },
    },
  },
  {
    name: 'briefready_get_project_summary',
    description: 'Read workspace overview counts, onboarding state, timers, and project timeline.',
    permission: 'read',
    inputSchema: {
      type: 'object',
      properties: { workspace_id: { type: 'string' } },
    },
  },
  {
    name: 'briefready_stage_task',
    description: 'Create a workspace task in Backlog only when human_confirmed=true.',
    permission: 'write_confirmed',
    inputSchema: {
      type: 'object',
      required: ['title', 'human_confirmed'],
      properties: {
        workspace_id: { type: 'string' },
        project_id: { type: 'string' },
        title: { type: 'string' },
        description: { type: 'string' },
        priority: { type: 'string', enum: ['low', 'medium', 'high', 'urgent'] },
        human_confirmed: { type: 'boolean' },
      },
    },
  },
  {
    name: 'briefready_create_document_draft',
    description: 'Stage a workspace document draft (never auto-sent) only when human_confirmed=true.',
    permission: 'write_confirmed',
    inputSchema: {
      type: 'object',
      required: ['title', 'doc_type', 'human_confirmed'],
      properties: {
        workspace_id: { type: 'string' },
        project_id: { type: 'string' },
        doc_type: { type: 'string', enum: ['brief', 'proposal', 'agreement', 'invoice', 'deliverables'] },
        title: { type: 'string' },
        content: { type: 'string' },
        human_confirmed: { type: 'boolean' },
      },
    },
  },
] as const;

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'read' });
    if (!rl.ok) return rl.response;

    const user = await requireAuthenticatedUser(request);
    const raw = await readBoundedJsonBody(request, 64 * 1024);
    const parsed = JsonRpcRequestSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: 'Invalid MCP JSON-RPC 2.0 request.',
        status: 400,
        retryable: false,
      });
    }

    const { id = null, method, params = {} } = parsed.data;
    const storageMode = isMongoConfigured() ? 'durable_db' : 'runtime_memory';
    let result: unknown;

    if (method === 'initialize') {
      result = {
        protocolVersion: '2025-03-26',
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'briefready-mcp', version: '1.1.0' },
        _meta: { storage_mode: storageMode, tools_count: MCP_TOOLS.length },
      };
    } else if (method === 'ping') {
      result = { ok: true };
    } else if (method === 'tools/list') {
      result = { tools: MCP_TOOLS };
    } else if (method === 'tools/call') {
      const toolName = typeof params.name === 'string' ? params.name : '';
      const args = (params.arguments && typeof params.arguments === 'object' ? params.arguments : {}) as Record<string, unknown>;
      const wsId = typeof args.workspace_id === 'string' ? args.workspace_id : undefined;

      if (toolName === 'briefready_list_projects') {
        const projects = await listOpsProjects(user, wsId);
        result = { content: [{ type: 'text', text: JSON.stringify(projects) }], _meta: { count: projects.length, storage_mode: storageMode } };
      } else if (toolName === 'briefready_list_tasks') {
        const tasks = await listOpsTasks(user, {
          workspaceId: wsId,
          projectId: typeof args.project_id === 'string' ? args.project_id : undefined,
          status: typeof args.status === 'string' ? args.status : undefined,
        });
        result = { content: [{ type: 'text', text: JSON.stringify(tasks) }], _meta: { count: tasks.length, storage_mode: storageMode } };
      } else if (toolName === 'briefready_list_clients') {
        const clients = await listOpsClients(user, wsId);
        result = { content: [{ type: 'text', text: JSON.stringify(clients) }], _meta: { count: clients.length, storage_mode: storageMode } };
      } else if (toolName === 'briefready_list_documents') {
        const docs = await listOpsDocuments(user, {
          workspaceId: wsId,
          docType: typeof args.doc_type === 'string' ? args.doc_type : undefined,
        });
        result = { content: [{ type: 'text', text: JSON.stringify(docs) }], _meta: { count: docs.length, storage_mode: storageMode } };
      } else if (toolName === 'briefready_get_project_summary') {
        const overview = await getOpsOverview(user, wsId);
        result = { content: [{ type: 'text', text: JSON.stringify(overview) }], _meta: { storage_mode: storageMode } };
      } else if (toolName === 'briefready_stage_task') {
        if (args.human_confirmed !== true) {
          throw new BriefReadyError({
            code: 'FORBIDDEN',
            message: 'MCP write tools require explicit human_confirmed: true.',
            status: 403,
            retryable: false,
            details: { reason: 'HUMAN_CONFIRMATION_REQUIRED' },
          });
        }
        const title = typeof args.title === 'string' ? args.title.trim() : '';
        if (!title) {
          throw new BriefReadyError({ code: 'INVALID_REQUEST', message: 'Task title is required.', status: 400, retryable: false });
        }
        const created = await createOpsTask(user, {
          workspace_id: wsId,
          project_id: typeof args.project_id === 'string' ? args.project_id : null,
          title,
          description: typeof args.description === 'string' ? args.description : '',
          status: 'backlog',
          priority: args.priority === 'high' || args.priority === 'urgent' || args.priority === 'low' ? args.priority : 'medium',
        });
        result = { content: [{ type: 'text', text: JSON.stringify(created) }], _meta: { storage_mode: storageMode } };
      } else if (toolName === 'briefready_create_document_draft') {
        if (args.human_confirmed !== true) {
          throw new BriefReadyError({
            code: 'FORBIDDEN',
            message: 'MCP document draft writes require explicit human_confirmed: true.',
            status: 403,
            retryable: false,
            details: { reason: 'HUMAN_CONFIRMATION_REQUIRED' },
          });
        }
        const title = typeof args.title === 'string' ? args.title.trim() : '';
        const docType = typeof args.doc_type === 'string' ? args.doc_type : 'brief';
        if (!title || !['brief', 'proposal', 'agreement', 'invoice', 'deliverables'].includes(docType)) {
          throw new BriefReadyError({ code: 'INVALID_REQUEST', message: 'Valid title and doc_type are required.', status: 400, retryable: false });
        }
        const created = await createOpsDocument(user, {
          workspace_id: wsId,
          project_id: typeof args.project_id === 'string' ? args.project_id : null,
          doc_type: docType as 'brief' | 'proposal' | 'agreement' | 'invoice' | 'deliverables',
          title,
          status: 'draft',
          currency: 'USD',
          content: typeof args.content === 'string' ? args.content : '',
        });
        result = { content: [{ type: 'text', text: JSON.stringify(created) }], _meta: { storage_mode: storageMode } };
      } else {
        throw new BriefReadyError({ code: 'NOT_FOUND', message: 'Unknown MCP tool.', status: 404, retryable: false });
      }
    } else {
      throw new BriefReadyError({ code: 'INVALID_REQUEST', message: 'Unsupported MCP method.', status: 400, retryable: false });
    }

    const latencyMs = getRequestLatencyMs(request);
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json({ jsonrpc: '2.0', id, result, latency_ms: latencyMs }),
      requestId,
      { ...rl.rateLimit.headers, 'X-Storage-Mode': storageMode }
    );
  } catch (err) {
    const res = buildApiErrorResponse(request, requestId, err, 'MCP request failed.');
    if (res.status === 401) {
      const origin = new URL(request.url).origin;
      res.headers.set(
        'WWW-Authenticate',
        `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource"`
      );
    }
    return res;
  }
}
