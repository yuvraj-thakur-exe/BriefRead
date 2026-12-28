import type { AuthInfo, McpServer, ToolAnnotations } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { BriefReadyError } from '@/lib/ai/types';
import { isMongoConfigured } from '@/lib/mongodb/client';
import { isSupabaseServerConfigured } from '@/lib/supabase/server';
import {
  OpsDocumentTypeSchema,
  ProjectStageSchema,
  TaskPrioritySchema,
  TaskStatusSchema,
} from '@/lib/schemas/ops-suite';
import { getPersistenceService } from '@/services/persistence.service';
import {
  getOpsOverview,
  listOpsClients,
  listOpsDocuments,
  listOpsProjects,
  listOpsTasks,
} from '@/services/ops-suite.service';
import { toMcpErrorResult, toMcpJsonResult } from '@/lib/mcp/errors';
import { assertReadScope, assertWorkspaceScopeArg } from '@/lib/mcp/permissions';
import type { McpAuthContext } from '@/lib/mcp/types';

export const REGISTERED_MCP_TOOL_NAMES = [
  'list_projects',
  'get_project',
  'search_projects',
  'list_tasks',
  'get_task',
  'search_tasks',
  'list_clients',
  'get_client',
  'search_clients',
  'list_documents',
  'get_document',
  'search_documents',
  'list_briefs',
  'get_brief',
  'get_brief_decisions',
  'list_confirmed_requirements',
  'get_baseline_snapshot',
  'list_change_orders',
  'get_project_summary',
  'list_workspaces',
] as const;

export const MCP_TOOLS_COUNT = REGISTERED_MCP_TOOL_NAMES.length;

const READ_ONLY_ANNOTATIONS: ToolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

function storageMode(): 'durable_db' | 'runtime_memory' {
  return isMongoConfigured() ? 'durable_db' : 'runtime_memory';
}

function isBriefPersistenceConfigured(): boolean {
  return isMongoConfigured() && isSupabaseServerConfigured();
}

function sanitizeRecord<T extends Record<string, unknown>>(doc: T): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(doc)) {
    if (key === '_id' || key === 'token_hash') continue;
    clean[key] = value;
  }
  return clean;
}

function paginate<T>(items: T[], offset: number, limit: number) {
  const safeOffset = Math.max(0, Math.trunc(offset));
  const safeLimit = Math.min(Math.max(1, Math.trunc(limit)), 200);
  const sliced = items.slice(safeOffset, safeOffset + safeLimit);
  return {
    total: items.length,
    offset: safeOffset,
    limit: safeLimit,
    has_more: safeOffset + sliced.length < items.length,
    items: sliced,
  };
}

function includesCaseInsensitive(haystack: unknown, needle: string): boolean {
  if (typeof haystack !== 'string') return false;
  return haystack.toLowerCase().includes(needle);
}

const WorkspaceScopedPaginationSchema = z.object({
  workspace_id: z.string().trim().min(1).max(160).optional(),
  limit: z.number().int().min(1).max(200).default(50),
  offset: z.number().int().min(0).default(0),
});

const SearchProjectsSchema = z.object({
  workspace_id: z.string().trim().min(1).max(160).optional(),
  query: z.string().trim().max(160).optional(),
  stage: ProjectStageSchema.optional(),
  limit: z.number().int().min(1).max(200).default(50),
  offset: z.number().int().min(0).default(0),
});

const ListTasksSchema = z.object({
  workspace_id: z.string().trim().min(1).max(160).optional(),
  project_id: z.string().trim().min(1).max(120).optional(),
  status: TaskStatusSchema.optional(),
  priority: TaskPrioritySchema.optional(),
  limit: z.number().int().min(1).max(200).default(50),
  offset: z.number().int().min(0).default(0),
});

const SearchTasksSchema = ListTasksSchema.extend({
  query: z.string().trim().max(160).optional(),
});

const SearchClientsSchema = z.object({
  workspace_id: z.string().trim().min(1).max(160).optional(),
  query: z.string().trim().max(160).optional(),
  limit: z.number().int().min(1).max(200).default(50),
  offset: z.number().int().min(0).default(0),
});

