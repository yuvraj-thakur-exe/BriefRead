import type { BriefResponse, ItemCategory } from '@/lib/schemas/brief';

export type TaskPriority = 'P0' | 'P1' | 'P2' | 'P3';
export type TaskStatus = 'todo' | 'in_progress' | 'blocked' | 'done';

export interface PlanTask {
  id: string;
  priority: TaskPriority;
  phase: 'Discovery' | 'Build' | 'Acceptance';
  title: string;
  rationale: string;
  owner_role: string;
  work_area: string;
  depends_on: string[];
  source_refs: string[];
  status: TaskStatus;
  acceptance_check: string;
}

const CATEGORY_ROLE_MAP: Record<ItemCategory, { role: string; area: string }> = {
  Deliverable: { role: 'Project Lead', area: 'Scope & Delivery' },
  Audience: { role: 'Product / UX', area: 'Discovery & UX' },
  Functionality: { role: 'Developer', area: 'Engineering' },
  Content: { role: 'Content / Client', area: 'Copy & Assets' },
  Design: { role: 'Designer', area: 'Visual System' },
  Platform: { role: 'Developer', area: 'Platform & Setup' },
  Constraint: { role: 'Project Lead', area: 'Constraints' },
  Other: { role: 'Project Lead', area: 'General' },
};

/**
 * Generates an honest, deterministic execution plan strictly from the reviewed brief:
 * - P0 blockers come from unresolved `To be confirmed` decisions & high-priority questions.
 * - P1 tasks derive ONLY from verified Confirmed items (with traceable IDs).
 * - P2 acceptance checks derive from Definition of Done items linked to Confirmed IDs.
 * - Never invents hour estimates, costs, or calendar deadlines.
 */
export function buildDeterministicTaskPlan(brief: BriefResponse): PlanTask[] {
  const tasks: PlanTask[] = [];
  const p0Ids: string[] = [];

  // P0: Resolve missing decisions and vague terms before committing build scope
  for (const m of brief.missing_decisions.filter((x) => !x.dismissed && !x.resolved_value?.trim())) {
    const id = `t_${m.id}`;
    p0Ids.push(id);
    tasks.push({
      id,
      priority: 'P0',
      phase: 'Discovery',
      title: `Confirm: ${m.field}`,
      rationale: m.why_it_matters || 'Missing decision blocks reliable estimation and sign-off.',
      owner_role: 'Client / Account Lead',
      work_area: 'Client Discovery',
      depends_on: [],
      source_refs: [m.id],
      status: 'blocked',
      acceptance_check: 'Written confirmation recorded in Missing Decisions.',
    });
  }

  for (const u of brief.unclear_items.filter((x) => !x.dismissed)) {
    const id = `t_${u.id}`;
    p0Ids.push(id);
    tasks.push({
      id,
      priority: 'P0',
      phase: 'Discovery',
      title: `Clarify vague term: "${u.term}"`,
      rationale: u.reason,
      owner_role: 'Client / UX Lead',
      work_area: 'Client Discovery',
      depends_on: [],
      source_refs: [u.id],
      status: 'todo',
      acceptance_check: 'Concrete reference, metric, or date agreed in writing.',
    });
  }

  const confirmedIds: string[] = [];

  // P1: Build tasks traceable strictly to verified Confirmed items
  for (const c of brief.confirmed_items.filter((x) => !x.dismissed && x.verified)) {
    const id = `t_${c.id}`;
    confirmedIds.push(id);
    const meta = CATEGORY_ROLE_MAP[c.category];
    tasks.push({
      id,
      priority: 'P1',
      phase: 'Build',
      title: c.detail,
      rationale: `Grounded verbatim in source quote: "${c.source_quote}"`,
      owner_role: meta.role,
      work_area: meta.area,
      depends_on: p0Ids.slice(0, 2),
      source_refs: [c.id],
      status: 'todo',
      acceptance_check: 'Matches approved requirement without unstated additions.',
    });
  }

  // P2: Acceptance & handover checks tied to verified DoD items
  for (const d of brief.definition_of_done.filter((x) => !x.dismissed)) {
    tasks.push({
      id: `t_${d.id}`,
      priority: 'P2',
      phase: 'Acceptance',
      title: `Verify DoD: ${d.text}`,
      rationale: `Traces back to confirmed requirement(s): ${d.derived_from_item_ids.join(', ')}.`,
      owner_role: 'QA / Client Sign-off',
      work_area: 'Review & Handover',
      depends_on: d.derived_from_item_ids
        .map((cid) => `t_${cid}`)
        .filter((tid) => confirmedIds.includes(tid)),
      source_refs: [d.id, ...d.derived_from_item_ids],
      status: d.checked ? 'done' : 'todo',
      acceptance_check: 'Human sign-off completed before handover.',
    });
  }

  return tasks;
}
