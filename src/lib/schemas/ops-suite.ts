import { z } from 'zod';

export const ProjectStageSchema = z.enum([
  'negotiation',
  'planning',
  'working',
  'closure',
]);

export const TaskStatusSchema = z.enum([
  'todo',
  'in_progress',
  'in_review',
  'done',
  'backlog',
]);

export const TaskPrioritySchema = z.enum(['low', 'medium', 'high', 'urgent']);

export const OpsDocumentTypeSchema = z.enum([
  'proposal',
  'agreement',
  'invoice',
  'deliverables',
  'brief',
]);

export const OpsDocumentStatusSchema = z.enum([
  'draft',
  'sent',
  'approved',
  'paid',
]);

export const CreateClientSchema = z.object({
  workspace_id: z.string().min(1).max(120).optional(),
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(160).optional().or(z.literal('')),
  company: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(2000).optional(),
});

export const PatchClientSchema = CreateClientSchema.partial();

export const CreateOpsProjectSchema = z.object({
  workspace_id: z.string().min(1).max(120).optional(),
  client_id: z.string().min(1).max(120).nullable().optional(),
  name: z.string().trim().min(1).max(160),
  stage: ProjectStageSchema.default('negotiation'),
  estimated_budget: z.number().min(0).max(10_000_000).nullable().optional(),
  hourly_rate: z.number().min(0).max(100_000).nullable().optional(),
  currency: z.string().trim().min(3).max(6).default('USD'),
  start_date: z.string().max(40).nullable().optional(),
  due_date: z.string().max(40).nullable().optional(),
  brief_id: z.string().max(120).nullable().optional(),
});

export const PatchOpsProjectSchema = CreateOpsProjectSchema.partial();

export const CreateOpsTaskSchema = z.object({
  workspace_id: z.string().min(1).max(120).optional(),
  project_id: z.string().min(1).max(120).nullable().optional(),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional(),
  status: TaskStatusSchema.default('todo'),
  priority: TaskPrioritySchema.default('medium'),
  due_date: z.string().max(40).nullable().optional(),
  source_requirement_id: z.string().max(60).nullable().optional(),
});

export const PatchOpsTaskSchema = CreateOpsTaskSchema.partial();

export const TimeEntryActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('start'),
    workspace_id: z.string().min(1).max(120).optional(),
    project_id: z.string().min(1).max(120).nullable().optional(),
    task_id: z.string().min(1).max(120).nullable().optional(),
    description: z.string().trim().max(300).optional(),
    billable: z.boolean().default(true),
  }),
  z.object({
    action: z.literal('stop'),
    workspace_id: z.string().min(1).max(120).optional(),
    entry_id: z.string().min(1).max(120).optional(),
  }),
  z.object({
    action: z.literal('log'),
    workspace_id: z.string().min(1).max(120).optional(),
    project_id: z.string().min(1).max(120).nullable().optional(),
    task_id: z.string().min(1).max(120).nullable().optional(),
    description: z.string().trim().max(300).optional(),
    started_at: z.string().min(1).max(50),
    ended_at: z.string().min(1).max(50),
    billable: z.boolean().default(true),
  }),
]);

export const CreateOpsDocumentSchema = z.object({
  workspace_id: z.string().min(1).max(120).optional(),
  project_id: z.string().min(1).max(120).nullable().optional(),
  client_id: z.string().min(1).max(120).nullable().optional(),
  doc_type: OpsDocumentTypeSchema,
  title: z.string().trim().min(1).max(200),
  status: OpsDocumentStatusSchema.default('draft'),
  amount: z.number().min(0).max(10_000_000).nullable().optional(),
  currency: z.string().trim().min(3).max(6).default('USD'),
  content: z.string().max(100_000).default(''),
});

export const CreateOpsRecordingSchema = z.object({
  workspace_id: z.string().min(1).max(120).optional(),
  project_id: z.string().min(1).max(120).nullable().optional(),
  client_id: z.string().min(1).max(120).nullable().optional(),
  title: z.string().trim().min(1).max(200),
  media_type: z.enum(['video', 'audio', 'screen']).default('video'),
  duration_seconds: z.number().int().min(0).max(86_400).default(0),
  transcript: z.string().max(150_000).default(''),
  summary: z.string().max(10_000).default(''),
  action_items: z.array(z.string().max(400)).max(50).default([]),
});

export type ProjectStage = z.infer<typeof ProjectStageSchema>;
export type TaskStatus = z.infer<typeof TaskStatusSchema>;
export type TaskPriority = z.infer<typeof TaskPrioritySchema>;
export type OpsDocumentType = z.infer<typeof OpsDocumentTypeSchema>;
export type OpsDocumentStatus = z.infer<typeof OpsDocumentStatusSchema>;
