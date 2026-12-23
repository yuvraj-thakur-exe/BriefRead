import { describe, expect, it } from 'vitest';
import { classifyExecutionRoute } from '@/lib/ai/adaptive-router';
import { POST as routeIntentPost } from '@/app/api/ai/route-intent/route';

describe('Adaptive 4-Tier Intelligence Router', () => {
  it('routes greetings, lookups, and explicit edits to deterministic (0 AI calls)', () => {
    expect(classifyExecutionRoute({ text: 'hello' }).route).toBe('deterministic');
    expect(classifyExecutionRoute({ text: 'What is missing?', has_active_brief: true }).route).toBe('deterministic');
    expect(classifyExecutionRoute({ text: 'Set budget to $4,500' }).route).toBe('deterministic');
    expect(classifyExecutionRoute({ text: 'Fetch latest client message' }).route).toBe('deterministic');
    expect(classifyExecutionRoute({ text: 'Mark D1 done' }).route).toBe('deterministic');
  });

  it('routes triage, vagueness, and risk checks to decision_only (0 LLM output tokens)', () => {
    const r = classifyExecutionRoute({
      text: 'Is this request too vague or risky for scope creep?',
      task_hint: 'chat',
    });
    expect(r.route).toBe('decision_only');
    expect(r.use_decision_model).toBe(true);
    expect(r.use_llm_model).toBe(false);
  });

  it('routes compact clean deliverable request or blueprint synthesis to llm_only', () => {
    const compact = classifyExecutionRoute({
      text: 'Build a five page website for a local bakery menu and contact form.',
      task_hint: 'extract',
    });
    expect(compact.route).toBe('llm_only');
    expect(compact.use_decision_model).toBe(false);
    expect(compact.use_llm_model).toBe(true);

    const bp = classifyExecutionRoute({ text: 'Generate blueprint', task_hint: 'blueprint' });
    expect(bp.route).toBe('llm_only');
  });

  it('routes complex or ambiguous briefs to decision_then_llm', () => {
    const r = classifyExecutionRoute({
      text: 'We need a modern premium e-commerce website launched urgently for our clothing brand with mobile support, product photos later, and maybe an admin panel.',
      task_hint: 'extract',
    });
    expect(r.route).toBe('decision_then_llm');
    expect(r.use_decision_model).toBe(true);
    expect(r.use_llm_model).toBe(true);
  });

  it('exposes POST /api/ai/route-intent cleanly', async () => {
    const req = new Request('http://localhost/api/ai/route-intent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Add exclusion: paid stock photos', task_hint: 'chat' }),
    });
    const res = await routeIntentPost(req);
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.route).toBe('deterministic');
    expect(json.use_decision_model).toBe(false);
    expect(json.use_llm_model).toBe(false);
  });

  it('supports multi-language greetings, Hindi/CJK requests, and non-plan text', () => {
    expect(classifyExecutionRoute({ text: 'नमस्ते' }).route).toBe('deterministic');
    expect(classifyExecutionRoute({ text: 'Hola!' }).route).toBe('deterministic');

    const hindiBrief = classifyExecutionRoute({
      text: 'हमें अपनी दुकान के लिए एक मॉडर्न वेबसाइट और वीडियो जल्दी बनवाना है।',
      task_hint: 'extract',
    });
    expect(hindiBrief.route).toBe('decision_then_llm');
    expect(hindiBrief.signals.has_risk_or_vagueness_cue).toBe(true);

    const jaNote = classifyExecutionRoute({
      text: '歯科クリニックの予約システムについて相談したいです。患者向けのフォームとカレンダーが必要です。',
      task_hint: 'extract',
    });
    expect(jaNote.signals.word_count).toBeGreaterThanOrEqual(12);
    expect(jaNote.use_llm_model).toBe(true);
  });
});
