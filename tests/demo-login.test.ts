import { beforeEach, describe, expect, it } from 'vitest';
import { isCmsOwnerEmail } from '@/lib/security/cms-client-helper';
import { useAuthStore } from '@/store/auth-store';

describe('demo login session behavior', () => {
  beforeEach(() => {
    const store = useAuthStore.getState();
    store.resetActiveBriefMeta();
    useAuthStore.setState({
      sessionStatus: 'guest',
      isDemoSession: false,
      user: null,
      accessToken: null,
      workspaces: [],
      activeWorkspaceId: null,
      authError: null,
      authModalOpen: false,
      persistenceNotice: null,
    });
  });

  it('activates an isolated demo session without bearer tokens or owner privileges', () => {
    useAuthStore.getState().signInAsDemo();
    const state = useAuthStore.getState();

    expect(state.sessionStatus).toBe('authenticated');
    expect(state.isDemoSession).toBe(true);
    expect(state.accessToken).toBeNull();
    expect(state.user).toEqual({
      id: 'demo-tester-01',
      email: 'demo@briefready.app',
      display_name: 'Demo Tester',
    });
    expect(state.storageMode).toBe('transient');
    expect(isCmsOwnerEmail(state.user?.email)).toBe(false);
    expect(state.authModalOpen).toBe(false);
  });

  it('supports optional custom tester display name while staying non-privileged', () => {
    useAuthStore.getState().signInAsDemo('QA Reviewer');
    const state = useAuthStore.getState();

    expect(state.isDemoSession).toBe(true);
    expect(state.user?.display_name).toBe('QA Reviewer');
    expect(state.user?.email).toBe('demo@briefready.app');
    expect(state.accessToken).toBeNull();
  });

  it('clears the demo session cleanly on signOut', async () => {
    useAuthStore.getState().signInAsDemo();
    expect(useAuthStore.getState().isDemoSession).toBe(true);

    await useAuthStore.getState().signOut();
    const state = useAuthStore.getState();

    expect(state.sessionStatus).toBe('guest');
    expect(state.isDemoSession).toBe(false);
    expect(state.user).toBeNull();
    expect(state.accessToken).toBeNull();
  });
});
