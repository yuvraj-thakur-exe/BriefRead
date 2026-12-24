import { NextResponse } from 'next/server';

const ALLOWED_LOCAL_ORIGINS = new Set([
  'http://127.0.0.1:3000',
  'http://localhost:3000',
]);

const FIREBASE_HOSTING_ORIGIN_RE =
  /^https:\/\/(?:briefready-unitycodes|briefready-6356c)(?:--[a-z0-9-]+)?\.(?:web\.app|firebaseapp\.com)$/i;

const VERCEL_HOSTING_ORIGIN_RE =
  /^https:\/\/briefread(?:-[a-z0-9-]+)?\.vercel\.app$/i;

export function resolveAllowedOrigin(request: Request): string | null {
  const origin = request.headers.get('origin');
  if (!origin) return null;

  if (
    ALLOWED_LOCAL_ORIGINS.has(origin) ||
    FIREBASE_HOSTING_ORIGIN_RE.test(origin) ||
    VERCEL_HOSTING_ORIGIN_RE.test(origin)
  ) {
    return origin;
  }

  const extraRaw = (process.env.CORS_ALLOWED_ORIGIN ?? '').trim();
  if (extraRaw) {
    const extras = extraRaw.split(',').map((s) => s.trim()).filter(Boolean);
    if (extras.includes(origin)) {
      return origin;
    }
  }

  return null;
}

export function buildCorsHeaders(request: Request): Record<string, string> {
  const allowedOrigin = resolveAllowedOrigin(request);
  if (!allowedOrigin) {
    return {};
  }
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept, Idempotency-Key, X-Request-Id, X-Cms-Admin-Token, X-Google-Calendar-Token, X-Briefread-Client-Permission',
    'Access-Control-Expose-Headers': 'X-Request-Id, X-Response-Time-Ms, X-Storage-Mode, Retry-After, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

export function withCors<T extends Response>(request: Request, response: T): T {
  const headers = buildCorsHeaders(request);
  for (const [key, value] of Object.entries(headers)) {
    response.headers.set(key, value);
  }
  return response;
}

export function corsPreflightResponse(request: Request): NextResponse {
  return new NextResponse(null, {
    status: 204,
    headers: buildCorsHeaders(request),
  });
}
