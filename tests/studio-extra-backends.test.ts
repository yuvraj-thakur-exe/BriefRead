import { describe, expect, it } from 'vitest';
import { POST as estimatePost } from '@/app/api/estimate/change-order/route';
import { POST as boundariesPost } from '@/app/api/boundaries/route';
import { POST as deliveryCheckPost } from '@/app/api/freelance/delivery-check/route';
import { POST as validateContactPost } from '@/app/api/client-plugins/validate-contact/route';
import { POST as chatCommandPost } from '@/app/api/chat/command/route';
import { GET as inboxGet, POST as inboxPost, DELETE as inboxDelete } from '@/app/api/client-plugins/inbox/route';

const sampleBrief = {
  schema_version: '1.0',
  request_id: 'TEST-EXTRA-1',
  original_request: 'Create a 5-page website for our bakery.',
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
  confirmed_items: [
    {
      id: 'E1',
      category: 'Deliverable',
      detail: '5-page bakery website',
      source_quote: 'Create a 5-page website for our bakery.',
      verified: true,
    },
  ],
  unclear_items: [],
  missing_decisions: [{ id: 'M1', field: 'Budget range', status: 'To be confirmed' }],
  definition_of_done: [{ id: 'D1', text: '5 pages delivered', derived_from_item_ids: ['E1'] }],
  client_questions: [],
  risk_alerts: [],
  conflicts: [],
  validation_warnings: [],
  provider_metadata: { provider: 'fake', model: 'unit', schema_version: '1.0' },
};

describe('Extra Studio Frontend Backends', () => {
  it('calculates user change-order estimates deterministically', async () => {
    const req = new Request('http://localhost/api/estimate/change-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        currency: 'usd',
        original_quote: 2000,
        scope_increase_percent: 15,
        hourly_rate: 60,
        estimated_extra_hours: 10,
      }),
    });
    const res = await estimatePost(req);
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.user_estimate_only).toBe(true);
    expect(json.currency).toBe('USD');
    expect(json.by_percentage).toBe(300);
    expect(json.by_hours).toBe(600);
  });

  it('returns exclusions, 5 draft boundary clauses, and 3-tone pushback scripts', async () => {
    const req = new Request('http://localhost/api/boundaries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ brief: sampleBrief }),
    });
    const res = await boundariesPost(req);
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.draft_only).toBe(true);
    expect(json.not_legal_advice).toBe(true);
    expect(json.exclusions.length).toBeGreaterThanOrEqual(3);
    expect(json.boundary_clauses).toHaveLength(5);
    expect(json.pushback_scripts.professional).toBeTruthy();
  });

  it('runs deterministic delivery-note check with draft follow-up', async () => {
    const req = new Request('http://localhost/api/freelance/delivery-check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deliverables: '- Home page layout\n- Contact form setup\n- Mobile menu audit',
        delivery_notes: 'Completed home page layout and responsive testing.',
        project_title: 'Bakery Site',
      }),
    });
    const res = await deliveryCheckPost(req);
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.total_deliverables).toBe(3);
    expect(json.mentioned_count).toBe(1);
    expect(json.missing_items).toContain('Contact form setup');
    expect(json.draft_only).toBe(true);
  });

  it('validates safe client plugin contacts and rejects bad formats', async () => {
    const okReq = new Request('http://localhost/api/client-plugins/validate-contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        channel: 'whatsapp',
        address: '+91 98765 43210',
        message: 'Hello!',
      }),
    });
    const okRes = await validateContactPost(okReq);
    const okJson = await okRes.json();
    expect(okRes.status).toBe(200);
    expect(okJson.valid).toBe(true);
    expect(okJson.safe_url).toBe('https://wa.me/919876543210?text=Hello!');
    expect(okJson.zero_auto_send).toBe(true);

    const badReq = new Request('http://localhost/api/client-plugins/validate-contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channel: 'telegram', address: 'bad!' }),
    });
    const badRes = await validateContactPost(badReq);
    expect(badRes.status).toBe(400);
  });

  it('parses chat commands with permission gates and manages client inbox consent', async () => {
    const blockedCmd = await chatCommandPost(
      new Request('http://localhost/api/chat/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: 'Fetch latest client message',
          brief: sampleBrief,
          permissions: { allow_plan_edit: true, require_approval: true, allow_client_fetch: false },
        }),
      })
    );
    const blockedJson = await blockedCmd.json();
    expect(blockedCmd.status).toBe(200);
    expect(blockedJson.requires_permission).toBe('allow_client_fetch');

    const editCmd = await chatCommandPost(
      new Request('http://localhost/api/chat/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: 'Set budget to $4,500 and add exclusion: paid fonts',
          brief: sampleBrief,
          permissions: { allow_plan_edit: true, require_approval: true, allow_client_fetch: false },
        }),
      })
    );
    const editJson = await editCmd.json();
    expect(editCmd.status).toBe(200);
    expect(editJson.proposed_actions.length).toBeGreaterThanOrEqual(2);

    const reviewAndTabCmd = await chatCommandPost(
      new Request('http://localhost/api/chat/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: 'Approve E1, switch to prompt tab, and create a workspace task to finalize hero copy',
          brief: sampleBrief,
          permissions: { allow_plan_edit: true, require_approval: true, allow_client_fetch: false },
        }),
      })
    );
    const reviewJson = await reviewAndTabCmd.json();
    expect(reviewAndTabCmd.status).toBe(200);
    expect(reviewJson.proposed_actions.map((a: { action: string }) => a.action)).toEqual(
      expect.arrayContaining(['approve_requirement', 'switch_studio_tab', 'add_workspace_task'])
    );

    await inboxDelete(new Request('http://localhost/api/client-plugins/inbox', { method: 'DELETE' }));
    const denied = await inboxGet(new Request('http://localhost/api/client-plugins/inbox'));
    expect(denied.status).toBe(403);

    const enq = await inboxPost(
      new Request('http://localhost/api/client-plugins/inbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'enqueue',
          channel: 'whatsapp',
          sender: 'Bakery Owner',
          text: 'Budget range is $4,500 USD.',
        }),
      })
    );
    expect(enq.status).toBe(201);

    const matched = await inboxPost(
      new Request('http://localhost/api/client-plugins/inbox', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-BriefRead-Client-Permission': 'granted',
        },
        body: JSON.stringify({ mode: 'fetch_and_match', brief: sampleBrief }),
      })
    );
    const matchedJson = await matched.json();
    expect(matched.status).toBe(200);
    expect(matchedJson.messages).toHaveLength(1);
    expect(matchedJson.proposals.length).toBeGreaterThanOrEqual(1);
  });
});
