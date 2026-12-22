import type { BriefResponse, ClientQuestion } from '@/lib/schemas/brief';
import type {
  AnswerInputType,
  ProposedResolution,
  QuestionnaireFormat,
  StructuredClientQuestion,
} from '@/lib/schemas/plan-and-questionnaire';
import { verifySourceQuote } from '@/lib/domain/quote-verifier';

function inferAnswerType(question: string): {
  type: AnswerInputType;
  options?: string[];
} {
  const q = question.toLowerCase();
  if (/\b(budget|cost|price|spend|fee|rate)\b/.test(q)) {
    return { type: 'budget_range' };
  }
  if (/\b(date|deadline|launch|when|timeline|schedule)\b/.test(q)) {
    return { type: 'date' };
  }
  if (/\b(logo|files?|photos?|assets?|footage|brand\s+kit|reference|upload|provide.*copy)\b/.test(q)) {
    return { type: 'file_upload' };
  }
  if (/\b(approve|agree|sign[- ]off|confirm whether)\b/.test(q)) {
    return { type: 'approval', options: ['Yes — confirmed', 'No — revise', 'To be confirmed'] };
  }
  if (/\b(which\s+pages|which\s+features|which\s+platforms|integrations?)\b/.test(q)) {
    return { type: 'multi_choice' };
  }
  if (/\b(revision|phase\s+1|priority|lean\s+mvp)\b/.test(q)) {
    return { type: 'single_choice' };
  }
  return { type: 'short_text' };
}

function toPriorityLabel(priority: ClientQuestion['priority']): StructuredClientQuestion['priority_label'] {
  if (priority === 'high') return 'P0 · Essential';
  if (priority === 'medium') return 'P1 · Before build';
  return 'P2 · Refinement';
}

export function buildStructuredQuestionnaire(brief: BriefResponse): {
  questions: StructuredClientQuestion[];
  formats: Record<QuestionnaireFormat, string>;
} {
  const rank = { high: 0, medium: 1, low: 2 };
  const ordered = brief.client_questions
    .filter((q) => !q.dismissed)
    .sort((a, b) => rank[a.priority] - rank[b.priority]);

  const structured: StructuredClientQuestion[] = ordered.map((q) => {
    const inferred = inferAnswerType(q.question);
    return {
      id: q.id,
      question: q.question,
      priority: q.priority,
      priority_label: toPriorityLabel(q.priority),
      answer_type: inferred.type,
      reason: q.reason,
      source_refs: q.source_refs,
      ...(inferred.options ? { suggested_options: inferred.options } : {}),
    };
  });

  const p0Only = structured.filter((q) => q.priority === 'high');
  const shortList = (p0Only.length > 0 ? p0Only : structured).slice(0, 5);

  const shortMessage =
    shortList.length === 0
      ? 'No open clarification questions remain.'
      : [
          'Hello! To avoid assumptions and scope the project accurately, could you briefly confirm:',
          '',
          ...shortList.map((q, i) => `${i + 1}. ${q.question}`),
          '',
          'Short bullet answers are completely fine.',
        ].join('\n');

  const standardQuestionnaire =
    structured.length === 0
      ? 'No open clarification questions remain.'
      : [
          'Project Discovery Questionnaire (Draft — Review Before Sending)',
          '',
          ...(['P0 · Essential', 'P1 · Before build', 'P2 · Refinement'] as const).flatMap(
            (label) => {
              const group = structured.filter((q) => q.priority_label === label);
              if (group.length === 0) return [];
              return [
                `### ${label}`,
                ...group.map((q, i) => `${i + 1}. ${q.question} _(expected: ${q.answer_type.replace('_', ' ')})_`),
                '',
              ];
            }
          ),
        ].join('\n').trim();

  const detailedIntake =
    structured.length === 0
      ? 'No open clarification questions remain.'
      : [
          '# Detailed Client Intake Form (Draft — Review Before Sending)',
          '',
          ...structured.map(
            (q, i) =>
              `## ${i + 1}. [${q.priority_label}] ${q.question}\n- **Answer type:** \`${q.answer_type}\`\n- **Why it matters:** ${q.reason}\n- **Linked refs:** ${q.source_refs.length > 0 ? q.source_refs.join(', ') : 'General scope'}\n- **Client response:** To be confirmed`
          ),
        ].join('\n\n');

  return {
    questions: structured,
    formats: {
      short_message: shortMessage,
      standard_questionnaire: standardQuestionnaire,
      detailed_intake: detailedIntake,
    },
  };
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'your', 'what', 'which', 'will',
  'from', 'into', 'are', 'have', 'need', 'should', 'would', 'about', 'before',
]);

