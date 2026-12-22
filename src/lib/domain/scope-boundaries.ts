import type {
  BoundaryClause,
  BriefResponse,
  ProjectType,
  ScopeExclusion,
} from '@/lib/schemas/brief';
import type { ChangeOrderDelta, PushbackScripts } from '@/lib/schemas/change-order';
import type { ChangeEstimateInput } from '@/lib/schemas/plan-and-questionnaire';

const PROJECT_EXCLUSION_CATALOG: Record<ProjectType, Array<{ key: string; item: string; reason: string }>> = {
  website: [
    { key: 'copywriting', item: 'Original copywriting, blog articles, and photography shoots', reason: 'Not explicitly included; client content ownership must be confirmed first.' },
    { key: 'hosting_domain', item: 'Domain registration fees, paid hosting subscriptions, and SSL/CDN add-ons', reason: 'Ongoing third-party infrastructure costs are excluded unless added in writing.' },
    { key: 'seo_ads', item: 'Ongoing SEO campaigns, paid ads management, and traffic guarantees', reason: 'Post-launch marketing is outside initial website delivery.' },
    { key: 'integrations', item: 'Unlisted payment gateways, CRM/ERP sync, CMS migrations, and mobile apps', reason: 'Only explicitly confirmed integrations enter initial scope.' },
    { key: 'maintenance', item: 'Ongoing post-launch maintenance, bug retainers, and unlimited revisions', reason: 'Support windows and revision caps remain To be confirmed.' },
  ],
  video_production: [
    { key: 'source_files', item: 'Editable project files (.prproj, .aep, .drp) and raw camera archives', reason: 'Source/project files require explicit scoping and usage rights.' },
    { key: 'licensing', item: 'Paid stock footage, commercial music licenses, and voiceover talent fees', reason: 'Licensing ownership must be confirmed before production.' },
    { key: 'distribution', item: 'Channel management, paid promotion, and guaranteed views/virality', reason: 'Distribution and growth outcomes are outside editing scope.' },
    { key: 'reshoots', item: 'On-location shoots, extra aspect-ratio cutdowns, and unlimited revisions', reason: 'Only approved output specs and revision rounds apply.' },
  ],
  branding_design: [
    { key: 'print', item: 'Physical printing, shipping, signage fabrication, and vendor coordination', reason: 'Print production costs sit outside digital design delivery.' },
    { key: 'trademark', item: 'Legal trademark searches, filing fees, and IP registration counsel', reason: 'Requires qualified legal counsel separate from design work.' },
    { key: 'web_build', item: 'Website coding, social media posting retainers, and paid ad spend', reason: 'Only explicitly confirmed design assets are included.' },
    { key: 'stock', item: 'Paid font licenses, stock photography, and unlimited concept revisions', reason: 'Third-party licenses and revision count remain To be confirmed.' },
  ],
  mobile_app: [
    { key: 'store_fees', item: 'Apple Developer / Google Play account fees and third-party cloud bills', reason: 'Platform and API billing remains with the client account.' },
    { key: 'legal_compliance', item: 'Legal privacy policy drafting, HIPAA/PCI legal certification, and audits', reason: 'Formal compliance sign-off requires specialist review.' },
    { key: 'post_launch', item: 'OS upgrade support, feature roadmaps, and unlimited revisions', reason: 'Requires a separate maintenance agreement.' },
    { key: 'marketing', item: 'App Store paid acquisition, PR, and install/revenue guarantees', reason: 'Outside engineering delivery scope.' },
  ],
  other: [
    { key: 'third_party', item: 'Third-party subscription fees, paid licenses, and external vendor costs', reason: 'Not explicitly included unless approved in writing.' },
    { key: 'revisions', item: 'Unlimited revisions, undocumented add-ons, and unstated deliverables', reason: 'Scope changes require an explicit written Change Order.' },
    { key: 'outcomes', item: 'Guaranteed revenue, growth, ranking, or external approval outcomes', reason: 'Delivery covers agreed outputs, not uncontrolled external outcomes.' },
  ],
};

/**
 * Generates conservative default "Not Included" scope exclusions tied to the
 * detected project type so unstated work never silently slips into delivery.
 * Only skips an exclusion when an active verified Confirmed item explicitly covers it.
 */
export function buildDefaultScopeExclusions(
  projectType: ProjectType,
  confirmedDetails: string[]
): ScopeExclusion[] {
  const joinedConfirmed = confirmedDetails.join(' ').toLowerCase();
  const candidates = PROJECT_EXCLUSION_CATALOG[projectType] ?? PROJECT_EXCLUSION_CATALOG.other;

  const exclusions: ScopeExclusion[] = [];
  for (let i = 0; i < candidates.length; i += 1) {
    const c = candidates[i]!;
    const explicitHit =
      (c.key === 'copywriting' && /\bcopywrit(?:ing|er)|blog\s+writing\b/.test(joinedConfirmed)) ||
      (c.key === 'hosting_domain' && /\bhosting\s+included|domain\s+registration\b/.test(joinedConfirmed)) ||
      (c.key === 'source_files' && /\bsource\s+files?\s+included|\.prproj|\.aep\b/.test(joinedConfirmed)) ||
      (c.key === 'seo_ads' && /\bseo\s+campaign|google\s+ads|meta\s+ads\b/.test(joinedConfirmed));
    if (explicitHit) continue;
    exclusions.push({
      id: `ex_${c.key}`,
      item: c.item,
      reason: c.reason,
      source: 'deterministic_gap',
    });
  }
  return exclusions;
}

