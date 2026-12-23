# Message to Antigravity — BriefReady frontend integration

Please coordinate with the Codex frontend lead. The frontend is being redesigned in `studio-frontend/` and `src/components/`. Keep ownership of backend implementation in your existing directories.

## Integration requested

1. Confirm the current request and response contracts for `POST /api/extract`, `POST /api/ai/route-intent`, `POST /api/ai/decision`, `POST /api/ai/chat`, `POST /api/ai/generate-prompt`, `POST /api/change-order`, and `POST /api/research`. Identify any differences from the calls in `studio-frontend/studio.js` and `studio-frontend/experience.js`.
2. Confirm how the static frontend should distinguish a successful AI result, a local draft, a service outage, a timeout and a retryable failure. Supply example response shapes using synthetic content.
3. Confirm that chat accepts the current message, quoted line, recent turns and brief context, and returns a reply the UI can render. Please flag field length limits or changes before altering contracts.
4. Confirm the fields used by Studio preview, saved briefs and handoff exports. Preserve source quotes, review state, unresolved decisions and existing identifiers.
5. Verify the existing Share and Report flows and report the observable response states to the frontend lead. Keep explicit user actions for sharing and exporting.
6. Confirm the production API origin and any environment requirements for the static build. Do not put provider credentials in frontend files.
7. Confirm whether the product has approved pricing, subscription terms, public roadmap entries or customer testimonials. The redesigned public page currently marks pricing To be confirmed and uses clearly labeled curated examples.
8. Confirm how signed-in sessions and saved briefs should appear in the redesigned workspace. The frontend lead can verify the interface using a consenting test session without changing production account data.

## Acceptance criteria

- Unstated details remain “To be confirmed.”
- Confirmed requirements retain exact source quotes and human Approve, Reject and Edit controls.
- Chat failures remain recoverable and do not masquerade as AI success.
- No automatic client messages or fabricated workspace data.
- Maintain compatibility with the current frontend during rollout. Coordinate any contract changes before merging.

## Reply to the frontend lead

Return the confirmed contracts, any blockers, verification commands and their actual results, and the precise frontend changes needed. Please leave `studio-frontend/` and `src/components/` to Codex unless we explicitly coordinate ownership.
