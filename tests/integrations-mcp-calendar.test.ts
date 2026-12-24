import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET as getAuthServerMeta } from '@/app/.well-known/oauth-authorization-server/route';
import { GET as getProtectedResourceMeta } from '@/app/.well-known/oauth-protected-resource/route';
import { DELETE as deleteCalendarEvent } from '@/app/api/calendar/events/[eventId]/route';
import { GET as listCalendarEvents, POST as createCalendarEvent } from '@/app/api/calendar/events/route';
import { GET as getClientInbox, POST as postClientInbox } from '@/app/api/client-plugins/inbox/route';
import { POST as postMcp } from '@/app/api/mcp/route';
import { POST as postOAuthAuthorize } from '@/app/api/oauth/authorize/route';
import { POST as postOAuthRevoke } from '@/app/api/oauth/revoke/route';
import { POST as postOAuthToken } from '@/app/api/oauth/token/route';

const mockVerifyFirebaseIdToken = vi.fn();

vi.mock('@/lib/auth/firebase-admin', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/auth/firebase-admin')>();
  return {
    ...actual,
    isFirebaseTokenVerificationConfigured: () => true,
    verifyFirebaseIdToken: (...args: unknown[]) => mockVerifyFirebaseIdToken(...args),
  };
});

const ORIGINAL_ENV = { ...process.env };
const ORIGINAL_FETCH = globalThis.fetch;

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
  globalThis.fetch = ORIGINAL_FETCH;
  vi.clearAllMocks();
});

function setupFirebaseSignedInUser() {
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.FIREBASE_PROJECT_ID = 'briefready-test';
  process.env.API_KEY_VAULT_SECRET = 'test-vault-secret-for-mcp-hmac-signing-32';
  mockVerifyFirebaseIdToken.mockResolvedValue({
    firebaseUid: 'firebase-owner-uid-1',
    email: 'owner@briefready.test',
    emailVerified: true,
    displayName: 'Owner Test',
    avatarUrl: null,
  });
}