function extractTopicKeywords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
}

/**
 * Adaptive client-reply parser: matches sentences/lines from a pasted client reply
 * against unresolved missing_decisions and unclear_items using deterministic keyword
 * overlap + verbatim substring quote verification.
 * NEVER auto-overwrites the baseline — returns human-review proposals only.
 */
export function proposeResolutionsFromClientReply(
  brief: BriefResponse,
  clientReplyText: string
): {
  proposals: ProposedResolution[];
  unmatched_lines: string[];
  requires_human_approval: true;
} {
  const segments = clientReplyText
    .split(/[\r\n]+|(?<=[.?!])\s+/)
    .map((s) => s.replace(/^[-*\d.)]+\s*/, '').trim())
    .filter((s) => s.length >= 4);

  const openMissing = brief.missing_decisions.filter(
    (m) => !m.dismissed && !m.resolved_value?.trim()
  );
  const openUnclear = brief.unclear_items.filter((u) => !u.dismissed);

  const proposals: ProposedResolution[] = [];
  const usedSegmentIdx = new Set<number>();

  const tryMatch = (
    targetType: 'missing_decision' | 'unclear_item',
    targetId: string,
    targetLabel: string,
    keywordSource: string
  ) => {
    const kws = extractTopicKeywords(keywordSource);
    if (kws.length === 0) return;

    let bestIdx = -1;
    let bestScore = 0;

    for (let i = 0; i < segments.length; i += 1) {
      if (usedSegmentIdx.has(i)) continue;
      const seg = segments[i]!;
      const low = seg.toLowerCase();
      let score = 0;
      for (const kw of kws) {
        if (low.includes(kw)) score += 1;
      }
      // Also recognize direct date / currency answers for deadline / budget fields
      if (/budget|cost|price|fee/i.test(keywordSource) && /[$₹€£]\s*\d|\b\d[\d,]*\s*(?:usd|inr|eur|gbp|k)\b/i.test(seg)) {
        score += 2;
      }
      if (/deadline|date|launch|timeline/i.test(keywordSource) && /\b\d{4}-\d{2}-\d{2}\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}\b/i.test(seg)) {
        score += 2;
      }
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }

    if (bestIdx >= 0 && bestScore >= 1) {
      const quote = segments[bestIdx]!;
      const check = verifySourceQuote(clientReplyText, quote);
      usedSegmentIdx.add(bestIdx);
      proposals.push({
        target_type: targetType,
        target_id: targetId,
        target_label: targetLabel,
        proposed_answer: quote.slice(0, 600),
        source_quote: quote.slice(0, 1500),
        verified: check.matched,
        requires_human_approval: true,
      });
    }
  };

  for (const m of openMissing) {
    tryMatch('missing_decision', m.id, m.field, m.field);
  }
  for (const u of openUnclear) {
    tryMatch('unclear_item', u.id, u.term, `${u.term} ${u.reason}`);
  }

  const unmatchedLines = segments.filter((_, idx) => !usedSegmentIdx.has(idx));
  return {
    proposals,
    unmatched_lines: unmatchedLines,
    requires_human_approval: true,
  };
}
