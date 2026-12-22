import { randomUUID } from 'node:crypto';
import { BriefReadyError } from '@/lib/ai/types';
import {
  assembleFullPromptMarkdown,
  generateDevelopmentPromptWithLlm,
  type TechnicalPreferences,
} from '@/lib/ai/prompt-generator-service';
import type { RouterOptions } from '@/lib/ai/router';
import {
  applyDecisionStatusUpdate,
  buildInitialDecisionWorkflowState,
  markPromptVersionsOutdated,
} from '@/lib/domain/decision-builder';
import { getMongoDb, isMongoConfigured } from '@/lib/mongodb/client';
import type { BriefResponse } from '@/lib/schemas/brief';
import type {
  DecisionAuditEvent,
  DecisionWorkflowState,
  GeneratedPromptSection,
  PromptGenerationRecord,
  PromptMode,
  PromptVersion,
  RequirementApproval,
  RequirementDecision,
  SaveRequirementAction,
  UpdateDecisionInput,
  UserAddedRequirement,
} from '@/lib/schemas/decision-workflow';

export interface DecisionWorkflowRepo {
  loadState(briefId: string, workspaceId?: string | null): Promise<DecisionWorkflowState | null>;
  saveState(state: DecisionWorkflowState): Promise<void>;
  findOwnerWorkspaceId?(briefId: string): Promise<string | null>;
}

