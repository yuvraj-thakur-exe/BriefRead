import type { ProjectType, ItemCategory, QuestionPriority, RiskSeverity } from '@/lib/schemas/brief';

const PROJECT_TYPE_ALIASES: Record<string, ProjectType> = {
  website: 'website',
  web: 'website',
  webapp: 'website',
  web_app: 'website',
  webpage: 'website',
  landing_page: 'website',
  ecommerce: 'website',
  'e-commerce': 'website',
  portfolio: 'website',
  video: 'video_production',
  video_production: 'video_production',
  editing: 'video_production',
  youtube: 'video_production',
  branding: 'branding_design',
  brand: 'branding_design',
  branding_design: 'branding_design',
  logo: 'branding_design',
  design: 'branding_design',
  mobile: 'mobile_app',
  app: 'mobile_app',
  mobile_app: 'mobile_app',
  ios: 'mobile_app',
  android: 'mobile_app',
  other: 'other',
};

const CATEGORY_ALIASES: Record<string, ItemCategory> = {
  deliverable: 'Deliverable',
  deliverables: 'Deliverable',
  scope: 'Deliverable',
  output: 'Deliverable',
  audience: 'Audience',
  target_audience: 'Audience',
  users: 'Audience',
  user: 'Audience',
  customer: 'Audience',
  customers: 'Audience',
  functionality: 'Functionality',
  feature: 'Functionality',
  features: 'Functionality',
  functional: 'Functionality',
  capability: 'Functionality',
  integration: 'Functionality',
  integrations: 'Functionality',
  content: 'Content',
  copy: 'Content',
  assets: 'Content',
  media: 'Content',
  design: 'Design',
  visual: 'Design',
  style: 'Design',
  ui: 'Design',
  ux: 'Design',
  branding: 'Design',
  platform: 'Platform',
  tech: 'Platform',
  technology: 'Platform',
  stack: 'Platform',
  hosting: 'Platform',
  constraint: 'Constraint',
  constraints: 'Constraint',
  budget: 'Constraint',
  timeline: 'Constraint',
  deadline: 'Constraint',
  schedule: 'Constraint',
  revision: 'Constraint',
  legal: 'Constraint',
  other: 'Other',
};

const PRIORITY_ALIASES: Record<string, QuestionPriority> = {
  high: 'high',
  p0: 'high',
  critical: 'high',
  blocker: 'high',
  urgent: 'high',
  essential: 'high',
  medium: 'medium',
  med: 'medium',
  p1: 'medium',
  normal: 'medium',
  moderate: 'medium',
  low: 'low',
  p2: 'low',
  p3: 'low',
  optional: 'low',
  minor: 'low',
};

const SEVERITY_ALIASES: Record<string, RiskSeverity> = {
  high: 'high',
  critical: 'high',
  severe: 'high',
  medium: 'medium',
  med: 'medium',
  moderate: 'medium',
  low: 'low',
  minor: 'low',
};

function asObject(val: unknown): Record<string, unknown> | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function asString(val: unknown, fallback = ''): string {
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  return fallback;
}

function asBool(val: unknown, fallback = false): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const lower = val.trim().toLowerCase();
    if (lower === 'true' || lower === 'yes' || lower === '1') return true;
    if (lower === 'false' || lower === 'no' || lower === '0') return false;
  }
  return fallback;
}

function asSeverityInt(val: unknown, fallback = 3): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(1, Math.min(5, Math.round(num)));
}

function clip(val: string, max: number): string {
  return val.length > max ? val.slice(0, max).trim() : val;
}

function normalizeProjectType(val: unknown): ProjectType {
  const key = asString(val).toLowerCase().replace(/[\s-]+/g, '_');
  return PROJECT_TYPE_ALIASES[key] ?? 'other';
}

function normalizeCategory(val: unknown): ItemCategory {
  const key = asString(val).toLowerCase().replace(/[\s-]+/g, '_');
  return CATEGORY_ALIASES[key] ?? 'Other';
}