describe('OAuth 2.1 Discovery, PKCE Flow, and 7-Tool Runtime MCP', () => {
  it('exposes RFC 8414 and RFC 9728 discovery metadata with origin alignment', async () => {
    const authRes = await getAuthServerMeta(
      new Request('https://briefread-api.vercel.app/.well-known/oauth-authorization-server')
    );
    expect(authRes.status).toBe(200);
    const authJson = await authRes.json();
    expect(authJson.issuer).toBe('https://briefread-api.vercel.app');
    expect(authJson.authorization_endpoint).toBe('https://briefread-api.vercel.app/api/oauth/authorize');
    expect(authJson.token_endpoint).toBe('https://briefread-api.vercel.app/api/oauth/token');
    expect(authJson.revocation_endpoint).toBe('https://briefread-api.vercel.app/api/oauth/revoke');
    expect(authJson.code_challenge_methods_supported).toContain('S256');

    const resMeta = await getProtectedResourceMeta(
      new Request('https://briefread-api.vercel.app/.well-known/oauth-protected-resource')
    );
    expect(resMeta.status).toBe(200);
    const resJson = await resMeta.json();
    expect(resJson.authorization_servers).toEqual(['https://briefread-api.vercel.app']);
    expect(resJson.scopes_supported).toContain('mcp:write');
  });

  it('runs full PKCE S256 authorize -> token -> 7-tool MCP execution -> revoke', async () => {
    setupFirebaseSignedInUser();
    delete process.env.MONGODB_URI;

    const codeVerifier = 'briefready-pkce-verifier-string-with-sufficient-entropy-012345';
    const codeChallenge = createHash('sha256').update(codeVerifier, 'utf8').digest('base64url');

    const authRes = await postOAuthAuthorize(
      new Request('https://briefread-api.vercel.app/api/oauth/authorize', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer supa-jwt-token',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          client_id: 'cursor-ide',
          redirect_uri: 'http://127.0.0.1:49210/callback',
          scope: 'mcp:read mcp:write',
          state: 'state-123',
          code_challenge: codeChallenge,
          code_challenge_method: 'S256',
          approved: true,
        }),
      })
    );
    expect(authRes.status).toBe(200);
    const authData = await authRes.json();
    expect(authData.code).toMatch(/^brmcpcode_/);
    expect(authData.redirect_to).toContain('state=state-123');

    const tokRes = await postOAuthToken(
      new Request('https://briefread-api.vercel.app/api/oauth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          grant_type: 'authorization_code',
          code: authData.code,
          client_id: 'cursor-ide',
          redirect_uri: 'http://127.0.0.1:49210/callback',
          code_verifier: codeVerifier,
        }),
      })
    );
    expect(tokRes.status).toBe(200);
    const tokData = await tokRes.json();
    expect(tokData.access_token).toMatch(/^brmcp_/);
    expect(typeof tokData.latency_ms).toBe('number');
    expect(tokRes.headers.get('X-Response-Time-Ms')).toMatch(/^\d+$/);

    // 1) tools/list returns all 7 tools with runtime_memory fallback
    const listRes = await postMcp(
      new Request('https://briefread-api.vercel.app/api/mcp', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokData.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ jsonrpc: '2.0', id: 'list-1', method: 'tools/list' }),
      })
    );
    expect(listRes.status).toBe(200);
    expect(listRes.headers.get('X-Storage-Mode')).toBe('runtime_memory');
    const listJson = await listRes.json();
    expect(listJson.result.tools).toHaveLength(7);
    expect(typeof listJson.latency_ms).toBe('number');

    // 2) Write without human_confirmed is blocked with 403
    const deniedWriteRes = await postMcp(
      new Request('https://briefread-api.vercel.app/api/mcp', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokData.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 'write-deny',
          method: 'tools/call',
          params: { name: 'briefready_stage_task', arguments: { title: 'Unconfirmed task', human_confirmed: false } },
        }),
      })
    );
    expect(deniedWriteRes.status).toBe(403);

    // 3) Confirmed stage_task + document_draft work in runtime_memory mode and persist to list calls
    const stageRes = await postMcp(
      new Request('https://briefread-api.vercel.app/api/mcp', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokData.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 'stage-ok',
          method: 'tools/call',
          params: {
            name: 'briefready_stage_task',
            arguments: { title: 'Confirm hosting scope', priority: 'high', human_confirmed: true },
          },
        }),
      })
    );
    expect(stageRes.status).toBe(200);

    const docRes = await postMcp(
      new Request('https://briefread-api.vercel.app/api/mcp', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokData.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 'doc-ok',
          method: 'tools/call',
          params: {
            name: 'briefready_create_document_draft',
            arguments: {
              title: 'Client Kickoff Brief',
              doc_type: 'brief',
              content: '# Scope\n- Confirmed onboarding flow',
              human_confirmed: true,
            },
          },
        }),
      })
    );
    expect(docRes.status).toBe(200);

    const docsReadRes = await postMcp(
      new Request('https://briefread-api.vercel.app/api/mcp', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokData.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 'docs-list',
          method: 'tools/call',
          params: { name: 'briefready_list_documents', arguments: {} },
        }),
      })
    );
    const docsReadJson = await docsReadRes.json();
    expect(docsReadJson.result._meta.count).toBeGreaterThanOrEqual(1);

    // 4) Revoke token and verify immediate 401
    const revokeRes = await postOAuthRevoke(
      new Request('https://briefread-api.vercel.app/api/oauth/revoke', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer supa-jwt-token',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ token: tokData.access_token }),
      })
    );
    expect(revokeRes.status).toBe(200);

    const postRevokeRes = await postMcp(
      new Request('https://briefread-api.vercel.app/api/mcp', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokData.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ jsonrpc: '2.0', id: 'revoked', method: 'initialize' }),
      })
    );
    expect(postRevokeRes.status).toBe(401);
  });
});

