import type { BriefResponse, QuestionPriority } from '@/lib/schemas/brief';
import type {
  DecisionAuditEvent,
  DecisionOption,
  DecisionStatus,
  DecisionWorkflowState,
  RequirementApproval,
  RequirementDecision,
  ValidationReportItem,
} from '@/lib/schemas/decision-workflow';

export const OPEN_UNRESOLVED_LABEL = 'Unresolved — requires human decision';

/**
 * Pure deterministic SHA-256 helper usable in both Node.js and browsers.
 * Falls back cleanly only if crypto.subtle is unavailable in an exotic test runtime.
 */
export async function computeSourceSha256(text: string): Promise<string> {
  const normalized = text.trim();
  if (typeof globalThis.crypto?.subtle?.digest === 'function') {
    const data = new TextEncoder().encode(normalized);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Node.js fallback (dynamic check avoids bundler warnings)
  const { createHash } = await import('node:crypto');
  return createHash('sha256').update(normalized, 'utf8').digest('hex');
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function deriveProjectName(brief: BriefResponse, explicitName?: string): string {
  if (explicitName?.trim()) return explicitName.trim().slice(0, 180);
  const firstSentence = brief.original_request.trim().split(/[.!?\n]/)[0]?.trim() ?? '';
  if (firstSentence.length >= 6 && firstSentence.length <= 80) return firstSentence;
  const label = brief.decision_gate.project_type.replace(/_/g, ' ');
  return `${label.charAt(0).toUpperCase()}${label.slice(1)} Project`;
}

export function extractBudgetAndTimelineSignals(brief: BriefResponse): {
  budget: string | null;
  timeline: string | null;
  budgetConfirmed: boolean;
  timelineConfirmed: boolean;
} {
  let budget: string | null = null;
  let timeline: string | null = null;
  let budgetConfirmed = false;
  let timelineConfirmed = false;

  for (const item of brief.confirmed_items) {
    if (item.dismissed || !item.verified) continue;
    const text = `${item.detail} ${item.source_quote}`;
    if (
      !budget &&
      /(\b(?:budget|inr|rs\.?|usd|eur|rupees?|lakhs?|crores?|thousand)\b|[₹$£€])/i.test(text)
    ) {
      budget = item.detail;
      budgetConfirmed = true;
    }
    if (
      !timeline &&
      /\b(?:deadline|launch|weeks?|months?|days?|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|202\d|asap|quarter|semester)\b/i.test(
        text
      )
    ) {
      timeline = item.detail;
      timelineConfirmed = true;
    }
  }

  for (const m of brief.missing_decisions) {
    if (m.dismissed) continue;
    if (/budget|cost|price|spend/i.test(m.field) && m.resolved_value?.trim()) {
      budget = m.resolved_value.trim();
      budgetConfirmed = true;
    }
    if (/deadline|timeline|launch|schedule/i.test(m.field) && m.resolved_value?.trim()) {
      timeline = m.resolved_value.trim();
      timelineConfirmed = true;
    }
  }

  return { budget, timeline, budgetConfirmed, timelineConfirmed };
}

function buildConflictOptions(summary: string, quotesText: string): {
  question: string;
  options: DecisionOption[];
  aiSuggestion: string;
} {
  const combined = `${summary} ${quotesText}`.toLowerCase();
  if (/(visitor|traffic|marketing|advertis|ad spend|seo)/.test(combined)) {
    return {
      question: 'How should the conflict between traffic target and zero advertising spend be resolved?',
      options: [
        { id: 'prioritize_traffic', label: 'Prioritize the traffic target', description: 'Allocate a paid marketing budget to pursue the visitor goal.' },
        { id: 'prioritize_zero_ads', label: 'Prioritize zero advertising expenditure', description: 'Remove any guaranteed visitor number and avoid paid ads.' },
        { id: 'organic_only', label: 'Use organic marketing only, without guaranteeing traffic', description: 'Implement SEO/content foundations without guaranteeing monthly visitor counts.' },
        { id: 'define_different_target', label: 'Define a different target', description: 'Specify a revised traffic/budget target in the custom answer box.' },
        { id: 'keep_unresolved', label: 'Keep unresolved', description: 'Disclose as an open decision in the final development prompt.' },
      ],
      aiSuggestion: 'Suggestion only: SEO/organic foundations alone cannot guarantee 10,000 first-month visitors without paid acquisition.',
    };
  }

  if (/(payment|fee|upi|gateway|razorpay|stripe|transaction)/.test(combined)) {
    return {
      question: 'How should the payment gateway and zero-fee requirement conflict be resolved?',
      options: [
        { id: 'standard_gateway_fees', label: 'Use a gateway with standard transaction fees' },
        { id: 'manual_upi', label: 'Allow manual UPI payments initially' },
        { id: 'defer_online_payments', label: 'Defer online payment integration' },
        { id: 'absorb_fees', label: 'Merchant absorbs transaction fees' },
        { id: 'keep_unresolved', label: 'Keep unresolved' },
      ],
      aiSuggestion: 'Suggestion only: Commercial gateways charge MDR/platform fees; manual UPI or fee disclosure avoids surprise costs.',
    };
  }

  return {
    question: `How should this conflict be resolved: "${summary}"?`,
    options: [
      { id: 'prioritize_statement_a', label: 'Prioritize Statement A' },
      { id: 'prioritize_statement_b', label: 'Prioritize Statement B' },
      { id: 'compromise', label: 'Use a phased or scoped compromise (explain in custom answer)' },
      { id: 'keep_unresolved', label: 'Keep unresolved' },
    ],
    aiSuggestion: 'Suggestion only: Clarify which constraint takes strict precedence before coding begins.',
  };
}

function buildMissingDecisionOptions(field: string, whyItMatters?: string): {
  question: string;
  options: DecisionOption[];
  priority: QuestionPriority;
  aiSuggestion: string;
} {
  const f = `${field} ${whyItMatters ?? ''}`.toLowerCase();

  if (/(payment|gateway|upi|checkout|stripe|razorpay|transaction fee)/.test(f)) {
    return {
      question: `Which payment handling approach should be used for "${field}"?`,
      priority: 'high',
      options: [
        { id: 'standard_gateway', label: 'Use a gateway with standard transaction fees', description: 'Integrate Razorpay/Stripe/PayU with standard MDR fees.' },
        { id: 'manual_upi', label: 'Allow manual UPI payments initially', description: 'Show QR/UPI ID and manual order confirmation.' },
        { id: 'defer_payments', label: 'Defer online payment integration', description: 'Launch catalog/inquiry flow first; add payments in Phase 2.' },
        { id: 'specify_other', label: 'Specify another solution', description: 'Describe your chosen payment approach below.' },
      ],
      aiSuggestion: 'Suggestion only: Confirm gateway vendor, fee bearer, refund workflow, and COD support before checkout build.',
    };
  }

  if (/(delivery|shipping|logistics|courier|fulfill)/.test(f)) {
    return {
      question: `How should order delivery and fulfillment be handled for "${field}"?`,
      priority: 'high',
      options: [
        { id: 'local_flat_rate', label: 'Local store delivery with flat/zone fee' },
        { id: 'third_party_courier', label: 'Third-party courier integration (Shiprocket / Delhivery / etc.)' },
        { id: 'store_pickup_only', label: 'In-store pickup only for MVP' },
        { id: 'defer_delivery', label: 'Defer delivery integration to Phase 2' },
      ],
      aiSuggestion: 'Suggestion only: Define serviceable pin codes, delivery SLA, and shipping fee rules prior to checkout.',
    };
  }

  if (/(catalog|product list|inventory|sku|stock|photos|data)/.test(f)) {
    return {
      question: `What is the status of the product catalogue / content source for "${field}"?`,
      priority: 'high',
      options: [
        { id: 'client_csv', label: 'Client will provide CSV/Excel spreadsheet + images' },
        { id: 'admin_manual', label: 'Team will enter products manually via Admin Dashboard' },
        { id: 'sample_placeholders', label: 'Use sample placeholder catalog during development' },
        { id: 'defer_import', label: 'Defer bulk inventory sync to later phase' },
      ],
      aiSuggestion: 'Suggestion only: Freeze schema attributes (SKU, variants, tax/GST, stock) before seeding the database.',
    };
  }

  if (/(budget|pricing|cost)/.test(f)) {
    return {
      question: `What budget range and scope ceiling applies to "${field}"?`,
      priority: 'high',
      options: [
        { id: 'fixed_scope_cap', label: 'Fixed budget (enter exact amount & currency below)' },
        { id: 'phased_mvp_budget', label: 'Phased MVP budget first, expand after launch' },
        { id: 'tbd_proposal', label: 'To be confirmed after quote review' },
      ],
      aiSuggestion: 'Suggestion only: Pair any fixed budget ceiling with explicit out-of-scope boundaries.',
    };
  }

  if (/(deadline|timeline|launch|date|schedule)/.test(f)) {
    return {
      question: `What target timeline applies to "${field}"?`,
      priority: 'high',
      options: [
        { id: 'hard_launch_date', label: 'Hard launch date (specify date below)' },
        { id: 'flexible_mvp', label: 'Flexible MVP target with phased milestones' },
        { id: 'tbd_after_assets', label: 'Timeline starts only after client assets arrive' },
      ],
      aiSuggestion: 'Suggestion only: Tie launch dates to client content, gateway KYC, and QA sign-off.',
    };
  }

  return {
    question: `What decision should apply for "${field}"?`,
    priority: 'medium',
    options: [
      { id: 'confirm_custom', label: 'Specify exact decision in custom answer' },
      { id: 'defer_phase_2', label: 'Defer to Phase 2' },
      { id: 'out_of_scope', label: 'Exclude / reject from this project' },
      { id: 'request_clarification', label: 'Request client clarification' },
    ],
    aiSuggestion: 'Suggestion only: Record a concrete owner decision before treating this item as committed scope.',
  };
}

function buildUnclearOptions(term: string, reason: string): {
  question: string;
  options: DecisionOption[];
  aiSuggestion: string;
} {
  const combined = `${term} ${reason}`.toLowerCase();
  if (/(premium|modern|luxury|clean|minimal|look|feel|aesthetic|design|fresh|exciting)/.test(combined)) {
    return {
      question: `What concrete visual direction should replace "${term}"?`,
      options: [
        { id: 'minimal_modern', label: 'Minimal and modern', description: 'Clean typography, generous whitespace, high-contrast neutral UI.' },
        { id: 'luxury_premium', label: 'Luxury and premium', description: 'Editorial serif accents, refined spacing, restrained palette.' },
        { id: 'retail_ecommerce', label: 'Retail and ecommerce focused', description: 'Conversion-first product cards, clear trust badges, fast filtering.' },
        { id: 'custom_direction', label: 'Custom description', description: 'Provide brand references or exact style guide notes below.' },
      ],
      aiSuggestion: 'Suggestion only: Replace subjective adjectives with concrete references, typography, and WCAG contrast targets.',
    };
  }

  if (/(fast|quick|asap|scalable|secure|simple|easy|best)/.test(combined)) {
    return {
      question: `What measurable target defines "${term}"?`,
      options: [
        { id: 'measurable_sla', label: 'Define measurable SLA/target in custom answer' },
        { id: 'standard_best_practice', label: 'Use standard web best practices (CWV / WCAG AA / OWASP baseline)' },
        { id: 'keep_unresolved', label: 'Keep unresolved for client review' },
      ],
      aiSuggestion: 'Suggestion only: Convert qualitative words into testable acceptance criteria.',
    };
  }

  return {
    question: `How should "${term}" be specified so developers can implement and test it?`,
    options: [
      { id: 'specify_criteria', label: 'Define concrete criteria in custom answer' },
      { id: 'defer_details', label: 'Defer detailed specification' },
      { id: 'keep_unresolved', label: 'Request client clarification' },
    ],
    aiSuggestion: 'Suggestion only: Ambiguous phrasing should be clarified or logged as unresolved before build.',
  };
}

/**
 * Builds initial Decision Gate state directly from a BriefResponse.
 * NEVER auto-selects any decision on behalf of the human user.
 */
export async function buildInitialDecisionWorkflowState(input: {
  briefId: string;
  brief: BriefResponse;
  workspaceId?: string | null;
  projectName?: string;
}): Promise<DecisionWorkflowState> {
  const sourceSha256 = await computeSourceSha256(input.brief.original_request);
  const now = new Date().toISOString();
  const decisions: RequirementDecision[] = [];
  const approvals: RequirementApproval[] = [];
  const relatedDecisionMap = new Map<string, string[]>();

  const pushRelated = (reqId: string, decId: string) => {
    const existing = relatedDecisionMap.get(reqId) ?? [];
    existing.push(decId);
    relatedDecisionMap.set(reqId, existing);
  };

  // 1. Conflicts
  input.brief.conflicts.forEach((conflict, idx) => {
    const decId = `dec_conflict_${conflict.id || idx + 1}`;
    const built = buildConflictOptions(conflict.summary, conflict.source_quotes.join(' '));
    decisions.push({
      id: decId,
      brief_id: input.briefId,
      workspace_id: input.workspaceId ?? null,
      related_requirement_id: conflict.id,
      kind: 'conflict',
      title: `Conflict ${idx + 1}: ${conflict.summary}`,
      question: built.question,
      original_source_evidence: [...conflict.source_quotes],
      source_sha256: sourceSha256,
      why_clarification_needed: 'Contradicting statements in the original request cannot both be implemented simultaneously.',
      available_options: built.options,
      ai_suggestion: built.aiSuggestion,
      selected_option_id: null,
      custom_answer: '',
      priority: 'high',
      status: 'pending',
      decision_timestamp: null,
      decision_source: 'unanswered',
      history: [],
    });
    pushRelated(conflict.id, decId);
  });

  // 2. Missing decisions
  input.brief.missing_decisions.forEach((missing) => {
    if (missing.dismissed) return;
    const decId = `dec_missing_${missing.id}`;
    const built = buildMissingDecisionOptions(missing.field, missing.why_it_matters);
    const hasHumanResolved = Boolean(missing.resolved_value?.trim());
    decisions.push({
      id: decId,
      brief_id: input.briefId,
      workspace_id: input.workspaceId ?? null,
      related_requirement_id: missing.id,
      kind: 'missing_decision',
      title: missing.field,
      question: built.question,
      original_source_evidence: [],
      source_sha256: sourceSha256,
      why_clarification_needed:
        missing.why_it_matters ?? 'Required project information is missing from the source request.',
      available_options: built.options,
      ai_suggestion: built.aiSuggestion,
      selected_option_id: null,
      custom_answer: hasHumanResolved ? missing.resolved_value!.trim() : '',
      priority: built.priority,
      status: hasHumanResolved ? 'answered' : 'pending',
      decision_timestamp: hasHumanResolved ? now : null,
      decision_source: hasHumanResolved ? 'human' : 'unanswered',
      history: [],
    });
    pushRelated(missing.id, decId);
  });

  // 3. Unclear requirements
  input.brief.unclear_items.forEach((unclear) => {
    if (unclear.dismissed) return;
    const decId = `dec_unclear_${unclear.id}`;
    const built = buildUnclearOptions(unclear.term, unclear.reason);
    decisions.push({
      id: decId,
      brief_id: input.briefId,
      workspace_id: input.workspaceId ?? null,
      related_requirement_id: unclear.id,
      kind: 'unclear_requirement',
      title: `Clarify "${unclear.term}"`,
      question: built.question,
      original_source_evidence: unclear.source_quote ? [unclear.source_quote] : [],
      source_sha256: sourceSha256,
      why_clarification_needed: unclear.reason,
      available_options: built.options,
      ai_suggestion: built.aiSuggestion,
      selected_option_id: null,
      custom_answer: '',
      priority: 'medium',
      status: 'pending',
      decision_timestamp: null,
      decision_source: 'unanswered',
      history: [],
    });
    pushRelated(unclear.id, decId);
  });

  // 4. Requirement approvals — extracted confirmed items start as 'unresolved' (human approves explicitly!)
  // or keep unconfirmed clearly separated.
  for (const item of input.brief.confirmed_items) {
    if (item.dismissed) continue;
    const linkedDod = input.brief.definition_of_done
      .filter((d) => !d.dismissed && d.derived_from_item_ids.includes(item.id))
      .map((d) => d.text);
    approvals.push({
      id: `app_${item.id}`,
      brief_id: input.briefId,
      workspace_id: input.workspaceId ?? null,
      requirement_id: item.id,
      origin: 'extracted',
      category: item.category,
      description: item.detail,
      original_description: item.detail,
      source_quote: item.source_quote,
      evidence_verified: item.verified && !item.human_edited,
      human_edited: Boolean(item.human_edited),
      priority: item.category === 'Deliverable' || item.category === 'Functionality' ? 'high' : 'medium',
      status: item.verified ? 'unresolved' : 'unresolved',
      related_decision_ids: relatedDecisionMap.get(item.id) ?? [],
      acceptance_criteria: linkedDod,
      updated_at: now,
      updated_by: null,
    });
  }

  for (const unclear of input.brief.unclear_items) {
    if (unclear.dismissed) continue;
    approvals.push({
      id: `app_${unclear.id}`,
      brief_id: input.briefId,
      workspace_id: input.workspaceId ?? null,
      requirement_id: unclear.id,
      origin: 'extracted',
      category: 'Other',
      description: `Clarify "${unclear.term}": ${unclear.reason}`,
      original_description: `Clarify "${unclear.term}": ${unclear.reason}`,
      source_quote: unclear.source_quote || null,
      evidence_verified: false,
      human_edited: Boolean(unclear.human_edited),
      priority: 'medium',
      status: 'unresolved',
      related_decision_ids: relatedDecisionMap.get(unclear.id) ?? [],
      acceptance_criteria: [],
      updated_at: now,
      updated_by: null,
    });
  }

  const initEvent: DecisionAuditEvent = {
    id: makeId('daud'),
    brief_id: input.briefId,
    workspace_id: input.workspaceId ?? null,
    actor_type: 'system',
    event_type: 'decision_initialized',
    target_type: 'decision',
    target_id: input.briefId,
    previous_value: null,
    next_value: `Initialized ${decisions.length} decision(s) and ${approvals.length} requirement review item(s)`,
    source_sha256: sourceSha256,
    timestamp: now,
  };

  return {
    brief_id: input.briefId,
    workspace_id: input.workspaceId ?? null,
    project_name: deriveProjectName(input.brief, input.projectName),
    source_sha256: sourceSha256,
    input_revision: 1,
    decision_revision: 1,
    decisions,
    approvals,
    user_added_requirements: [],
    audit_events: [initEvent],
    prompt_generations: [],
    prompt_versions: [],
    requirements_approved_at: null,
    updated_at: now,
  };
}

export function resolveDecisionAnswerText(decision: RequirementDecision): string {
  const parts: string[] = [];
  if (decision.selected_option_id) {
    const opt = decision.available_options.find((o) => o.id === decision.selected_option_id);
    if (opt) parts.push(opt.label);
  }
  if (decision.custom_answer.trim()) {
    parts.push(decision.custom_answer.trim());
  }
  return parts.join(' — ');
}

export function computeDecisionCompletionPct(decisions: RequirementDecision[]): number {
  if (decisions.length === 0) return 100;
  const resolved = decisions.filter(
    (d) =>
      d.status === 'answered' ||
      d.status === 'approved' ||
      d.status === 'rejected' ||
      d.status === 'deferred'
  ).length;
  return Math.round((resolved / decisions.length) * 100);
}

/**
 * Pure helper marking all existing prompt versions outdated whenever decisions or requirements change.
 */
export function markPromptVersionsOutdated(
  state: DecisionWorkflowState,
  reason: string
): DecisionWorkflowState {
  if (state.prompt_versions.length === 0) return state;
  const updatedVersions = state.prompt_versions.map((v) =>
    v.decision_revision < state.decision_revision || !v.is_outdated
      ? {
          ...v,
          is_outdated: true,
          outdated_reason: reason,
        }
      : v
  );
  return {
    ...state,
    prompt_versions: updatedVersions,
  };
}

/**
 * Builds the honest pre-generation validation report shown on /briefs/[briefId]/generate.
 */
export function buildPreGenerationValidationReport(
  brief: BriefResponse,
  state: DecisionWorkflowState
): ValidationReportItem[] {
  const items: ValidationReportItem[] = [];
  const signals = extractBudgetAndTimelineSignals(brief);

  // Check if budget decision was explicitly resolved/deferred/rejected
  const budgetDec = state.decisions.find((d) => /budget|cost|price|spend/i.test(d.title));
  if (signals.budgetConfirmed || (budgetDec && ['answered', 'approved'].includes(budgetDec.status))) {
    items.push({
      key: 'budget',
      label: 'Budget is confirmed',
      status: 'confirmed',
      detail: signals.budget ?? (budgetDec ? resolveDecisionAnswerText(budgetDec) : 'Confirmed by user'),
    });
  } else if (budgetDec?.status === 'deferred') {
    items.push({
      key: 'budget',
      label: 'Budget is deferred',
      status: 'deferred',
      detail: resolveDecisionAnswerText(budgetDec) || 'Deferred by user',
    });
  } else {
    items.push({
      key: 'budget',
      label: 'Budget is unresolved',
      status: 'unresolved',
      detail: 'No confirmed budget ceiling; final prompt will disclose this gap.',
    });
  }

  const timeDec = state.decisions.find((d) => /deadline|timeline|launch|schedule/i.test(d.title));
  if (signals.timelineConfirmed || (timeDec && ['answered', 'approved'].includes(timeDec.status))) {
    items.push({
      key: 'timeline',
      label: 'Timeline is confirmed',
      status: 'confirmed',
      detail: signals.timeline ?? (timeDec ? resolveDecisionAnswerText(timeDec) : 'Confirmed by user'),
    });
  } else if (timeDec?.status === 'deferred') {
    items.push({
      key: 'timeline',
      label: 'Timeline is deferred',
      status: 'deferred',
      detail: resolveDecisionAnswerText(timeDec) || 'Deferred by user',
    });
  } else {
    items.push({
      key: 'timeline',
      label: 'Timeline is unresolved',
      status: 'unresolved',
      detail: 'No hard deadline confirmed; milestones will stay phase-based.',
    });
  }

  // Conflicts
  for (const dec of state.decisions.filter((d) => d.kind === 'conflict')) {
    const resolved = ['answered', 'approved', 'deferred', 'rejected'].includes(dec.status);
    items.push({
      key: dec.id,
      label: resolved ? `${dec.title} resolved` : `${dec.title} is unresolved`,
      status: dec.status === 'deferred' ? 'deferred' : dec.status === 'rejected' ? 'rejected' : resolved ? 'confirmed' : 'unresolved',
      detail: resolved ? resolveDecisionAnswerText(dec) || dec.status : 'Human must pick precedence before committing scope.',
    });
  }

  // Key missing decisions (payment, delivery, catalogue, etc.)
  for (const dec of state.decisions.filter((d) => d.kind === 'missing_decision')) {
    if (/budget|cost|price|spend|deadline|timeline|launch|schedule/i.test(dec.title)) continue;
    const isResolved = dec.status === 'answered' || dec.status === 'approved';
    items.push({
      key: dec.id,
      label:
        dec.status === 'deferred'
          ? `${dec.title} is deferred`
          : dec.status === 'rejected'
            ? `${dec.title} is rejected`
            : isResolved
              ? `${dec.title} is confirmed`
              : `${dec.title} is unresolved`,
      status:
        dec.status === 'deferred'
          ? 'deferred'
          : dec.status === 'rejected'
            ? 'rejected'
            : isResolved
              ? 'confirmed'
              : 'unresolved',
      detail: isResolved || dec.status === 'deferred' || dec.status === 'rejected'
        ? resolveDecisionAnswerText(dec) || dec.status
        : dec.why_clarification_needed ?? 'Requires human clarification.',
    });
  }

  const approvedReqs = state.approvals.filter((a) => a.status === 'approved').length;
  const userAddedCount = state.user_added_requirements.length;
  if (approvedReqs === 0 && userAddedCount === 0) {
    items.push({
      key: 'requirements_approved',
      label: 'No requirements explicitly approved yet',
      status: 'warning',
      detail: 'Approve requirements on the Decision Gate before generating final production prompts.',
    });
  } else {
    items.push({
      key: 'requirements_approved',
      label: `${approvedReqs + userAddedCount} requirement(s) approved/added`,
      status: 'confirmed',
      detail: `${approvedReqs} extracted approved, ${userAddedCount} user-added.`,
    });
  }

  return items;
}

export function applyDecisionStatusUpdate(
  state: DecisionWorkflowState,
  update: {
    decision_id: string;
    selected_option_id?: string | null;
    custom_answer?: string;
    status: DecisionStatus;
    note?: string;
  },
  actor: { id?: string | null; name?: string | null }
): DecisionWorkflowState {
  const now = new Date().toISOString();
  let changed = false;
  let nextAudit: DecisionAuditEvent[] = [...state.audit_events];

  const decisions = state.decisions.map((d) => {
    if (d.id !== update.decision_id) return d;
    changed = true;
    const prevAnswer = resolveDecisionAnswerText(d) || null;
    const nextSelected =
      update.selected_option_id !== undefined ? update.selected_option_id : d.selected_option_id;
    const nextCustom = update.custom_answer !== undefined ? update.custom_answer : d.custom_answer;
    const updatedDec: RequirementDecision = {
      ...d,
      selected_option_id: nextSelected,
      custom_answer: nextCustom,
      status: update.status,
      decision_timestamp: update.status === 'pending' ? null : now,
      decision_source: update.status === 'pending' ? 'unanswered' : 'human',
      history: [
        {
          id: makeId('dh'),
          timestamp: now,
          actor_type: 'human',
          actor_id: actor.id ?? undefined,
          actor_name: actor.name ?? undefined,
          previous_status: d.status,
          next_status: update.status,
          previous_answer: prevAnswer,
          next_answer: null,
          note: update.note,
        },
        ...d.history,
      ],
    };
    const nextAnswer = resolveDecisionAnswerText(updatedDec) || null;
    updatedDec.history[0]!.next_answer = nextAnswer;

    nextAudit = [
      {
        id: makeId('daud'),
        brief_id: state.brief_id,
        workspace_id: state.workspace_id ?? null,
        actor_type: 'human',
        actor_id: actor.id ?? null,
        actor_name: actor.name ?? null,
        event_type: d.status !== update.status ? 'decision_status_changed' : 'decision_updated',
        target_type: 'decision',
        target_id: d.id,
        previous_value: `${d.status}: ${prevAnswer ?? 'empty'}`,
        next_value: `${update.status}: ${nextAnswer ?? 'empty'}`,
        source_sha256: d.source_sha256,
        timestamp: now,
      },
      ...nextAudit,
    ];
    return updatedDec;
  });

  if (!changed) return state;

  const bumped: DecisionWorkflowState = {
    ...state,
    decisions,
    audit_events: nextAudit,
    decision_revision: state.decision_revision + 1,
    updated_at: now,
  };

  return markPromptVersionsOutdated(
    bumped,
    `Decision "${update.decision_id}" updated at ${now} (decision revision ${bumped.decision_revision}).`
  );
}
