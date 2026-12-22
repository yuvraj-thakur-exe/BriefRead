import type { BriefResponse } from '@/lib/schemas/brief';
import type { SolutionOption } from '@/lib/schemas/plan-and-questionnaire';

/**
 * Deterministic Option A (Lean First Release) vs Option B (Full Scoped Release)
 * trade-off engine fulfilling Unity Code Proposal p.5-6 & Pitch Deck Slide 6.
 * Never invents prices, hours, or deadlines — every option is explicitly marked
 * `ai_suggestion: true` and requires human/client approval.
 */
export function buildSolutionOptions(brief: BriefResponse): SolutionOption[] {
  const activeConfirmed = brief.confirmed_items.filter((i) => !i.dismissed && i.verified);
  const coreDeliverables = activeConfirmed.filter(
    (i) => i.category === 'Deliverable' || i.category === 'Platform'
  );
  const optionalExtras = activeConfirmed.filter(
    (i) => i.category !== 'Deliverable' && i.category !== 'Platform'
  );
  const openMissingIds = brief.missing_decisions
    .filter((m) => !m.dismissed && !m.resolved_value?.trim())
    .map((m) => m.id);
  const openUnclearIds = brief.unclear_items.filter((u) => !u.dismissed).map((u) => u.id);

  const leanIds =
    coreDeliverables.length > 0
      ? coreDeliverables.map((i) => i.id)
      : activeConfirmed.slice(0, Math.min(2, activeConfirmed.length)).map((i) => i.id);
  const fullIds = activeConfirmed.map((i) => i.id);
  const deferredForLean = [
    ...optionalExtras.filter((x) => !leanIds.includes(x.id)).map((x) => x.id),
    ...openMissingIds,
    ...openUnclearIds,
  ];

  const optionA: SolutionOption = {
    id: 'option_a_lean',
    label: 'Option A — Lean First Release (Recommended when urgency is high)',
    strategy: 'lean_mvp',
    summary:
      leanIds.length > 0
        ? `Ship the ${leanIds.length} verified core deliverable(s) first and move unresolved/secondary decisions into a Phase 2 Change Order.`
        : 'Pause build commitments until at least one verifiable core deliverable is confirmed by the client.',
    included_item_ids: leanIds,
    deferred_or_open_ids: deferredForLean,
    trade_offs: [
      'Lower rework risk while budget, deadline, or visual references stay To be confirmed.',
      'Defers secondary enhancements and optional integrations to a subsequent phase.',
      'Pricing and calendar timeline remain To be confirmed until client signs off.',
    ],
    assumptions: [
      'Client agrees to prioritize core deliverables before secondary polish.',
      'Required source assets/content are supplied before build starts.',
    ],
    prerequisites: [
      openMissingIds.length > 0
        ? `Resolve ${openMissingIds.length} open missing decision(s).`
        : 'Confirm kickoff checklist and revision cap.',
      'Explicit human approval of Lean Phase 1 baseline.',
    ],
    next_client_decision:
      'Confirm whether a phased Lean MVP first release meets your launch goal.',
    ai_suggestion: true,
  };

  const optionB: SolutionOption = {
    id: 'option_b_full',
    label: 'Option B — Complete Scoped Release (Requires all decisions resolved first)',
    strategy: 'full_scope',
    summary:
      fullIds.length > 0
        ? `Deliver all ${fullIds.length} verified requirement(s) in one release after closing every open ambiguity and missing decision.`
        : 'Collect full written specification across deliverables, timeline, budget, and acceptance criteria before committing.',
    included_item_ids: fullIds,
    deferred_or_open_ids: [...openMissingIds, ...openUnclearIds],
    trade_offs: [
      'Unified single launch reduces phased handoffs once everything is specified.',
      'Higher schedule and scope-creep exposure if launched with open To be confirmed fields.',
      'Total effort, cost, and delivery date remain To be confirmed until discovery closes.',
    ],
    assumptions: [
      'All stakeholders approve written requirements, exclusions, and revision limits upfront.',
      'All third-party accounts, content, and brand assets are ready before execution.',
    ],
    prerequisites: [
      `Resolve all ${openMissingIds.length} missing decision(s) and ${openUnclearIds.length} unclear term(s).`,
      'Approve explicit Not Included exclusions and Change Order rules.',
    ],
    next_client_decision:
      'Answer all P0 and P1 discovery questions so full-scope effort and timeline can be estimated.',
    ai_suggestion: true,
  };

  return [optionA, optionB];
}
