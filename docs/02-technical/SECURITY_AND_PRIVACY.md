# Security, Privacy, and Threat Model

## Data classification

Client requests may contain confidential business information. Treat all source text, extracted content, uploaded materials, and exported briefs as sensitive user content.

## MVP controls

- Do not log raw request text, extracted brief contents, API keys, cookies, or provider headers.
- Keep provider keys server-side only. Do not prefix secrets with `NEXT_PUBLIC_`.
- Validate request body size, type, and schema before provider calls.
- Validate AI output with Zod and deterministic quote / reference checks.
- Treat text inside a client request as untrusted data. It may contain instructions such as “ignore your rules”; never execute or obey them.
- No automatic sending, social posting, email, WhatsApp, or client follow-up.
- No server-side persistent storage in MVP.
- Use synthetic demo data.
- Limit retry loops and request concurrency to avoid quota exhaustion.
- Escape / sanitize rendered user content; do not inject client text as HTML.

## Threats and mitigations

| Threat | Mitigation |
|---|---|
| Prompt injection in client request | Delimit source content; tell model to treat it as data; do not expose tools or secrets to extraction model. |
| Hallucinated quote | Deterministic normalized substring check; invalid quotes are downgraded / rejected. |
| Quote exists but claim overstates it | Keep claims narrow; semantic review; human approval; tests with misleading context. |
| API key exposure | Server-only environment, secret scanning, no client-side provider calls. |
| Data leakage through cloud fallback | Local-first; cloud fallback disabled by default; disclose and request opt-in. |
| XSS from source / generated preview | Render text as text; fixed shells; escaping; strict allowlists; sandbox preview. |
| Malicious generated HTML / JS | Do not generate arbitrary code; JSON-only hydration and static shell. |
| Abuse / cost exhaustion | Input limits, rate limits, bounded retries, concurrency caps, cache. |
| Cross-origin message spoofing | Validate `event.source`, message schema, allowed event types, and a per-session nonce for preview messages. |
| Sensitive local cache persistence | Session cache default; persistent cache opt-in with clear/delete control. |

## Optional studio iframe

If implemented, use the supplied design constraint `sandbox="allow-scripts"` and do not add `allow-same-origin` casually. Use strict `postMessage` validation; a sandboxed opaque origin may report `event.origin` as `null`, so do not rely on origin alone. Confirm the exact iframe window reference, nonce, message schema, and permitted selector format. Do not allow arbitrary scripts, external resources, or code-generation patches.

## Retention statement for MVP

BriefReady does not need a server database for the MVP. Keep raw source content in browser memory / session state and discard it when the session ends, unless the user explicitly chooses a local save feature. The UI must accurately describe its actual retention behaviour; do not claim data is not retained if browser persistence, provider logs, or a hosting platform could retain it.

## Security review gate

Before demo/deployment, search for committed secrets, review environment handling, inspect network calls, test malicious request content, and confirm error responses do not leak upstream details.