function makeId(prefix: string): string {
  return `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
}

// ---------------------------------------------------------------------------
// MongoDB Repository (uses all 7 dedicated collections)
// ---------------------------------------------------------------------------
export class MongoDecisionWorkflowRepo implements DecisionWorkflowRepo {
  public async findOwnerWorkspaceId(briefId: string): Promise<string | null> {
    const db = await getMongoDb();
    const meta = await db
      .collection<{ brief_id: string; workspace_id?: string | null }>('decision_workflow_meta')
      .findOne({ brief_id: briefId }, { projection: { _id: 0, workspace_id: 1 } });
    if (meta?.workspace_id) return meta.workspace_id;

    const dec = await db
      .collection<{ brief_id: string; workspace_id?: string | null }>('requirement_decisions')
      .findOne({ brief_id: briefId }, { projection: { _id: 0, workspace_id: 1 } });
    if (dec?.workspace_id) return dec.workspace_id;

    const brief = await db
      .collection<{ brief_id: string; workspace_id?: string | null }>('briefs')
      .findOne({ brief_id: briefId }, { projection: { _id: 0, workspace_id: 1 } });
    return brief?.workspace_id ?? null;
  }

  public async loadState(
    briefId: string,
    workspaceId?: string | null
  ): Promise<DecisionWorkflowState | null> {
    const db = await getMongoDb();
    const filter = workspaceId ? { brief_id: briefId, workspace_id: workspaceId } : { brief_id: briefId };

    const [decisions, approvals, userAdded, generations, versions, validations, auditEvents] =
      await Promise.all([
        db.collection<RequirementDecision>('requirement_decisions').find(filter, { projection: { _id: 0 } }).toArray(),
        db.collection<RequirementApproval>('requirement_approvals').find(filter, { projection: { _id: 0 } }).toArray(),
        db.collection<UserAddedRequirement>('user_added_requirements').find(filter, { projection: { _id: 0 } }).sort({ created_at: 1 }).toArray(),
        db.collection<PromptGenerationRecord>('prompt_generations').find(filter, { projection: { _id: 0 } }).sort({ created_at: -1 }).toArray(),
        db.collection<Omit<PromptVersion, 'validation_result'> & { validation_result?: PromptVersion['validation_result'] }>('prompt_versions').find(filter, { projection: { _id: 0 } }).sort({ version_number: -1 }).toArray(),
        db.collection<PromptVersion['validation_result']>('prompt_validation_results').find(filter, { projection: { _id: 0 } }).toArray(),
        db.collection<DecisionAuditEvent>('decision_audit_events').find(filter, { projection: { _id: 0 } }).sort({ timestamp: -1 }).limit(200).toArray(),
      ]);

    if (
      decisions.length === 0 &&
      approvals.length === 0 &&
      userAdded.length === 0 &&
      versions.length === 0 &&
      auditEvents.length === 0
    ) {
      return null;
    }

    const validationMap = new Map(validations.map((v) => [v.prompt_version_id, v]));
    const hydratedVersions: PromptVersion[] = versions
      .map((v) => {
        const val = validationMap.get(v.id) ?? v.validation_result;
        if (!val) return null;
        return { ...v, validation_result: val } as PromptVersion;
      })
      .filter((v): v is PromptVersion => v !== null);

    const metaDoc = await db
      .collection<{
        brief_id: string;
        workspace_id?: string | null;
        project_name?: string;
        source_sha256?: string;
        input_revision?: number;
        decision_revision?: number;
        requirements_approved_at?: string | null;
        updated_at?: string;
      }>('decision_workflow_meta')
      .findOne(filter, { projection: { _id: 0 } });

    const sourceSha =
      metaDoc?.source_sha256 ??
      decisions[0]?.source_sha256 ??
      hydratedVersions[0]?.source_sha256 ??
      auditEvents[0]?.source_sha256 ??
      '0'.repeat(64);

    return {
      brief_id: briefId,
      workspace_id: workspaceId ?? metaDoc?.workspace_id ?? decisions[0]?.workspace_id ?? null,
      project_name: metaDoc?.project_name ?? 'BriefReady Project',
      source_sha256: sourceSha,
      input_revision: metaDoc?.input_revision ?? 1,
      decision_revision:
        metaDoc?.decision_revision ??
        Math.max(1, ...hydratedVersions.map((v) => v.decision_revision), decisions.reduce((m, d) => m + d.history.length, 1)),
      decisions,
      approvals,
      user_added_requirements: userAdded,
      audit_events: auditEvents,
      prompt_generations: generations,
      prompt_versions: hydratedVersions,
      requirements_approved_at: metaDoc?.requirements_approved_at ?? null,
      updated_at: metaDoc?.updated_at ?? new Date().toISOString(),
    };
  }

  public async saveState(state: DecisionWorkflowState): Promise<void> {
    const db = await getMongoDb();

    const runWrites = async () => {
      await db.collection('decision_workflow_meta').replaceOne(
        { brief_id: state.brief_id },
        {
          brief_id: state.brief_id,
          workspace_id: state.workspace_id ?? null,
          project_name: state.project_name,
          source_sha256: state.source_sha256,
          input_revision: state.input_revision,
          decision_revision: state.decision_revision,
          requirements_approved_at: state.requirements_approved_at ?? null,
          updated_at: state.updated_at,
        },
        { upsert: true }
      );

      if (state.decisions.length > 0) {
        await db.collection('requirement_decisions').bulkWrite(
          state.decisions.map((d) => ({
            replaceOne: { filter: { id: d.id }, replacement: d, upsert: true },
          }))
        );
      }

      if (state.approvals.length > 0) {
        await db.collection('requirement_approvals').bulkWrite(
          state.approvals.map((a) => ({
            replaceOne: {
              filter: { brief_id: state.brief_id, requirement_id: a.requirement_id },
              replacement: a,
              upsert: true,
            },
          }))
        );
      }

      await db.collection('user_added_requirements').deleteMany({
        brief_id: state.brief_id,
        ...(state.user_added_requirements.length > 0
          ? { id: { $nin: state.user_added_requirements.map((u) => u.id) } }
          : {}),
      });
      if (state.user_added_requirements.length > 0) {
        await db.collection('user_added_requirements').bulkWrite(
          state.user_added_requirements.map((u) => ({
            replaceOne: { filter: { id: u.id }, replacement: u, upsert: true },
          }))
        );
      }

      if (state.prompt_generations.length > 0) {
        await db.collection('prompt_generations').bulkWrite(
          state.prompt_generations.map((g) => ({
            replaceOne: { filter: { id: g.id }, replacement: g, upsert: true },
          }))
        );
      }

      if (state.prompt_versions.length > 0) {
        await db.collection('prompt_versions').bulkWrite(
          state.prompt_versions.map((v) => ({
            replaceOne: { filter: { id: v.id }, replacement: v, upsert: true },
          }))
        );
        await db.collection('prompt_validation_results').bulkWrite(
          state.prompt_versions.map((v) => ({
            replaceOne: {
              filter: { prompt_version_id: v.id },
              replacement: v.validation_result,
              upsert: true,
            },
          }))
        );
      }

      if (state.audit_events.length > 0) {
        await db.collection('decision_audit_events').bulkWrite(
          state.audit_events.slice(0, 200).map((e) => ({
            replaceOne: { filter: { id: e.id }, replacement: e, upsert: true },
          }))
        );
      }
    };

    await runWrites();
  }
}

// ---------------------------------------------------------------------------
// In-memory repository (used for local dev / unconfigured Mongo fallback & tests)
// ---------------------------------------------------------------------------
const globalForMemoryRepo = globalThis as unknown as {
  __briefreadyDecisionWorkflowMemory?: Map<string, DecisionWorkflowState>;
};

export class InMemoryDecisionWorkflowRepo implements DecisionWorkflowRepo {
  private readonly store: Map<string, DecisionWorkflowState>;

  constructor(isolated = false) {
    if (isolated) {
      this.store = new Map();
    } else {
      if (!globalForMemoryRepo.__briefreadyDecisionWorkflowMemory) {
        globalForMemoryRepo.__briefreadyDecisionWorkflowMemory = new Map();
      }
      this.store = globalForMemoryRepo.__briefreadyDecisionWorkflowMemory;
    }
  }

  public async findOwnerWorkspaceId(briefId: string): Promise<string | null> {
    return this.store.get(briefId)?.workspace_id ?? null;
  }

  public async loadState(briefId: string): Promise<DecisionWorkflowState | null> {
    const found = this.store.get(briefId);
    return found ? structuredClone(found) : null;
  }

  public async saveState(state: DecisionWorkflowState): Promise<void> {
    this.store.set(state.brief_id, structuredClone(state));
  }
}

export interface WorkflowActor {
  id?: string | null;
  name?: string | null;
}

// Per-brief generation lock to prevent duplicate concurrent prompt generations
const activeGenerations = new Set<string>();

export class DecisionWorkflowService {
  constructor(private readonly repo: DecisionWorkflowRepo) {}

  public async findOwnerWorkspaceId(briefId: string): Promise<string | null> {
    if (this.repo.findOwnerWorkspaceId) {
      return this.repo.findOwnerWorkspaceId(briefId);
    }
    const existing = await this.repo.loadState(briefId, null);
    return existing?.workspace_id ?? null;
  }

  public async getOrInitializeState(input: {
    briefId: string;
    workspaceId?: string | null;
    brief?: BriefResponse;
    projectName?: string;
  }): Promise<DecisionWorkflowState> {
    const existing = await this.repo.loadState(input.briefId, input.workspaceId);
    if (existing) return existing;

    if (!input.brief) {
      throw new BriefReadyError({
        code: 'NOT_FOUND',
        message: 'Decision workflow not initialized yet for this brief.',
        status: 404,
        retryable: false,
      });
    }

    const initialized = await buildInitialDecisionWorkflowState({
      briefId: input.briefId,
      workspaceId: input.workspaceId,
      brief: input.brief,
      projectName: input.projectName,
    });
    await this.repo.saveState(initialized);
    return initialized;
  }

  public async saveDecisions(input: {
    briefId: string;
    workspaceId?: string | null;
    brief?: BriefResponse;
    projectName?: string;
    updates: UpdateDecisionInput[];
    actor: WorkflowActor;
  }): Promise<DecisionWorkflowState> {
    let state = await this.getOrInitializeState({
      briefId: input.briefId,
      workspaceId: input.workspaceId,
      brief: input.brief,
      projectName: input.projectName,
    });

    for (const upd of input.updates) {
      state = applyDecisionStatusUpdate(state, upd, input.actor);
    }

    await this.repo.saveState(state);
    return state;
  }

  public async applyRequirementOperations(input: {
    briefId: string;
    workspaceId?: string | null;
    brief?: BriefResponse;
    projectName?: string;
    operations: SaveRequirementAction[];
    actor: WorkflowActor;
  }): Promise<DecisionWorkflowState> {
    const state = await this.getOrInitializeState({
      briefId: input.briefId,
      workspaceId: input.workspaceId,
      brief: input.brief,
      projectName: input.projectName,
    });

    const now = new Date().toISOString();
    let changed = false;
    let audit = [...state.audit_events];
    let approvals = [...state.approvals];
    let userAdded = [...state.user_added_requirements];
    let requirementsApprovedAt = state.requirements_approved_at ?? null;

    for (const op of input.operations) {
      if (op.action === 'update_approval') {
        approvals = approvals.map((a) => {
          if (a.requirement_id !== op.requirement_id) return a;
          changed = true;
          const descChanged =
            op.description !== undefined && op.description.trim() !== a.description.trim();
          const updated: RequirementApproval = {
            ...a,
            ...(op.category ? { category: op.category } : {}),
            ...(op.priority ? { priority: op.priority } : {}),
            ...(op.status ? { status: op.status } : {}),
            ...(op.description !== undefined ? { description: op.description.trim() } : {}),
            ...(op.acceptance_criteria !== undefined
              ? { acceptance_criteria: op.acceptance_criteria }
              : {}),
            // Rule: editing an extracted statement MUST drop verbatim evidence_verified flag.
            human_edited: a.human_edited || descChanged,
            evidence_verified:
              a.origin === 'extracted' && !descChanged && !a.human_edited ? a.evidence_verified : false,
            updated_at: now,
            updated_by: input.actor.name ?? input.actor.id ?? null,
          };
          audit = [
            {
              id: makeId('daud'),
              brief_id: state.brief_id,
              workspace_id: state.workspace_id ?? null,
              actor_type: 'human',
              actor_id: input.actor.id ?? null,
              actor_name: input.actor.name ?? null,
              event_type: op.status === 'approved' ? 'requirement_approved' : 'requirement_updated',
              target_type: 'requirement',
              target_id: a.requirement_id,
              previous_value: `${a.status}: ${a.description.slice(0, 120)}`,
              next_value: `${updated.status}: ${updated.description.slice(0, 120)}`,
              source_sha256: state.source_sha256,
              timestamp: now,
            },
            ...audit,
          ];
          return updated;
        });
      } else if (op.action === 'approve_all_ready') {
        const allowSet = op.requirement_ids ? new Set(op.requirement_ids) : null;
        const blockingDecisionIds = new Set(
          state.decisions
            .filter((d) => d.status === 'pending' || d.status === 'needs_clarification')
            .map((d) => d.id)
        );
        let count = 0;
        approvals = approvals.map((a) => {
          if (allowSet && !allowSet.has(a.requirement_id)) return a;
          if (a.status === 'rejected' || a.status === 'deferred') return a;
          if (a.status === 'approved') return a;
          // Do not bulk-approve items whose linked decision/clarification is still unresolved
          if (a.related_decision_ids.some((id) => blockingDecisionIds.has(id))) return a;
          count += 1;
          changed = true;
          return {
            ...a,
            status: 'approved',
            updated_at: now,
            updated_by: input.actor.name ?? input.actor.id ?? null,
          };
        });
        if (count > 0) {
          requirementsApprovedAt = now;
          audit = [
            {
              id: makeId('daud'),
              brief_id: state.brief_id,
              workspace_id: state.workspace_id ?? null,
              actor_type: 'human',
              actor_id: input.actor.id ?? null,
              actor_name: input.actor.name ?? null,
              event_type: 'requirements_bulk_approved',
              target_type: 'requirement',
              target_id: state.brief_id,
              previous_value: null,
              next_value: `Approved ${count} requirement(s)`,
              source_sha256: state.source_sha256,
              timestamp: now,
            },
            ...audit,
          ];
        }
      } else if (op.action === 'add_custom') {
        changed = true;
        const reqId = `user_req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
        const custom: UserAddedRequirement = {
          id: reqId,
          brief_id: state.brief_id,
          workspace_id: state.workspace_id ?? null,
          category: op.category,
          description: op.description.trim(),
          priority: op.priority,
          acceptance_criteria: op.acceptance_criteria,
          origin: 'user_added',
          created_by: input.actor.name ?? input.actor.id ?? null,
          created_at: now,
          updated_at: now,
        };
        userAdded = [...userAdded, custom];
        approvals = [
          ...approvals,
          {
            id: `app_${reqId}`,
            brief_id: state.brief_id,
            workspace_id: state.workspace_id ?? null,
            requirement_id: reqId,
            origin: 'user_added',
            category: op.category,
            description: custom.description,
            original_description: null,
            source_quote: null,
            evidence_verified: false,
            human_edited: true,
            priority: op.priority,
            status: 'approved',
            related_decision_ids: [],
            acceptance_criteria: op.acceptance_criteria,
            updated_at: now,
            updated_by: input.actor.name ?? input.actor.id ?? null,
          },
        ];
        audit = [
          {
            id: makeId('daud'),
            brief_id: state.brief_id,
            workspace_id: state.workspace_id ?? null,
            actor_type: 'human',
            actor_id: input.actor.id ?? null,
            actor_name: input.actor.name ?? null,
            event_type: 'user_requirement_added',
            target_type: 'user_requirement',
            target_id: reqId,
            previous_value: null,
            next_value: custom.description.slice(0, 200),
            source_sha256: state.source_sha256,
            timestamp: now,
          },
          ...audit,
        ];
      } else if (op.action === 'update_custom') {
        userAdded = userAdded.map((u) => {
          if (u.id !== op.requirement_id) return u;
          changed = true;
          return {
            ...u,
            ...(op.category ? { category: op.category } : {}),
            ...(op.priority ? { priority: op.priority } : {}),
            ...(op.description !== undefined ? { description: op.description.trim() } : {}),
            ...(op.acceptance_criteria !== undefined
              ? { acceptance_criteria: op.acceptance_criteria }
              : {}),
            updated_at: now,
          };
        });
        approvals = approvals.map((a) =>
          a.requirement_id === op.requirement_id
            ? {
                ...a,
                ...(op.category ? { category: op.category } : {}),
                ...(op.priority ? { priority: op.priority } : {}),
                ...(op.description !== undefined ? { description: op.description.trim() } : {}),
                ...(op.acceptance_criteria !== undefined
                  ? { acceptance_criteria: op.acceptance_criteria }
                  : {}),
                updated_at: now,
              }
            : a
        );
      } else if (op.action === 'remove_custom') {
        const before = userAdded.length;
        userAdded = userAdded.filter((u) => u.id !== op.requirement_id);
        if (userAdded.length !== before) {
          changed = true;
          approvals = approvals.filter((a) => a.requirement_id !== op.requirement_id);
          audit = [
            {
              id: makeId('daud'),
              brief_id: state.brief_id,
              workspace_id: state.workspace_id ?? null,
              actor_type: 'human',
              actor_id: input.actor.id ?? null,
              actor_name: input.actor.name ?? null,
              event_type: 'user_requirement_removed',
              target_type: 'user_requirement',
              target_id: op.requirement_id,
              previous_value: 'present',
              next_value: 'removed',
              source_sha256: state.source_sha256,
              timestamp: now,
            },
            ...audit,
          ];
        }
      }
    }

    if (!changed) return state;

    const bumped: DecisionWorkflowState = {
      ...state,
      approvals,
      user_added_requirements: userAdded,
      audit_events: audit,
      requirements_approved_at: requirementsApprovedAt,
      decision_revision: state.decision_revision + 1,
      updated_at: now,
    };
    const invalidated = markPromptVersionsOutdated(
      bumped,
      `Requirements updated at ${now} (decision revision ${bumped.decision_revision}).`
    );
    await this.repo.saveState(invalidated);
    return invalidated;
  }

  public async generatePromptVersion(input: {
    briefId: string;
    workspaceId?: string | null;
    brief: BriefResponse;
    workflowStateOverride?: DecisionWorkflowState;
    projectName?: string;
    mode: PromptMode;
    additionalInstructions?: string;
    technicalPreferences?: TechnicalPreferences;
    targetSectionId?: string;
    baseVersionId?: string;
    routerOptions?: RouterOptions;
    persist?: boolean;
    actor: WorkflowActor;
  }): Promise<{ state: DecisionWorkflowState; version: PromptVersion; regeneratedOnce: boolean }> {
    const lockKey = `${input.workspaceId ?? 'global'}::${input.briefId}`;
    if (activeGenerations.has(lockKey)) {
      throw new BriefReadyError({
        code: 'CONFLICT',
        message: 'A prompt generation request is already running for this brief. Please wait.',
        status: 409,
        retryable: true,
      });
    }

    activeGenerations.add(lockKey);
    try {
      const state =
        input.workflowStateOverride ??
        (await this.getOrInitializeState({
          briefId: input.briefId,
          workspaceId: input.workspaceId,
          brief: input.brief,
          projectName: input.projectName,
        }));

      const nextVersionNumber =
        state.prompt_versions.reduce((max, v) => Math.max(max, v.version_number), 0) + 1;
      const generationId = makeId('pgen');
      const promptVersionId = makeId('pver');
      const baseVersion = input.baseVersionId
        ? state.prompt_versions.find((v) => v.id === input.baseVersionId)
        : state.prompt_versions[0];

      let genResult;
      try {
        genResult = await generateDevelopmentPromptWithLlm({
          brief: input.brief,
          workflowState: state,
          mode: input.mode,
          additionalInstructions: input.additionalInstructions,
          technicalPreferences: input.technicalPreferences,
          versionNumber: nextVersionNumber,
          generationId,
          promptVersionId,
          routerOptions: input.routerOptions,
          targetSectionId: input.targetSectionId,
          baseVersion,
        });
      } catch (err) {
        const failedRecord: PromptGenerationRecord = {
          id: generationId,
          brief_id: state.brief_id,
          workspace_id: state.workspace_id ?? null,
          mode: input.mode,
          provider: input.routerOptions?.preferredProvider ?? 'configured',
          model: 'unknown',
          input_revision: state.input_revision,
          decision_revision: state.decision_revision,
          status: 'failed',
          error_message: err instanceof Error ? err.message.slice(0, 500) : 'Generation failed.',
          created_by: input.actor.name ?? input.actor.id ?? null,
          created_at: new Date().toISOString(),
        };
        if (input.persist !== false) {
          await this.repo.saveState({
            ...state,
            prompt_generations: [failedRecord, ...state.prompt_generations],
            updated_at: failedRecord.created_at,
          });
        }
        throw err;
      }

      const successRecord: PromptGenerationRecord = {
        id: generationId,
        brief_id: state.brief_id,
        workspace_id: state.workspace_id ?? null,
        mode: input.mode,
        provider: genResult.version.provider,
        model: genResult.version.model,
        input_revision: state.input_revision,
        decision_revision: state.decision_revision,
        status: 'completed',
        error_message: null,
        created_by: input.actor.name ?? input.actor.id ?? null,
        created_at: genResult.version.generation_timestamp,
      };

      const nextState: DecisionWorkflowState = {
        ...state,
        prompt_generations: [successRecord, ...state.prompt_generations],
        // NEVER overwrite older versions — prepend newest!
        prompt_versions: [genResult.version, ...state.prompt_versions],
        audit_events: [
          {
            id: makeId('daud'),
            brief_id: state.brief_id,
            workspace_id: state.workspace_id ?? null,
            actor_type: input.actor.id ? 'human' : 'system',
            actor_id: input.actor.id ?? null,
            actor_name: input.actor.name ?? null,
            event_type: input.targetSectionId ? 'prompt_section_regenerated' : 'prompt_generated',
            target_type: 'prompt_version',
            target_id: genResult.version.id,
            previous_value: baseVersion ? `v${baseVersion.version_number}` : null,
            next_value: `v${genResult.version.version_number} (${genResult.version.validation_result.status}) via ${genResult.version.provider}/${genResult.version.model}`,
            source_sha256: state.source_sha256,
            timestamp: genResult.version.generation_timestamp,
          },
          ...state.audit_events,
        ],
        updated_at: genResult.version.generation_timestamp,
      };

      if (input.persist !== false) {
        await this.repo.saveState(nextState);
      }
      return { state: nextState, version: genResult.version, regeneratedOnce: genResult.regeneratedOnce };
    } finally {
      activeGenerations.delete(lockKey);
    }
  }

  public async editPromptVersion(input: {
    briefId: string;
    workspaceId?: string | null;
    versionId: string;
    sections: GeneratedPromptSection[];
    actor: WorkflowActor;
  }): Promise<DecisionWorkflowState> {
    const state = await this.repo.loadState(input.briefId, input.workspaceId);
    if (!state) {
      throw new BriefReadyError({
        code: 'NOT_FOUND',
        message: 'Decision workflow state not found.',
        status: 404,
        retryable: false,
      });
    }

    const now = new Date().toISOString();
    let matched = false;
    const versions = state.prompt_versions.map((v) => {
      if (v.id !== input.versionId) return v;
      matched = true;
      const fullMarkdown = assembleFullPromptMarkdown(
        state,
        v.mode,
        input.sections,
        v.provider,
        v.model,
        v.version_number
      );
      return {
        ...v,
        sections: input.sections,
        full_markdown: fullMarkdown,
        edited_by_human: true,
        updated_at: now,
      };
    });

    if (!matched) {
      throw new BriefReadyError({
        code: 'NOT_FOUND',
        message: `Prompt version "${input.versionId}" not found.`,
        status: 404,
        retryable: false,
      });
    }

    const nextState: DecisionWorkflowState = {
      ...state,
      prompt_versions: versions,
      audit_events: [
        {
          id: makeId('daud'),
          brief_id: state.brief_id,
          workspace_id: state.workspace_id ?? null,
          actor_type: 'human',
          actor_id: input.actor.id ?? null,
          actor_name: input.actor.name ?? null,
          event_type: 'prompt_edited',
          target_type: 'prompt_version',
          target_id: input.versionId,
          previous_value: null,
          next_value: 'Human edited prompt content',
          source_sha256: state.source_sha256,
          timestamp: now,
        },
        ...state.audit_events,
      ],
      updated_at: now,
    };

    await this.repo.saveState(nextState);
    return nextState;
  }
}

export function getDecisionWorkflowService(): DecisionWorkflowService {
  const repo: DecisionWorkflowRepo = isMongoConfigured()
    ? new MongoDecisionWorkflowRepo()
    : new InMemoryDecisionWorkflowRepo(false);
  return new DecisionWorkflowService(repo);
}
