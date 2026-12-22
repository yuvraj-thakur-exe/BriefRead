import { create } from 'zustand';
import { apiUrl } from '@/lib/api-client';
import type { BriefResponse, ItemCategory, QuestionPriority } from '@/lib/schemas/brief';
import type {
  DecisionWorkflowState,
  GeneratedPromptSection,
  PromptMode,
  PromptVersion,
  RequirementApprovalStatus,
  SaveRequirementAction,
  UpdateDecisionInput,
} from '@/lib/schemas/decision-workflow';
import { useAuthStore } from '@/store/auth-store';
import { useBriefStore } from '@/store/brief-store';

export type SaveSyncStatus = 'idle' | 'saving' | 'saved' | 'error';

export interface TechnicalPrefsInput {
  frontend?: string;
  backend?: string;
  database?: string;
  auth?: string;
  hosting?: string;
}

interface DecisionWorkflowStoreState {
  statesByBriefId: Record<string, DecisionWorkflowState>;
  briefCacheById: Record<string, BriefResponse>;
  loading: boolean;
  saveStatus: SaveSyncStatus;
  saveError: string | null;
  isGenerating: boolean;
  generationStage: string | null;
  generationError: string | null;

  loadWorkflow: (briefId: string, workspaceId?: string | null) => Promise<DecisionWorkflowState | null>;
  saveDecisions: (
    briefId: string,
    updates: UpdateDecisionInput[],
    options?: { workspaceId?: string | null; brief?: BriefResponse; projectName?: string }
  ) => Promise<DecisionWorkflowState | null>;
  runRequirementOps: (
    briefId: string,
    operations: SaveRequirementAction[],
    options?: { workspaceId?: string | null; brief?: BriefResponse; projectName?: string }
  ) => Promise<DecisionWorkflowState | null>;
  addCustomRequirement: (
    briefId: string,
    payload: {
      category: ItemCategory;
      description: string;
      priority: QuestionPriority;
      acceptance_criteria: string[];
    },
    workspaceId?: string | null
  ) => Promise<DecisionWorkflowState | null>;
  approveAllReady: (briefId: string, workspaceId?: string | null) => Promise<DecisionWorkflowState | null>;
  updateRequirementApproval: (
    briefId: string,
    payload: {
      requirement_id: string;
      status?: RequirementApprovalStatus;
      description?: string;
      acceptance_criteria?: string[];
      priority?: QuestionPriority;
    },
    workspaceId?: string | null
  ) => Promise<DecisionWorkflowState | null>;
  generatePrompt: (input: {
    briefId: string;
    brief: BriefResponse;
    mode: PromptMode;
    additionalInstructions: string;
    technicalPreferences?: TechnicalPrefsInput;
    preferredProvider?: 'gemini' | 'openrouter' | 'groq';
    allowCloudFallback?: boolean;
    targetSectionId?: string;
    baseVersionId?: string;
    workspaceId?: string | null;
  }) => Promise<PromptVersion | null>;
  savePromptEdits: (
    briefId: string,
    versionId: string,
    sections: GeneratedPromptSection[],
    workspaceId?: string | null
  ) => Promise<PromptVersion | null>;
  clearErrors: () => void;
}

function getAuthHeaders(): Record<string, string> {
  const token = useAuthStore.getState().accessToken;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function readSessionBrief(briefId: string): BriefResponse | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const raw = window.sessionStorage.getItem(`briefready:brief:${briefId}`);
    if (!raw) return undefined;
    return JSON.parse(raw) as BriefResponse;
  } catch {
    return undefined;
  }
}

function writeSessionBrief(briefId: string, brief: BriefResponse): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(`briefready:brief:${briefId}`, JSON.stringify(brief));
  } catch {
    // Ignore storage quota errors
  }
}

function resolveBriefContext(briefId: string, explicitBrief?: BriefResponse): BriefResponse | undefined {
  if (explicitBrief) {
    writeSessionBrief(briefId, explicitBrief);
    return explicitBrief;
  }
  const cached = useDecisionWorkflowStore.getState().briefCacheById[briefId];
  if (cached) return cached;
  const sessionBrief = readSessionBrief(briefId);
  if (sessionBrief) return sessionBrief;
  const storeBrief = useBriefStore.getState().brief;
  if (storeBrief && (storeBrief.request_id === briefId || briefId === 'draft')) {
    writeSessionBrief(briefId, storeBrief);
    return storeBrief;
  }
  return storeBrief ?? undefined;
}

