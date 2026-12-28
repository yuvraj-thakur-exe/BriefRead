import { create } from 'zustand';
import { apiUrl } from '@/lib/api-client';
import {
  getBrowserAccessToken,
  getBrowserSupabaseClient,
  isSupabaseBrowserConfigured,
} from '@/lib/supabase/browser';
import {
  completeGoogleRedirectIfPending,
  formatFirebaseAuthError,
  getFirebaseBrowserIdToken,
  isFirebaseBrowserConfigured,
  signInWithGoogleBrowser,
  signOutFirebaseBrowser,
  subscribeFirebaseAuthChanges,
} from '@/lib/firebase-client';
import {
  clearExplicitLocalFallbackStorage,
  readLocalFallbackPayload,
  saveExplicitLocalFallbackBrief,
  type FallbackBriefRecord,
} from '@/lib/local-fallback-storage';
import type { ChangeOrderResponse } from '@/lib/ai/change-order-service';
import type { BriefResponse } from '@/lib/schemas/brief';
import type {
  AttributedAuditEvent,
  BaselineSnapshotDocument,
  BlockingWorkspace,
  BriefPersistStatus,
  ChangeOrderDocument,
  DecisionGateEventDocument,
  InviteRole,
  StoredBriefDocument,
  StoredBriefSummary,
  UserProfile,
  WorkspaceInvite,
  WorkspaceMember,
  WorkspaceRole,
  WorkspaceSummary,
} from '@/lib/schemas/persistence';
import { useBriefStore } from '@/store/brief-store';

export type SessionStatus = 'guest' | 'authenticated' | 'loading';
export type StorageMode = 'transient' | 'saved' | 'local_fallback';

export interface AuthUserSummary {
  id: string;
  email: string;
  display_name: string | null;
}

export interface OccConflictState {
  briefId: string;
  message: string;
  serverVersion?: number;
}

interface ApiErrorShape {
  error?: {
    code?: string;
    message?: string;
  };
  latest_version?: number;
  blocking_workspaces?: BlockingWorkspace[];
}

let authSubscriptionCleanup: (() => void) | null = null;
let firebaseSubscriptionCleanup: (() => void) | null = null;

async function resolveCurrentBearerToken(fallback: string | null): Promise<string | null> {
  const fbToken = await getFirebaseBrowserIdToken();
  if (fbToken) return fbToken;
  const sbToken = await getBrowserAccessToken();
  return sbToken ?? fallback;
}

function syncAuditActor(
  user: AuthUserSummary | null,
  workspaces: WorkspaceSummary[],
  activeWorkspaceId: string | null
) {
  if (!user) {
    useBriefStore.getState().setAuditActor(null);
    return;
  }
  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId);
  useBriefStore.getState().setAuditActor({
    actor_user_id: user.id,
    actor_name: user.display_name || user.email.split('@')[0] || 'User',
    actor_role: activeWs?.role,
  });
}

async function authHeaders(token: string | null): Promise<HeadersInit> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

const DEMO_NEXT_STORAGE_KEY = 'briefread.auth.demo.next.v1';

const DEFAULT_DEMO_USER: AuthUserSummary = {
  id: 'demo-tester-01',
  email: 'demo@briefready.app',
  display_name: 'Demo Tester',
};

function readStoredDemoUser(): AuthUserSummary | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DEMO_NEXT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthUserSummary>;
    if (!parsed || typeof parsed.email !== 'string') return null;
    return {
      id: typeof parsed.id === 'string' && parsed.id ? parsed.id : DEFAULT_DEMO_USER.id,
      email: parsed.email,
      display_name:
        typeof parsed.display_name === 'string' && parsed.display_name.trim()
          ? parsed.display_name.trim()
          : DEFAULT_DEMO_USER.display_name,
    };
  } catch {
    return null;
  }
}