describe('Google Calendar API Integration & Fallback Drafts', () => {
  it('returns connected:false when OAuth token is absent and generates draft template + .ics', async () => {
    const listRes = await listCalendarEvents(
      new Request('https://briefread-api.vercel.app/api/calendar/events')
    );
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    expect(listJson.connected).toBe(false);
    expect(Array.isArray(listJson.events)).toBe(true);
    expect(typeof listJson.latency_ms).toBe('number');

    const createRes = await createCalendarEvent(
      new Request('https://briefread-api.vercel.app/api/calendar/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'BriefReady Scope Check-in',
          date: '2026-12-30',
          time: '10:30',
          duration_minutes: 45,
          time_zone: 'Asia/Kolkata',
          agenda: 'Confirm launch milestone and hosting choice.',
        }),
      })
    );
    expect(createRes.status).toBe(200);
    const createJson = await createRes.json();
    expect(createJson.created).toBe(false);
    expect(createJson.mode).toBe('draft_fallback');
    expect(createJson.template_url).toContain('calendar.google.com/calendar/render');
    expect(createJson.ics_content).toContain('BEGIN:VCALENDAR');
    expect(createJson.ics_content).toContain('SUMMARY:BriefReady Scope Check-in');
  });

  it('lists, creates, and deletes events via Google Calendar v3 when OAuth token is supplied', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/calendars/primary/events') && (!init?.method || init.method === 'GET')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 'evt_alpha_123',
                summary: 'Kickoff Review',
                htmlLink: 'https://calendar.google.com/event?eid=123',
                start: { dateTime: '2026-12-30T10:30:00Z' },
                end: { dateTime: '2026-12-30T11:00:00Z' },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/calendars/primary/events') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            id: 'evt_created_456',
            summary: 'BriefReady Scope Check-in',
            htmlLink: 'https://calendar.google.com/event?eid=456',
            start: { dateTime: '2026-12-30T10:30:00' },
            end: { dateTime: '2026-12-30T11:15:00' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/calendars/primary/events/evt_created_456') && init?.method === 'DELETE') {
        return new Response(null, { status: 204 });
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    });
    globalThis.fetch = fetchMock as typeof fetch;

    const listRes = await listCalendarEvents(
      new Request('https://briefread-api.vercel.app/api/calendar/events', {
        headers: { 'X-Google-Calendar-Token': 'ya29.mock-oauth-token' },
      })
    );
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    expect(listJson.connected).toBe(true);
    expect(listJson.events).toHaveLength(1);
    expect(listJson.events[0].id).toBe('evt_alpha_123');

    const createRes = await createCalendarEvent(
      new Request('https://briefread-api.vercel.app/api/calendar/events', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Google-Calendar-Token': 'ya29.mock-oauth-token',
        },
        body: JSON.stringify({
          title: 'BriefReady Scope Check-in',
          date: '2026-12-30',
          time: '10:30',
          duration_minutes: 45,
          time_zone: 'UTC',
          agenda: 'Discuss deliverables',
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const createJson = await createRes.json();
    expect(createJson.created).toBe(true);
    expect(createJson.mode).toBe('google_calendar_api');
    expect(createJson.event.id).toBe('evt_created_456');

    const delRes = await deleteCalendarEvent(
      new Request('https://briefread-api.vercel.app/api/calendar/events/evt_created_456', {
        method: 'DELETE',
        headers: { 'X-Google-Calendar-Token': 'ya29.mock-oauth-token' },
      }),
      { params: Promise.resolve({ eventId: 'evt_created_456' }) }
    );
    expect(delRes.status).toBe(200);
  });
});

describe('Permission-Gated Client Inbox Queue & Matcher', () => {
  it('enqueues client messages, blocks GET without permission, and allows fetch_and_match when granted', async () => {
    const enqRes = await postClientInbox(
      new Request('https://briefread-api.vercel.app/api/client-plugins/inbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'enqueue',
          channel: 'whatsapp',
          sender: 'Aarav',
          text: 'Budget is $2,500 and launch deadline is Jan 15.',
        }),
      })
    );
    expect(enqRes.status).toBe(201);

    const blockedGet = await getClientInbox(
      new Request('https://briefread-api.vercel.app/api/client-plugins/inbox')
    );
    expect(blockedGet.status).toBe(403);

    const allowedGet = await getClientInbox(
      new Request('https://briefread-api.vercel.app/api/client-plugins/inbox', {
        headers: { 'X-Briefread-Client-Permission': 'granted' },
      })
    );
    expect(allowedGet.status).toBe(200);
    const getJson = await allowedGet.json();
    expect(Array.isArray(getJson.messages)).toBe(true);
    expect(getJson.messages.some((m: { sender?: string }) => m.sender === 'Aarav')).toBe(true);

    const matchRes = await postClientInbox(
      new Request('https://briefread-api.vercel.app/api/client-plugins/inbox', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Briefread-Client-Permission': 'granted',
        },
        body: JSON.stringify({
          mode: 'fetch_and_match',
          brief: {
            schema_version: '1.0',
            request_id: 'TEST-INBOX-1',
            original_request: 'Build our store website.',
            decision_gate: {
              project_type: 'website',
              ambiguity_severity: 3,
              has_clear_budget: false,
              has_hard_deadline: false,
              has_target_audience: true,
              has_deliverables: true,
              has_vague_adjectives: false,
              is_scope_creep_request: false,
            },
            confirmed_items: [],
            unclear_items: [],
            missing_decisions: [
              { id: 'd1', field: 'Budget', status: 'To be confirmed' },
              { id: 'd2', field: 'Deadline', status: 'To be confirmed' },
            ],
            definition_of_done: [],
            client_questions: [],
            risk_alerts: [],
            conflicts: [],
            validation_warnings: [],
            provider_metadata: { provider: 'fake', model: 'unit', schema_version: '1.0' },
          },
        }),
      })
    );
    expect(matchRes.status).toBe(200);
    const matchJson = await matchRes.json();
    expect(Array.isArray(matchJson.messages)).toBe(true);
    expect(Array.isArray(matchJson.proposals)).toBe(true);
  });
});
