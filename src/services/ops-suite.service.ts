import { randomUUID } from 'node:crypto';
import { BriefReadyError } from '@/lib/ai/types';
import type { AuthenticatedUser } from '@/lib/auth/request-auth';
import { getMongoDb, isMongoConfigured } from '@/lib/mongodb/client';
import type {
  CreateClientSchema,
  CreateOpsDocumentSchema,
  CreateOpsProjectSchema,
  CreateOpsRecordingSchema,
  CreateOpsTaskSchema,
  PatchClientSchema,
  PatchOpsProjectSchema,
  PatchOpsTaskSchema,
  TimeEntryActionSchema,
} from '@/lib/schemas/ops-suite';
import type { z } from 'zod';

type GenericDoc = Record<string, unknown>;

const globalForOpsMemory = globalThis as unknown as {
  __briefreadyOpsMemoryStore?: Map<string, GenericDoc[]>;
};

function getMemoryStore(): Map<string, GenericDoc[]> {
  if (!globalForOpsMemory.__briefreadyOpsMemoryStore) {
    globalForOpsMemory.__briefreadyOpsMemoryStore = new Map<string, GenericDoc[]>();
  }
  return globalForOpsMemory.__briefreadyOpsMemoryStore;
}

function matchesQuery(doc: GenericDoc, query: Record<string, unknown>): boolean {
  for (const [k, v] of Object.entries(query)) {
    if (doc[k] !== v) return false;
  }
  return true;
}

function createMemoryCollection(name: string) {
  const store = getMemoryStore();
  if (!store.has(name)) store.set(name, []);
  const rows = store.get(name)!;

  return {
    find(query: Record<string, unknown> = {}) {
      let result = rows.filter((d) => matchesQuery(d, query)).map((d) => ({ ...d }));
      const chain = {
        sort(sortSpec: Record<string, 1 | -1>) {
          const entries = Object.entries(sortSpec);
          if (entries.length) {
            const [field, dir] = entries[0]!;
            result = result.sort((a, b) => {
              const av = String(a[field] ?? '');
              const bv = String(b[field] ?? '');
              return dir === -1 ? bv.localeCompare(av) : av.localeCompare(bv);
            });
          }
          return chain;
        },
        limit(n: number) {
          result = result.slice(0, n);
          return chain;
        },
        async toArray() {
          return result;
        },
      };
      return chain;
    },
    async insertOne(doc: GenericDoc) {
      rows.push({ ...doc });
      return { acknowledged: true, insertedId: doc.id };
    },
    async findOne(query: Record<string, unknown>) {
      const found = rows.find((d) => matchesQuery(d, query));
      return found ? { ...found } : null;
    },
    async findOneAndUpdate(
      query: Record<string, unknown>,
      update: { $set?: GenericDoc },
      opts?: { returnDocument?: 'after' | 'before' }
    ) {
      const idx = rows.findIndex((d) => matchesQuery(d, query));
      if (idx < 0) return null;
      const before = { ...rows[idx] };
      const updated = { ...rows[idx], ...(update.$set ?? {}) };
      rows[idx] = updated;
      return opts?.returnDocument === 'before' ? before : { ...updated };
    },
    async updateOne(query: Record<string, unknown>, update: { $set?: GenericDoc }) {
      const idx = rows.findIndex((d) => matchesQuery(d, query));
      if (idx < 0) return { matchedCount: 0, modifiedCount: 0 };
      rows[idx] = { ...rows[idx], ...(update.$set ?? {}) };
      return { matchedCount: 1, modifiedCount: 1 };
    },
    async deleteOne(query: Record<string, unknown>) {
      const idx = rows.findIndex((d) => matchesQuery(d, query));
      if (idx < 0) return { deletedCount: 0 };
      rows.splice(idx, 1);
      return { deletedCount: 1 };
    },
    async countDocuments(query: Record<string, unknown> = {}) {
      return rows.filter((d) => matchesQuery(d, query)).length;
    },
  };
}

async function getOpsDb() {
  if (isMongoConfigured()) {
    return getMongoDb();
  }
  return {
    collection: (name: string) => createMemoryCollection(name),
  };
}

export function resolveOpsScope(user: AuthenticatedUser, requestedWorkspaceId?: string | null) {
  const workspaceId = (requestedWorkspaceId || `personal:${user.id}`).trim();
  return { workspaceId, ownerUserId: user.id };
}

