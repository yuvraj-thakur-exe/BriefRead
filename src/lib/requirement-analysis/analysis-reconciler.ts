import type { AnalysisWarning, MissingRequirement, RequirementItem } from './types';

function normalizeClaimKey(item: RequirementItem): string {
  const quote = item.evidence[0]?.quote ?? '';
  return (quote || item.title).toLowerCase().replace(/\s+/g, ' ').trim();
}

export interface ReconcileResult {
  requirements: RequirementItem[];
  missingItems: MissingRequirement[];
  warnings: AnalysisWarning[];
}

/**
 * Conservative reconciliation engine:
 * 1. Preserves human-edited / manually reviewed items unconditionally.
 * 2. Deduplicates overlapping rule & AI claims anchored on the same evidence phrase.
 * 3. If rule engine and AI disagree on `confirmed` vs `unclear`, keeps the safer `unclear` status.
 */
export function reconcileAnalysisItems(input: {
  ruleItems: RequirementItem[];
  aiItems?: RequirementItem[];
  humanItems?: RequirementItem[];
  missingItems: MissingRequirement[];
  humanMissing?: MissingRequirement[];
}): ReconcileResult {
  const warnings: AnalysisWarning[] = [];
  const merged = new Map<string, RequirementItem>();

  for (const item of input.ruleItems) {
    merged.set(normalizeClaimKey(item), { ...item });
  }

  for (const aiItem of input.aiItems ?? []) {
    const key = normalizeClaimKey(aiItem);
    const existing = merged.get(key);
    if (!existing) {
      merged.set(key, { ...aiItem, sourceType: 'ai' });
      continue;
    }

    // Conservative disagreement resolution: unclear always beats confirmed
    if (existing.status !== aiItem.status) {
      const saferStatus =
        existing.status === 'unclear' || aiItem.status === 'unclear' ? 'unclear' : existing.status;
      warnings.push({
        itemId: existing.id,
        code: 'AI_RULE_DISAGREEMENT',
        message: `Rule engine and AI disagreed on "${existing.title}" — kept safer classification "${saferStatus}".`,
      });
      merged.set(key, {
        ...existing,
        status: saferStatus,
        sourceType: 'reconciled',
        explanation: `${existing.explanation} (Conservatively reconciled across rule + AI analysis.)`,
        suggestedQuestion: existing.suggestedQuestion || aiItem.suggestedQuestion,
      });
    } else {
      merged.set(key, {
        ...existing,
        sourceType: 'reconciled',
        suggestedQuestion: existing.suggestedQuestion || aiItem.suggestedQuestion,
      });
    }
  }

  // Human edits always win and are never overwritten by re-analysis
  const finalById = new Map<string, RequirementItem>();
  for (const item of merged.values()) {
    finalById.set(item.id, item);
  }
  for (const hItem of input.humanItems ?? []) {
    if (hItem.edited || hItem.reviewed || hItem.sourceType === 'human') {
      finalById.set(hItem.id, { ...hItem });
    }
  }

  const missingMap = new Map<string, MissingRequirement>();
  for (const m of input.missingItems) {
    missingMap.set(m.id, { ...m, evidence: [] });
  }
  for (const hm of input.humanMissing ?? []) {
    if (hm.edited || hm.reviewed || hm.sourceType === 'human') {
      missingMap.set(hm.id, { ...hm, status: 'missing', evidence: [] });
    }
  }

  return {
    requirements: Array.from(finalById.values()),
    missingItems: Array.from(missingMap.values()),
    warnings,
  };
}
