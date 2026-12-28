import { describe, expect, it } from 'vitest';
import {
  CreateClientSchema,
  CreateOpsDocumentSchema,
  CreateOpsProjectSchema,
  CreateOpsRecordingSchema,
  CreateOpsTaskSchema,
  TimeEntryActionSchema,
} from '@/lib/schemas/ops-suite';
import { GET as getClients, POST as postClient } from '@/app/api/ops/clients/route';
import { GET as getProjects, POST as postProject } from '@/app/api/ops/projects/route';
import { GET as getTasks, POST as postTask } from '@/app/api/ops/tasks/route';
import { GET as getTimeEntries, POST as postTimeAction } from '@/app/api/ops/time-entries/route';
import { GET as getDocuments, POST as postDocument } from '@/app/api/ops/documents/route';
import { GET as getRecordings, POST as postRecording } from '@/app/api/ops/recordings/route';
import { GET as getOverview } from '@/app/api/ops/overview/route';
import { POST as postMcp } from '@/app/api/mcp/route';
import { GET as getProtectedResourceMeta } from '@/app/.well-known/oauth-protected-resource/route';

describe('BriefReady Freelance Ops Suite — Schemas & Fail-Closed Routes', () => {
  it('validates client, project 4-stage pipeline, Kanban task, timer, document, and recording schemas', () => {
    expect(
      CreateClientSchema.safeParse({ name: 'Acme Corp', email: 'ops@acme.com' }).success
    ).toBe(true);
    expect(CreateClientSchema.safeParse({ name: '' }).success).toBe(false);

    expect(
      CreateOpsProjectSchema.safeParse({
        name: 'SaaS Brand Identity',
        stage: 'negotiation',
        estimated_budget: 4500,
        hourly_rate: 85,
      }).success
    ).toBe(true);
    expect(
      CreateOpsProjectSchema.safeParse({
        name: 'Bad stage',
        stage: 'unknown_stage',
      }).success
    ).toBe(false);

    expect(
      CreateOpsTaskSchema.safeParse({
        title: 'Verify verbatim client quotes',
        status: 'in_progress',
        priority: 'high',
      }).success
    ).toBe(true);

    expect(
      TimeEntryActionSchema.safeParse({
        action: 'start',
        description: 'Client kickoff call',
        billable: true,
      }).success
    ).toBe(true);
    expect(
      TimeEntryActionSchema.safeParse({
        action: 'stop',
      }).success
    ).toBe(true);
    expect(
      TimeEntryActionSchema.safeParse({
        action: 'log',
        started_at: '2026-12-23T10:00:00Z',
        ended_at: '2026-12-23T11:30:00Z',
      }).success
    ).toBe(true);

    expect(
      CreateOpsDocumentSchema.safeParse({
        doc_type: 'invoice',
        title: 'INV-001 Discovery Milestone',
        status: 'sent',
        amount: 1200,
      }).success
    ).toBe(true);

    expect(
      CreateOpsRecordingSchema.safeParse({
        title: 'Design System Kickoff',
        media_type: 'video',
        duration_seconds: 1840,
        action_items: ['Confirm logo deliverables'],
      }).success
    ).toBe(true);
  });

  it('enforces fail-closed 401 authentication + security trace headers across all /api/ops/* endpoints', async () => {
    const endpoints: Array<[string, () => Promise<Response>]> = [
      ['GET /api/ops/overview', () => getOverview(new Request('http://127.0.0.1:3000/api/ops/overview'))],
      [
        'POST /api/mcp (initialize)',
        () =>
          postMcp(
            new Request('http://127.0.0.1:3000/api/mcp', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize' }),
            })
          ),
      ],
      ['GET /api/ops/clients', () => getClients(new Request('http://127.0.0.1:3000/api/ops/clients'))],
      [
        'POST /api/ops/clients',
        () =>
          postClient(
            new Request('http://127.0.0.1:3000/api/ops/clients', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ name: 'Test Client' }),
            })
          ),
      ],
      ['GET /api/ops/projects', () => getProjects(new Request('http://127.0.0.1:3000/api/ops/projects'))],
      [
        'POST /api/ops/projects',
        () =>
          postProject(
            new Request('http://127.0.0.1:3000/api/ops/projects', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ name: 'Test Project' }),
            })
          ),
      ],
      ['GET /api/ops/tasks', () => getTasks(new Request('http://127.0.0.1:3000/api/ops/tasks'))],
      [
        'POST /api/ops/tasks',
        () =>
          postTask(
            new Request('http://127.0.0.1:3000/api/ops/tasks', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ title: 'Test Task' }),
            })
          ),
      ],
      ['GET /api/ops/time-entries', () => getTimeEntries(new Request('http://127.0.0.1:3000/api/ops/time-entries'))],
      [
        'POST /api/ops/time-entries',
        () =>
          postTimeAction(
            new Request('http://127.0.0.1:3000/api/ops/time-entries', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'start' }),
            })
          ),
      ],
      ['GET /api/ops/documents', () => getDocuments(new Request('http://127.0.0.1:3000/api/ops/documents'))],
      [
        'POST /api/ops/documents',
        () =>
          postDocument(
            new Request('http://127.0.0.1:3000/api/ops/documents', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ doc_type: 'proposal', title: 'Proposal 1' }),
            })
          ),
      ],
      ['GET /api/ops/recordings', () => getRecordings(new Request('http://127.0.0.1:3000/api/ops/recordings'))],
      [
        'POST /api/ops/recordings',
        () =>
          postRecording(
            new Request('http://127.0.0.1:3000/api/ops/recordings', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ title: 'Call 1' }),
            })
          ),
      ],
    ];

    for (const [label, call] of endpoints) {
      const res = await call();
      expect(res.status, label).toBe(401);
      expect(res.headers.get('x-request-id'), label).toBeTruthy();
      expect(res.headers.get('x-content-type-options'), label).toBe('nosniff');
    }

    const mcpUnauth = await postMcp(
      new Request('https://briefread-api.vercel.app/api/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize' }),
      })
    );
    expect(mcpUnauth.status).toBe(401);
    expect(mcpUnauth.headers.get('www-authenticate')).toContain(
      'https://briefread-api.vercel.app/.well-known/oauth-protected-resource'
    );

    const metaRes = await getProtectedResourceMeta(
      new Request('https://briefread-api.vercel.app/.well-known/oauth-protected-resource')
    );
    expect(metaRes.status).toBe(200);
    const metaJson = await metaRes.json();
    expect(metaJson.resource).toBe('https://briefread-api.vercel.app/api/mcp');
    expect(metaJson.scopes_supported).toContain('projects:read');
    expect(metaJson.scopes_supported).not.toContain('tasks:stage_confirmed');
    expect(metaJson.scopes_supported).not.toContain('mcp:write');
  });
});
