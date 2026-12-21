# Optional Workflows: Change Orders and Preview Studio

## Change-Order mode (Phase 2)

Preconditions:
- User has reviewed and locked a baseline brief.
- Baseline has stable IDs and a timestamp / revision marker.
- New follow-up request is treated as untrusted input.

Workflow:
1. Compare follow-up request against the locked baseline.
2. Map each new / changed request to existing scope or a proposed addition.
3. Flag potential out-of-scope additions with direct evidence from the follow-up request.
4. Do not call a request scope creep when no baseline exists or when the relationship is ambiguous.
5. Draft a polite Change Order note for human editing and manual copy/send.

## Three-template website preview studio (Phase 3)

Exactly three fixed shells:
1. Conversion SaaS: hero, benefit grid, feature / proof area, primary CTA.
2. Editorial / Portfolio: typography-first layout, project showcase, about / contact.
3. Agency / Services: modular service grid, process timeline, CTA.

Hydration contract:
- Input only compact human-approved confirmed JSON (target 300-600 tokens where practical).
- Model returns typed tokens / content slots, never source code.
- Palette, typography, spacing, motion, section type, and nav values must come from allowlists.
- Missing details render as interactive amber `To Be Confirmed by Client` placeholders.
- No fabricated pricing, reviews, testimonials, phone numbers, addresses, or launch details.

Studio security:
- Prebuilt shells own markup and behaviour.
- Sandboxed iframe should use `sandbox="allow-scripts"` without `allow-same-origin` unless a documented security review proves a different configuration is necessary.
- Validate postMessage source, nonce, and schema.
- Do not allow the model to inject arbitrary HTML / JSX / JS / CSS URLs.
- Studio failure must not block the brief editor or export.

## Stretch features

Monaco editor, Zustand VFS, undo / redo, annotate mode, targeted patches, and the `window.onerror` bridge are stretch goals. Build only after the static template hydration is secure and tested.
