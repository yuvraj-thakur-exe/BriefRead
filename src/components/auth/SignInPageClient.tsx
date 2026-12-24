'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  GitBranch,
  Lock,
  LogIn,
  LogOut,
  Mail,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import { GoogleBrandIcon } from '@/components/GoogleBrandIcon';
import { isCmsOwnerEmail } from '@/lib/security/cms-client-helper';
import { useAuthStore } from '@/store/auth-store';
import { useBriefStore } from '@/store/brief-store';

type AuthTab = 'signin' | 'signup' | 'magic';

export function SignInPageClient() {
  const router = useRouter();
  const {
    sessionStatus,
    user,
    authConfigured,
    firebaseAuthConfigured,
    supabaseAuthConfigured,
    authError,
    initializeAuth,
    clearAuthError,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    sendMagicLink,
    signOut,
  } = useAuthStore();

  const guestPreferences = useBriefStore((s) => s.guestPreferences);
  const setGuestPreferences = useBriefStore((s) => s.setGuestPreferences);

  const [tab, setTab] = useState<AuthTab>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    void initializeAuth();
  }, [initializeAuth]);

  const handleGoogleSignIn = async () => {
    setNotice(null);
    clearAuthError();
    setSubmitting(true);
    try {
      const ok = await signInWithGoogle();
      const state = useAuthStore.getState();
      if (ok && state.sessionStatus === 'authenticated') {
        router.push(isCmsOwnerEmail(state.user?.email) ? '/cms' : '/');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    clearAuthError();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      if (tab === 'signin') {
        const ok = await signInWithEmail(email.trim(), password);
        if (ok) {
          const currentEmail = useAuthStore.getState().user?.email;
          router.push(isCmsOwnerEmail(currentEmail) ? '/cms' : '/');
        }
      } else if (tab === 'signup') {
        const res = await signUpWithEmail(
          email.trim(),
          password,
          displayName.trim() || undefined
        );
        if (res.ok && res.needsConfirmation) {
          setNotice('Account created. Confirm your email address, then sign in.');
        } else if (res.ok) {
          const currentEmail = useAuthStore.getState().user?.email;
          router.push(isCmsOwnerEmail(currentEmail) ? '/cms' : '/');
        }
      } else {
        const ok = await sendMagicLink(email.trim());
        if (ok) {
          setNotice('Magic link sent. Check your inbox to finish signing in.');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen" style={{ background: 'var(--color-canvas)', color: 'var(--color-ink-body)' }}>
      {/* Top Bar */}
      <header
        className="flex h-14 items-center justify-between border-b px-4 sm:px-8"
        style={{ borderColor: 'var(--color-border)', background: 'var(--color-sidebar)' }}
      >
        <Link
          href="/welcome"
          className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight"
          style={{ color: 'var(--color-ink)' }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/media/mark.svg" alt="BriefReady logo" className="h-7 w-7 rounded-lg" />
          BriefReady
        </Link>

        <div className="flex items-center gap-2">
          <Link
            href="/policies"
            className="hidden items-center rounded-full px-3 py-1.5 text-xs transition-colors hover:bg-white/10 sm:inline-flex"
            style={{ color: 'var(--color-muted)' }}
          >
            Policies
          </Link>
          <Link
            href="/welcome"
            className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs transition-colors hover:bg-white/10"
            style={{ color: 'var(--color-muted)' }}
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Product Home
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors hover:bg-white/10"
            style={{ borderColor: 'var(--color-border-strong)', background: 'var(--color-surface)', color: 'var(--color-ink)' }}
          >
            Open Workspace
          </Link>
        </div>
      </header>

      <main className="mx-auto grid min-h-[calc(100vh-56px)] max-w-6xl grid-cols-1 gap-8 px-4 py-10 lg:grid-cols-12 lg:items-center sm:px-8">
        {/* Left Brand & Security Showcase */}
        <section className="space-y-6 lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-medium" style={{ borderColor: '#2a2a2a', background: '#1a1a1a', color: '#8ab4f8' }}>
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            Google Auth + Workspace RBAC
          </div>

          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl" style={{ color: '#ffffff' }}>
            Sign in to save briefs, lock baselines, and collaborate cleanly.
          </h1>
          <p className="max-w-lg text-sm leading-relaxed" style={{ color: '#9ca3af' }}>
            Authenticate with Google (Firebase Auth with server-side revoked-token checks) or email to sync briefs across your team workspace. Guest sandboxing remains free with zero sign-in required.
          </p>

          <ul className="space-y-3 text-xs">
            {[
              {
                icon: ShieldCheck,
                title: 'Zero Auto-Save Guarantee',
                body: 'Signing in never silently uploads transient guest drafts. You decide when to save to a workspace.',
              },
              {
                icon: Users,
                title: 'Role-Based Workspace Security',
                body: 'Owner, Admin, Editor, and Viewer permissions are enforced server-side and in Postgres RLS.',
              },
              {
                icon: GitBranch,
                title: 'Immutable Baselines & Audit Trail',
                body: 'Lock approved scope snapshots, track change orders with optimistic concurrency, and preserve full history.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.title}
                  className="flex items-start gap-3 rounded-2xl border p-4"
                  style={{ borderColor: '#262626', background: '#181818' }}
                >
                  <span
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border"
                    style={{ borderColor: '#303030', background: '#222222' }}
                  >
                    <Icon className="h-4 w-4" style={{ color: '#8ab4f8' }} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-semibold" style={{ color: '#ffffff' }}>{item.title}</p>
                    <p className="mt-0.5 leading-relaxed" style={{ color: '#9ca3af' }}>{item.body}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Right Sign-In Card */}
        <section className="lg:col-span-6 lg:flex lg:justify-end">
          <div
            className="w-full max-w-md rounded-2xl border p-6 shadow-2xl sm:p-7"
            style={{ borderColor: '#2e2e2e', background: '#1a1a1a' }}
          >
            {sessionStatus === 'authenticated' && user ? (
              <div className="space-y-5 text-center">
                <div
                  className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border"
                  style={{ borderColor: 'var(--color-confirmed-border)', background: 'var(--color-confirmed-soft)' }}
                >
                  <CheckCircle2 className="h-6 w-6" style={{ color: 'var(--color-confirmed)' }} aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold" style={{ color: '#ffffff' }}>
                    Signed in as {user.display_name || user.email}
                  </h2>
                  <p className="mt-1 text-xs" style={{ color: '#9ca3af' }}>
                    {user.email}
                  </p>
                </div>
                <div className="space-y-2.5">
                  <Link
                    href="/"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:brightness-110"
                    style={{ background: 'var(--color-primary-solid)' }}
                  >
                    Open BriefReady Workspace
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium transition-colors hover:bg-white/5"
                    style={{ borderColor: '#333333', color: '#e5e7eb' }}
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    Sign Out
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <div>
                  <h2 className="text-lg font-semibold" style={{ color: '#ffffff' }}>
                    Sign in to BriefReady
                  </h2>
                  <p className="mt-1 text-xs" style={{ color: '#9ca3af' }}>
                    Continue with your Google account or workspace email.
                  </p>
                </div>

                {/* Live Provider Readiness Pills */}
                <div className="flex flex-wrap gap-2 text-[10px]">
                  <span
                    className="rounded-full border px-2.5 py-0.5 font-mono"
                    style={{
                      borderColor: firebaseAuthConfigured ? 'var(--color-confirmed-border)' : '#3a3a3a',
                      color: firebaseAuthConfigured ? 'var(--color-confirmed)' : '#9ca3af',
                    }}
                  >
                    Google Auth: {firebaseAuthConfigured ? 'Ready' : 'Env Required'}
                  </span>
                  <span
                    className="rounded-full border px-2.5 py-0.5 font-mono"
                    style={{
                      borderColor: supabaseAuthConfigured ? 'var(--color-confirmed-border)' : '#3a3a3a',
                      color: supabaseAuthConfigured ? 'var(--color-confirmed)' : '#9ca3af',
                    }}
                  >
                    Email / Magic Link: {supabaseAuthConfigured ? 'Ready' : 'Env Required'}
                  </span>
                </div>

                {/* Primary Google Sign-In Button */}
                <button
                  type="button"
                  disabled={!firebaseAuthConfigured || submitting}
                  onClick={() => void handleGoogleSignIn()}
                  className="flex w-full items-center justify-center gap-2.5 rounded-xl px-4 py-3 text-xs font-semibold transition-all hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
                  style={{ background: '#f1f3f5', color: '#141416' }}
                >
                  <GoogleBrandIcon className="h-4 w-4 shrink-0" />
                  <span>{submitting ? 'Connecting Google...' : 'Continue with Google'}</span>
                </button>

                {!authConfigured && (
                  <div
                    className="flex items-start gap-2.5 rounded-xl border p-3.5 text-xs"
                    style={{
                      borderColor: 'var(--color-unclear-border)',
                      background: 'var(--color-unclear-soft)',
                      color: 'var(--color-unclear)',
                    }}
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <div className="space-y-1">
                      <p className="font-semibold">Cloud auth keys not configured yet</p>
                      <p className="text-[11px] leading-relaxed" style={{ color: '#e5e7eb' }}>
                        Add <code className="font-mono">NEXT_PUBLIC_FIREBASE_API_KEY</code>,{' '}
                        <code className="font-mono">NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN</code>, and{' '}
                        <code className="font-mono">NEXT_PUBLIC_FIREBASE_PROJECT_ID</code> (plus server Admin keys) in{' '}
                        <code className="font-mono">.env.local</code> / Vercel to activate Google Sign-In.
                      </p>
                    </div>
                  </div>
                )}

                {authError && (
                  <div
                    className="rounded-xl border px-3 py-2 text-xs"
                    style={{
                      borderColor: 'var(--color-danger-border)',
                      background: 'var(--color-danger-soft)',
                      color: 'var(--color-danger)',
                    }}
                    role="alert"
                  >
                    {authError}
                  </div>
                )}

                {notice && (
                  <div
                    className="flex items-start gap-2 rounded-xl border px-3 py-2 text-xs"
                    style={{
                      borderColor: 'var(--color-confirmed-border)',
                      background: 'var(--color-confirmed-soft)',
                      color: 'var(--color-confirmed)',
                    }}
                  >
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{notice}</span>
                  </div>
                )}

                {supabaseAuthConfigured && (
                  <>
                    <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider" style={{ color: '#6b7280' }}>
                      <span className="h-px flex-1" style={{ background: '#2a2a2a' }} />
                      <span>or email</span>
                      <span className="h-px flex-1" style={{ background: '#2a2a2a' }} />
                    </div>

                    <div
                      className="grid grid-cols-3 gap-1 rounded-xl border p-1"
                      style={{ borderColor: '#2a2a2a', background: '#141414' }}
                      role="tablist"
                    >
                      {(
                        [
                          { id: 'signin', label: 'Sign In', icon: LogIn },
                          { id: 'signup', label: 'Sign Up', icon: UserPlus },
                          { id: 'magic', label: 'Magic', icon: Mail },
                        ] as const
                      ).map((t) => {
                        const Icon = t.icon;
                        const active = tab === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => {
                              setTab(t.id);
                              setNotice(null);
                              clearAuthError();
                            }}
                            className="flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors"
                            style={{
                              background: active ? '#242424' : 'transparent',
                              color: active ? '#ffffff' : '#9ca3af',
                            }}
                          >
                            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{t.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-3 text-xs">
                      {tab === 'signup' && (
                        <div>
                          <label htmlFor="signin-name" className="mb-1 block font-medium" style={{ color: '#e5e7eb' }}>
                            Display name
                          </label>
                          <input
                            id="signin-name"
                            name="display_name"
                            type="text"
                            value={displayName}
                            onChange={(e) => setDisplayName(e.target.value)}
                            placeholder="Alex Rivera"
                            className="w-full rounded-xl border px-3 py-2 text-xs"
                            style={{ borderColor: '#333333', background: '#242424', color: '#ffffff' }}
                          />
                        </div>
                      )}
                      <div>
                        <label htmlFor="signin-email" className="mb-1 block font-medium" style={{ color: '#e5e7eb' }}>
                          Email address
                        </label>
                        <input
                          id="signin-email"
                          name="email"
                          type="email"
                          required
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@company.com"
                          className="w-full rounded-xl border px-3 py-2 text-xs"
                          style={{ borderColor: '#333333', background: '#242424', color: '#ffffff' }}
                        />
                      </div>
                      {tab !== 'magic' && (
                        <div>
                          <label htmlFor="signin-password" className="mb-1 block font-medium" style={{ color: '#e5e7eb' }}>
                            Password
                          </label>
                          <input
                            id="signin-password"
                            name="password"
                            type="password"
                            required
                            minLength={6}
                            autoComplete={tab === 'signin' ? 'current-password' : 'new-password'}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Minimum 6 characters"
                            className="w-full rounded-xl border px-3 py-2 text-xs"
                            style={{ borderColor: '#333333', background: '#242424', color: '#ffffff' }}
                          />
                        </div>
                      )}
                      <button
                        type="submit"
                        disabled={submitting}
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:brightness-110 disabled:opacity-60"
                        style={{ background: 'var(--color-primary-solid)' }}
                      >
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        {submitting
                          ? 'Working...'
                          : tab === 'signin'
                            ? 'Sign In'
                            : tab === 'signup'
                              ? 'Create Account'
                              : 'Send Magic Link'}
                      </button>
                    </form>
                  </>
                )}

                <div className="space-y-3 border-t pt-4" style={{ borderColor: 'var(--color-border)' }}>
                  <div className="space-y-2 rounded-xl border p-3.5 text-xs" style={{ borderColor: 'var(--color-border)', background: 'var(--color-canvas)' }}>
                    <p className="font-semibold" style={{ color: 'var(--color-ink)' }}>
                      Optional Guest Setup (memory only)
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={guestPreferences.displayName}
                        onChange={(e) => setGuestPreferences({ displayName: e.target.value })}
                        placeholder="Your name (optional)"
                        aria-label="Guest display name"
                        className="rounded-lg border px-2.5 py-1.5 text-xs"
                        style={{ borderColor: 'var(--color-border-strong)', background: 'var(--color-surface)', color: 'var(--color-ink)' }}
                      />
                      <select
                        aria-label="Project niche"
                        value={guestPreferences.niche}
                        onChange={(e) => setGuestPreferences({ niche: e.target.value })}
                        className="rounded-lg border px-2.5 py-1.5 text-xs"
                        style={{ borderColor: 'var(--color-border-strong)', background: 'var(--color-surface)', color: 'var(--color-ink)' }}
                      >
                        <option>Web &amp; App Development</option>
                        <option>Video Editing &amp; Reels</option>
                        <option>Graphic Design &amp; Branding</option>
                        <option>YouTube Thumbnails</option>
                        <option>Mixed Freelance Package</option>
                      </select>
                    </div>
                  </div>
                  <Link
                    href="/"
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-medium transition-colors hover:bg-white/5"
                    style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}
                  >
                    Continue as Guest (Transient Sandbox)
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <p className="text-center text-xs" style={{ color: 'var(--color-muted)' }}>
                    By continuing, review our{' '}
                    <Link href="/policies" className="underline hover:text-white">
                      Terms, Privacy &amp; AI Rules
                    </Link>
                    .
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
