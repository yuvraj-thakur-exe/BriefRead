export interface Env {
  UPSTREAM_ORIGINS?: string;
}

function parseOrigins(raw?: string): string[] {
  return (raw ?? '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

async function forwardRequest(origin: string, request: Request, requestId: string): Promise<Response> {
  const url = new URL(request.url);
  const targetUrl = `${origin}${url.pathname}${url.search}`;
  const headers = new Headers(request.headers);
  headers.set('X-Request-Id', requestId);
  const clientIp = request.headers.get('cf-connecting-ip');
  if (clientIp) {
    headers.set('X-Real-IP', clientIp);
  }

  return fetch(targetUrl, {
    method: request.method,
    headers,
    body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body,
  });
}

const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origins = parseOrigins(env.UPSTREAM_ORIGINS);
    if (origins.length === 0) {
      return new Response(
        JSON.stringify({ error: { code: 'UPSTREAM_UNCONFIGURED', message: 'No UPSTREAM_ORIGINS set.' } }),
        { status: 503, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
    let lastRes: Response | null = null;

    for (const origin of origins) {
      try {
        const res = await forwardRequest(origin, request, requestId);
        if (res.status < 502) {
          const out = new Response(res.body, res);
          out.headers.set('X-Request-Id', requestId);
          return out;
        }
        lastRes = res;
      } catch {
        // Fail over to next origin
      }
    }

    return (
      lastRes ??
      new Response(
        JSON.stringify({ error: { code: 'UPSTREAM_UNAVAILABLE', message: 'All upstream origins failed.' } }),
        { status: 502, headers: { 'Content-Type': 'application/json', 'X-Request-Id': requestId } }
      )
    );
  },
};

export default worker;
