# Risk Register

| ID | Risk | Likelihood | Impact | Mitigation / trigger |
|---|---|---:|---:|---|
| R1 | Model invents or overstates requirements | High | High | Exact quote gate, narrow claims, semantic review, human approval, adversarial tests. |
| R2 | Quote exists but does not support interpretation | Medium | High | Explicitly document substring limitation; require conservative extraction and human review. |
| R3 | Ollama model too large / slow for demo hardware | Medium | High | Inspect installed model and benchmark before build; do not auto-pull. Provide verified hosted option only with consent. |
| R4 | Hosted provider rate limit / outage | Medium | Medium | Bounded retry, clear error, synthetic demo fallback data, preserve input. |
| R5 | Cloud fallback leaks client data | Medium | High | Disabled by default; explicit opt-in and disclosure. |
| R6 | Optional studio consumes time and destabilizes MVP | High | High | Feature flag; only Phase 3 after P0 passes. |
| R7 | In-memory cooldown fails on multi-instance deployment | Medium | Medium | Keep MVP single instance; re-evaluate architecture before scaling. |
| R8 | Browser LLM output contains invented APIs / insecure code | High | Medium | Verify official docs, review diffs, run tests. |
| R9 | Obsidian memory becomes stale | Medium | Medium | Update at milestone; inspect code + git status each new session. |
| R10 | Competition rubric requires a feature not in scope | Unknown | High | Obtain official rubric; map criteria to scope before final cut. |
| R11 | Studio iframe message channel is spoofed | Medium | High | Nonce, source window validation, schema allowlist, isolated sandbox. |
| R12 | Export print layout breaks on long text | Medium | Medium | Long-text test fixtures and browser print verification. |
