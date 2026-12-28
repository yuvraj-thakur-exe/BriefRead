import type {
  ChecklistTask,
  GeneratedQuestion,
  MissingRequirement,
  RequirementCounts,
  RequirementItem,
  ScopeBreakdown,
} from './types';

export function computeRequirementCounts(
  requirements: RequirementItem[],
  missingItems: MissingRequirement[],
  vagueTerms: string[]
): RequirementCounts {
  const confirmed = requirements.filter((r) => r.status === 'confirmed').length;
  const unclear = requirements.filter((r) => r.status === 'unclear').length;
  const missing = missingItems.length + requirements.filter((r) => r.status === 'missing').length;
  const reviewed =
    requirements.filter((r) => r.reviewed).length + missingItems.filter((m) => m.reviewed).length;

  return {
    total: requirements.length + missingItems.length,
    confirmed,
    unclear,
    missing,
    vagueTerms: vagueTerms.length,
    reviewed,
  };
}

export function computeIntelligenceReadiness(
  requirements: RequirementItem[],
  missingItems: MissingRequirement[]
): number {
  const confirmed = requirements.filter((r) => r.status === 'confirmed');
  const verifiedConfirmed = confirmed.filter((r) =>
    r.evidence.some(
      (e) => e.verificationStatus === 'verified_exact' || e.verificationStatus === 'verified_normalized'
    )
  ).length;
  const unclearCount = requirements.filter((r) => r.status === 'unclear').length;
  const missingCount = missingItems.length;
  const totalFactors = Math.max(1, confirmed.length + unclearCount + missingCount);
  const score = Math.round(((verifiedConfirmed + confirmed.filter((c) => c.reviewed).length * 0.2) / totalFactors) * 100);
  return Math.max(0, Math.min(100, score));
}

/**
 * Generates deliverable checklist tasks strictly from VERIFIED Confirmed requirements.
 */
export function buildDeliverablesChecklist(requirements: RequirementItem[]): ChecklistTask[] {
  return requirements
    .filter(
      (r) =>
        r.status === 'confirmed' &&
        r.evidence.some(
          (e) =>
            e.verificationStatus === 'verified_exact' ||
            e.verificationStatus === 'verified_normalized'
        )
    )
    .map((r, i) => ({
      id: `T_${i + 1}_${r.id}`,
      text: r.title.replace(/^(?:Deliverable|Pages|Feature):\s*/i, '').trim() || r.statement,
      derivedFromIds: [r.id],
      completed: false,
    }));
}

/**
 * Derives Scope Breakdown keeping Confirmed, Proposed, Excluded, and Pending Decisions strictly separated.
 */
export function buildScopeBreakdown(
  requirements: RequirementItem[],
  missingItems: MissingRequirement[]
): ScopeBreakdown {
  const confirmed = requirements
    .filter((r) => r.status === 'confirmed')
    .map((r) => ({ id: r.id, title: r.title, category: r.category }));

  const proposed = requirements
    .filter((r) => r.status === 'unclear')
    .map((r) => ({
      id: r.id,
      title: r.title,
      note: 'Unclear / conditional — do not treat as committed until confirmed.',
    }));

  const pendingDecisions = [
    ...requirements
      .filter((r) => r.status === 'unclear')
      .map((r) => ({
        id: r.id,
        title: r.title,
        question: r.suggestedQuestion || `Please clarify: ${r.title}`,
      })),
    ...missingItems.map((m) => ({
      id: m.id,
      title: m.title,
      question: m.suggestedQuestion,
    })),
  ];

  const excluded = [
    {
      id: 'EX_UNCONFIRMED',
      title: 'Unstated features, integrations & optional items',
      reason: 'Excluded from agreed scope unless added via written Change Order.',
    },
  ];

  return { confirmed, proposed, excluded, pendingDecisions };
}

/**
 * Builds the authoritative Project Brief Markdown from reviewed state.
 * Only Confirmed items enter Confirmed sections; Unclear & Missing remain "To be confirmed".
 */
export function buildProjectBriefMarkdown(input: {
  requirements: RequirementItem[];
  missingItems: MissingRequirement[];
  checklist: ChecklistTask[];
  questions: GeneratedQuestion[];
}): string {
  const confirmed = input.requirements.filter((r) => r.status === 'confirmed');
  const unclear = input.requirements.filter((r) => r.status === 'unclear');

  const lines: string[] = ['# Project Brief', '', '## Confirmed'];
  if (confirmed.length === 0) {
    lines.push('- No confirmed requirements verified yet.');
  } else {
    for (const c of confirmed) {
      const q = c.evidence[0]?.quote ? ` (evidence: "${c.evidence[0].quote}")` : '';
      lines.push(`- **[${c.category}]** ${c.title}${q}`);
    }
  }

  lines.push('', '## Deliverables Checklist');
  if (input.checklist.length === 0) {
    lines.push('- Pending confirmed requirements.');
  } else {
    for (const t of input.checklist) {
      lines.push(`- [${t.completed ? 'x' : ' '}] ${t.text}`);
    }
  }

  lines.push('', '## To be confirmed');
  if (unclear.length === 0 && input.missingItems.length === 0) {
    lines.push('- None remaining.');
  } else {
    for (const u of unclear) {
      lines.push(`- ${u.title} — To be confirmed`);
    }
    for (const m of input.missingItems) {
      lines.push(`- ${m.title} — To be confirmed`);
    }
  }

  return lines.join('\n');
}
