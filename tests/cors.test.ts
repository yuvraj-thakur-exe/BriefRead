import { describe, expect, it } from 'vitest';
import { buildCorsHeaders, resolveAllowedOrigin } from '@/lib/http/cors';

describe('CORS allowlist for Firebase Spark static frontend', () => {
  it('allows briefready-unitycode Firebase Hosting and localhost origins', () => {
    const reqFirebase = new Request('https://api.example.com/api/extract', {
      headers: { origin: 'https://briefready-unitycode.web.app' },
    });
    expect(resolveAllowedOrigin(reqFirebase)).toBe('https://briefready-unitycode.web.app');
    const headers = buildCorsHeaders(reqFirebase);
    expect(headers['Access-Control-Allow-Origin']).toBe('https://briefready-unitycode.web.app');
    expect(headers['Access-Control-Allow-Methods']).toBe('GET, POST, PATCH, DELETE, OPTIONS');
    expect(headers['Access-Control-Allow-Headers']).toBe(
      'Authorization, Content-Type, Accept, Idempotency-Key, X-Request-Id'
    );
    expect(headers['Access-Control-Expose-Headers']).toContain('X-RateLimit-Limit');
    expect(headers['Access-Control-Expose-Headers']).toContain('X-Request-Id');
    expect(headers.Vary).toBe('Origin');

    const reqNewSite = new Request('https://api.example.com/api/extract', {
      headers: { origin: 'https://briefready-unitycodes.web.app' },
    });
    expect(resolveAllowedOrigin(reqNewSite)).toBe('https://briefready-unitycodes.web.app');

    const reqDefaultSite = new Request('https://api.example.com/api/extract', {
      headers: { origin: 'https://briefready-6356c.web.app' },
    });
    expect(resolveAllowedOrigin(reqDefaultSite)).toBe('https://briefready-6356c.web.app');

    const reqLocal = new Request('http://127.0.0.1:3000/api/extract', {
      headers: { origin: 'http://127.0.0.1:3000' },
    });
    expect(resolveAllowedOrigin(reqLocal)).toBe('http://127.0.0.1:3000');
  });

  it('rejects untrusted third-party origins', () => {
    const reqEvil = new Request('https://api.example.com/api/extract', {
      headers: { origin: 'https://evil-phishing.example.com' },
    });
    expect(resolveAllowedOrigin(reqEvil)).toBeNull();
    expect(buildCorsHeaders(reqEvil)).toEqual({});
  });
});