function normalizePriority(val: unknown): QuestionPriority {
  const key = asString(val).toLowerCase().replace(/[\s._-]+/g, '');
  if (key.startsWith('p0')) return 'high';
  if (key.startsWith('p1')) return 'medium';
  if (key.startsWith('p2') || key.startsWith('p3')) return 'low';
  return PRIORITY_ALIASES[asString(val).toLowerCase()] ?? 'medium';
}

function normalizeSeverity(val: unknown): RiskSeverity {
  return SEVERITY_ALIASES[asString(val).toLowerCase()] ?? 'medium';
}

function asStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((entry) => asString(entry))
    .filter((s) => s.length > 0);
}

/**
 * Safely normalizes harmless formatting variations in untrusted LLM JSON before
 * strict Zod validation.
 *
 * ZERO-ASSUMPTION INVARIANT:
 * - Never invents facts, quotes, budgets, dates, or deliverables.
 * - Never sets `verified: true` (deterministic quote verifier remains sole authority).
 * - Never bypasses quote validation or DoD traceability checks.
 */
export function normalizeRawModelOutput(raw: unknown): unknown {
  let root = asObject(raw);
  if (!root) return raw;

  // Unwrap accidental envelope objects (e.g. { brief: { ... } } or { data: { ... } })
  if (!('confirmed_items' in root) && !('decision_gate' in root)) {
    const inner = asObject(root.brief) ?? asObject(root.data) ?? asObject(root.result);
    if (inner) root = inner;
  }

  const rawGate = asObject(root.decision_gate) ?? {};
  const decision_gate = {
    project_type: normalizeProjectType(rawGate.project_type),
    ambiguity_severity: asSeverityInt(rawGate.ambiguity_severity, 4),
    has_clear_budget: asBool(rawGate.has_clear_budget, false),
    has_hard_deadline: asBool(rawGate.has_hard_deadline, false),
    has_target_audience: asBool(rawGate.has_target_audience, false),
    has_deliverables: asBool(rawGate.has_deliverables, false),
    has_vague_adjectives: asBool(rawGate.has_vague_adjectives, false),
    is_scope_creep_request: asBool(rawGate.is_scope_creep_request, false),
  };

  const confirmedRaw = Array.isArray(root.confirmed_items) ? root.confirmed_items : [];
  const confirmed_items = confirmedRaw
    .map((entry, idx) => {
      const obj = asObject(entry);
      if (!obj) return null;
      const detail = clip(
        asString(obj.detail ?? obj.requirement ?? obj.text ?? obj.description),
        500
      );
      if (!detail) return null;
      return {
        id: clip(asString(obj.id) || `c${idx + 1}`, 64),
        category: normalizeCategory(obj.category),
        detail,
        source_quote: clip(asString(obj.source_quote ?? obj.quote ?? obj.evidence), 1500),
      };
    })
    .filter((v): v is NonNullable<typeof v> => v !== null);

  const unclearRaw = Array.isArray(root.unclear_items) ? root.unclear_items : [];
  const unclear_items = unclearRaw
    .map((entry, idx) => {
      const obj = asObject(entry);
      if (!obj) return null;
      const term = clip(asString(obj.term ?? obj.phrase ?? obj.word ?? obj.item), 200);
      if (!term) return null;
      return {
        id: clip(asString(obj.id) || `u${idx + 1}`, 64),
        term,
        reason: clip(
          asString(obj.reason ?? obj.clarification ?? obj.explanation) ||
            'Ambiguous phrase requires concrete clarification from the client.',
          600
        ),
        source_quote: clip(asString(obj.source_quote ?? obj.quote ?? obj.evidence), 1500),
      };
    })
    .filter((v): v is NonNullable<typeof v> => v !== null);

  const missingRaw = Array.isArray(root.missing_decisions) ? root.missing_decisions : [];
  const missing_decisions = missingRaw
    .map((entry, idx) => {
      const obj = asObject(entry);
      if (!obj) {
        const text = clip(asString(entry), 240);
        if (!text) return null;
        return {
          id: `m${idx + 1}`,
          field: text,
          status: 'To be confirmed' as const,
        };
      }
      const field = clip(asString(obj.field ?? obj.topic ?? obj.decision ?? obj.name), 240);
      if (!field) return null;
      const why = clip(asString(obj.why_it_matters ?? obj.reason ?? obj.impact), 400);
      return {
        id: clip(asString(obj.id) || `m${idx + 1}`, 64),
        field,
        status: 'To be confirmed' as const,
        ...(why ? { why_it_matters: why } : {}),
      };
    })
    .filter((v): v is NonNullable<typeof v> => v !== null);

  const dodRaw = Array.isArray(root.definition_of_done) ? root.definition_of_done : [];
  const definition_of_done = dodRaw
    .map((entry, idx) => {
      const obj = asObject(entry);
      if (!obj) return null;
      const text = clip(asString(obj.text ?? obj.criterion ?? obj.description), 500);
      if (!text) return null;
      const derivedIds = asStringArray(
        obj.derived_from_item_ids ?? obj.derived_from ?? obj.source_ids ?? obj.item_ids
      );
      return {
        id: clip(asString(obj.id) || `d${idx + 1}`, 64),
        text,
        derived_from_item_ids: derivedIds,
      };
    })
    .filter((v): v is NonNullable<typeof v> => v !== null);

  const questionsRaw = Array.isArray(root.client_questions) ? root.client_questions : [];
  const client_questions = questionsRaw
    .map((entry, idx) => {
      const obj = asObject(entry);
      if (!obj) return null;
      const question = clip(asString(obj.question ?? obj.text), 600);
      if (!question) return null;
      return {
        id: clip(asString(obj.id) || `q${idx + 1}`, 64),
        question,
        priority: normalizePriority(obj.priority),
        reason: clip(
          asString(obj.reason ?? obj.why_it_matters) ||
            'Clarifying this gap reduces scope and rework risk.',
          500
        ),
        source_refs: asStringArray(obj.source_refs ?? obj.refs ?? obj.linked_ids),
      };
    })
    .filter((v): v is NonNullable<typeof v> => v !== null);

  const risksRaw = Array.isArray(root.risk_alerts) ? root.risk_alerts : [];
  const risk_alerts = risksRaw
    .map((entry, idx) => {
      const obj = asObject(entry);
      if (!obj) return null;
      const title = clip(asString(obj.title ?? obj.risk ?? obj.summary), 200);
      if (!title) return null;
      const sourceQuote = clip(asString(obj.source_quote ?? obj.quote), 1500);
      return {
        id: clip(asString(obj.id) || `r${idx + 1}`, 64),
        title,
        severity: normalizeSeverity(obj.severity),
        reason: clip(
          asString(obj.reason ?? obj.description) || 'Potential delivery or scoping risk.',
          500
        ),
        ...(sourceQuote ? { source_quote: sourceQuote } : {}),
      };
    })
    .filter((v): v is NonNullable<typeof v> => v !== null);

  const conflictsRaw = Array.isArray(root.conflicts) ? root.conflicts : [];
  const conflicts = conflictsRaw
    .map((entry, idx) => {
      const obj = asObject(entry);
      if (!obj) return null;
      const summary = clip(asString(obj.summary ?? obj.description), 500);
      const quotes = asStringArray(obj.source_quotes ?? obj.quotes).map((q) => clip(q, 1500));
      if (!summary || quotes.length < 2) return null;
      return {
        id: clip(asString(obj.id) || `cf${idx + 1}`, 64),
        summary,
        source_quotes: quotes,
      };
    })
    .filter((v): v is NonNullable<typeof v> => v !== null);

  return {
    decision_gate,
    confirmed_items,
    unclear_items,
    missing_decisions,
    definition_of_done,
    client_questions,
    risk_alerts,
    conflicts,
  };
}