const ListDocumentsSchema = z.object({
  workspace_id: z.string().trim().min(1).max(160).optional(),
  doc_type: OpsDocumentTypeSchema.optional(),
  limit: z.number().int().min(1).max(200).default(50),
  offset: z.number().int().min(0).default(0),
});

const SearchDocumentsSchema = ListDocumentsSchema.extend({
  query: z.string().trim().max(160).optional(),
});

const ResourceIdSchema = z.object({
  workspace_id: z.string().trim().min(1).max(160).optional(),
  id: z.string().trim().min(1).max(160),
});

const BriefIdSchema = z.object({
  workspace_id: z.string().trim().min(1).max(160).optional(),
  brief_id: z.string().trim().min(1).max(160),
});

const ChangeOrdersListSchema = BriefIdSchema.extend({
  limit: z.number().int().min(1).max(100).default(20),
  cursor: z.string().trim().min(1).max(120).optional(),
});

const WorkspaceOnlySchema = z.object({
  workspace_id: z.string().trim().min(1).max(160).optional(),
});

export interface McpToolExtra {
  http?: {
    authInfo?: AuthInfo;
  };
}

export type GetMcpAuthContextFn = (extra?: McpToolExtra) => McpAuthContext;

export function registerBriefReadyTools(
  server: McpServer,
  getAuthCtx: GetMcpAuthContextFn
): void {
  const requireScopeAndWorkspace = (
    extra: McpToolExtra | undefined,
    scope: Parameters<typeof assertReadScope>[1],
    requestedWorkspaceId?: string
  ): McpAuthContext => {
    const ctx = getAuthCtx(extra);
    assertReadScope(ctx, scope);
    assertWorkspaceScopeArg(ctx, requestedWorkspaceId);
    return ctx;
  };

  // ── Projects (projects:read) ──────────────────────────────────────────────

  server.registerTool(
    'list_projects',
    {
      title: 'List Projects',
      description: 'Read-only list of workspace projects in the token-bound workspace.',
      inputSchema: WorkspaceScopedPaginationSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args, extra) => {
      try {
        const ctx = requireScopeAndWorkspace(extra, 'projects:read', args.workspace_id);
        const rows = await listOpsProjects(ctx.user, ctx.workspaceId);
        const page = paginate(rows.map((r) => sanitizeRecord(r)), args.offset, args.limit);
        return toMcpJsonResult({
          ok: true,
          workspace_id: ctx.workspaceId,
          storage_mode: storageMode(),
          ...page,
        });
      } catch (err) {
        return toMcpErrorResult(err);
      }
    }
  );

  server.registerTool(
    'get_project',
    {
      title: 'Get Project',
      description: 'Read-only details for a single workspace project by ID.',
      inputSchema: ResourceIdSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args, extra) => {
      try {
        const ctx = requireScopeAndWorkspace(extra, 'projects:read', args.workspace_id);
        const rows = (await listOpsProjects(ctx.user, ctx.workspaceId)) as Record<string, unknown>[];
        const found = rows.find((item) => String(item.id ?? '') === args.id);
        if (!found) {
          throw new BriefReadyError({
            code: 'NOT_FOUND',
            message: 'Project not found in this workspace.',
            status: 404,
            retryable: false,
          });
        }
        return toMcpJsonResult({
          ok: true,
          workspace_id: ctx.workspaceId,
          storage_mode: storageMode(),
          project: sanitizeRecord(found),
        });
      } catch (err) {
        return toMcpErrorResult(err);
      }
    }
  );

  server.registerTool(
    'search_projects',
    {
      title: 'Search Projects',
      description: 'Filter workspace projects by keyword or stage.',
      inputSchema: SearchProjectsSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args, extra) => {
      try {
        const ctx = requireScopeAndWorkspace(extra, 'projects:read', args.workspace_id);
        const rows = (await listOpsProjects(ctx.user, ctx.workspaceId)) as Record<string, unknown>[];
        const q = (args.query ?? '').trim().toLowerCase();
        const filtered = rows.filter((p) => {
          if (args.stage && p.stage !== args.stage) return false;
          if (!q) return true;
          return (
            includesCaseInsensitive(p.name, q) ||
            includesCaseInsensitive(p.client_name, q) ||
            includesCaseInsensitive(p.stage, q)
          );
        });
        const page = paginate(filtered.map((r) => sanitizeRecord(r)), args.offset, args.limit);
        return toMcpJsonResult({
          ok: true,
          workspace_id: ctx.workspaceId,
          storage_mode: storageMode(),
          ...page,
        });
      } catch (err) {
        return toMcpErrorResult(err);
      }
    }
  );

  // ── Tasks (tasks:read) ────────────────────────────────────────────────────

  server.registerTool(
    'list_tasks',
    {
      title: 'List Tasks',
      description: 'Read-only list of tasks in the token-bound workspace.',
      inputSchema: ListTasksSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args, extra) => {
      try {
        const ctx = requireScopeAndWorkspace(extra, 'tasks:read', args.workspace_id);
        const rows = await listOpsTasks(ctx.user, {
          workspaceId: ctx.workspaceId,
          projectId: args.project_id ?? null,
          status: args.status ?? null,
          priority: args.priority ?? null,
        });
        const page = paginate(rows.map((r) => sanitizeRecord(r)), args.offset, args.limit);
        return toMcpJsonResult({
          ok: true,
          workspace_id: ctx.workspaceId,
          storage_mode: storageMode(),
          ...page,
        });
      } catch (err) {
        return toMcpErrorResult(err);
      }
    }
  );

  server.registerTool(
    'get_task',
    {
      title: 'Get Task',
      description: 'Read-only details for a single task by ID.',
      inputSchema: ResourceIdSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args, extra) => {
      try {
        const ctx = requireScopeAndWorkspace(extra, 'tasks:read', args.workspace_id);
        const rows = await listOpsTasks(ctx.user, { workspaceId: ctx.workspaceId });
        const found = rows.find((item) => String(item.id) === args.id);
        if (!found) {
          throw new BriefReadyError({
            code: 'NOT_FOUND',
            message: 'Task not found in this workspace.',
            status: 404,
            retryable: false,
          });
        }
        return toMcpJsonResult({
          ok: true,
          workspace_id: ctx.workspaceId,
          storage_mode: storageMode(),
          task: sanitizeRecord(found),
        });
      } catch (err) {
        return toMcpErrorResult(err);
      }
    }
  );

  server.registerTool(
    'search_tasks',
    {
      title: 'Search Tasks',
      description: 'Filter workspace tasks by keyword, project, status, or priority.',
      inputSchema: SearchTasksSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args, extra) => {
      try {
        const ctx = requireScopeAndWorkspace(extra, 'tasks:read', args.workspace_id);
        const rows = await listOpsTasks(ctx.user, {
          workspaceId: ctx.workspaceId,
          projectId: args.project_id ?? null,
          status: args.status ?? null,
          priority: args.priority ?? null,
        });
        const q = (args.query ?? '').trim().toLowerCase();
        const filtered = q
          ? rows.filter(
              (t) =>
                includesCaseInsensitive(t.title, q) ||
                includesCaseInsensitive(t.description, q)
            )
          : rows;
        const page = paginate(filtered.map((r) => sanitizeRecord(r)), args.offset, args.limit);
        return toMcpJsonResult({
          ok: true,
          workspace_id: ctx.workspaceId,
          storage_mode: storageMode(),
          ...page,
        });
      } catch (err) {
        return toMcpErrorResult(err);
      }
    }
  );

  // ── Clients (clients:read) ────────────────────────────────────────────────

  server.registerTool(
    'list_clients',
    {
      title: 'List Clients',
      description: 'Read-only list of client records in the token-bound workspace.',
      inputSchema: WorkspaceScopedPaginationSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args, extra) => {
      try {
        const ctx = requireScopeAndWorkspace(extra, 'clients:read', args.workspace_id);
        const rows = await listOpsClients(ctx.user, ctx.workspaceId);
        const page = paginate(rows.map((r) => sanitizeRecord(r)), args.offset, args.limit);
        return toMcpJsonResult({
          ok: true,
          workspace_id: ctx.workspaceId,
          storage_mode: storageMode(),
          ...page,
        });
      } catch (err) {
        return toMcpErrorResult(err);
      }
    }
  );

  server.registerTool(
    'get_client',
    {
      title: 'Get Client',
      description: 'Read-only details for a single client by ID.',
      inputSchema: ResourceIdSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args, extra) => {
      try {
        const ctx = requireScopeAndWorkspace(extra, 'clients:read', args.workspace_id);
        const rows = await listOpsClients(ctx.user, ctx.workspaceId);
        const found = rows.find((item) => String(item.id) === args.id);
        if (!found) {
          throw new BriefReadyError({
            code: 'NOT_FOUND',
            message: 'Client not found in this workspace.',
            status: 404,
            retryable: false,
          });
        }
        return toMcpJsonResult({
          ok: true,
          workspace_id: ctx.workspaceId,
          storage_mode: storageMode(),
          client: sanitizeRecord(found),
        });
      } catch (err) {
        return toMcpErrorResult(err);
      }
    }
  );

  server.registerTool(
    'search_clients',
    {
      title: 'Search Clients',
      description: 'Filter workspace clients by name, company, or contact text.',
      inputSchema: SearchClientsSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args, extra) => {
      try {
        const ctx = requireScopeAndWorkspace(extra, 'clients:read', args.workspace_id);
        const rows = await listOpsClients(ctx.user, ctx.workspaceId);
        const q = (args.query ?? '').trim().toLowerCase();
        const filtered = q
          ? rows.filter(
              (c) =>
                includesCaseInsensitive(c.name, q) ||
                includesCaseInsensitive(c.company, q) ||
                includesCaseInsensitive(c.email, q)
            )
          : rows;
        const page = paginate(filtered.map((r) => sanitizeRecord(r)), args.offset, args.limit);
        return toMcpJsonResult({
          ok: true,
          workspace_id: ctx.workspaceId,
          storage_mode: storageMode(),
          ...page,
        });
      } catch (err) {
        return toMcpErrorResult(err);
      }
    }
  );

  // ── Documents (documents:read) ────────────────────────────────────────────

  server.registerTool(
    'list_documents',
    {
      title: 'List Documents',
      description: 'Read-only list of proposals, quotes, contracts, and brief documents.',
      inputSchema: ListDocumentsSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args, extra) => {
      try {
        const ctx = requireScopeAndWorkspace(extra, 'documents:read', args.workspace_id);
        const rows = await listOpsDocuments(ctx.user, {
          workspaceId: ctx.workspaceId,
          docType: args.doc_type ?? null,
        });
        const page = paginate(rows.map((r) => sanitizeRecord(r)), args.offset, args.limit);
        return toMcpJsonResult({
          ok: true,
          workspace_id: ctx.workspaceId,
          storage_mode: storageMode(),
          ...page,
        });
      } catch (err) {
        return toMcpErrorResult(err);
      }
    }
  );

  server.registerTool(
    'get_document',
    {
      title: 'Get Document',
      description: 'Read-only details and markdown content for a workspace document.',
      inputSchema: ResourceIdSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args, extra) => {
      try {
        const ctx = requireScopeAndWorkspace(extra, 'documents:read', args.workspace_id);
        const rows = await listOpsDocuments(ctx.user, { workspaceId: ctx.workspaceId });
        const found = rows.find((item) => String(item.id) === args.id);
        if (!found) {
          throw new BriefReadyError({
            code: 'NOT_FOUND',
            message: 'Document not found in this workspace.',
            status: 404,
            retryable: false,
          });
        }
        return toMcpJsonResult({
          ok: true,
          workspace_id: ctx.workspaceId,
          storage_mode: storageMode(),
          document: sanitizeRecord(found),
        });
      } catch (err) {
        return toMcpErrorResult(err);
      }
    }
  );

  server.registerTool(
    'search_documents',
    {
      title: 'Search Documents',
      description: 'Filter workspace documents by keyword or document type.',
      inputSchema: SearchDocumentsSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args, extra) => {
      try {
        const ctx = requireScopeAndWorkspace(extra, 'documents:read', args.workspace_id);
        const rows = await listOpsDocuments(ctx.user, {
          workspaceId: ctx.workspaceId,
          docType: args.doc_type ?? null,
        });
        const q = (args.query ?? '').trim().toLowerCase();
        const filtered = q
          ? rows.filter(
              (d) =>
                includesCaseInsensitive(d.title, q) ||
                includesCaseInsensitive(d.content, q)
            )
          : rows;
        const page = paginate(filtered.map((r) => sanitizeRecord(r)), args.offset, args.limit);
        return toMcpJsonResult({
          ok: true,
          workspace_id: ctx.workspaceId,
          storage_mode: storageMode(),
          ...page,
        });
      } catch (err) {
        return toMcpErrorResult(err);
      }
    }
  );

  // ── Briefs, Evidence & Change Orders (briefs:read) ────────────────────────

  const assertCloudBriefPersistence = () => {
    if (!isBriefPersistenceConfigured()) {
      throw new BriefReadyError({
        code: 'PERSISTENCE_UNAVAILABLE',
        message: 'Brief storage (Supabase + MongoDB) is not configured on this server.',
        status: 503,
        retryable: true,
      });
    }
  };

  server.registerTool(
    'list_briefs',
    {
      title: 'List Briefs',
      description: 'List persisted project briefs in the token-bound workspace.',
      inputSchema: WorkspaceScopedPaginationSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args, extra) => {
      try {
        const ctx = requireScopeAndWorkspace(extra, 'briefs:read', args.workspace_id);
        assertCloudBriefPersistence();
        const briefs = await getPersistenceService().listWorkspaceBriefs(ctx.user, ctx.workspaceId);
        const page = paginate(briefs, args.offset, args.limit);
        return toMcpJsonResult({
          ok: true,
          workspace_id: ctx.workspaceId,
          storage_mode: storageMode(),
          ...page,
        });
      } catch (err) {
        return toMcpErrorResult(err);
      }
    }
  );

  server.registerTool(
    'get_brief',
    {
      title: 'Get Brief',
      description: 'Fetch a full evidence-backed brief by brief_id.',
      inputSchema: BriefIdSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args, extra) => {
      try {
        const ctx = requireScopeAndWorkspace(extra, 'briefs:read', args.workspace_id);
        assertCloudBriefPersistence();
        const result = await getPersistenceService().getWorkspaceBriefWithSnapshot(
          ctx.user,
          ctx.workspaceId,
          args.brief_id
        );
        return toMcpJsonResult({
          ok: true,
          workspace_id: ctx.workspaceId,
          storage_mode: storageMode(),
          brief: result.brief,
          locked_snapshot: result.snapshot,
        });
      } catch (err) {
        return toMcpErrorResult(err);
      }
    }
  );

  server.registerTool(
    'get_brief_decisions',
    {
      title: 'Get Brief Decisions',
      description: 'Inspect open decisions, contradictions, and follow-up questions for a brief.',
      inputSchema: BriefIdSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args, extra) => {
      try {
        const ctx = requireScopeAndWorkspace(extra, 'briefs:read', args.workspace_id);
        assertCloudBriefPersistence();
        const doc = await getPersistenceService().getWorkspaceBrief(
          ctx.user,
          ctx.workspaceId,
          args.brief_id
        );
        const decisions = (doc.brief.missing_decisions ?? []).filter((d) => !d.dismissed);
        return toMcpJsonResult({
          ok: true,
          workspace_id: ctx.workspaceId,
          brief_id: doc.brief_id,
          total: decisions.length,
          decisions,
          client_questions: doc.brief.client_questions ?? [],
          decision_gate: doc.brief.decision_gate ?? null,
        });
      } catch (err) {
        return toMcpErrorResult(err);
      }
    }
  );

  server.registerTool(
    'list_confirmed_requirements',
    {
      title: 'List Confirmed Requirements',
      description: 'Return confirmed requirement items with verbatim source quotes.',
      inputSchema: BriefIdSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args, extra) => {
      try {
        const ctx = requireScopeAndWorkspace(extra, 'briefs:read', args.workspace_id);
        assertCloudBriefPersistence();
        const doc = await getPersistenceService().getWorkspaceBrief(
          ctx.user,
          ctx.workspaceId,
          args.brief_id
        );
        const items = (doc.brief.confirmed_items ?? []).filter((item) => !item.dismissed);
        return toMcpJsonResult({
          ok: true,
          workspace_id: ctx.workspaceId,
          brief_id: doc.brief_id,
          total: items.length,
          confirmed_items: items,
        });
      } catch (err) {
        return toMcpErrorResult(err);
      }
    }
  );

  server.registerTool(
    'get_baseline_snapshot',
    {
      title: 'Get Baseline Snapshot',
      description: 'Read the locked immutable baseline snapshot for a brief (if locked).',
      inputSchema: BriefIdSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args, extra) => {
      try {
        const ctx = requireScopeAndWorkspace(extra, 'briefs:read', args.workspace_id);
        assertCloudBriefPersistence();
        const { snapshot } = await getPersistenceService().getWorkspaceBriefWithSnapshot(
          ctx.user,
          ctx.workspaceId,
          args.brief_id
        );
        return toMcpJsonResult({
          ok: true,
          workspace_id: ctx.workspaceId,
          brief_id: args.brief_id,
          locked: snapshot !== null,
          snapshot,
        });
      } catch (err) {
        return toMcpErrorResult(err);
      }
    }
  );

  server.registerTool(
    'list_change_orders',
    {
      title: 'List Change Orders',
      description: 'Read-only list of change orders linked to a brief.',
      inputSchema: ChangeOrdersListSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args, extra) => {
      try {
        const ctx = requireScopeAndWorkspace(extra, 'briefs:read', args.workspace_id);
        assertCloudBriefPersistence();
        const res = await getPersistenceService().listChangeOrders(
          ctx.user,
          ctx.workspaceId,
          args.brief_id,
          { limit: args.limit, cursor: args.cursor }
        );
        return toMcpJsonResult({
          ok: true,
          workspace_id: ctx.workspaceId,
          brief_id: args.brief_id,
          ...res,
        });
      } catch (err) {
        return toMcpErrorResult(err);
      }
    }
  );

  // ── Workspace Summary & List (mcp:read) ───────────────────────────────────

  server.registerTool(
    'get_project_summary',
    {
      title: 'Get Project Summary',
      description: 'Read-only summary metrics and onboarding status for the token-bound workspace.',
      inputSchema: WorkspaceOnlySchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args, extra) => {
      try {
        const ctx = requireScopeAndWorkspace(extra, 'mcp:read', args.workspace_id);
        const overview = await getOpsOverview(ctx.user, ctx.workspaceId);
        return toMcpJsonResult({
          ok: true,
          ...overview,
        });
      } catch (err) {
        return toMcpErrorResult(err);
      }
    }
  );

  server.registerTool(
    'list_workspaces',
    {
      title: 'List Workspaces',
      description: 'Return the single workspace bound to this MCP access token.',
      inputSchema: WorkspaceOnlySchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args, extra) => {
      try {
        const ctx = requireScopeAndWorkspace(extra, 'mcp:read', args.workspace_id);
        return toMcpJsonResult({
          ok: true,
          workspace_id: ctx.workspaceId,
          granted_scopes: Array.from(ctx.scopes),
          storage_mode: storageMode(),
          workspaces: [
            {
              workspace_id: ctx.workspaceId,
              bound_to_token: true,
            },
          ],
        });
      } catch (err) {
        return toMcpErrorResult(err);
      }
    }
  );
}