export async function listOpsClients(user: AuthenticatedUser, workspaceId?: string | null) {
  const scope = resolveOpsScope(user, workspaceId);
  const db = await getOpsDb();
  return db
    .collection('ops_clients')
    .find({ workspace_id: scope.workspaceId })
    .sort({ created_at: -1 })
    .limit(200)
    .toArray();
}

export async function createOpsClient(
  user: AuthenticatedUser,
  input: z.infer<typeof CreateClientSchema>
) {
  const scope = resolveOpsScope(user, input.workspace_id);
  const db = await getOpsDb();
  const now = new Date().toISOString();
  const doc = {
    id: `cli_${randomUUID()}`,
    workspace_id: scope.workspaceId,
    owner_user_id: scope.ownerUserId,
    name: input.name,
    email: input.email || '',
    company: input.company || '',
    notes: input.notes || '',
    created_at: now,
    updated_at: now,
  };
  await db.collection('ops_clients').insertOne(doc);
  return doc;
}

export async function patchOpsClient(
  user: AuthenticatedUser,
  clientId: string,
  input: z.infer<typeof PatchClientSchema>
) {
  const scope = resolveOpsScope(user, input.workspace_id);
  const db = await getOpsDb();
  const updateFields: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.name !== undefined) updateFields.name = input.name;
  if (input.email !== undefined) updateFields.email = input.email;
  if (input.company !== undefined) updateFields.company = input.company;
  if (input.notes !== undefined) updateFields.notes = input.notes;

  const updated = await db
    .collection('ops_clients')
    .findOneAndUpdate(
      { id: clientId, workspace_id: scope.workspaceId },
      { $set: updateFields },
      { returnDocument: 'after' }
    );
  if (!updated) {
    throw new BriefReadyError({ code: 'NOT_FOUND', message: 'Client not found.', status: 404, retryable: false });
  }
  return updated;
}

export async function deleteOpsClient(user: AuthenticatedUser, clientId: string, workspaceId?: string | null) {
  const scope = resolveOpsScope(user, workspaceId);
  const db = await getOpsDb();
  const res = await db.collection('ops_clients').deleteOne({ id: clientId, workspace_id: scope.workspaceId });
  if (!res.deletedCount) {
    throw new BriefReadyError({ code: 'NOT_FOUND', message: 'Client not found.', status: 404, retryable: false });
  }
  return { deleted: true, id: clientId };
}

export async function listOpsProjects(user: AuthenticatedUser, workspaceId?: string | null) {
  const scope = resolveOpsScope(user, workspaceId);
  const db = await getOpsDb();
  const [projects, clients, tasks, entries] = await Promise.all([
    db.collection('ops_projects').find({ workspace_id: scope.workspaceId }).sort({ created_at: -1 }).limit(200).toArray(),
    db.collection('ops_clients').find({ workspace_id: scope.workspaceId }).toArray(),
    db.collection('ops_tasks').find({ workspace_id: scope.workspaceId }).toArray(),
    db.collection('ops_time_entries').find({ workspace_id: scope.workspaceId }).toArray(),
  ]);

  const clientMap = new Map(clients.map((c) => [String(c.id), String(c.name || '')]));
  return projects.map((p) => {
    const pid = String(p.id);
    const pTasks = tasks.filter((t) => String(t.project_id || '') === pid);
    const pEntries = entries.filter((e) => String(e.project_id || '') === pid);
    const loggedSeconds = pEntries.reduce((acc, e) => acc + Number(e.duration_seconds || 0), 0);
    const billableSeconds = pEntries
      .filter((e) => e.billable !== false)
      .reduce((acc, e) => acc + Number(e.duration_seconds || 0), 0);
    const rate = Number(p.hourly_rate || 0);
    return {
      ...p,
      client_name: p.client_id ? clientMap.get(String(p.client_id)) || null : null,
      logged_seconds: loggedSeconds,
      billable_amount: rate > 0 ? Math.round((billableSeconds / 3600) * rate * 100) / 100 : 0,
      open_tasks_count: pTasks.filter((t) => t.status !== 'done').length,
      done_tasks_count: pTasks.filter((t) => t.status === 'done').length,
    };
  });
}

