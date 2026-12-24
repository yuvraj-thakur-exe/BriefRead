import { describe, expect, it } from 'vitest';
import { buildCorsHeaders, resolveAllowedOrigin } from '@/lib/http/cors';

describe('CORS allowlist for Firebase Spark static frontend', () => {
  it('allows briefready-unitycodes and briefready-6356c Firebase Hosting plus localhost origins', () => {
    const reqFirebase = new Request('https://api.example.com/api/extract', {
      headers: { origin: 'https://briefready-unitycodes.web.app' },
    });
    expect(resolveAllowedOrigin(reqFirebase)).toBe('https://briefready-unitycodes.web.app');
    const headers = buildCorsHeaders(reqFirebase);
    expect(headers['Access-Control-Allow-Origin']).toBe('https://briefready-unitycodes.web.app');
    expect(headers['Access-Control-Allow-Methods']).toBe('GET, POST, PUT, PATCH, DELETE, OPTIONS');
    expect(headers['Access-Control-Allow-Headers']).toBe(
      'Authorization, Content-Type, Accept, Idempotency-Key, X-Request-Id, X-Cms-Admin-Token, X-Google-Calendar-Token, X-Briefread-Client-Permission'
    );
    expect(headers['Access-Control-Expose-Headers']).toContain('X-RateLimit-Limit');
    expect(headers['Access-Control-Expose-Headers']).toContain('X-Request-Id');
    expect(headers.Vary).toBe('Origin');

    const reqDefaultSite = new Request('https://api.example.com/api/extract', {
      headers: { origin: 'https://briefready-6356c.web.app' },
    });
    expect(resolveAllowedOrigin(reqDefaultSite)).toBe('https://briefready-6356c.web.app');

    const reqLocal = new Request('http://127.0.0.1:3000/api/extract', {
      headers: { origin: 'http://127.0.0.1:3000' },
    });
    expect(resolveAllowedOrigin(reqLocal)).toBe('http://127.0.0.1:3000');
  });

  it('rejects old Firebase project origins and untrusted third-party origins', () => {
    const reqOldUnity = new Request('https://api.example.com/api/extract', {
      headers: { origin: 'https://briefready-unitycode.web.app' },
    });
    expect(resolveAllowedOrigin(reqOldUnity)).toBeNull();

    const reqOldArena = new Request('https://api.example.com/api/extract', {
      headers: { origin: 'https://entrancearena.web.app' },
    });
    expect(resolveAllowedOrigin(reqOldArena)).toBeNull();

    const reqEvil = new Request('https://api.example.com/api/extract', {
      headers: { origin: 'https://evil-phishing.example.com' },
    });
    expect(resolveAllowedOrigin(reqEvil)).toBeNull();
    expect(buildCorsHeaders(reqEvil)).toEqual({});
  });
});
