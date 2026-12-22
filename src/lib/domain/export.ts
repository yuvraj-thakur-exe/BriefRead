import type { BriefResponse, ClientQuestion } from '@/lib/schemas/brief';

export interface ExportMarkdownOptions {
  title?: string;
  includeOriginalRequest?: boolean;
  hasHumanEdits?: boolean;
}

const PROJECT_TYPE_LABELS: Record<BriefResponse['decision_gate']['project_type'], string> = {
  website: 'Website',
  video_production: 'Video Production',
  branding_design: 'Branding / Design',
  mobile_app: 'Mobile Application',
  other: 'Other',
};

const PRIORITY_LABELS: Record<ClientQuestion['priority'], string> = {
  high: 'P0 - High',
  medium: 'P1 - Medium',
  low: 'P2 - Low',
};

export function generateBriefMarkdown(
  brief: BriefResponse,
  options: ExportMarkdownOptions = {}
): string {
  const {
    title = 'Project Scoping Brief',
    includeOriginalRequest = false,
    hasHumanEdits = false,
  } = options;

  const lines: string[] = [];
  const generatedDate = new Date().toISOString().slice(0, 10);

  lines.push(`# ${title}`);
  lines.push('');
  lines.push(`- **Generated:** ${generatedDate} (local export date — not a client deadline)`);
  lines.push(`- **Project Type:** ${PROJECT_TYPE_LABELS[brief.decision_gate.project_type]}`);
  lines.push(
    `- **Ambiguity Signal:** ${brief.decision_gate.ambiguity_severity}/5 (heuristic indicator, not a guarantee)`
  );
  lines.push(
    `- **Review Status:** ${hasHumanEdits ? 'Human-edited draft (verify before sharing)' : 'AI-extracted draft — pending human review'}`
  );
  lines.push(
    `- **Provider:** ${brief.provider_metadata.provider} / ${brief.provider_metadata.model}`
  );
  lines.push('');
  lines.push(
    '> **Scoping aid disclaimer:** This document is a draft scoping aid generated under Zero-Assumption rules. Unstated items remain `To be confirmed`. Approve all fields before sharing externally.'
  );
  lines.push('');

  if (includeOriginalRequest) {
    lines.push('## Original Client Request');
    lines.push('');
    lines.push('```text');
    lines.push(brief.original_request);
    lines.push('```');
    lines.push('');
  }

  const confirmed = brief.confirmed_items.filter((i) => !i.dismissed);
  lines.push(`## Confirmed Requirements (${confirmed.length})`);
  lines.push('');
  if (confirmed.length === 0) {
    lines.push('_No verified confirmed requirements extracted yet._');
  } else {
    for (const item of confirmed) {
      const editedTag = item.human_edited ? ' *(human-edited)*' : '';
      lines.push(`- **[${item.id}] (${item.category})** ${item.detail}${editedTag}`);
      lines.push(`  - Source quote: "${item.source_quote}"`);
      lines.push(`  - Evidence status: ${item.verified ? 'Verified substring match' : 'Pending verification'}`);
    }
  }
  lines.push('');

  const unclear = brief.unclear_items.filter((i) => !i.dismissed);
  lines.push(`## Unclear Terms (${unclear.length})`);
  lines.push('');
  if (unclear.length === 0) {
    lines.push('_No unclear terms flagged._');
  } else {
    for (const item of unclear) {
      const downgraded = item.downgraded_from_confirmed ? ' *(downgraded from Confirmed)*' : '';
      lines.push(`- **[${item.id}] "${item.term}"** — ${item.reason}${downgraded}`);
      if (item.source_quote) {
        lines.push(`  - Source quote: "${item.source_quote}"`);
      }
    }
  }
  lines.push('');

  const missing = brief.missing_decisions.filter((i) => !i.dismissed);
  lines.push(`## Missing Decisions (${missing.length})`);
  lines.push('');
  if (missing.length === 0) {
    lines.push('_No missing decisions recorded._');
  } else {
    for (const item of missing) {
      const value = item.resolved_value?.trim()
        ? `${item.resolved_value.trim()} *(human-entered)*`
        : item.status;
      lines.push(`- **[${item.id}] ${item.field}:** ${value}`);
      if (item.why_it_matters) {
        lines.push(`  - Why it matters: ${item.why_it_matters}`);
      }
    }
  }
  lines.push('');

  if (brief.conflicts.length > 0) {
    lines.push(`## Conflicting Statements (${brief.conflicts.length})`);
    lines.push('');
    for (const conflict of brief.conflicts) {
      lines.push(`- **[${conflict.id}]** ${conflict.summary}`);
      for (const quote of conflict.source_quotes) {
        lines.push(`  - Quote: "${quote}"`);
      }
    }
    lines.push('');
  }

  const dod = brief.definition_of_done.filter((i) => !i.dismissed);
  lines.push(`## Definition of Done (${dod.length})`);
  lines.push('');
  if (dod.length === 0) {
    lines.push('_No Definition of Done items derived because no confirmed items are linked._');
  } else {
    for (const item of dod) {
      const box = item.checked ? '[x]' : '[ ]';
      lines.push(
        `- ${box} **[${item.id}]** ${item.text} *(derived from: ${item.derived_from_item_ids.join(', ')})*`
      );
    }
  }
  lines.push('');

  const questions = brief.client_questions.filter((i) => !i.dismissed);
  lines.push(`## Prioritized Client Questions (${questions.length})`);
  lines.push('');
  if (questions.length === 0) {
    lines.push('_No open client questions._');
  } else {
    for (const q of questions) {
      const refs = q.source_refs.length > 0 ? ` [refs: ${q.source_refs.join(', ')}]` : '';
      lines.push(`- **${PRIORITY_LABELS[q.priority]} · [${q.id}]** ${q.question}${refs}`);
      lines.push(`  - Reason: ${q.reason}`);
    }
  }
  lines.push('');

  const activeExclusions = (brief.exclusions ?? []).filter((e) => !e.dismissed);
  if (activeExclusions.length > 0) {
    lines.push(`## Explicit Exclusions — Not Included (${activeExclusions.length})`);
    lines.push('');
    for (const ex of activeExclusions) {
      lines.push(`- **[${ex.id}]** ${ex.item}`);
      lines.push(`  - Rationale: ${ex.reason}`);
    }
    lines.push('');
  }

  const boundaryClauses = brief.boundary_clauses ?? [];
  if (boundaryClauses.length > 0) {
    lines.push('## Draft Scope Boundary Clauses (Review Before Signing — Not Legal Advice)');
    lines.push('');
    for (const clause of boundaryClauses) {
      lines.push(`- **${clause.title}:** ${clause.clause_text}`);
    }
    lines.push('');
  }

  if (brief.risk_alerts.length > 0 || brief.validation_warnings.length > 0) {
    lines.push('## Risk Alerts & Validation Notes');
    lines.push('');
    for (const risk of brief.risk_alerts) {
      lines.push(`- **Risk (${risk.severity.toUpperCase()}):** ${risk.title} — ${risk.reason}`);
    }
    for (const warn of brief.validation_warnings) {
      lines.push(`- **Validation (${warn.code}):** ${warn.message}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Generates a structured, zero-assumption "BriefReady Prompt" derived strictly
 * from the reviewed brief so users can paste it into any design/dev/AI workflow
 * without fabricating unstated facts.
 */
export function generateBriefReadyPrompt(brief: BriefResponse): string {
  const confirmed = brief.confirmed_items.filter((i) => !i.dismissed);
  const unclear = brief.unclear_items.filter((i) => !i.dismissed);
  const missing = brief.missing_decisions.filter((i) => !i.dismissed);
  const dod = brief.definition_of_done.filter((i) => !i.dismissed);
  const questions = brief.client_questions.filter((i) => !i.dismissed);

  const lines: string[] = [
    `# Project Brief Prompt — ${PROJECT_TYPE_LABELS[brief.decision_gate.project_type]}`,
    '',
    'Use ONLY the confirmed requirements below. Do NOT invent budgets, deadlines, page counts, features, content ownership, testimonials, revision counts, or integrations. Mark every unconfirmed decision as "To be confirmed".',
    '',
    '## Confirmed Requirements (Evidence-Backed)',
    ...(confirmed.length > 0
      ? confirmed.map(
          (c) => `- [${c.id}] (${c.category}) ${c.detail} — Evidence: "${c.source_quote}"`
        )
      : ['- None confirmed yet. Do not assume deliverables.']),
    '',
    '## Ambiguous Terms Needing Clarification',
    ...(unclear.length > 0
      ? unclear.map((u) => `- [${u.id}] "${u.term}" — ${u.reason}`)
      : ['- None flagged.']),
    '',
    '## Unresolved Decisions (Keep Marked "To be confirmed")',
    ...(missing.length > 0
      ? missing.map((m) =>
          m.resolved_value?.trim()
            ? `- [${m.id}] ${m.field}: ${m.resolved_value.trim()} (human-confirmed)`
            : `- [${m.id}] ${m.field}: To be confirmed`
        )
      : ['- None recorded.']),
    '',
    '## Definition of Done',
    ...(dod.length > 0
      ? dod.map(
          (d) => `- [${d.id}] ${d.text} (derived from: ${d.derived_from_item_ids.join(', ')})`
        )
      : ['- Pending confirmed requirements.']),
    '',
    '## Open Questions Before Committing Scope',
    ...(questions.length > 0
      ? questions.map((q) => `- (${PRIORITY_LABELS[q.priority]}) ${q.question}`)
      : ['- No open questions.']),
  ];

  return lines.join('\n');
}

export function generateClientQuestionsMessage(questions: ClientQuestion[]): string {
  const active = questions.filter((q) => !q.dismissed);
  if (active.length === 0) {
    return '';
  }

  const ordered = [...active].sort((a, b) => {
    const rank = { high: 0, medium: 1, low: 2 };
    return rank[a.priority] - rank[b.priority];
  });

  const lines = [
    'Hello! I have reviewed your project request and would like to confirm a few details so I can define the right scope and avoid assumptions:',
    '',
    ...ordered.map((q, idx) => `${idx + 1}. ${q.question}`),
    '',
    'Brief answers in bullet points are completely fine. Once confirmed, I will share an updated brief and delivery checklist for your approval.',
  ];

  return lines.join('\n');
}