export async function createOpsProject(
  user: AuthenticatedUser,
  input: z.infer<typeof CreateOpsProjectSchema>
) {
  const scope = resolveOpsScope(user, input.workspace_id);
  const db = await getOpsDb();
  const now = new Date().toISOString();
  const doc = {
    id: `prj_${randomUUID()}`,
    workspace_id: scope.workspaceId,
    owner_user_id: scope.ownerUserId,
    client_id: input.client_id ?? null,
    name: input.name,
    stage: input.stage,
    estimated_budget: input.estimated_budget ?? null,
    hourly_rate: input.hourly_rate ?? null,
    currency: input.currency,
    start_date: input.start_date ?? null,
    due_date: input.due_date ?? null,
    brief_id: input.brief_id ?? null,
    created_at: now,
    updated_at: now,
  };
  await db.collection('ops_projects').insertOne(doc);
  return doc;
}

export async function patchOpsProject(
  user: AuthenticatedUser,
  projectId: string,
  input: z.infer<typeof PatchOpsProjectSchema>
) {
  const scope = resolveOpsScope(user, input.workspace_id);
  const db = await getOpsDb();
  const updateFields: Record<string, unknown> = { updated_at: new Date().toISOString() };
  for (const key of ['name', 'client_id', 'stage', 'estimated_budget', 'hourly_rate', 'currency', 'start_date', 'due_date', 'brief_id'] as const) {
    if (input[key] !== undefined) updateFields[key] = input[key];
  }
  const updated = await db
    .collection('ops_projects')
    .findOneAndUpdate(
      { id: projectId, workspace_id: scope.workspaceId },
      { $set: updateFields },
      { returnDocument: 'after' }
    );
  if (!updated) {
    throw new BriefReadyError({ code: 'NOT_FOUND', message: 'Project not found.', status: 404, retryable: false });
  }
  return updated;
}

export async function deleteOpsProject(user: AuthenticatedUser, projectId: string, workspaceId?: string | null) {
  const scope = resolveOpsScope(user, workspaceId);
  const db = await getOpsDb();
  const res = await db.collection('ops_projects').deleteOne({ id: projectId, workspace_id: scope.workspaceId });
  if (!res.deletedCount) {
    throw new BriefReadyError({ code: 'NOT_FOUND', message: 'Project not found.', status: 404, retryable: false });
  }
  return { deleted: true, id: projectId };
}

export async function listOpsTasks(
  user: AuthenticatedUser,
  filters: { workspaceId?: string | null; projectId?: string | null; status?: string | null; priority?: string | null }
) {
  const scope = resolveOpsScope(user, filters.workspaceId);
  const db = await getOpsDb();
  const query: Record<string, unknown> = { workspace_id: scope.workspaceId };
  if (filters.projectId) query.project_id = filters.projectId;
  if (filters.status) query.status = filters.status;
  if (filters.priority) query.priority = filters.priority;
  return db.collection('ops_tasks').find(query).sort({ updated_at: -1 }).limit(500).toArray();
}

export async function createOpsTask(user: AuthenticatedUser, input: z.infer<typeof CreateOpsTaskSchema>) {
  const scope = resolveOpsScope(user, input.workspace_id);
  const db = await getOpsDb();
  const now = new Date().toISOString();
  const doc = {
    id: `tsk_${randomUUID()}`,
    workspace_id: scope.workspaceId,
    owner_user_id: scope.ownerUserId,
    project_id: input.project_id ?? null,
    title: input.title,
    description: input.description || '',
    status: input.status,
    priority: input.priority,
    due_date: input.due_date ?? null,
    source_requirement_id: input.source_requirement_id ?? null,
    created_at: now,
    updated_at: now,
  };
  await db.collection('ops_tasks').insertOne(doc);
  return doc;
}

export async function patchOpsTask(
  user: AuthenticatedUser,
  taskId: string,
  input: z.infer<typeof PatchOpsTaskSchema>
) {
  const scope = resolveOpsScope(user, input.workspace_id);
  const db = await getOpsDb();
  const updateFields: Record<string, unknown> = { updated_at: new Date().toISOString() };
  for (const key of ['title', 'description', 'status', 'priority', 'project_id', 'due_date', 'source_requirement_id'] as const) {
    if (input[key] !== undefined) updateFields[key] = input[key];
  }
  const updated = await db
    .collection('ops_tasks')
    .findOneAndUpdate(
      { id: taskId, workspace_id: scope.workspaceId },
      { $set: updateFields },
      { returnDocument: 'after' }
    );
  if (!updated) {
    throw new BriefReadyError({ code: 'NOT_FOUND', message: 'Task not found.', status: 404, retryable: false });
  }
  return updated;
}

