import { describe, expect, it } from 'vitest';
import { POST as chatPost } from '@/app/api/ai/chat/route';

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
});
