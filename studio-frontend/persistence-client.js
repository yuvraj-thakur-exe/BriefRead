/* Persistent History & Cloud DB Sync Client (Supabase + MongoDB via live Vercel API, with instant persistent local history fallback). */
(function () {
  const HISTORY_KEY = 'briefread.studio.history.v1';

  window.briefreadPersistence = {
    cloudStatus: 'unknown',
    workspaceId: null,
    cloudBriefs: [],
    lastSyncError: '',

    loadLocalHistory() {
      try {
        const list = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
        return Array.isArray(list) ? list : [];
      } catch {
        return [];
      }
    },

    recordHistory(message) {
      const entry = {
        message: String(message || ''),
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        iso: new Date().toISOString(),
      };
      const existing = this.loadLocalHistory();
      const next = [entry, ...existing].slice(0, 100);
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {}
      return entry;
    },

    clearLocalHistory() {
      try {
        localStorage.removeItem(HISTORY_KEY);
      } catch {}
    },

    autoSaveBrief(brief, demo = false) {
      if (!brief || typeof state === 'undefined') return;
      const existingIdx = state.saved.findIndex((s) => s.brief?.request_id === brief.request_id);
      const smartTitle = typeof generateSmartBriefTitle === 'function' ? generateSmartBriefTitle(brief) : title(brief.decision_gate?.project_type || 'project') + ' Brief';
      const entry = {
        title: smartTitle,
        savedAt: new Date().toISOString(),
        brief: structuredClone(brief),
        demo: Boolean(demo),
        storage: this.cloudStatus === 'connected' ? 'cloud' : 'browser',
      };
      if (existingIdx >= 0) {
        state.saved[existingIdx] = entry;
      } else {
        state.saved = [entry, ...state.saved].slice(0, 60);
      }
      try {
        writeLocal(storageKey, state.saved);
      } catch {}
    },

    async probeAndSyncCloud() {
      const gUser = typeof activeGoogleUser === 'function' ? activeGoogleUser() : null;
      if (gUser?.isDemo) {
        this.cloudStatus = 'demo_local';
        this.cloudBriefs = [];
        this.workspaceId = null;
        this.lastSyncError = '';
        return { connected: false, demo: true, supabase: false, mongodb: false };
      }
      try {
        const health = await api('/api/health');
        const supa = Boolean(health?.persistence?.supabase_configured);
        const mongo = Boolean(health?.persistence?.mongodb_configured);
        if (!supa || !mongo) {
          this.cloudStatus = 'local_only';
          this.lastSyncError = '';
          return { connected: false, supabase: supa, mongodb: mongo };
        }
        if (!gUser) {
          this.cloudStatus = 'needs_signin';
          this.lastSyncError = '';
          return { connected: false, supabase: supa, mongodb: mongo };
        }
        const wsRes = await api('/api/workspaces');
        const wsId = wsRes?.workspaces?.[0]?.id || wsRes?.active_workspace_id || null;
        if (!wsId) {
          this.cloudStatus = 'needs_workspace';
          return { connected: false, supabase: supa, mongodb: mongo };
        }
        this.workspaceId = wsId;
        const briefsRes = await api('/api/briefs?workspace_id=' + encodeURIComponent(wsId));
        this.cloudBriefs = Array.isArray(briefsRes?.briefs) ? briefsRes.briefs : [];
        this.cloudStatus = 'connected';
        this.lastSyncError = '';
        return { connected: true, supabase: supa, mongodb: mongo, count: this.cloudBriefs.length };
      } catch (err) {
        this.cloudStatus = 'local_only';
        this.lastSyncError = err?.message || 'Cloud DB check failed; using browser persistence.';
        return { connected: false };
      }
    },

    async saveBriefToCloud(brief, customTitle) {
      if (this.cloudStatus !== 'connected' || !this.workspaceId || !brief) return null;
      try {
        const res = await post('/api/briefs', {
          workspace_id: this.workspaceId,
          title: customTitle || (typeof generateSmartBriefTitle === 'function' ? generateSmartBriefTitle(brief) : 'Project Brief'),
          brief: normalizeBriefForApi(brief),
          store_raw_request: false,
        });
        await this.probeAndSyncCloud();
        return res?.brief || null;
      } catch {
        return null;
      }
    },

    async openCloudBrief(briefId) {
      if (!briefId) return null;
      const res = await api('/api/briefs/' + encodeURIComponent(briefId));
      return res?.brief || null;
    },

    async deleteCloudBrief(briefId) {
      if (!briefId) return false;
      await api('/api/briefs/' + encodeURIComponent(briefId), { method: 'DELETE' });
      await this.probeAndSyncCloud();
      return true;
    },
  };

  window.addEventListener('briefread:auth-change', () => {
    void window.briefreadPersistence.probeAndSyncCloud().then(() => {
      if (typeof state !== 'undefined' && (state.page === 'saved' || state.page === 'dashboard' || state.page === 'activity')) {
        if (state.page === 'dashboard' && typeof isSpeechInputActive === 'function' && isSpeechInputActive()) {
          return;
        }
        render();
      }
    });
  });
})();