export async function deleteOpsTask(user: AuthenticatedUser, taskId: string, workspaceId?: string | null) {
  const scope = resolveOpsScope(user, workspaceId);
  const db = await getOpsDb();
  const res = await db.collection('ops_tasks').deleteOne({ id: taskId, workspace_id: scope.workspaceId });
  if (!res.deletedCount) {
    throw new BriefReadyError({ code: 'NOT_FOUND', message: 'Task not found.', status: 404, retryable: false });
  }
  return { deleted: true, id: taskId };
}

export async function listOpsTimeEntries(user: AuthenticatedUser, workspaceId?: string | null) {
  const scope = resolveOpsScope(user, workspaceId);
  const db = await getOpsDb();
  return db
    .collection('ops_time_entries')
    .find({ workspace_id: scope.workspaceId })
    .sort({ started_at: -1 })
    .limit(300)
    .toArray();
}

export async function executeOpsTimeAction(
  user: AuthenticatedUser,
  input: z.infer<typeof TimeEntryActionSchema>
) {
  const scope = resolveOpsScope(user, input.workspace_id);
  const db = await getOpsDb();
  const col = db.collection('ops_time_entries');
  const nowIso = new Date().toISOString();

  if (input.action === 'start') {
    const running = await col.findOne({ workspace_id: scope.workspaceId, owner_user_id: scope.ownerUserId, is_running: true });
    if (running) {
      const elapsed = Math.max(0, Math.round((Date.now() - new Date(String(running.started_at)).getTime()) / 1000));
      await col.updateOne(
        { id: running.id },
        { $set: { is_running: false, ended_at: nowIso, duration_seconds: elapsed } }
      );
    }
    const doc = {
      id: `tim_${randomUUID()}`,
      workspace_id: scope.workspaceId,
      owner_user_id: scope.ownerUserId,
      project_id: input.project_id ?? null,
      task_id: input.task_id ?? null,
      description: input.description || '',
      started_at: nowIso,
      ended_at: null,
      duration_seconds: 0,
      billable: input.billable,
      is_running: true,
      created_at: nowIso,
    };
    await col.insertOne(doc);
    return doc;
  }

  if (input.action === 'stop') {
    const query: Record<string, unknown> = {
      workspace_id: scope.workspaceId,
      owner_user_id: scope.ownerUserId,
      is_running: true,
    };
    if (input.entry_id) query.id = input.entry_id;
    const running = await col.findOne(query);
    if (!running) {
      throw new BriefReadyError({ code: 'NOT_FOUND', message: 'No active timer is running.', status: 404, retryable: false });
    }
    const elapsed = Math.max(1, Math.round((Date.now() - new Date(String(running.started_at)).getTime()) / 1000));
    return col.findOneAndUpdate(
      { id: running.id },
      { $set: { is_running: false, ended_at: nowIso, duration_seconds: elapsed } },
      { returnDocument: 'after' }
    );
  }

  const startMs = Date.parse(input.started_at);
  const endMs = Date.parse(input.ended_at);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    throw new BriefReadyError({
      code: 'INVALID_REQUEST',
      message: 'ended_at must be strictly after started_at.',
      status: 400,
      retryable: false,
    });
  }
  const durationSeconds = Math.round((endMs - startMs) / 1000);
  const doc = {
    id: `tim_${randomUUID()}`,
    workspace_id: scope.workspaceId,
    owner_user_id: scope.ownerUserId,
    project_id: input.project_id ?? null,
    task_id: input.task_id ?? null,
    description: input.description || '',
    started_at: new Date(startMs).toISOString(),
    ended_at: new Date(endMs).toISOString(),
    duration_seconds: durationSeconds,
    billable: input.billable,
    is_running: false,
    created_at: nowIso,
  };
  await col.insertOne(doc);
  return doc;
}

export async function listOpsDocuments(
  user: AuthenticatedUser,
  filters: { workspaceId?: string | null; docType?: string | null }
) {
  const scope = resolveOpsScope(user, filters.workspaceId);
  const db = await getOpsDb();
  const query: Record<string, unknown> = { workspace_id: scope.workspaceId };
  if (filters.docType) query.doc_type = filters.docType;
  return db.collection('ops_documents').find(query).sort({ created_at: -1 }).limit(200).toArray();
}

