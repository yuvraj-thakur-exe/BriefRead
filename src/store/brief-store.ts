import { create } from 'zustand';
import {
  type BriefResponse,
  type ClientQuestion,
  type ConfirmedItem,
  type ItemCategory,
  type MissingDecision,
  type QuestionPriority,
  type ScopeExclusion,
  type UnclearItem,
} from '@/lib/schemas/brief';
import type { ProposedResolution } from '@/lib/schemas/plan-and-questionnaire';
import {
  buildDefaultScopeExclusions,
  buildDraftBoundaryClauses,
} from '@/lib/domain/scope-boundaries';
import {
  type AttributedAuditEvent,
  type StoredBriefDocument,
  type WorkspaceRole,
} from '@/lib/schemas/persistence';
import { verifySourceQuote } from '@/lib/domain/quote-verifier';

function createAuditId(): string {
  return `aud_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

export interface AuditActorContext {
  actor_user_id?: string;
  actor_name?: string;
  actor_role?: WorkspaceRole;
}

function withActor(
  actor: AuditActorContext | null,
  event: AttributedAuditEvent
): AttributedAuditEvent {
  if (!actor || event.actor !== 'human') return event;
  return {
    ...event,
    ...(actor.actor_user_id ? { actor_user_id: actor.actor_user_id } : {}),
    ...(actor.actor_name ? { actor_name: actor.actor_name } : {}),
    ...(actor.actor_role ? { actor_role: actor.actor_role } : {}),
  };
}

export type ActiveHighlight =
  | { type: 'confirmed'; id: string }
  | { type: 'unclear'; id: string }
  | null;

export interface GuestPreferences {
  displayName: string;
  niche: string;
  startingView: 'home' | 'freelancer';
}

export interface BriefStoreState {
  sourceDraft: string;
  brief: BriefResponse | null;
  lockedBaseline: BriefResponse | null;
  lockedBaselineAt: string | null;
  auditLog: AttributedAuditEvent[];
  auditActor: AuditActorContext | null;
  guestPreferences: GuestPreferences;
  sessionCache: Record<string, BriefResponse>;
  activeHighlight: ActiveHighlight;
  errorState: {
    code: string;
    message: string;
    retryable: boolean;
    request_id?: string;
  } | null;
  isAnalyzing: boolean;
  cacheHitNotice: boolean;

  setSourceDraft: (text: string) => void;
  setAnalyzing: (analyzing: boolean) => void;
  setError: (error: BriefStoreState['errorState']) => void;
  setActiveHighlight: (highlight: ActiveHighlight) => void;
  setAuditActor: (actor: AuditActorContext | null) => void;
  setGuestPreferences: (patch: Partial<GuestPreferences>) => void;
  loadBriefResult: (brief: BriefResponse, cacheKey?: string, fromCache?: boolean) => void;
  hydrateFromStoredBrief: (doc: StoredBriefDocument, baseline?: BriefResponse | null) => void;
  setLockedBaselineState: (baseline: BriefResponse | null, lockedAt: string | null) => void;
  lockCurrentBaseline: () => void;
  unlockBaseline: () => void;
  clearWorkspace: () => void;

  // Human edits — every mutation preserves original_request and logs to auditLog
  updateConfirmedItem: (id: string, patch: { detail?: string; category?: ItemCategory }) => void;
  toggleDismissConfirmed: (id: string) => void;
  reclassifyConfirmedToUnclear: (id: string) => void;

  updateUnclearItem: (id: string, patch: { term?: string; reason?: string }) => void;
  toggleDismissUnclear: (id: string) => void;
  reclassifyUnclearToConfirmed: (id: string) => boolean;

  updateMissingDecision: (id: string, patch: { field?: string; resolved_value?: string }) => void;
  toggleDismissMissing: (id: string) => void;
  addMissingDecision: (field: string, whyItMatters?: string) => void;

  toggleDodChecked: (id: string) => void;
  updateDodText: (id: string, text: string) => void;
  toggleDismissDod: (id: string) => void;

  updateQuestion: (
    id: string,
    patch: { question?: string; priority?: QuestionPriority; reason?: string }
  ) => void;
  toggleDismissQuestion: (id: string) => void;
  addClientQuestion: (question: string, priority: QuestionPriority, reason: string) => void;

  addExclusion: (item: string, reason: string) => void;
  toggleDismissExclusion: (id: string) => void;
  updateBoundaryClause: (id: string, clauseText: string) => void;
  applyApprovedReplyResolution: (proposal: ProposedResolution) => void;
}

export const useBriefStore = create<BriefStoreState>((set, get) => ({
  sourceDraft: '',
  brief: null,
  lockedBaseline: null,
  lockedBaselineAt: null,
  auditLog: [],
  auditActor: null,
  guestPreferences: { displayName: '', niche: 'Web & App Development', startingView: 'home' },
  sessionCache: {},
  activeHighlight: null,
  errorState: null,
  isAnalyzing: false,
  cacheHitNotice: false,

  setSourceDraft: (text) => set({ sourceDraft: text }),
  setAnalyzing: (analyzing) => set({ isAnalyzing: analyzing }),
  setError: (error) => set({ errorState: error }),
  setActiveHighlight: (highlight) => set({ activeHighlight: highlight }),
  setAuditActor: (actor) => set({ auditActor: actor }),
  setGuestPreferences: (patch) =>
    set((state) => ({ guestPreferences: { ...state.guestPreferences, ...patch } })),

  loadBriefResult: (brief, cacheKey, fromCache = false) =>
    set((state) => ({
      brief,
      errorState: null,
      cacheHitNotice: fromCache,
      activeHighlight: null,
      sessionCache: cacheKey
        ? { ...state.sessionCache, [cacheKey]: brief }
        : state.sessionCache,
      auditLog: [
        {
          id: createAuditId(),
          timestamp: nowIso(),
          actor: 'system',
          action: 'add',
          field: fromCache ? 'brief_loaded_from_cache' : 'brief_extracted',
          previous_value: state.brief ? state.brief.request_id : 'empty',
          new_value: `${brief.request_id} (${brief.confirmed_items.length} confirmed, ${brief.unclear_items.length} unclear, ${brief.missing_decisions.length} missing)`,
        },
        ...state.auditLog,
      ],
    })),

  hydrateFromStoredBrief: (doc, baseline = null) =>
    set({
      sourceDraft: doc.brief.original_request,
      brief: doc.brief,
      lockedBaseline: baseline ?? (doc.locked_baseline_snapshot_id ? structuredClone(doc.brief) : null),
      lockedBaselineAt: doc.locked_baseline_at,
      auditLog: doc.audit_events ?? [],
      activeHighlight: null,
      errorState: null,
      cacheHitNotice: false,
    }),

  setLockedBaselineState: (baseline, lockedAt) =>
    set({
      lockedBaseline: baseline,
      lockedBaselineAt: lockedAt,
    }),

  lockCurrentBaseline: () =>
    set((state) => {
      if (!state.brief) return state;
      const stamped = nowIso();
      return {
        lockedBaseline: structuredClone(state.brief),
        lockedBaselineAt: stamped,
        auditLog: [
          withActor(state.auditActor, {
            id: createAuditId(),
            timestamp: stamped,
            actor: 'human',
            action: 'add',
            field: 'baseline_locked',
            previous_value: state.lockedBaseline ? state.lockedBaseline.request_id : 'none',
            new_value: `${state.brief.request_id} locked as immutable baseline at ${stamped.slice(11, 19)} UTC`,
          }),
          ...state.auditLog,
        ],
      };
    }),

  unlockBaseline: () =>
    set((state) => ({
      lockedBaseline: null,
      lockedBaselineAt: null,
      auditLog: [
        withActor(state.auditActor, {
          id: createAuditId(),
          timestamp: nowIso(),
          actor: 'human',
          action: 'dismiss',
          field: 'baseline_unlocked',
          previous_value: state.lockedBaseline ? state.lockedBaseline.request_id : 'none',
          new_value: 'unlocked',
        }),
        ...state.auditLog,
      ],
    })),

  clearWorkspace: () =>
    set({
      sourceDraft: '',
      brief: null,
      lockedBaseline: null,
      lockedBaselineAt: null,
      auditLog: [],
      activeHighlight: null,
      errorState: null,
      cacheHitNotice: false,
    }),

  updateConfirmedItem: (id, patch) =>
    set((state) => {
      if (!state.brief) return state;
      const target = state.brief.confirmed_items.find((i) => i.id === id);
      if (!target) return state;

      const updated: ConfirmedItem = {
        ...target,
        ...(patch.detail !== undefined ? { detail: patch.detail } : {}),
        ...(patch.category !== undefined ? { category: patch.category } : {}),
        human_edited: true,
      };

      const auditEntry: AttributedAuditEvent = withActor(state.auditActor, {
        id: createAuditId(),
        timestamp: nowIso(),
        actor: 'human',
        action: 'edit',
        field: `confirmed_items.${id}`,
        item_id: id,
        previous_value: `[${target.category}] ${target.detail}`,
        new_value: `[${updated.category}] ${updated.detail}`,
      });

      return {
        brief: {
          ...state.brief,
          confirmed_items: state.brief.confirmed_items.map((i) => (i.id === id ? updated : i)),
        },
        auditLog: [auditEntry, ...state.auditLog],
      };
    }),

  toggleDismissConfirmed: (id) =>
    set((state) => {
      if (!state.brief) return state;
      const target = state.brief.confirmed_items.find((i) => i.id === id);
      if (!target) return state;
      const nextDismissed = !target.dismissed;
      return {
        brief: {
          ...state.brief,
          confirmed_items: state.brief.confirmed_items.map((i) =>
            i.id === id ? { ...i, dismissed: nextDismissed, human_edited: true } : i
          ),
        },
        auditLog: [
          withActor(state.auditActor, {
            id: createAuditId(),
            timestamp: nowIso(),
            actor: 'human',
            action: nextDismissed ? 'dismiss' : 'restore',
            field: `confirmed_items.${id}`,
            item_id: id,
            previous_value: target.dismissed ? 'dismissed' : 'active',
            new_value: nextDismissed ? 'dismissed' : 'active',
          }),
          ...state.auditLog,
        ],
      };
    }),

  reclassifyConfirmedToUnclear: (id) =>
    set((state) => {
      if (!state.brief) return state;
      const target = state.brief.confirmed_items.find((i) => i.id === id);
      if (!target) return state;

      const newUnclear: UnclearItem = {
        id: `u_${id}`,
        term: target.detail.slice(0, 120),
        reason: 'Reclassified as Unclear during human review.',
        source_quote: target.source_quote,
        span: target.span,
        human_edited: true,
      };

      // Also prune DoD items that lose their only confirmed reference
      const remainingConfirmedIds = new Set(
        state.brief.confirmed_items.filter((i) => i.id !== id).map((i) => i.id)
      );
      const nextDod = state.brief.definition_of_done
        .map((d) => ({
          ...d,
          derived_from_item_ids: d.derived_from_item_ids.filter((ref) =>
            remainingConfirmedIds.has(ref)
          ),
        }))
        .filter((d) => d.derived_from_item_ids.length > 0);

      return {
        brief: {
          ...state.brief,
          confirmed_items: state.brief.confirmed_items.filter((i) => i.id !== id),
          unclear_items: [newUnclear, ...state.brief.unclear_items],
          definition_of_done: nextDod,
        },
        activeHighlight: { type: 'unclear', id: newUnclear.id },
        auditLog: [
          withActor(state.auditActor, {
            id: createAuditId(),
            timestamp: nowIso(),
            actor: 'human',
            action: 'reclassify',
            field: `confirmed_items.${id} -> unclear_items.${newUnclear.id}`,
            item_id: id,
            previous_value: `Confirmed: ${target.detail}`,
            new_value: `Unclear: ${newUnclear.term}`,
          }),
          ...state.auditLog,
        ],
      };
    }),

  updateUnclearItem: (id, patch) =>
    set((state) => {
      if (!state.brief) return state;
      const target = state.brief.unclear_items.find((i) => i.id === id);
      if (!target) return state;

      const updated: UnclearItem = {
        ...target,
        ...(patch.term !== undefined ? { term: patch.term } : {}),
        ...(patch.reason !== undefined ? { reason: patch.reason } : {}),
        human_edited: true,
      };

      return {
        brief: {
          ...state.brief,
          unclear_items: state.brief.unclear_items.map((i) => (i.id === id ? updated : i)),
        },
        auditLog: [
          withActor(state.auditActor, {
            id: createAuditId(),
            timestamp: nowIso(),
            actor: 'human',
            action: 'edit',
            field: `unclear_items.${id}`,
            item_id: id,
            previous_value: `${target.term}: ${target.reason}`,
            new_value: `${updated.term}: ${updated.reason}`,
          }),
          ...state.auditLog,
        ],
      };
    }),

  toggleDismissUnclear: (id) =>
    set((state) => {
      if (!state.brief) return state;
      const target = state.brief.unclear_items.find((i) => i.id === id);
      if (!target) return state;
      const nextDismissed = !target.dismissed;
      return {
        brief: {
          ...state.brief,
          unclear_items: state.brief.unclear_items.map((i) =>
            i.id === id ? { ...i, dismissed: nextDismissed, human_edited: true } : i
          ),
        },
        auditLog: [
          withActor(state.auditActor, {
            id: createAuditId(),
            timestamp: nowIso(),
            actor: 'human',
            action: nextDismissed ? 'dismiss' : 'restore',
            field: `unclear_items.${id}`,
            item_id: id,
            previous_value: target.dismissed ? 'dismissed' : 'active',
            new_value: nextDismissed ? 'dismissed' : 'active',
          }),
          ...state.auditLog,
        ],
      };
    }),

  reclassifyUnclearToConfirmed: (id) => {
    const current = get().brief;
    if (!current) return false;
    const target = current.unclear_items.find((i) => i.id === id);
    if (!target) return false;

    // Enforce evidence rule: cannot promote to Confirmed without a valid source quote
    const check = verifySourceQuote(current.original_request, target.source_quote);
    if (!check.matched) {
      return false;
    }

    const promoted: ConfirmedItem = {
      id: `c_${id}`,
      category: 'Other',
      detail: target.term,
      source_quote: target.source_quote,
      verified: true,
      span: check.span,
      human_edited: true,
    };

    set((state) => {
      if (!state.brief) return state;
      return {
        brief: {
          ...state.brief,
          unclear_items: state.brief.unclear_items.filter((i) => i.id !== id),
          confirmed_items: [...state.brief.confirmed_items, promoted],
        },
        activeHighlight: { type: 'confirmed', id: promoted.id },
        auditLog: [
          withActor(state.auditActor, {
            id: createAuditId(),
            timestamp: nowIso(),
            actor: 'human',
            action: 'reclassify',
            field: `unclear_items.${id} -> confirmed_items.${promoted.id}`,
            item_id: id,
            previous_value: `Unclear: ${target.term}`,
            new_value: `Confirmed: ${promoted.detail}`,
          }),
          ...state.auditLog,
        ],
      };
    });
    return true;
  },

  updateMissingDecision: (id, patch) =>
    set((state) => {
      if (!state.brief) return state;
      const target = state.brief.missing_decisions.find((i) => i.id === id);
      if (!target) return state;
      const updated: MissingDecision = {
        ...target,
        ...(patch.field !== undefined ? { field: patch.field } : {}),
        ...(patch.resolved_value !== undefined ? { resolved_value: patch.resolved_value } : {}),
        human_edited: true,
      };
      return {
        brief: {
          ...state.brief,
          missing_decisions: state.brief.missing_decisions.map((i) =>
            i.id === id ? updated : i
          ),
        },
        auditLog: [
          withActor(state.auditActor, {
            id: createAuditId(),
            timestamp: nowIso(),
            actor: 'human',
            action: 'edit',
            field: `missing_decisions.${id}`,
            item_id: id,
            previous_value: `${target.field} (${target.resolved_value || target.status})`,
            new_value: `${updated.field} (${updated.resolved_value || updated.status})`,
          }),
          ...state.auditLog,
        ],
      };
    }),

  toggleDismissMissing: (id) =>
    set((state) => {
      if (!state.brief) return state;
      const target = state.brief.missing_decisions.find((i) => i.id === id);
      if (!target) return state;
      const nextDismissed = !target.dismissed;
      return {
        brief: {
          ...state.brief,
          missing_decisions: state.brief.missing_decisions.map((i) =>
            i.id === id ? { ...i, dismissed: nextDismissed, human_edited: true } : i
          ),
        },
        auditLog: [
          withActor(state.auditActor, {
            id: createAuditId(),
            timestamp: nowIso(),
            actor: 'human',
            action: nextDismissed ? 'dismiss' : 'restore',
            field: `missing_decisions.${id}`,
            item_id: id,
            previous_value: target.dismissed ? 'dismissed' : 'active',
            new_value: nextDismissed ? 'dismissed' : 'active',
          }),
          ...state.auditLog,
        ],
      };
    }),

  addMissingDecision: (field, whyItMatters) =>
    set((state) => {
      if (!state.brief || !field.trim()) return state;
      const id = `m_${Date.now().toString(36).slice(-4)}`;
      const item: MissingDecision = {
        id,
        field: field.trim(),
        status: 'To be confirmed',
        ...(whyItMatters?.trim() ? { why_it_matters: whyItMatters.trim() } : {}),
        human_edited: true,
      };
      return {
        brief: {
          ...state.brief,
          missing_decisions: [...state.brief.missing_decisions, item],
        },
        auditLog: [
          withActor(state.auditActor, {
            id: createAuditId(),
            timestamp: nowIso(),
            actor: 'human',
            action: 'add',
            field: `missing_decisions.${id}`,
            item_id: id,
            previous_value: 'none',
            new_value: item.field,
          }),
          ...state.auditLog,
        ],
      };
    }),

  toggleDodChecked: (id) =>
    set((state) => {
      if (!state.brief) return state;
      const target = state.brief.definition_of_done.find((i) => i.id === id);
      if (!target) return state;
      const nextChecked = !target.checked;
      return {
        brief: {
          ...state.brief,
          definition_of_done: state.brief.definition_of_done.map((i) =>
            i.id === id ? { ...i, checked: nextChecked } : i
          ),
        },
        auditLog: [
          withActor(state.auditActor, {
            id: createAuditId(),
            timestamp: nowIso(),
            actor: 'human',
            action: 'toggle_dod',
            field: `definition_of_done.${id}`,
            item_id: id,
            previous_value: target.checked ? 'checked' : 'unchecked',
            new_value: nextChecked ? 'checked' : 'unchecked',
          }),
          ...state.auditLog,
        ],
      };
    }),

  updateDodText: (id, text) =>
    set((state) => {
      if (!state.brief) return state;
      const target = state.brief.definition_of_done.find((i) => i.id === id);
      if (!target) return state;
      return {
        brief: {
          ...state.brief,
          definition_of_done: state.brief.definition_of_done.map((i) =>
            i.id === id ? { ...i, text, human_edited: true } : i
          ),
        },
        auditLog: [
          withActor(state.auditActor, {
            id: createAuditId(),
            timestamp: nowIso(),
            actor: 'human',
            action: 'edit',
            field: `definition_of_done.${id}`,
            item_id: id,
            previous_value: target.text,
            new_value: text,
          }),
          ...state.auditLog,
        ],
      };
    }),

  toggleDismissDod: (id) =>
    set((state) => {
      if (!state.brief) return state;
      const target = state.brief.definition_of_done.find((i) => i.id === id);
      if (!target) return state;
      const nextDismissed = !target.dismissed;
      return {
        brief: {
          ...state.brief,
          definition_of_done: state.brief.definition_of_done.map((i) =>
            i.id === id ? { ...i, dismissed: nextDismissed, human_edited: true } : i
          ),
        },
        auditLog: [
          withActor(state.auditActor, {
            id: createAuditId(),
            timestamp: nowIso(),
            actor: 'human',
            action: nextDismissed ? 'dismiss' : 'restore',
            field: `definition_of_done.${id}`,
            item_id: id,
            previous_value: target.dismissed ? 'dismissed' : 'active',
            new_value: nextDismissed ? 'dismissed' : 'active',
          }),
          ...state.auditLog,
        ],
      };
    }),

  updateQuestion: (id, patch) =>
    set((state) => {
      if (!state.brief) return state;
      const target = state.brief.client_questions.find((i) => i.id === id);
      if (!target) return state;
      const updated: ClientQuestion = {
        ...target,
        ...(patch.question !== undefined ? { question: patch.question } : {}),
        ...(patch.priority !== undefined ? { priority: patch.priority } : {}),
        ...(patch.reason !== undefined ? { reason: patch.reason } : {}),
        human_edited: true,
      };
      return {
        brief: {
          ...state.brief,
          client_questions: state.brief.client_questions.map((i) => (i.id === id ? updated : i)),
        },
        auditLog: [
          withActor(state.auditActor, {
            id: createAuditId(),
            timestamp: nowIso(),
            actor: 'human',
            action: 'edit',
            field: `client_questions.${id}`,
            item_id: id,
            previous_value: `[${target.priority}] ${target.question}`,
            new_value: `[${updated.priority}] ${updated.question}`,
          }),
          ...state.auditLog,
        ],
      };
    }),

  toggleDismissQuestion: (id) =>
    set((state) => {
      if (!state.brief) return state;
      const target = state.brief.client_questions.find((i) => i.id === id);
      if (!target) return state;
      const nextDismissed = !target.dismissed;
      return {
        brief: {
          ...state.brief,
          client_questions: state.brief.client_questions.map((i) =>
            i.id === id ? { ...i, dismissed: nextDismissed, human_edited: true } : i
          ),
        },
        auditLog: [
          withActor(state.auditActor, {
            id: createAuditId(),
            timestamp: nowIso(),
            actor: 'human',
            action: nextDismissed ? 'dismiss' : 'restore',
            field: `client_questions.${id}`,
            item_id: id,
            previous_value: target.dismissed ? 'dismissed' : 'active',
            new_value: nextDismissed ? 'dismissed' : 'active',
          }),
          ...state.auditLog,
        ],
      };
    }),

  addClientQuestion: (question, priority, reason) =>
    set((state) => {
      if (!state.brief || !question.trim()) return state;
      const id = `q_${Date.now().toString(36).slice(-4)}`;
      const item: ClientQuestion = {
        id,
        question: question.trim(),
        priority,
        reason: reason.trim() || 'Added manually during human review.',
        source_refs: [],
        human_edited: true,
      };
      return {
        brief: {
          ...state.brief,
          client_questions: [...state.brief.client_questions, item],
        },
        auditLog: [
          withActor(state.auditActor, {
            id: createAuditId(),
            timestamp: nowIso(),
            actor: 'human',
            action: 'add',
            field: `client_questions.${id}`,
            item_id: id,
            previous_value: 'none',
            new_value: `[${priority}] ${item.question}`,
          }),
          ...state.auditLog,
        ],
      };
    }),

  addExclusion: (item, reason) =>
    set((state) => {
      if (!state.brief || !item.trim()) return state;
      const existing =
        state.brief.exclusions ??
        buildDefaultScopeExclusions(
          state.brief.decision_gate.project_type,
          state.brief.confirmed_items.filter((c) => !c.dismissed && c.verified).map((c) => c.detail)
        );
      const id = `ex_h_${Date.now().toString(36).slice(-4)}`;
      const next: ScopeExclusion = {
        id,
        item: item.trim(),
        reason: reason.trim() || 'Added manually as out of scope.',
        source: 'human',
      };
      return {
        brief: { ...state.brief, exclusions: [...existing, next] },
        auditLog: [
          withActor(state.auditActor, {
            id: createAuditId(),
            timestamp: nowIso(),
            actor: 'human',
            action: 'add',
            field: `exclusions.${id}`,
            item_id: id,
            previous_value: 'none',
            new_value: next.item,
          }),
          ...state.auditLog,
        ],
      };
    }),

  toggleDismissExclusion: (id) =>
    set((state) => {
      if (!state.brief) return state;
      const existing =
        state.brief.exclusions ??
        buildDefaultScopeExclusions(
          state.brief.decision_gate.project_type,
          state.brief.confirmed_items.filter((c) => !c.dismissed && c.verified).map((c) => c.detail)
        );
      const target = existing.find((e) => e.id === id);
      if (!target) return state;
      const nextDismissed = !target.dismissed;
      return {
        brief: {
          ...state.brief,
          exclusions: existing.map((e) => (e.id === id ? { ...e, dismissed: nextDismissed } : e)),
        },
        auditLog: [
          withActor(state.auditActor, {
            id: createAuditId(),
            timestamp: nowIso(),
            actor: 'human',
            action: nextDismissed ? 'dismiss' : 'restore',
            field: `exclusions.${id}`,
            item_id: id,
            previous_value: target.dismissed ? 'dismissed' : 'active',
            new_value: nextDismissed ? 'dismissed' : 'active',
          }),
          ...state.auditLog,
        ],
      };
    }),

  updateBoundaryClause: (id, clauseText) =>
    set((state) => {
      if (!state.brief || !clauseText.trim()) return state;
      const existing = state.brief.boundary_clauses ?? buildDraftBoundaryClauses(state.brief);
      const target = existing.find((c) => c.id === id);
      if (!target) return state;
      return {
        brief: {
          ...state.brief,
          boundary_clauses: existing.map((c) =>
            c.id === id ? { ...c, clause_text: clauseText.trim(), requires_confirmation: false } : c
          ),
        },
        auditLog: [
          withActor(state.auditActor, {
            id: createAuditId(),
            timestamp: nowIso(),
            actor: 'human',
            action: 'edit',
            field: `boundary_clauses.${id}`,
            item_id: id,
            previous_value: target.clause_text.slice(0, 120),
            new_value: clauseText.trim().slice(0, 120),
          }),
          ...state.auditLog,
        ],
      };
    }),

  applyApprovedReplyResolution: (proposal) =>
    set((state) => {
      if (!state.brief || !proposal.verified) return state;
      if (proposal.target_type === 'missing_decision') {
        const target = state.brief.missing_decisions.find((m) => m.id === proposal.target_id);
        if (!target) return state;
        return {
          brief: {
            ...state.brief,
            missing_decisions: state.brief.missing_decisions.map((m) =>
              m.id === proposal.target_id
                ? { ...m, resolved_value: proposal.proposed_answer, human_edited: true }
                : m
            ),
          },
          auditLog: [
            withActor(state.auditActor, {
              id: createAuditId(),
              timestamp: nowIso(),
              actor: 'human',
              action: 'edit',
              field: `missing_decisions.${proposal.target_id}`,
              item_id: proposal.target_id,
              previous_value: target.resolved_value || target.status,
              new_value: `Client reply approved: ${proposal.proposed_answer}`,
            }),
            ...state.auditLog,
          ],
        };
      }
      const target = state.brief.unclear_items.find((u) => u.id === proposal.target_id);
      if (!target) return state;
      return {
        brief: {
          ...state.brief,
          unclear_items: state.brief.unclear_items.map((u) =>
            u.id === proposal.target_id
              ? {
                  ...u,
                  reason: `Client clarification approved: ${proposal.proposed_answer}`,
                  human_edited: true,
                }
              : u
          ),
        },
        auditLog: [
          withActor(state.auditActor, {
            id: createAuditId(),
            timestamp: nowIso(),
            actor: 'human',
            action: 'edit',
            field: `unclear_items.${proposal.target_id}`,
            item_id: proposal.target_id,
            previous_value: target.reason,
            new_value: `Client clarification approved: ${proposal.proposed_answer}`,
          }),
          ...state.auditLog,
        ],
      };
    }),
}));