export const useDecisionWorkflowStore = create<DecisionWorkflowStoreState>((set, get) => ({
  statesByBriefId: {},
  briefCacheById: {},
  loading: false,
  saveStatus: 'idle',
  saveError: null,
  isGenerating: false,
  generationStage: null,
  generationError: null,

  clearErrors: () => set({ saveError: null, generationError: null }),

  loadWorkflow: async (briefId, workspaceId) => {
    set({ loading: true, saveError: null });
    try {
      const localBrief = resolveBriefContext(briefId);

      // If we already hold the brief context locally, use idempotent PUT (updates: [])
      // which loads existing state if present or initializes it cleanly with zero spurious 404 console errors.
      if (localBrief) {
        const initRes = await fetch(apiUrl(`/api/briefs/${encodeURIComponent(briefId)}/decisions`), {
          method: 'PUT',
          headers: getAuthHeaders(),
          body: JSON.stringify({
            workspace_id: workspaceId ?? null,
            brief: localBrief,
            updates: [],
          }),
        });
        if (initRes.ok) {
          const initJson = (await initRes.json()) as { state: DecisionWorkflowState };
          set((s) => ({
            loading: false,
            statesByBriefId: { ...s.statesByBriefId, [briefId]: initJson.state },
            briefCacheById: { ...s.briefCacheById, [briefId]: localBrief },
          }));
          return initJson.state;
        }
      }

      const wsParam = workspaceId ? `?workspace_id=${encodeURIComponent(workspaceId)}` : '';
      const res = await fetch(apiUrl(`/api/briefs/${encodeURIComponent(briefId)}/decisions${wsParam}`), {
        headers: getAuthHeaders(),
      });

      if (res.ok) {
        const json = (await res.json()) as { state: DecisionWorkflowState };
        set((s) => ({
          loading: false,
          statesByBriefId: { ...s.statesByBriefId, [briefId]: json.state },
        }));
        return json.state;
      }

      if (localBrief) {
        set({ loading: false });
        return get().statesByBriefId[briefId] ?? null;
      }

      const errJson = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      set({
        loading: false,
        saveError: errJson.error?.message ?? 'Could not load Decision Gate state for this brief.',
      });
      return null;
    } catch {
      set({ loading: false, saveError: 'Network error loading Decision Gate state.' });
      return null;
    }
  },

  saveDecisions: async (briefId, updates, options) => {
    set({ saveStatus: 'saving', saveError: null });
    try {
      const brief = resolveBriefContext(briefId, options?.brief);
      const res = await fetch(apiUrl(`/api/briefs/${encodeURIComponent(briefId)}/decisions`), {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          workspace_id: options?.workspaceId ?? null,
          project_name: options?.projectName,
          brief,
          updates,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        state?: DecisionWorkflowState;
        error?: { message?: string };
      };
      if (!res.ok || !json.state) {
        set({
          saveStatus: 'error',
          saveError: json.error?.message ?? 'Failed to save decision changes.',
        });
        return null;
      }
      set((s) => ({
        saveStatus: 'saved',
        statesByBriefId: { ...s.statesByBriefId, [briefId]: json.state! },
        ...(brief ? { briefCacheById: { ...s.briefCacheById, [briefId]: brief } } : {}),
      }));
      return json.state;
    } catch {
      set({ saveStatus: 'error', saveError: 'Network error saving decision changes.' });
      return null;
    }
  },

  runRequirementOps: async (briefId, operations, options) => {
    set({ saveStatus: 'saving', saveError: null });
    try {
      const brief = resolveBriefContext(briefId, options?.brief);
      const res = await fetch(apiUrl(`/api/briefs/${encodeURIComponent(briefId)}/requirements`), {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          workspace_id: options?.workspaceId ?? null,
          project_name: options?.projectName,
          brief,
          operations,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        state?: DecisionWorkflowState;
        error?: { message?: string };
      };
      if (!res.ok || !json.state) {
        set({
          saveStatus: 'error',
          saveError: json.error?.message ?? 'Failed to update requirements.',
        });
        return null;
      }
      set((s) => ({
        saveStatus: 'saved',
        statesByBriefId: { ...s.statesByBriefId, [briefId]: json.state! },
        ...(brief ? { briefCacheById: { ...s.briefCacheById, [briefId]: brief } } : {}),
      }));
      return json.state;
    } catch {
      set({ saveStatus: 'error', saveError: 'Network error updating requirements.' });
      return null;
    }
  },

  addCustomRequirement: async (briefId, payload, workspaceId) =>
    get().runRequirementOps(
      briefId,
      [{ action: 'add_custom', ...payload }],
      { workspaceId }
    ),

  approveAllReady: async (briefId, workspaceId) =>
    get().runRequirementOps(briefId, [{ action: 'approve_all_ready' }], { workspaceId }),

  updateRequirementApproval: async (briefId, payload, workspaceId) =>
    get().runRequirementOps(
      briefId,
      [{ action: 'update_approval', ...payload }],
      { workspaceId }
    ),

  generatePrompt: async (input) => {
    set({
      isGenerating: true,
      generationError: null,
      generationStage: input.targetSectionId
        ? `Regenerating section "${input.targetSectionId}"...`
        : 'Assembling approved decisions and context...',
    });

    const stageTimer = setTimeout(() => {
      if (get().isGenerating && !input.targetSectionId) {
        set({ generationStage: 'Invoking LLM to compile 30 structured sections...' });
      }
    }, 1200);

    const validateTimer = setTimeout(() => {
      if (get().isGenerating && !input.targetSectionId) {
        set({ generationStage: 'Running 10-check quality & traceability validation...' });
      }
    }, 6000);

    try {
      const currentState = get().statesByBriefId[input.briefId];
      const res = await fetch(
        apiUrl(`/api/briefs/${encodeURIComponent(input.briefId)}/prompts/generate`),
        {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify({
            workspace_id: input.workspaceId ?? null,
            brief: input.brief,
            workflow_state: currentState,
            mode: input.mode,
            additional_instructions: input.additionalInstructions,
            technical_preferences: input.technicalPreferences ?? {},
            preferred_provider: input.preferredProvider,
            allow_cloud_fallback: input.allowCloudFallback,
            target_section_id: input.targetSectionId,
            base_version_id: input.baseVersionId,
            persist: true,
          }),
        }
      );

      const json = (await res.json().catch(() => ({}))) as {
        version?: PromptVersion;
        state?: DecisionWorkflowState;
        error?: { message?: string };
      };

      if (!res.ok || !json.version || !json.state) {
        set({
          isGenerating: false,
          generationStage: null,
          generationError: json.error?.message ?? 'Prompt generation failed. Please retry.',
        });
        return null;
      }

      set((s) => ({
        isGenerating: false,
        generationStage: null,
        statesByBriefId: { ...s.statesByBriefId, [input.briefId]: json.state! },
        briefCacheById: { ...s.briefCacheById, [input.briefId]: input.brief },
      }));
      writeSessionBrief(input.briefId, input.brief);
      return json.version;
    } catch {
      set({
        isGenerating: false,
        generationStage: null,
        generationError: 'Network error calling prompt generation API. Please retry.',
      });
      return null;
    } finally {
      clearTimeout(stageTimer);
      clearTimeout(validateTimer);
    }
  },

  savePromptEdits: async (briefId, versionId, sections, workspaceId) => {
    set({ saveStatus: 'saving', saveError: null });
    try {
      const res = await fetch(apiUrl(`/api/briefs/${encodeURIComponent(briefId)}/prompts`), {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          workspace_id: workspaceId ?? null,
          version_id: versionId,
          sections,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        versions?: PromptVersion[];
        state?: DecisionWorkflowState;
        error?: { message?: string };
      };
      if (!res.ok || !json.state) {
        set({
          saveStatus: 'error',
          saveError: json.error?.message ?? 'Failed to save prompt edits.',
        });
        return null;
      }
      set((s) => ({
        saveStatus: 'saved',
        statesByBriefId: { ...s.statesByBriefId, [briefId]: json.state! },
      }));
      return json.state.prompt_versions.find((v) => v.id === versionId) ?? null;
    } catch {
      set({ saveStatus: 'error', saveError: 'Network error saving prompt edits.' });
      return null;
    }
  },
}));
