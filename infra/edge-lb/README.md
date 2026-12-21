# BriefReady Cloudflare Edge Load Balancer

Lightweight Worker proxy that balances and fails over across comma-separated `UPSTREAM_ORIGINS` (e.g., primary Vercel deployment + self-hosted Docker Nginx replica), injects `X-Request-Id`, and propagates `X-Real-IP`.

```bash
cd infra/edge-lb
npx wrangler deploy
```
