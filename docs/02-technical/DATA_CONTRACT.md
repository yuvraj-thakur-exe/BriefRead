# Canonical Data Contract

This is the single target contract for the MVP. It reconciles the different field names in Round 1 and v2.0. Implement it once in Zod and reuse the inferred TypeScript types across server and client.

## Request

```json
{
  "original_request": "Build a modern website quickly for my business.",
  "options": {
    "project_context": null,
    "baseline_brief_id": null
  }
}
```

`original_request` is required, plain text, trimmed for validation but preserved exactly for evidence matching. `project_context` is optional and must not silently become client-provided facts. `baseline_brief_id` is used only in Change-Order mode after a user locks a brief.

## Response (illustrative shape)

```json
{
  "schema_version": "1.0",
  "request_id": "req_example",
  "original_request": "Build a modern website quickly for my business.",
  "decision_gate": {
    "project_type": "website",
    "ambiguity_severity": 4,
    "has_clear_budget": false,
    "has_hard_deadline": false,
    "has_target_audience": false,
    "has_deliverables": true,
    "has_vague_adjectives": true,
    "is_scope_creep_request": false
  },
  "confirmed_items": [
    {
      "id": "c1",
      "category": "Deliverable",
      "detail": "A website is requested for the business.",
      "source_quote": "Build a modern website quickly for my business.",
      "verified": true
    }
  ],
  "unclear_items": [
    {
      "id": "u1",
      "term": "modern",
      "reason": "The desired visual style or reference is not specified.",
      "source_quote": "modern website"
    },
    {
      "id": "u2",
      "term": "quickly",
      "reason": "No calendar deadline or launch date is stated.",
      "source_quote": "quickly"
    }
  ],
  "missing_decisions": [
    {"id":"m1","field":"Page count and navigation","status":"To be confirmed"},
    {"id":"m2","field":"Content and asset ownership","status":"To be confirmed"},
    {"id":"m3","field":"Budget and revision limit","status":"To be confirmed"}
  ],
  "definition_of_done": [
    {
      "id": "d1",
      "text": "The agreed website deliverable is completed against the confirmed requirements.",
      "derived_from_item_ids": ["c1"]
    }
  ],
  "client_questions": [
    {
      "id":"q1",
      "question":"How many pages do you need, and what is the purpose of each?",
      "priority":"high",
      "reason":"Page count and page purpose are not specified.",
      "source_refs":["m1"]
    }
  ],
  "risk_alerts": [],
  "provider_metadata": {
    "provider": "ollama",
    "model": "configured-local-model",
    "schema_version": "1.0"
  }
}
```

The sample is illustrative, not the expected exact model output. A safer implementation may downgrade a broad `detail` if its quote does not tightly support it. `verified` must be assigned by the server verifier, not trusted from model output.

## Enums

- `project_type`: `website | video_production | branding_design | mobile_app | other`
- Item category: prefer a small documented enum such as `Deliverable | Audience | Functionality | Content | Design | Platform | Constraint | Other`.
- Missing status: exact string `To be confirmed`.
- Question priority: `high | medium | low`.
- Ambiguity severity: integer 1-5, with 1 = relatively ready and 5 = high dispute risk. It is a heuristic signal, not a probability.

## Validation rules

1. Every ID must be unique within its array and stable during client edits.
2. `source_quote` must be non-empty and pass normalized substring matching against `original_request`.
3. Only the server can set `verified: true` after quote validation.
4. Invalid quote => do not show as Confirmed. Downgrade to Unclear where possible; otherwise reject the item and record a validation warning.
5. Every DoD `derived_from_item_ids` entry must point to an existing verified Confirmed item.
6. DoD text may not introduce a new deliverable, metric, date, feature, or acceptance threshold.
7. Questions must link to one or more missing / unclear IDs where possible.
8. `is_scope_creep_request` is false unless the request is evaluated against a user-locked baseline brief.
9. Provider metadata must never include keys, request headers, raw prompt, or private upstream error details.
10. Frontend edits are user-authored and must remain distinguishable from model suggestions in the audit log.

## Important limitation

Normalized substring checking is deterministic but does not fully prove semantic entailment. Example: the phrase “modern website” exists in the input, but it does not justify a detailed claim about animation, e-commerce, mobile app, or a CMS. Keep extracted claims minimal and expose evidence for human inspection.