function writeStoredDemoUser(user: AuthUserSummary | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (user) {
      window.localStorage.setItem(DEMO_NEXT_STORAGE_KEY, JSON.stringify(user));
    } else {
      window.localStorage.removeItem(DEMO_NEXT_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export interface AuthStoreState {
  sessionStatus: SessionStatus;
  isDemoSession: boolean;
  authConfigured: boolean;
  firebaseAuthConfigured: boolean;
  supabaseAuthConfigured: boolean;
  persistenceConfigured: boolean;
  rateLimitCooldownUntilMs: number | null;
  user: AuthUserSummary | null;
  accessToken: string | null;
  workspaces: WorkspaceSummary[];
  activeWorkspaceId: string | null;
  activeBriefId: string | null;
  activeBriefVersion: number | null;
  activeBriefTitle: string | null;
  activeBriefStatus: BriefPersistStatus | null;
  activeBriefStoreRaw: boolean;
  storageMode: StorageMode;
  localFallbackCopies: FallbackBriefRecord[];
  activeLocalFallbackId: string | null;
  savedBriefs: StoredBriefSummary[];
  changeOrders: ChangeOrderDocument[];
  gateEvents: DecisionGateEventDocument[];
  blockingWorkspaces: BlockingWorkspace[];
  members: WorkspaceMember[];
  invites: WorkspaceInvite[];
  occConflict: OccConflictState | null;
  persistenceNotice: string | null;
  authError: string | null;
  isSaving: boolean;
  isLoadingBriefs: boolean;
  isLoadingChangeOrders: boolean;
  isLoadingGateEvents: boolean;
  isLoadingMembers: boolean;
  authModalOpen: boolean;
  authModalReason: string | null;
  teamModalOpen: boolean;
  savePopoverOpen: boolean;

  setAuthModalOpen: (open: boolean, reason?: string | null) => void;
  setTeamModalOpen: (open: boolean) => void;
  setSavePopoverOpen: (open: boolean) => void;
  setPersistenceConfigured: (configured: boolean) => void;
  setPersistenceNotice: (notice: string | null) => void;
  setRateLimitCooldown: (retryAfterSeconds: number | null) => void;
  clearAuthError: () => void;
  clearOccConflict: () => void;
  clearBlockingWorkspaces: () => void;
  resetActiveBriefMeta: () => void;

  initializeAuth: () => Promise<void>;
  signInAsDemo: (displayName?: string) => void;
  signInWithGoogle: () => Promise<boolean>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  signUpWithEmail: (email: string, password: string, displayName?: string) => Promise<{ ok: boolean; needsConfirmation?: boolean }>;
  sendMagicLink: (email: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  bootstrapSession: (token: string, displayName?: string, emailFallback?: string) => Promise<boolean>;
  deleteAccount: (
    forceDeleteWorkspaceIds?: string[]
  ) => Promise<{
    ok: boolean;
    blocked?: boolean;
    blockingWorkspaces?: BlockingWorkspace[];
    message?: string;
  }>;

  fetchWorkspaces: () => Promise<void>;
  createWorkspace: (name: string) => Promise<WorkspaceSummary | null>;
  selectWorkspace: (workspaceId: string) => Promise<void>;
  transferWorkspaceOwnership: (
    workspaceId: string,
    newOwnerUserId: string
  ) => Promise<{ ok: boolean; message?: string }>;

  fetchSavedBriefs: (workspaceId?: string) => Promise<void>;
  openSavedBrief: (briefId: string) => Promise<boolean>;
  saveBrief: (input: {
    title: string;
    storeRawRequest: boolean;
    brief: BriefResponse;
    auditEvents: AttributedAuditEvent[];
    pinned?: boolean;
  }) => Promise<{ ok: boolean; conflict?: boolean; fallback?: boolean }>;
  saveExplicitLocalCopy: (input: {
    title: string;
    storeRawRequest: boolean;
    brief: BriefResponse;
  }) => Promise<{ ok: boolean; error?: string; evicted?: number }>;
  clearLocalCopies: () => void;
  reloadLatestBrief: (briefId?: string) => Promise<boolean>;
  deleteSavedBrief: (briefId: string) => Promise<boolean>;

  fetchChangeOrders: (briefId: string) => Promise<void>;
  createChangeOrderRemote: (input: {
    briefId: string;
    followupRequest: string;
    storeRawRequest?: boolean;
    analysis?: ChangeOrderResponse;
    idempotencyKey: string;
  }) => Promise<{ ok: boolean; changeOrder?: ChangeOrderDocument; message?: string }>;
  updateChangeOrderStatusRemote: (input: {
    briefId: string;
    changeOrderId: string;
    status: 'applied' | 'rejected';
    expectedBriefVersion?: number;
    briefPatch?: Partial<BriefResponse>;
  }) => Promise<{ ok: boolean; conflict?: boolean; changeOrder?: ChangeOrderDocument; message?: string }>;
  fetchGateEvents: (briefId: string) => Promise<void>;

  lockBaselineRemote: (
    briefId: string,
    expectedVersion: number,
    brief?: BriefResponse
  ) => Promise<boolean>;
  unlockBaselineRemote: (briefId: string, reason?: string) => Promise<boolean>;

  fetchMembers: (workspaceId?: string) => Promise<void>;
  inviteMember: (email: string, role: InviteRole) => Promise<{ ok: boolean; message?: string }>;
  updateMemberRole: (userId: string, role: InviteRole) => Promise<boolean>;
  removeMemberOrInvite: (target: { userId?: string; inviteId?: string }) => Promise<boolean>;
}

export const useAuthStore = create<AuthStoreState>((set, get) => ({
  sessionStatus: 'guest',
  isDemoSession: false,
  authConfigured: isFirebaseBrowserConfigured() || isSupabaseBrowserConfigured(),
  firebaseAuthConfigured: isFirebaseBrowserConfigured(),
  supabaseAuthConfigured: isSupabaseBrowserConfigured(),
  persistenceConfigured: false,
  rateLimitCooldownUntilMs: null,
  user: null,
  accessToken: null,
  workspaces: [],
  activeWorkspaceId: null,
  activeBriefId: null,
  activeBriefVersion: null,
  activeBriefTitle: null,
  activeBriefStatus: null,
  activeBriefStoreRaw: false,
  storageMode: 'transient',
  localFallbackCopies: readLocalFallbackPayload().briefs,
  activeLocalFallbackId: null,
  savedBriefs: [],
  changeOrders: [],
  gateEvents: [],
  blockingWorkspaces: [],
  members: [],
  invites: [],
  occConflict: null,
  persistenceNotice: null,
  authError: null,
  isSaving: false,
  isLoadingBriefs: false,
  isLoadingChangeOrders: false,
  isLoadingGateEvents: false,
  isLoadingMembers: false,
  authModalOpen: false,
  authModalReason: null,
  teamModalOpen: false,
  savePopoverOpen: false,

  setAuthModalOpen: (open, reason = null) =>
    set({ authModalOpen: open, authModalReason: open ? reason : null, authError: null }),
  setTeamModalOpen: (open) => set({ teamModalOpen: open }),
  setSavePopoverOpen: (open) => set({ savePopoverOpen: open }),
  setPersistenceConfigured: (configured) => set({ persistenceConfigured: configured }),
  setPersistenceNotice: (notice) => set({ persistenceNotice: notice }),
  setRateLimitCooldown: (retryAfterSeconds) =>
    set({
      rateLimitCooldownUntilMs:
        retryAfterSeconds && retryAfterSeconds > 0
          ? Date.now() + retryAfterSeconds * 1000
          : null,
    }),
  clearAuthError: () => set({ authError: null }),
  clearOccConflict: () => set({ occConflict: null }),
  clearBlockingWorkspaces: () => set({ blockingWorkspaces: [] }),
  resetActiveBriefMeta: () =>
    set({
      activeBriefId: null,
      activeBriefVersion: null,
      activeBriefTitle: null,
      activeBriefStatus: null,
      activeBriefStoreRaw: false,
      activeLocalFallbackId: null,
      changeOrders: [],
      gateEvents: [],
      storageMode: 'transient',
      occConflict: null,
    }),

  initializeAuth: async () => {
    const fbConfigured = isFirebaseBrowserConfigured();
    const sbConfigured = isSupabaseBrowserConfigured();
    const configured = fbConfigured || sbConfigured;
    set({
      authConfigured: configured,
      firebaseAuthConfigured: fbConfigured,
      supabaseAuthConfigured: sbConfigured,
    });

    const client = getBrowserSupabaseClient();
    const storedDemo = readStoredDemoUser();
    if (!client && !fbConfigured) {
      if (storedDemo) {
        set({
          sessionStatus: 'authenticated',
          isDemoSession: true,
          user: storedDemo,
          accessToken: null,
          storageMode: 'transient',
        });
        syncAuditActor(storedDemo, [], null);
      } else {
        set({ sessionStatus: 'guest', isDemoSession: false, user: null, accessToken: null });
      }
      return;
    }

    set({ sessionStatus: 'loading' });

    if (fbConfigured && !firebaseSubscriptionCleanup) {
      void completeGoogleRedirectIfPending().then((redirected) => {
        if (redirected) {
          writeStoredDemoUser(null);
          set({ accessToken: redirected.idToken, isDemoSession: false });
          void get().bootstrapSession(
            redirected.idToken,
            redirected.user.displayName ?? undefined,
            redirected.user.email ?? undefined
          );
        }
      });
      firebaseSubscriptionCleanup = subscribeFirebaseAuthChanges((fbUser) => {
        if (fbUser) {
          void fbUser.getIdToken().then((idToken) => {
            writeStoredDemoUser(null);
            set({ accessToken: idToken, isDemoSession: false });
            if (get().sessionStatus !== 'authenticated' || get().isDemoSession) {
              void get().bootstrapSession(
                idToken,
                fbUser.displayName ?? undefined,
                fbUser.email ?? undefined
              );
            }
          });
        } else if (!client) {
          if (get().isDemoSession || readStoredDemoUser()) return;
          set({
            sessionStatus: 'guest',
            isDemoSession: false,
            user: null,
            accessToken: null,
            workspaces: [],
            activeWorkspaceId: null,
            activeBriefId: null,
            activeBriefVersion: null,
            activeBriefStatus: null,
            savedBriefs: [],
            members: [],
            invites: [],
            storageMode: 'transient',
            occConflict: null,
          });
          syncAuditActor(null, [], null);
        }
      });
    }

    if (client && !authSubscriptionCleanup) {
      const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
        if (session?.access_token && session.user) {
          writeStoredDemoUser(null);
          set({ accessToken: session.access_token, isDemoSession: false });
          if (
            get().sessionStatus !== 'authenticated' ||
            get().isDemoSession ||
            get().user?.id !== session.user.id
          ) {
            void get().bootstrapSession(
              session.access_token,
              typeof session.user.user_metadata?.display_name === 'string'
                ? session.user.user_metadata.display_name
                : undefined,
              session.user.email ?? undefined
            );
          }
        } else if (!fbConfigured) {
          if (get().isDemoSession || readStoredDemoUser()) return;
          set({
            sessionStatus: 'guest',
            isDemoSession: false,
            user: null,
            accessToken: null,
            workspaces: [],
            activeWorkspaceId: null,
            activeBriefId: null,
            activeBriefVersion: null,
            activeBriefStatus: null,
            savedBriefs: [],
            members: [],
            invites: [],
            storageMode: 'transient',
            occConflict: null,
          });
          syncAuditActor(null, [], null);
        }
      });
      authSubscriptionCleanup = () => sub.subscription.unsubscribe();
    }

    try {
      const fbToken = await getFirebaseBrowserIdToken();
      if (fbToken) {
        await get().bootstrapSession(fbToken);
        return;
      }
      if (client) {
        const { data } = await client.auth.getSession();
        const session = data.session;
        if (session?.access_token && session.user) {
          await get().bootstrapSession(
            session.access_token,
            typeof session.user.user_metadata?.display_name === 'string'
              ? session.user.user_metadata.display_name
              : undefined,
            session.user.email ?? undefined
          );
          return;
        }
      }
      const demo = readStoredDemoUser();
      if (demo) {
        set({
          sessionStatus: 'authenticated',
          isDemoSession: true,
          user: demo,
          accessToken: null,
          storageMode: 'transient',
        });
        syncAuditActor(demo, [], null);
        return;
      }
      set({ sessionStatus: 'guest', isDemoSession: false, user: null, accessToken: null });
    } catch {
      const demo = readStoredDemoUser();
      if (demo) {
        set({
          sessionStatus: 'authenticated',
          isDemoSession: true,
          user: demo,
          accessToken: null,
          storageMode: 'transient',
        });
        syncAuditActor(demo, [], null);
      } else {
        set({ sessionStatus: 'guest', isDemoSession: false, user: null, accessToken: null });
      }
    }
  },

  signInAsDemo: (displayName) => {
    const demoUser: AuthUserSummary = {
      id: DEFAULT_DEMO_USER.id,
      email: DEFAULT_DEMO_USER.email,
      display_name: displayName?.trim() || DEFAULT_DEMO_USER.display_name,
    };
    writeStoredDemoUser(demoUser);
    set({
      sessionStatus: 'authenticated',
      isDemoSession: true,
      user: demoUser,
      accessToken: null,
      workspaces: [],
      activeWorkspaceId: null,
      activeBriefId: null,
      activeBriefVersion: null,
      activeBriefStatus: null,
      storageMode: 'transient',
      authError: null,
      authModalOpen: false,
      authModalReason: null,
      persistenceNotice:
        'Demo Tester session active. All scoping and export features work in this browser sandbox; cloud sync and Owner Vault remain locked.',
    });
    syncAuditActor(demoUser, [], null);
  },

  bootstrapSession: async (_token, _displayName, emailFallback) => {
    const token = _token;
    try {
      const res = await fetch(apiUrl('/api/auth/bootstrap'), {
        method: 'POST',
        headers: await authHeaders(token),
        body: JSON.stringify({}),
      });

      const payload = (await res.json()) as {
        profile?: UserProfile;
        workspaces?: WorkspaceSummary[];
        active_workspace_id?: string;
      } & ApiErrorShape;

      if (!res.ok || !payload.profile) {
        if (res.status === 503 || payload.error?.code === 'PERSISTENCE_UNAVAILABLE') {
          if (emailFallback) {
            set({
              sessionStatus: 'authenticated',
              user: {
                id: `google_${emailFallback.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 24)}`,
                email: emailFallback,
                display_name: _displayName ?? emailFallback.split('@')[0] ?? 'Google User',
              },
              accessToken: token,
              workspaces: [],
              activeWorkspaceId: null,
              storageMode: 'transient',
              authError: null,
              authModalOpen: false,
              authModalReason: null,
              persistenceNotice:
                'Signed in with Google. Cloud workspace database is not configured yet — drafts stay transient in memory.',
            });
            return true;
          }
          set({
            sessionStatus: 'guest',
            persistenceNotice:
              payload.error?.message ??
              'Workspace persistence is unavailable right now. Draft remains in memory (page reload discards unsaved changes).',
          });
          return false;
        }
        set({
          sessionStatus: 'guest',
          authError: payload.error?.message ?? 'Could not initialize your workspace session.',
        });
        return false;
      }

      const workspaces = payload.workspaces ?? [];
      const activeWorkspaceId =
        payload.active_workspace_id ?? workspaces[0]?.id ?? null;

      const user: AuthUserSummary = {
        id: payload.profile.id,
        email: emailFallback ?? '',
        display_name: payload.profile.display_name,
      };

      // CRITICAL ZERO-ASSUMPTION PRIVACY INVARIANT:
      // Signing in NEVER auto-saves a transient guest brief to MongoDB.
      // Guest work stays in memory until the user explicitly opens Save to Workspace and confirms.
      set({
        sessionStatus: 'authenticated',
        user,
        accessToken: token,
        workspaces,
        activeWorkspaceId,
        authError: null,
        authModalOpen: false,
        authModalReason: null,
      });

      syncAuditActor(user, workspaces, activeWorkspaceId);

      if (activeWorkspaceId) {
        await Promise.all([
          get().fetchSavedBriefs(activeWorkspaceId),
          get().fetchMembers(activeWorkspaceId),
        ]);
      }
      return true;
    } catch {
      set({
        sessionStatus: 'guest',
        persistenceNotice:
          'Could not reach the workspace server. Draft remains in memory (page reload discards unsaved changes).',
      });
      return false;
    }
  },

  signInWithGoogle: async () => {
    set({ authError: null });
    try {
      const res = await signInWithGoogleBrowser();
      if (res.status === 'unavailable') {
        set({ authError: res.message });
        return false;
      }
      if (res.status === 'redirecting') {
        return true;
      }
      return get().bootstrapSession(
        res.idToken,
        res.user.displayName ?? undefined,
        res.user.email ?? undefined
      );
    } catch (err) {
      set({
        authError: formatFirebaseAuthError(err),
      });
      return false;
    }
  },

  signInWithEmail: async (email, password) => {
    const client = getBrowserSupabaseClient();
    if (!client) {
      set({ authError: 'Supabase Auth is not configured in this environment.' });
      return false;
    }
    set({ authError: null });
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error || !data.session?.access_token) {
      set({ authError: error?.message ?? 'Sign-in failed. Please verify your credentials.' });
      return false;
    }
    return get().bootstrapSession(
      data.session.access_token,
      typeof data.user?.user_metadata?.display_name === 'string'
        ? data.user.user_metadata.display_name
        : undefined,
      data.user?.email ?? email
    );
  },

  signUpWithEmail: async (email, password, displayName) => {
    const client = getBrowserSupabaseClient();
    if (!client) {
      set({ authError: 'Supabase Auth is not configured in this environment.' });
      return { ok: false };
    }
    set({ authError: null });
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: displayName ? { data: { display_name: displayName } } : undefined,
    });
    if (error) {
      set({ authError: error.message });
      return { ok: false };
    }
    if (!data.session?.access_token) {
      return { ok: true, needsConfirmation: true };
    }
    const ok = await get().bootstrapSession(
      data.session.access_token,
      displayName,
      data.user?.email ?? email
    );
    return { ok };
  },

  sendMagicLink: async (email) => {
    const client = getBrowserSupabaseClient();
    if (!client) {
      set({ authError: 'Supabase Auth is not configured in this environment.' });
      return false;
    }
    set({ authError: null });
    const { error } = await client.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
      },
    });
    if (error) {
      set({ authError: error.message });
      return false;
    }
    return true;
  },

  signOut: async () => {
    const wasDemo = get().isDemoSession;
    writeStoredDemoUser(null);
    if (!wasDemo) {
      await signOutFirebaseBrowser().catch(() => {});
      const client = getBrowserSupabaseClient();
      if (client) {
        await client.auth.signOut().catch(() => {});
      }
    }
    set({
      sessionStatus: 'guest',
      isDemoSession: false,
      user: null,
      accessToken: null,
      workspaces: [],
      activeWorkspaceId: null,
      activeBriefId: null,
      activeBriefVersion: null,
      activeBriefTitle: null,
      activeBriefStatus: null,
      activeBriefStoreRaw: false,
      storageMode: 'transient',
      activeLocalFallbackId: null,
      savedBriefs: [],
      changeOrders: [],
      gateEvents: [],
      blockingWorkspaces: [],
      members: [],
      invites: [],
      occConflict: null,
      teamModalOpen: false,
      savePopoverOpen: false,
    });
    syncAuditActor(null, [], null);
  },

  deleteAccount: async (forceDeleteWorkspaceIds = []) => {
    const token = await resolveCurrentBearerToken(get().accessToken);
    if (!token) return { ok: false, message: 'Not signed in.' };
    try {
      const res = await fetch(apiUrl('/api/auth/account-delete'), {
        method: 'POST',
        headers: await authHeaders(token),
        body: JSON.stringify({ force_delete_workspace_ids: forceDeleteWorkspaceIds }),
      });
      const body = (await res.json().catch(() => ({}))) as ApiErrorShape;
      if (
        res.status === 409 &&
        (body.error?.code === 'SOLE_OWNER_TRANSFER_REQUIRED' ||
          Array.isArray(body.blocking_workspaces))
      ) {
        const blocking = body.blocking_workspaces ?? [];
        set({
          blockingWorkspaces: blocking,
          persistenceNotice:
            body.error?.message ??
            'Transfer ownership or confirm deletion of sole-owner shared workspaces first.',
        });
        return {
          ok: false,
          blocked: true,
          blockingWorkspaces: blocking,
          message: body.error?.message,
        };
      }
      if (!res.ok) {
        const msg = body.error?.message ?? 'Account deletion failed. Please try again.';
        set({ persistenceNotice: msg });
        return { ok: false, message: msg };
      }
      set({ blockingWorkspaces: [] });
      await get().signOut();
      set({
        persistenceNotice:
          'Account deletion scheduled. You have been signed out and returned to Transient Sandbox mode.',
      });
      return { ok: true };
    } catch {
      const msg = 'Network error while requesting account deletion.';
      set({ persistenceNotice: msg });
      return { ok: false, message: msg };
    }
  },

  fetchWorkspaces: async () => {
    const token = await resolveCurrentBearerToken(get().accessToken);
    if (!token) return;
    try {
      const res = await fetch(apiUrl('/api/workspaces'), {
        headers: await authHeaders(token),
        cache: 'no-store',
      });
      if (!res.ok) return;
      const body = (await res.json()) as { workspaces?: WorkspaceSummary[] };
      const workspaces = body.workspaces ?? [];
      const activeId =
        workspaces.some((w) => w.id === get().activeWorkspaceId)
          ? get().activeWorkspaceId
          : (workspaces[0]?.id ?? null);
      set({ workspaces, activeWorkspaceId: activeId });
      syncAuditActor(get().user, workspaces, activeId);
    } catch {
      // Non-blocking
    }
  },

  createWorkspace: async (name) => {
    const token = await resolveCurrentBearerToken(get().accessToken);
    if (!token || !name.trim()) return null;
    try {
      const res = await fetch(apiUrl('/api/workspaces'), {
        method: 'POST',
        headers: await authHeaders(token),
        body: JSON.stringify({ name: name.trim() }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        workspace?: WorkspaceSummary;
      } & ApiErrorShape;
      if (!res.ok || !body.workspace) {
        set({
          persistenceNotice: body.error?.message ?? 'Could not create workspace.',
        });
        return null;
      }
      const nextWorkspaces = [...get().workspaces, body.workspace];
      set({
        workspaces: nextWorkspaces,
        activeWorkspaceId: body.workspace.id,
        activeBriefId: null,
        activeBriefVersion: null,
        occConflict: null,
      });
      syncAuditActor(get().user, nextWorkspaces, body.workspace.id);
      await Promise.all([
        get().fetchSavedBriefs(body.workspace.id),
        get().fetchMembers(body.workspace.id),
      ]);
      return body.workspace;
    } catch {
      set({ persistenceNotice: 'Network error while creating workspace.' });
      return null;
    }
  },

  selectWorkspace: async (workspaceId) => {
    set({
      activeWorkspaceId: workspaceId,
      activeBriefId: null,
      activeBriefVersion: null,
      activeBriefTitle: null,
      activeBriefStatus: null,
      changeOrders: [],
      gateEvents: [],
      occConflict: null,
      storageMode: 'transient',
    });
    syncAuditActor(get().user, get().workspaces, workspaceId);
    await Promise.all([
      get().fetchSavedBriefs(workspaceId),
      get().fetchMembers(workspaceId),
    ]);
  },

  transferWorkspaceOwnership: async (workspaceId, newOwnerUserId) => {
    const token = await resolveCurrentBearerToken(get().accessToken);
    if (!token) return { ok: false, message: 'Not signed in.' };
    try {
      const res = await fetch(
        apiUrl(`/api/workspaces/${encodeURIComponent(workspaceId)}/transfer-ownership`),
        {
          method: 'POST',
          headers: await authHeaders(token),
          body: JSON.stringify({ new_owner_user_id: newOwnerUserId }),
        }
      );
      const body = (await res.json().catch(() => ({}))) as ApiErrorShape;
      if (!res.ok) {
        const msg = body.error?.message ?? 'Ownership transfer failed.';
        set({ persistenceNotice: msg });
        return { ok: false, message: msg };
      }
      set((prev) => ({
        blockingWorkspaces: prev.blockingWorkspaces.filter(
          (w) => w.workspace_id !== workspaceId
        ),
        persistenceNotice: 'Workspace ownership transferred successfully.',
      }));
      await Promise.all([
        get().fetchWorkspaces(),
        get().fetchMembers(workspaceId),
      ]);
      return { ok: true, message: 'Ownership transferred.' };
    } catch {
      return { ok: false, message: 'Network error while transferring ownership.' };
    }
  },

  fetchSavedBriefs: async (workspaceId) => {
    const wsId = workspaceId ?? get().activeWorkspaceId;
    const token = await resolveCurrentBearerToken(get().accessToken);
    if (!wsId || !token) return;
    set({ isLoadingBriefs: true });
    try {
      const res = await fetch(
        apiUrl(`/api/briefs?workspace_id=${encodeURIComponent(wsId)}`),
        {
          headers: await authHeaders(token),
          cache: 'no-store',
        }
      );
      if (res.status === 503) {
        set({
          persistenceConfigured: false,
          persistenceNotice:
            'Cloud persistence is currently unavailable. Your active draft stays in memory (reload discards unsaved changes).',
        });
        return;
      }
      if (!res.ok) return;
      const body = (await res.json()) as { briefs?: StoredBriefSummary[] };
      set({ savedBriefs: body.briefs ?? [], persistenceConfigured: true });
    } catch {
      set({
        persistenceNotice:
          'Could not load saved briefs from server. Transient in-memory session remains active.',
      });
    } finally {
      set({ isLoadingBriefs: false });
    }
  },

  openSavedBrief: async (briefId) => {
    const wsId = get().activeWorkspaceId;
    const token = await resolveCurrentBearerToken(get().accessToken);
    if (!wsId || !token) return false;
    try {
      const res = await fetch(
        apiUrl(`/api/briefs/${encodeURIComponent(briefId)}?workspace_id=${encodeURIComponent(wsId)}`),
        {
          headers: await authHeaders(token),
          cache: 'no-store',
        }
      );
      const body = (await res.json().catch(() => ({}))) as {
        brief?: StoredBriefDocument;
        document?: StoredBriefDocument;
        snapshot?: BaselineSnapshotDocument | null;
      } & ApiErrorShape;
      const doc = body.brief ?? body.document;
      if (!res.ok || !doc) {
        set({
          persistenceNotice: body.error?.message ?? 'Could not open the selected brief.',
        });
        return false;
      }
      useBriefStore.getState().hydrateFromStoredBrief(doc, body.snapshot?.snapshot_payload ?? null);
      set({
        activeBriefId: doc.brief_id,
        activeBriefVersion: doc.version,
        activeBriefTitle: doc.title,
        activeBriefStatus: doc.status,
        activeBriefStoreRaw: doc.store_raw_request,
        activeLocalFallbackId: null,
        storageMode: 'saved',
        occConflict: null,
        persistenceNotice: null,
      });
      void Promise.all([
        get().fetchChangeOrders(doc.brief_id),
        get().fetchGateEvents(doc.brief_id),
      ]);
      return true;
    } catch {
      set({
        persistenceNotice: 'Network error while opening saved brief.',
      });
      return false;
    }
  },

  saveBrief: async ({ title, storeRawRequest, brief, auditEvents, pinned }) => {
    const state = get();
    const wsId = state.activeWorkspaceId;
    const token = await resolveCurrentBearerToken(state.accessToken);

    if (!token || !wsId || state.sessionStatus !== 'authenticated') {
      set({
        authModalOpen: true,
        authModalReason: 'Sign in to explicitly save this brief to a workspace. Signing in will not auto-save.',
      });
      return { ok: false };
    }

    set({ isSaving: true, occConflict: null });
    try {
      const isUpdate = Boolean(state.activeBriefId && state.activeBriefVersion);
      const endpoint = isUpdate
        ? apiUrl(`/api/briefs/${encodeURIComponent(state.activeBriefId!)}`)
        : apiUrl('/api/briefs');
      const method = isUpdate ? 'PATCH' : 'POST';

      const payload = {
        workspace_id: wsId,
        ...(isUpdate
          ? {
              brief_id: state.activeBriefId!,
              expected_version: state.activeBriefVersion!,
            }
          : {}),
        title: title.trim() || 'Untitled Brief',
        pinned: pinned ?? false,
        store_raw_request: storeRawRequest,
        policy_version: '2026-12-privacy-v1',
        brief,
        audit_events: auditEvents,
      };

      const res = await fetch(endpoint, {
        method,
        headers: await authHeaders(token),
        body: JSON.stringify(payload),
      });

      const body = (await res.json().catch(() => ({}))) as {
        brief?: StoredBriefDocument;
        document?: StoredBriefDocument;
      } & ApiErrorShape;

      if (res.status === 409) {
        set({
          occConflict: {
            briefId: state.activeBriefId ?? '',
            message:
              body.error?.message ??
              'Another collaborator saved a newer version of this brief. Reload latest to avoid overwriting their changes.',
            serverVersion: body.latest_version,
          },
        });
        return { ok: false, conflict: true };
      }

      if (res.status === 503 || body.error?.code === 'PERSISTENCE_UNAVAILABLE') {
        set({
          persistenceConfigured: false,
          persistenceNotice:
            body.error?.message ??
            'Database persistence is unavailable right now. Your draft remains in memory (a page reload discards unsaved drafts). You can explicitly save a browser-only copy in the Save menu.',
        });
        return { ok: false, fallback: true };
      }

      const saved = body.brief ?? body.document;
      if (!res.ok || !saved) {
        set({
          persistenceNotice:
            body.error?.message ?? 'Could not save brief to workspace.',
        });
        return { ok: false };
      }
      set({
        activeBriefId: saved.brief_id,
        activeBriefVersion: saved.version,
        activeBriefTitle: saved.title,
        activeBriefStatus: saved.status,
        activeBriefStoreRaw: saved.store_raw_request,
        activeLocalFallbackId: null,
        storageMode: 'saved',
        occConflict: null,
        savePopoverOpen: false,
        persistenceNotice: null,
      });

      await Promise.all([
        get().fetchSavedBriefs(wsId),
        get().fetchGateEvents(saved.brief_id),
      ]);
      return { ok: true };
    } catch {
      set({
        persistenceNotice:
          'Could not reach the persistence server. Your draft remains in memory (a page reload discards unsaved drafts).',
      });
      return { ok: false, fallback: true };
    } finally {
      set({ isSaving: false });
    }
  },

  saveExplicitLocalCopy: async ({ title, storeRawRequest, brief }) => {
    const res = await saveExplicitLocalFallbackBrief({
      localId: get().activeLocalFallbackId ?? undefined,
      title,
      storeRawRequest,
      brief,
    });
    if (!res.ok || !res.record) {
      set({
        persistenceNotice: res.error ?? 'Could not write local copy in browser storage.',
      });
      return { ok: false, error: res.error, evicted: res.evicted };
    }
    set({
      localFallbackCopies: readLocalFallbackPayload().briefs,
      activeLocalFallbackId: res.record.local_id,
      storageMode: 'local_fallback',
      savePopoverOpen: false,
      persistenceNotice:
        res.evicted > 0
          ? `Saved local copy to this browser (evicted ${res.evicted} oldest copy per 15-brief/2MB cap).`
          : 'Saved local copy to this browser only.',
    });
    return { ok: true, evicted: res.evicted };
  },

  clearLocalCopies: () => {
    clearExplicitLocalFallbackStorage();
    set((prev) => ({
      localFallbackCopies: [],
      activeLocalFallbackId: null,
      storageMode: prev.storageMode === 'local_fallback' ? 'transient' : prev.storageMode,
      persistenceNotice: 'Cleared all local browser copies.',
    }));
  },

  fetchChangeOrders: async (briefId) => {
    const wsId = get().activeWorkspaceId;
    const token = await resolveCurrentBearerToken(get().accessToken);
    if (!wsId || !token) return;
    set({ isLoadingChangeOrders: true });
    try {
      const res = await fetch(
        apiUrl(`/api/briefs/${encodeURIComponent(briefId)}/change-orders?workspace_id=${encodeURIComponent(wsId)}`),
        {
          headers: await authHeaders(token),
          cache: 'no-store',
        }
      );
      if (!res.ok) return;
      const body = (await res.json()) as { items?: ChangeOrderDocument[] };
      set({ changeOrders: body.items ?? [] });
    } catch {
      // Non-blocking
    } finally {
      set({ isLoadingChangeOrders: false });
    }
  },

  createChangeOrderRemote: async ({
    briefId,
    followupRequest,
    storeRawRequest,
    analysis,
    idempotencyKey,
  }) => {
    const wsId = get().activeWorkspaceId;
    const token = await resolveCurrentBearerToken(get().accessToken);
    if (!wsId || !token) {
      return { ok: false, message: 'Sign in to save change orders.' };
    }
    try {
      const headers: Record<string, string> = {
        ...(await authHeaders(token) as Record<string, string>),
        'Idempotency-Key': idempotencyKey,
      };
      const res = await fetch(
        apiUrl(`/api/briefs/${encodeURIComponent(briefId)}/change-orders`),
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            workspace_id: wsId,
            followup_request: followupRequest,
            ...(storeRawRequest !== undefined ? { store_raw_request: storeRawRequest } : {}),
            ...(analysis ? { analysis } : {}),
          }),
        }
      );
      const body = (await res.json().catch(() => ({}))) as {
        change_order?: ChangeOrderDocument;
      } & ApiErrorShape;
      if (!res.ok || !body.change_order) {
        return {
          ok: false,
          message: body.error?.message ?? 'Could not persist change order.',
        };
      }
      await Promise.all([
        get().fetchChangeOrders(briefId),
        get().fetchGateEvents(briefId),
      ]);
      return { ok: true, changeOrder: body.change_order };
    } catch {
      return { ok: false, message: 'Network error while saving change order.' };
    }
  },

  updateChangeOrderStatusRemote: async ({
    briefId,
    changeOrderId,
    status,
    expectedBriefVersion,
    briefPatch,
  }) => {
    const wsId = get().activeWorkspaceId;
    const token = await resolveCurrentBearerToken(get().accessToken);
    if (!wsId || !token) {
      return { ok: false, message: 'Not signed in.' };
    }
    try {
      const res = await fetch(
        apiUrl(
          `/api/briefs/${encodeURIComponent(briefId)}/change-orders/${encodeURIComponent(changeOrderId)}`
        ),
        {
          method: 'PATCH',
          headers: await authHeaders(token),
          body: JSON.stringify({
            workspace_id: wsId,
            status,
            ...(expectedBriefVersion !== undefined
              ? { expected_brief_version: expectedBriefVersion }
              : {}),
            ...(briefPatch ? { brief_patch: briefPatch } : {}),
          }),
        }
      );
      const body = (await res.json().catch(() => ({}))) as {
        change_order?: ChangeOrderDocument;
        brief?: StoredBriefDocument;
      } & ApiErrorShape;
      if (res.status === 409) {
        set({
          occConflict: {
            briefId,
            message:
              body.error?.message ??
              'Brief version conflict while updating change order. Reload latest and retry.',
            serverVersion: body.latest_version,
          },
        });
        return {
          ok: false,
          conflict: true,
          message: body.error?.message ?? 'Version conflict.',
        };
      }
      if (!res.ok || !body.change_order) {
        return {
          ok: false,
          message: body.error?.message ?? 'Could not update change order status.',
        };
      }
      if (body.brief) {
        set({
          activeBriefVersion: body.brief.version,
          activeBriefStatus: body.brief.status,
        });
      }
      await Promise.all([
        get().fetchChangeOrders(briefId),
        get().fetchGateEvents(briefId),
      ]);
      return { ok: true, changeOrder: body.change_order };
    } catch {
      return { ok: false, message: 'Network error while updating change order.' };
    }
  },

  fetchGateEvents: async (briefId) => {
    const wsId = get().activeWorkspaceId;
    const token = await resolveCurrentBearerToken(get().accessToken);
    if (!wsId || !token) return;
    set({ isLoadingGateEvents: true });
    try {
      const res = await fetch(
        apiUrl(`/api/briefs/${encodeURIComponent(briefId)}/gate-events?workspace_id=${encodeURIComponent(wsId)}&limit=50`),
        {
          headers: await authHeaders(token),
          cache: 'no-store',
        }
      );
      if (!res.ok) return;
      const body = (await res.json()) as { events?: DecisionGateEventDocument[] };
      set({ gateEvents: body.events ?? [] });
    } catch {
      // Non-blocking
    } finally {
      set({ isLoadingGateEvents: false });
    }
  },

  reloadLatestBrief: async (briefId) => {
    const id = briefId ?? get().occConflict?.briefId ?? get().activeBriefId;
    if (!id) return false;
    const ok = await get().openSavedBrief(id);
    if (ok) {
      set({ occConflict: null });
    }
    return ok;
  },

  deleteSavedBrief: async (briefId) => {
    const wsId = get().activeWorkspaceId;
    const token = await resolveCurrentBearerToken(get().accessToken);
    if (!wsId || !token) return false;
    try {
      const res = await fetch(
        apiUrl(`/api/briefs/${encodeURIComponent(briefId)}?workspace_id=${encodeURIComponent(wsId)}`),
        {
          method: 'DELETE',
          headers: await authHeaders(token),
        }
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as ApiErrorShape;
        set({ persistenceNotice: body.error?.message ?? 'Could not delete brief.' });
        return false;
      }
      if (get().activeBriefId === briefId) {
        set({
          activeBriefId: null,
          activeBriefVersion: null,
          activeBriefTitle: null,
          activeBriefStatus: null,
          storageMode: 'transient',
          occConflict: null,
        });
      }
      await get().fetchSavedBriefs(wsId);
      return true;
    } catch {
      set({ persistenceNotice: 'Network error while deleting brief.' });
      return false;
    }
  },

  lockBaselineRemote: async (briefId, expectedVersion, brief) => {
    const wsId = get().activeWorkspaceId;
    const token = await resolveCurrentBearerToken(get().accessToken);
    if (!wsId || !token) return false;
    try {
      const res = await fetch(
        apiUrl(`/api/briefs/${encodeURIComponent(briefId)}/baseline`),
        {
          method: 'POST',
          headers: await authHeaders(token),
          body: JSON.stringify({
            workspace_id: wsId,
            expected_version: expectedVersion,
            ...(brief ? { brief } : {}),
          }),
        }
      );
      const body = (await res.json().catch(() => ({}))) as {
        brief?: StoredBriefDocument;
        document?: StoredBriefDocument;
        snapshot?: BaselineSnapshotDocument;
      } & ApiErrorShape;
      if (res.status === 409) {
        set({
          occConflict: {
            briefId,
            message:
              body.error?.message ??
              'A newer version exists on the server. Reload latest before locking baseline.',
            serverVersion: body.latest_version,
          },
        });
        return false;
      }
      const updatedDoc = body.brief ?? body.document;
      if (!res.ok || !updatedDoc) {
        set({
          persistenceNotice: body.error?.message ?? 'Could not lock baseline on server.',
        });
        return false;
      }
      useBriefStore
        .getState()
        .setLockedBaselineState(
          body.snapshot?.snapshot_payload ?? structuredClone(updatedDoc.brief),
          updatedDoc.locked_baseline_at
        );
      set({
        activeBriefVersion: updatedDoc.version,
        activeBriefStatus: updatedDoc.status,
        storageMode: 'saved',
      });
      await get().fetchSavedBriefs(wsId);
      return true;
    } catch {
      set({ persistenceNotice: 'Network error while locking baseline.' });
      return false;
    }
  },

  unlockBaselineRemote: async (briefId, reason) => {
    const wsId = get().activeWorkspaceId;
    const token = await resolveCurrentBearerToken(get().accessToken);
    if (!wsId || !token) return false;
    try {
      const params = new URLSearchParams({ workspace_id: wsId });
      if (reason?.trim()) params.set('reason', reason.trim());
      const res = await fetch(
        apiUrl(`/api/briefs/${encodeURIComponent(briefId)}/baseline?${params.toString()}`),
        {
          method: 'DELETE',
          headers: await authHeaders(token),
        }
      );
      const body = (await res.json().catch(() => ({}))) as {
        brief?: StoredBriefDocument;
        document?: StoredBriefDocument;
      } & ApiErrorShape;
      const unlockedDoc = body.brief ?? body.document;
      if (!res.ok || !unlockedDoc) {
        set({
          persistenceNotice: body.error?.message ?? 'Could not unlock baseline on server.',
        });
        return false;
      }
      useBriefStore.getState().setLockedBaselineState(null, null);
      set({
        activeBriefVersion: unlockedDoc.version,
        activeBriefStatus: unlockedDoc.status,
      });
      await get().fetchSavedBriefs(wsId);
      return true;
    } catch {
      set({ persistenceNotice: 'Network error while unlocking baseline.' });
      return false;
    }
  },

  fetchMembers: async (workspaceId) => {
    const wsId = workspaceId ?? get().activeWorkspaceId;
    const token = await resolveCurrentBearerToken(get().accessToken);
    if (!wsId || !token) return;
    set({ isLoadingMembers: true });
    try {
      const res = await fetch(
        apiUrl(`/api/workspaces/${encodeURIComponent(wsId)}/members`),
        {
          headers: await authHeaders(token),
          cache: 'no-store',
        }
      );
      if (!res.ok) return;
      const body = (await res.json()) as {
        role?: WorkspaceRole;
        members?: WorkspaceMember[];
        invites?: WorkspaceInvite[];
      };
      set({
        members: body.members ?? [],
        invites: body.invites ?? [],
      });
    } catch {
      // Non-blocking
    } finally {
      set({ isLoadingMembers: false });
    }
  },

  inviteMember: async (email, role) => {
    const wsId = get().activeWorkspaceId;
    const token = await resolveCurrentBearerToken(get().accessToken);
    if (!wsId || !token) return { ok: false, message: 'Not signed in.' };
    try {
      const res = await fetch(
        apiUrl(`/api/workspaces/${encodeURIComponent(wsId)}/members`),
        {
          method: 'POST',
          headers: await authHeaders(token),
          body: JSON.stringify({ email: email.trim(), role }),
        }
      );
      const body = (await res.json().catch(() => ({}))) as {
        invite?: WorkspaceInvite;
        member?: WorkspaceMember;
      } & ApiErrorShape;
      if (!res.ok) {
        return {
          ok: false,
          message: body.error?.message ?? 'Could not send invite.',
        };
      }
      await get().fetchMembers(wsId);
      return {
        ok: true,
        message: body.member ? 'Member added to workspace.' : 'Invite created and pending acceptance.',
      };
    } catch {
      return { ok: false, message: 'Network error while sending invite.' };
    }
  },

  updateMemberRole: async (userId, role) => {
    const wsId = get().activeWorkspaceId;
    const token = await resolveCurrentBearerToken(get().accessToken);
    if (!wsId || !token) return false;
    try {
      const res = await fetch(
        apiUrl(`/api/workspaces/${encodeURIComponent(wsId)}/members`),
        {
          method: 'PATCH',
          headers: await authHeaders(token),
          body: JSON.stringify({ user_id: userId, role }),
        }
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as ApiErrorShape;
        set({ persistenceNotice: body.error?.message ?? 'Could not update role.' });
        return false;
      }
      await get().fetchMembers(wsId);
      return true;
    } catch {
      return false;
    }
  },

  removeMemberOrInvite: async ({ userId, inviteId }) => {
    const wsId = get().activeWorkspaceId;
    const token = await resolveCurrentBearerToken(get().accessToken);
    if (!wsId || !token || (!userId && !inviteId)) return false;
    const params = new URLSearchParams();
    if (userId) params.set('user_id', userId);
    if (inviteId) params.set('invite_id', inviteId);
    try {
      const res = await fetch(
        apiUrl(`/api/workspaces/${encodeURIComponent(wsId)}/members?${params.toString()}`),
        {
          method: 'DELETE',
          headers: await authHeaders(token),
        }
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as ApiErrorShape;
        set({ persistenceNotice: body.error?.message ?? 'Could not remove member.' });
        return false;
      }
      await get().fetchMembers(wsId);
      return true;
    } catch {
      return false;
    }
  },
}));
