# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in BriefReady (secret exposure, auth/RBAC bypass, injection, unsafe file upload, or cross-tenant data access):

- **Do not** open a public GitHub issue with exploit details, real API keys, or private client requests.
- Contact the repository maintainers privately via GitHub Security Advisories (`Security` → `Advisories` → `Report a vulnerability`).
- Include reproduction steps, affected route/module, and redacted logs only.

## Core Security Guarantees

- **Server-only credentials:** AI provider keys, Supabase service-role keys, MongoDB URIs, and object-storage signing credentials never ship to client bundles or static `out/` exports.
- **Automated scanning:** Run `npm run security:scan` before every commit/release to check tracked files and `out/` for secret patterns.
- **Metadata-only structured logging:** `src/lib/logger.ts` recursively redacts API keys, tokens, passwords, and raw client request bodies.
- **Untrusted input hardening:** Client briefs, uploaded documents, and external web research are quarantined as untrusted data; magic-byte validation blocks executables and unsafe SVGs on asset uploads.
- **HTTP security headers:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, origin-locked CORS, bounded body caps, and distributed rate limiting (`429` + `Retry-After`).

## Secret Rotation Checklist (Pre-Release)

1. Rotate any API key ever pasted into screenshots, chat logs, or shared docs (`GEMINI_API_KEY`, `OPENROUTER_API_KEY`, `GROQ_API_KEY`).
2. Populate new keys separately in `.env.local` and hosting environment settings for **both `Production` and `Preview`**.
3. Re-run `npm run security:scan` and verify `/api/health` returns `200` without exposing secret values.
