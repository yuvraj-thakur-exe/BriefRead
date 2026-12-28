# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in BriefReady (secret exposure, auth/RBAC bypass, injection, unsafe file upload, or cross-tenant data access):

- **Do not** open a public GitHub issue with exploit details, real API keys, or private client requests.
- Contact the repository maintainers privately via GitHub Security Advisories (`Security` → `Advisories` → `Report a vulnerability`).
- Include reproduction steps, affected route/module, and redacted logs only.

## Core Security Guarantees

- **Server-only credentials & Encrypted Vault CMS:** AI provider keys, Supabase service-role keys, MongoDB URIs, `API_KEY_VAULT_SECRET`, and object-storage signing credentials never ship to client bundles or static `out/` exports. `/api/cms/keys*` is strictly fail-closed (verified owner Google ID token or constant-time `CMS_ADMIN_TOKEN`), encrypts stored keys with AES-256-GCM (`12`-byte IV, `16`-byte tag), blocks duplicates via server-keyed HMAC-SHA256, and serves `Cache-Control: no-store, private` + `X-Robots-Tag: noindex, nofollow`.
- **Automated scanning & E2E smoke:** Run `npm run security:scan` before every commit/release to check tracked files and `out/` for secret patterns, and `npm run test:e2e` to verify live security headers, CSP Report-Only, zero console errors, and zero responsive overflow.
- **Metadata-only structured logging:** `src/lib/logger.ts` recursively redacts API keys, tokens, MongoDB URIs, JWTs, `ciphertext`, `auth_tag`, passwords, and raw client request bodies (allowing only finite numeric `*_tokens` usage counts).
- **Untrusted input, file signature & privacy hardening:** Client briefs, uploaded documents, and external web research are quarantined as untrusted data; magic-byte validation (`src/lib/domain/attachments.ts` & `src/lib/storage/media-validator.ts`) blocks disguised PE/ELF/Mach-O executables, unsafe SVGs, and text spoofing binary image/audio MIME types; `DECISION_ALLOW_MULTIMODAL=false` keeps Preview media attachments off Decisions API by default; custom service categories cannot overwrite built-in definitions and are FIFO-capped (`50`).
- **OAuth 2.1 MCP & Calendar boundaries:** External MCP access (`POST /api/mcp`) requires OAuth 2.1 PKCE S256 or verified Bearer session tokens (`brmcp_*` HMAC-scoped tokens), with `human_confirmed: true` strictly gating all write tools (`briefready_stage_task`, `briefready_create_document_draft`). Google Calendar tokens stay session-scoped with explicit OAuth revoke support.
- **HTTP security headers & abuse controls:** `Strict-Transport-Security`, `Content-Security-Policy-Report-Only`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Cross-Origin-Opener-Policy: same-origin-allow-popups`, `Permissions-Policy`, multi-origin allowlisted CORS, bounded body caps, durable `Idempotency-Key` conflict protection (`409`), and tiered rate limiting (`guardRateLimit`) across API route handlers (`429` + `Retry-After`).
- **Public health privacy:** `GET /api/health` exposes aggregate pool readiness (`healthy: boolean`) only — never key suffixes, slot fingerprints, or URIs.

## Secret Rotation Checklist (Pre-Release)

1. Rotate any API key ever pasted into screenshots, chat logs, or shared docs (`GEMINI_API_KEY`, `OPENROUTER_API_KEY`, `GROQ_API_KEY`).
2. Populate new keys separately in `.env.local` and hosting environment settings for **both `Production` and `Preview`**.
3. Re-run `npm run security:scan` and verify `/api/health` returns `200` without exposing secret values.
