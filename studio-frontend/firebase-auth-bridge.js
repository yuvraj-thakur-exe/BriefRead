/* Real Firebase Google Sign-In bridge (browser-safe public config only). */
(function () {
  const AUTH_STATE_KEY = 'briefread.auth.user.v1';
  let authPromise = null;
  let cachedUser = null;

  try {
    const raw = localStorage.getItem(AUTH_STATE_KEY);
    if (raw) cachedUser = JSON.parse(raw);
  } catch {
    cachedUser = null;
  }

  function getFirebaseConfig() {
    const cfg = window.__BRIEFREAD_FIREBASE_CONFIG__;
    if (!cfg || !cfg.apiKey || !cfg.authDomain || !cfg.projectId) return null;
    return cfg;
  }

  function normalizeUser(user) {
    if (!user) return null;
    return {
      uid: user.uid,
      email: user.email || '',
      displayName: user.displayName || (user.email ? user.email.split('@')[0] : 'Google User'),
      photoURL: user.photoURL || '',
      provider: 'google',
    };
  }

  function notifyAuthChange(user) {
    cachedUser = user;
    try {
      if (user) {
        localStorage.setItem(AUTH_STATE_KEY, JSON.stringify(user));
        localStorage.setItem('briefread.studio.profile', JSON.stringify(user.displayName));
        localStorage.setItem('briefread.studio.profile.active', JSON.stringify(true));
        void (async () => {
          try {
            if (sessionStorage.getItem('briefread.auth.bootstrap.skip') === '1') return;
            const origin = (window.state?.api || 'https://briefread-api.vercel.app').replace(/\/+$/, '');
            const healthRes = await fetch(origin + '/api/health', { cache: 'no-store' });
            if (healthRes.ok) {
              const health = await healthRes.json();
              if (!health?.auth?.supabase_configured && !health?.auth?.firebase_configured) {
                sessionStorage.setItem('briefread.auth.bootstrap.skip', '1');
                return;
              }
            }
            const ctx = authPromise ? await authPromise : null;
            const token = ctx?.auth?.currentUser ? await ctx.auth.currentUser.getIdToken() : null;
            if (!token) return;
            await fetch(origin + '/api/auth/bootstrap', {
              method: 'POST',
              headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
              body: JSON.stringify({}),
            });
          } catch {}
        })();
      } else {
        localStorage.removeItem(AUTH_STATE_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
    window.dispatchEvent(new CustomEvent('briefread:auth-change', { detail: { user } }));
  }

  async function initFirebaseAuth() {
    const cfg = getFirebaseConfig();
    if (!cfg) return null;
    if (!authPromise) {
      authPromise = (async () => {
        const [{ initializeApp, getApps }, authMod] = await Promise.all([
          import('https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js'),
          import('https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js'),
        ]);
        const app = getApps().length ? getApps()[0] : initializeApp(cfg);
        const auth = authMod.getAuth(app);
        authMod.onAuthStateChanged(auth, (fbUser) => {
          const normalized = normalizeUser(fbUser);
          notifyAuthChange(normalized);
        });
        try {
          const redirectRes = await authMod.getRedirectResult(auth);
          if (redirectRes?.user) {
            const normalized = normalizeUser(redirectRes.user);
            notifyAuthChange(normalized);
          }
        } catch {
          // Ignore empty or aborted redirect checks
        }
        return { auth, authMod };
      })().catch((err) => {
        authPromise = null;
        throw err;
      });
    }
    return authPromise;
  }

  window.briefreadAuth = {
    isConfigured: () => Boolean(getFirebaseConfig()),
    getUser: () => cachedUser,
    init: () => initFirebaseAuth().catch(() => null),
    async signInWithGoogle() {
      const ctx = await initFirebaseAuth();
      if (!ctx) {
        throw new Error('Firebase Google Sign-In is not configured in this deployment.');
      }
      const provider = new ctx.authMod.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      try {
        const cred = await ctx.authMod.signInWithPopup(ctx.auth, provider);
        const user = normalizeUser(cred.user);
        notifyAuthChange(user);
        return user;
      } catch (err) {
        const code = err && typeof err === 'object' ? err.code : '';
        if (code === 'auth/popup-blocked' || code === 'auth/cancelled-popup-request') {
          await ctx.authMod.signInWithRedirect(ctx.auth, provider);
          return null;
        }
        throw err;
      }
    },
    async signOut() {
      try {
        try {
          sessionStorage.removeItem('briefready.gcal.session.v1');
        } catch {}
        const ctx = await initFirebaseAuth();
        if (ctx) await ctx.authMod.signOut(ctx.auth);
      } finally {
        notifyAuthChange(null);
      }
    },
    async getIdToken() {
      const ctx = await initFirebaseAuth();
      if (!ctx || !ctx.auth.currentUser) return null;
      return ctx.auth.currentUser.getIdToken();
    },
    getGoogleCalendarStatus() {
      try {
        const raw = sessionStorage.getItem('briefready.gcal.session.v1');
        if (!raw) return { connected: false };
        const parsed = JSON.parse(raw);
        if (!parsed?.accessToken || (parsed.expiresAt && Date.now() > parsed.expiresAt)) {
          sessionStorage.removeItem('briefready.gcal.session.v1');
          return { connected: false };
        }
        return {
          connected: true,
          email: parsed.email || '',
          connectedAt: parsed.connectedAt || '',
          expiresAt: parsed.expiresAt || 0,
        };
      } catch {
        return { connected: false };
      }
    },
    getGoogleCalendarToken() {
      try {
        const raw = sessionStorage.getItem('briefready.gcal.session.v1');
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed?.accessToken || (parsed.expiresAt && Date.now() > parsed.expiresAt)) {
          sessionStorage.removeItem('briefready.gcal.session.v1');
          return null;
        }
        return String(parsed.accessToken);
      } catch {
        return null;
      }
    },
    async connectGoogleCalendar() {
      const ctx = await initFirebaseAuth();
      if (!ctx) {
        throw new Error('Firebase Google Sign-In is not configured in this deployment.');
      }
      const provider = new ctx.authMod.GoogleAuthProvider();
      provider.addScope('https://www.googleapis.com/auth/calendar.events');
      provider.setCustomParameters({ prompt: 'consent select_account' });
      const result = await ctx.authMod.signInWithPopup(ctx.auth, provider);
      const credential = ctx.authMod.GoogleAuthProvider.credentialFromResult(result);
      const accessToken = credential?.accessToken || '';
      if (!accessToken) {
        throw new Error('Google Calendar access was not granted. Please allow calendar event permissions.');
      }
      const session = {
        accessToken,
        email: result.user?.email || '',
        connectedAt: new Date().toISOString(),
        expiresAt: Date.now() + 50 * 60 * 1000,
      };
      try {
        sessionStorage.setItem('briefready.gcal.session.v1', JSON.stringify(session));
      } catch {}
      notifyAuthChange(result.user);
      return {
        connected: true,
        email: session.email,
        connectedAt: session.connectedAt,
        expiresAt: session.expiresAt,
      };
    },
    async disconnectGoogleCalendar() {
      const token = this.getGoogleCalendarToken();
      try {
        sessionStorage.removeItem('briefready.gcal.session.v1');
      } catch {}
      if (token) {
        try {
          await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, {
            method: 'POST',
          });
        } catch {}
      }
      return { connected: false };
    },
  };

  // Eagerly restore existing Google session on load
  if (getFirebaseConfig()) {
    void initFirebaseAuth().catch(() => {});
  }
})();
