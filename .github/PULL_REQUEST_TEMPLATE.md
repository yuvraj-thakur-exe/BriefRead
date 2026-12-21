## Summary

<!-- Briefly describe what changed and why. -->

## Type of Change

- [ ] Bug fix
- [ ] New feature
- [ ] Refactor / organization
- [ ] Security / infrastructure
- [ ] Documentation / memory update

## Senior Review Checklist

- [ ] `npm run security:scan` passes (zero secrets in tracked files or `out/`)
- [ ] `npm run lint` passes (`0` errors, `0` warnings)
- [ ] `npm run typecheck` passes (`0` errors)
- [ ] `npm run test` passes (attach new tests for domain, schema, routing, or security changes)
- [ ] `npm run build` and `npm run build:firebase` pass
- [ ] Product invariants preserved (zero-assumption, verbatim quote verification, no client API keys, no auto-messaging)
- [ ] Obsidian vault updated (`CURRENT_STATE.md`, `DECISION_LOG.md`, `TEST_AND_RISK_LOG.md`)