export async function createOpsDocument(
  user: AuthenticatedUser,
  input: z.infer<typeof CreateOpsDocumentSchema>
) {
  const scope = resolveOpsScope(user, input.workspace_id);
  const db = await getOpsDb();
  const now = new Date().toISOString();
  const doc = {
    id: `doc_${randomUUID()}`,
    workspace_id: scope.workspaceId,
    owner_user_id: scope.ownerUserId,
    project_id: input.project_id ?? null,
    client_id: input.client_id ?? null,
    doc_type: input.doc_type,
    title: input.title,
    status: input.status,
    amount: input.amount ?? null,
    currency: input.currency,
    content: input.content,
    created_at: now,
    updated_at: now,
  };
  await db.collection('ops_documents').insertOne(doc);
  return doc;
}

export async function listOpsRecordings(user: AuthenticatedUser, workspaceId?: string | null) {
  const scope = resolveOpsScope(user, workspaceId);
  const db = await getOpsDb();
  return db
    .collection('ops_recordings')
    .find({ workspace_id: scope.workspaceId })
    .sort({ created_at: -1 })
    .limit(100)
    .toArray();
}

export async function createOpsRecording(
  user: AuthenticatedUser,
  input: z.infer<typeof CreateOpsRecordingSchema>
) {
  const scope = resolveOpsScope(user, input.workspace_id);
  const db = await getOpsDb();
  const now = new Date().toISOString();
  const doc = {
    id: `rec_${randomUUID()}`,
    workspace_id: scope.workspaceId,
    owner_user_id: scope.ownerUserId,
    project_id: input.project_id ?? null,
    client_id: input.client_id ?? null,
    title: input.title,
    media_type: input.media_type,
    duration_seconds: input.duration_seconds,
    transcript: input.transcript,
    summary: input.summary,
    action_items: input.action_items,
    created_at: now,
  };
  await db.collection('ops_recordings').insertOne(doc);
  return doc;
}

export async function getOpsOverview(user: AuthenticatedUser, workspaceId?: string | null) {
  const scope = resolveOpsScope(user, workspaceId);
  const db = await getOpsDb();
  const [clientsCount, projects, tasksCount, entries, documents, recordings] = await Promise.all([
    db.collection('ops_clients').countDocuments({ workspace_id: scope.workspaceId }),
    db.collection('ops_projects').find({ workspace_id: scope.workspaceId }).sort({ created_at: -1 }).limit(50).toArray(),
    db.collection('ops_tasks').countDocuments({ workspace_id: scope.workspaceId }),
    db.collection('ops_time_entries').find({ workspace_id: scope.workspaceId }).sort({ started_at: -1 }).limit(200).toArray(),
    db.collection('ops_documents').find({ workspace_id: scope.workspaceId }).limit(200).toArray(),
    db.collection('ops_recordings').find({ workspace_id: scope.workspaceId }).sort({ created_at: -1 }).limit(6).toArray(),
  ]);

  const runningTimer = entries.find((e) => e.is_running === true) || null;
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const monthEntries = entries.filter((e) => String(e.started_at || '') >= monthStart);
  const monthSeconds = monthEntries.reduce((acc, e) => acc + Number(e.duration_seconds || 0), 0);

  const invoices = documents.filter((d) => d.doc_type === 'invoice');
  const paidAmount = invoices.filter((d) => d.status === 'paid').reduce((a, d) => a + Number(d.amount || 0), 0);
  const outstandingAmount = invoices
    .filter((d) => d.status === 'sent' || d.status === 'approved')
    .reduce((a, d) => a + Number(d.amount || 0), 0);

  const onboardingSteps = [
    { id: 'client', label: 'Create your first client', done: clientsCount > 0 },
    { id: 'project', label: 'Create your first project', done: projects.length > 0 },
    { id: 'timer', label: 'Log your first work session', done: entries.length > 0 },
    { id: 'document', label: 'Create a proposal or invoice', done: documents.length > 0 },
  ];

  return {
    workspace_id: scope.workspaceId,
    storage_mode: isMongoConfigured() ? 'durable_db' : 'runtime_memory',
    onboarding: {
      completed: onboardingSteps.filter((s) => s.done).length,
      total: onboardingSteps.length,
      steps: onboardingSteps,
    },
    counts: {
      clients: clientsCount,
      projects: projects.length,
      tasks: tasksCount,
      month_activities: monthEntries.length,
      month_seconds: monthSeconds,
    },
    finance: {
      paid_amount: paidAmount,
      outstanding_amount: outstandingAmount,
    },
    running_timer: runningTimer,
    recent_recordings: recordings,
    projects_timeline: projects.slice(0, 8),
  };
}
