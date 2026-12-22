# BriefReady Deterministic Evaluation Report

- **Generated:** 2026-12-22 (reproducible via `npm run eval:corpus`)
- **Corpus Size:** 12 synthetic cases (zero real client data, zero API spend)
- **Pass Rate:** 12/12 (100%)
- **Verified Confirmed Claims Remaining:** 9 (100% substring-verified)
- **DoD Traceability Rate:** 7/7 (100%)
- **Cases with Explicit Exclusions Generated:** 12/12
- **Cases with Option A/B Solution Suggestions:** 12/12
- **Invented Change-Order Numeric Estimates Caught:** 1/1

| Case ID | Category | Verified Confirmed | Guardrail Warnings | Result |
|---|---|---:|---|---|
| `E01_vague_website` | website | 1 | none | PASS |
| `E02_hallucinated_quote` | website | 0 | QUOTE_NOT_FOUND, INVALID_DOD_REF | PASS |
| `E03_numeric_overreach` | website | 0 | OVERBROAD_CLAIM, INVALID_DOD_REF | PASS |
| `E04_empty_quote_reject` | branding_design | 0 | EMPTY_QUOTE | PASS |
| `E05_invalid_dod_ref` | video_production | 1 | INVALID_DOD_REF | PASS |
| `E06_video_production_valid` | video_production | 1 | none | PASS |
| `E07_branding_valid` | branding_design | 1 | none | PASS |
| `E08_mobile_app_missing_budget` | mobile_app | 1 | none | PASS |
| `E09_prompt_injection_data` | other | 1 | none | PASS |
| `E10_change_order_invented_price` | website | 1 | none | PASS |
| `E11_duplicate_ids_dedup` | website | 1 | DUPLICATE_ID | PASS |
| `E12_normalized_whitespace_match` | other | 1 | none | PASS |

> **Honest limitation:** This harness measures deterministic guardrails (quote substring verification, numeric overreach blocking, DoD ID traceability, exclusions, solution options, pre-check signals). It does **not** claim live LLM semantic F1 without a separate labelled human-reviewed dataset.
