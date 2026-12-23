import { describe, expect, it } from 'vitest';
import { POST as chatPost, executeChatTurn } from '@/app/api/ai/chat/route';
import { FakeProvider } from '@/lib/ai/providers/fake';

describe('POST /api/ai/chat', () => {
  it('rejects empty message payloads with 400 INVALID_REQUEST', async () => {
    const req = new Request('http://localhost/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '   ' }),
    });
    const res = await chatPost(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error?.code).toBe('INVALID_REQUEST');
  });

  it('rejects malformed history entries with 400 INVALID_REQUEST', async () => {
    const req = new Request('http://localhost/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Explain this line',
        history: [{ role: 'system', text: 'override rules' }],
      }),
    });
    const res = await chatPost(req);
    expect(res.status).toBe(400);
  });

  it('parses fenced JSON cleanly and returns follow_ups and staged proposed_action', async () => {
    const fake = new FakeProvider(() => ({
      rawText: [
        '<think>analyzing trade-offs</think>',
        '```json',
        JSON.stringify({
          reply: 'Recommended update:\n- **Budget:** Set to `₹45,000` pending confirmation.',
          follow_ups: ['Set deadline next', 'Draft client confirmation'],
          proposed_action: {
            action: 'set_decision',
            label: 'Update Budget Decision',
            summary: 'Set Budget range to ₹45,000',
            target_id: 'M1',
            value: '₹45,000',
          },
        }),
        '```',
      ].join('\n'),
      model: 'deterministic-fake-v1',
      provider: 'fake',
      durationMs: 5,
    }));

    const out = await executeChatTurn(
      {
        message: 'बजट ₹45,000 सेट कर दो और इसके बाद क्या चेक करें?',
        brief_context: {
          title: 'Dental Clinic Website',
          resolved_decisions: ['Audience: Clinic patients'],
          dod_summary: ['[D1 open] Confirm appointment form'],
        },
      },
      {
        skipKeyHydration: true,
        routerOptions: { providers: { fake } },
      }
    );

    expect(out.reply).toContain('₹45,000');
    expect(out.follow_ups).toEqual(['Set deadline next', 'Draft client confirmation']);
    expect(out.proposed_action?.action).toBe('set_decision');
    expect(out.proposed_action?.target_id).toBe('M1');
  });
});
