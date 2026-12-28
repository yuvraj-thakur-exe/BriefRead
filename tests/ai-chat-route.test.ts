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

  it('supports Review tab and multi-action proposed_actions arrays cleanly', async () => {
    const fake = new FakeProvider(() => ({
      rawText: JSON.stringify({
        reply: 'Happy to help — I queued approval for E1 and opened the Prompt tab for your review.',
        proposed_actions: [
          {
            action: 'approve_requirement',
            label: 'Approve Requirement E1',
            summary: 'Mark E1 as human-approved.',
            target_id: 'E1',
            value: 'E1',
            requires_permission: true,
          },
          {
            action: 'switch_studio_tab',
            label: 'Open Prompt Tab',
            summary: 'Switch output pane to Prompt.',
            value: 'prompt',
            requires_permission: false,
          },
        ],
      }),
      model: 'deterministic-fake-v1',
      provider: 'fake',
      durationMs: 4,
    }));

    const out = await executeChatTurn(
      {
        message: 'Approve E1 and switch to the prompt tab please',
        brief_context: { active_tab: 'preview', requirements: ['[E1] Homepage layout'] },
      },
      { skipKeyHydration: true, routerOptions: { providers: { fake } } }
    );

    expect(out.proposed_actions).toHaveLength(2);
    expect(out.proposed_actions?.[0]?.action).toBe('approve_requirement');
    expect(out.proposed_actions?.[1]?.action).toBe('switch_studio_tab');
  });

  it('passes reasoning mode (lite/think/deep) and returns activity trace', async () => {
    let seenMode: string | undefined;
    const fake = new FakeProvider((input) => {
      seenMode = input.reasoningMode;
      return {
        rawText: JSON.stringify({
          reply: 'Deep pre-start review: use Canvas/WebGL for the client renderer and Colyseus or WebSockets for authoritative game state.',
          follow_ups: ['Open Pre-Start Planner'],
        }),
        model: 'deterministic-fake-v1',
        provider: 'fake',
        durationMs: 3,
      };
    });

    const out = await executeChatTurn(
      {
        message: 'Plan my Browser Battle Royale Game and tell which AI is best for each part',
        mode: 'deep',
      },
      { skipKeyHydration: true, skipWebLookup: true, routerOptions: { providers: { fake } } }
    );

    expect(seenMode).toBe('deep');
    expect(out.mode_used).toBe('deep');
    expect(Array.isArray(out.activity_steps)).toBe(true);
    expect(out.activity_steps.length).toBeGreaterThanOrEqual(2);
  });
});