/**
 * Generates draft-only scope-protection clauses modeled on freelancer best practices.
 * Strictly zero invented fees, percentages, or legal guarantees — missing terms stay
 * explicitly marked "To be confirmed". Not legal advice.
 */
export function buildDraftBoundaryClauses(brief: Pick<BriefResponse, 'confirmed_items' | 'exclusions'>): BoundaryClause[] {
  const confirmedCount = brief.confirmed_items.filter((i) => !i.dismissed && i.verified).length;
  const exclusionCount = (brief.exclusions ?? []).filter((e) => !e.dismissed).length;

  return [
    {
      id: 'bc_scope',
      title: 'Scope Definition Clause (Draft)',
      clause_text: `Deliverables are strictly limited to the ${confirmedCount} verified item(s) listed in the approved BriefReady baseline. Any unstated deliverable remains out of scope until approved in writing.`,
      draft_only: true,
      requires_confirmation: confirmedCount === 0,
    },
    {
      id: 'bc_revisions',
      title: 'Revision Cap Clause (Draft)',
      clause_text:
        'Included revision rounds: To be confirmed before signing. Additional revision rounds beyond the approved cap require written approval and a separate fee (To be confirmed).',
      draft_only: true,
      requires_confirmation: true,
    },
    {
      id: 'bc_change_order',
      title: 'Change Order Clause (Draft)',
      clause_text:
        'Any addition, modification, or removal affecting agreed scope, timeline, or budget requires a written Change Order approved by both parties before additional work begins.',
      draft_only: true,
      requires_confirmation: false,
    },
    {
      id: 'bc_exclusions',
      title: 'Explicit Exclusions Clause (Draft)',
      clause_text: `The ${exclusionCount} item(s) listed under Explicit Exclusions (Not Included) are excluded from this engagement unless added via a signed Change Order.`,
      draft_only: true,
      requires_confirmation: exclusionCount === 0,
    },
    {
      id: 'bc_pause_cancel',
      title: 'Pause & Cancellation Terms (Draft)',
      clause_text:
        'Deposit, cancellation notice window, and kill-fee terms: To be confirmed. (Draft placeholder only — confirm with your standard contract or legal advisor.)',
      draft_only: true,
      requires_confirmation: true,
    },
  ];
}

/**
 * Generates three draft-only pushback reply templates derived strictly from
 * verified change-order deltas. Never invents dollar amounts or deadlines.
 */
export function generateChangeOrderPushbackScripts(
  deltas: ChangeOrderDelta[]
): PushbackScripts {
  const verified = deltas.filter((d) => d.verified !== false && d.change_type !== 'unclear_change');
  const summaryLines =
    verified.length > 0
      ? verified.map((d) => `- ${d.summary}`).join('\n')
      : '- [Summarize the requested addition(s) needing confirmation]';

  return {
    collaborative:
      `Great idea! I reviewed your follow-up request and noticed the item(s) below sit outside our locked baseline:\n${summaryLines}\n\nI would be glad to help with this. Before I start, would you like me to send a quick Change Order with updated timeline and cost (To be confirmed) for your approval?`,
    professional:
      `Thank you for the update. To keep our project aligned with the approved scope, the following item(s) fall outside the current baseline:\n${summaryLines}\n\nPlease confirm whether you want these added as a separate Change Order (timeline and cost: To be confirmed) or deferred to Phase 2 so our current delivery schedule stays protected.`,
    firm:
      `I am happy to support these updates. Per our approved baseline, the item(s) below are out of scope for the current agreement:\n${summaryLines}\n\nWork on additional items cannot begin until a written Change Order is approved with revised scope, cost, and timeline (To be confirmed). Please confirm how you would like to proceed.`,
    draft_only: true,
  };
}

/**
 * Pure user-input Change-Order estimator (never AI-guessed!).
 * Returns transparent arithmetic strictly from numbers supplied by the freelancer.
 */
export function calculateUserChangeEstimate(input: ChangeEstimateInput): {
  user_estimate_only: true;
  currency: string;
  by_percentage: number | null;
  by_hours: number | null;
  note: string;
} {
  const byPct =
    input.original_quote !== undefined && input.scope_increase_percent !== undefined
      ? Math.round(input.original_quote * (input.scope_increase_percent / 100) * 100) / 100
      : null;

  const byHours =
    input.hourly_rate !== undefined && input.estimated_extra_hours !== undefined
      ? Math.round(input.hourly_rate * input.estimated_extra_hours * 100) / 100
      : null;

  return {
    user_estimate_only: true,
    currency: input.currency.toUpperCase(),
    by_percentage: byPct,
    by_hours: byHours,
    note: 'Calculated strictly from your own inputs — not AI pricing. Confirm final rate and schedule with client in writing.',
  };
}
