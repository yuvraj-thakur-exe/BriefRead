import type {
  GeneratedQuestion,
  MissingRequirement,
  QuestionnaireTone,
  RequirementItem,
  RequirementPriority,
} from './types';

function applyTone(baseQuestion: string, tone: QuestionnaireTone): string {
  const clean = baseQuestion.trim().replace(/\s+/g, ' ');
  if (!clean) return clean;
  if (tone === 'friendly') {
    if (/^(could you|please|would you|what|how|who|which|is|should)/i.test(clean)) {
      return `Quick check — ${clean.charAt(0).toLowerCase()}${clean.slice(1)}`;
    }
    return `Quick check — ${clean}`;
  }
  if (tone === 'formal') {
    if (/^please\b/i.test(clean)) return `Kindly confirm: ${clean.replace(/^please\s+/i, '')}`;
    return `Kindly clarify the following prior to project commencement: ${clean}`;
  }
  return clean;
}

const PRIORITY_RANK: Record<RequirementPriority, number> = { high: 0, medium: 1, low: 2 };

/**
 * Generates deduplicated clarification questions strictly from `unclear` and `missing` items.
 */
export function generateClarificationQuestions(
  requirements: RequirementItem[],
  missingItems: MissingRequirement[],
  tone: QuestionnaireTone = 'professional'
): GeneratedQuestion[] {
  const candidates: GeneratedQuestion[] = [];
  const seenKeys = new Set<string>();

  const pushUnique = (q: GeneratedQuestion) => {
    const normalized = q.question
      .toLowerCase()
      .replace(/[^a-z0-9\u0900-\u097f]+/gi, ' ')
      .trim();
    if (!normalized || seenKeys.has(normalized)) return;
    seenKeys.add(normalized);
    candidates.push(q);
  };

  for (const item of requirements) {
    if (item.status !== 'unclear') continue;
    const base = item.suggestedQuestion?.trim() || `Could you clarify: ${item.title}?`;
    pushUnique({
      id: `Q_${item.id}`,
      sourceItemId: item.id,
      status: 'unclear',
      priority: item.priority,
      impact: item.impact,
      category: item.category,
      question: applyTone(base, tone),
      tone,
    });
  }

  for (const miss of missingItems) {
    const base = miss.suggestedQuestion.trim() || `Could you confirm: ${miss.title}?`;
    pushUnique({
      id: `Q_${miss.id}`,
      sourceItemId: miss.id,
      status: 'missing',
      priority: miss.priority,
      impact: miss.impact,
      category: miss.category,
      question: applyTone(base, tone),
      tone,
    });
  }

  return candidates.sort(
    (a, b) =>
      PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
      b.impact.length - a.impact.length
  );
}
