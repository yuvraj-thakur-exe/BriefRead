'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  X,
  Lock,
  Mail,
  UserPlus,
  LogIn,
  Play,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  ExternalLink,
} from 'lucide-react';
import { GoogleBrandIcon } from '@/components/GoogleBrandIcon';
import { isCmsOwnerEmail } from '@/lib/security/cms-client-helper';
import { useAuthStore } from '@/store/auth-store';

type AuthTab = 'signin' | 'signup' | 'magic';

export function AuthModal() {
  const router = useRouter();
  const {
    authModalOpen,
    authModalReason,
    authConfigured,
    firebaseAuthConfigured,
    supabaseAuthConfigured,
    authError,
    setAuthModalOpen,
    clearAuthError,
    signInAsDemo,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    sendMagicLink,
  } = useAuthStore();

  const [tab, setTab] = useState<AuthTab>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!authModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAuthModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [authModalOpen, setAuthModalOpen]);

  if (!authModalOpen) return null;

  const handleClose = () => {
    setNotice(null);
    clearAuthError();
    setAuthModalOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    clearAuthError();
    if (!email.trim()) return;

    setSubmitting(true);
    try {
      if (tab === 'signin') {
        const ok = await signInWithEmail(email.trim(), password);
        if (ok && isCmsOwnerEmail(useAuthStore.getState().user?.email)) {
          handleClose();
          router.push('/cms');
        }
      } else if (tab === 'signup') {
        const res = await signUpWithEmail(
          email.trim(),
          password,
          displayName.trim() || undefined
        );
        if (res.ok && res.needsConfirmation) {
          setNotice(
            'Account created. Check your email to confirm your address, then sign in.'
          );
        } else if (res.ok && isCmsOwnerEmail(useAuthStore.getState().user?.email)) {
          handleClose();
          router.push('/cms');
        }
      } else {
        const ok = await sendMagicLink(email.trim());
        if (ok) {
          setNotice(
            'Magic link sent. Open the link in your email to sign in to this browser.'
          );
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoSignIn = () => {
    setNotice(null);
    clearAuthError();
    signInAsDemo();
  };

  const handleGoogleSignIn = async () => {
    setNotice(null);
    clearAuthError();
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } finally {
      setSubmitting(false);
    }
  };

  const tabs: Array<{ id: AuthTab; label: string; icon: typeof LogIn }> = [
    { id: 'signin', label: 'Sign In', icon: LogIn },
    { id: 'signup', label: 'Create Account', icon: UserPlus },
    { id: 'magic', label: 'Magic Link', icon: Mail },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border p-6 shadow-2xl"
        style={{
          background: '#1f1f1f',
          borderColor: '#333333',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2
              id="auth-modal-title"
              className="flex items-center gap-2 text-base font-semibold"
              style={{ color: 'var(--color-ink)' }}
            >
              <Lock className="h-4 w-4" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
              Workspace Sign In
            </h2>
            <p className="mt-1 text-xs" style={{ color: 'var(--color-muted)' }}>
              {authModalReason ??
                'Sign in to access saved briefs, team workspaces, and baseline locks.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-1.5 transition-colors hover:bg-white/10"
            style={{ color: 'var(--color-muted)' }}
            aria-label="Close sign in dialog"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Zero-Assumption Privacy Reassurance */}
        <div
          className="mb-4 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-[11px]"
          style={{
            borderColor: 'var(--color-border-strong)',
            background: '#282828',
            color: 'var(--color-ink-body)',
          }}
        >
          <ShieldCheck
            className="mt-0.5 h-3.5 w-3.5 shrink-0"
            style={{ color: 'var(--color-confirmed)' }}
            aria-hidden="true"
          />
          <span>
            Signing in never auto-saves your current transient draft. Briefs are persisted
            only when you explicitly click Save to Workspace and confirm.
          </span>
        </div>

        {!authConfigured ? (
          <div className="space-y-4">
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
                <p className="font-semibold">Authentication keys not configured</p>
                <p style={{ color: 'var(--color-ink-body)' }}>
                  Set Firebase Google Auth (<code className="font-mono text-[#fcfcfc]">NEXT_PUBLIC_FIREBASE_*</code>) or Supabase Auth (<code className="font-mono text-[#fcfcfc]">NEXT_PUBLIC_SUPABASE_*</code>) to enable cloud workspaces. You can keep using BriefReady in Transient Sandbox mode with zero data persisted.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDemoSignIn}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors hover:brightness-110"
              style={{
                background: 'var(--color-primary-solid)',
                color: 'var(--color-primary-ink)',
              }}
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              Try Demo Login (demo@briefready.app)
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="w-full rounded-xl border px-4 py-2 text-xs font-medium transition-colors hover:bg-white/5"
              style={{ borderColor: '#333333', color: 'var(--color-muted)' }}
            >
              Continue in Transient Sandbox
            </button>
          </div>
        ) : (
          <>
            {firebaseAuthConfigured && (
              <div className="mb-4 space-y-3">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleGoogleSignIn()}
                  className="flex w-full items-center justify-center gap-2.5 rounded-xl px-4 py-2.5 text-xs font-semibold text-[#141416] transition-colors hover:brightness-95 disabled:opacity-60"
                  style={{ background: '#f1f3f5' }}
                >
                  <GoogleBrandIcon className="h-4 w-4 shrink-0" />
                  <span>{submitting ? 'Connecting Google...' : 'Continue with Google'}</span>
                </button>
                {supabaseAuthConfigured && (
                  <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider" style={{ color: '#6f747c' }}>
                    <span className="h-px flex-1" style={{ background: '#333333' }} />
                    <span>or continue with email</span>
                    <span className="h-px flex-1" style={{ background: '#333333' }} />
                  </div>
                )}
              </div>
            )}

            {authError && (
              <div
                className="mb-3 rounded-xl border px-3 py-2 text-xs"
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
                className="mb-3 flex items-start gap-2 rounded-xl border px-3 py-2 text-xs"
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
                {/* Segmented Tabs */}
                <div
                  className="mb-4 grid grid-cols-3 gap-1 rounded-xl border p-1"
                  style={{ borderColor: '#333333', background: '#191919' }}
                  role="tablist"
                >
                  {tabs.map((t) => {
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
                        className="flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors"
                        style={{
                          background: active ? '#282828' : 'transparent',
                          color: active ? '#fcfcfc' : '#8c8c8c',
                        }}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>

                <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3 text-xs">
              {tab === 'signup' && (
                <div>
                  <label
                    htmlFor="auth-display-name"
                    className="mb-1 block font-medium"
                    style={{ color: 'var(--color-ink)' }}
                  >
                    Display name
                  </label>
                  <input
                    id="auth-display-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full rounded-xl border px-3 py-2 text-xs"
                    style={{
                      borderColor: '#333333',
                      background: '#282828',
                      color: '#fcfcfc',
                    }}
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1 block font-medium"
                  style={{ color: 'var(--color-ink)' }}
                >
                  Email address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full rounded-xl border px-3 py-2 text-xs"
                  style={{
                    borderColor: '#333333',
                    background: '#282828',
                    color: '#fcfcfc',
                  }}
                />
              </div>

              {tab !== 'magic' && (
                <div>
                  <label
                    htmlFor="auth-password"
                    className="mb-1 block font-medium"
                    style={{ color: 'var(--color-ink)' }}
                  >
                    Password
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    autoComplete={tab === 'signin' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-xl border px-3 py-2 text-xs"
                    style={{
                      borderColor: '#333333',
                      background: '#282828',
                      color: '#fcfcfc',
                    }}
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

            <button
              type="button"
              onClick={handleDemoSignIn}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors hover:brightness-110"
              style={{
                background: 'var(--color-primary-solid)',
                color: 'var(--color-primary-ink)',
              }}
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              Try Demo Login (demo@briefready.app)
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="mt-2.5 w-full rounded-xl border px-4 py-2 text-xs font-medium transition-colors hover:bg-white/5"
              style={{ borderColor: '#333333', color: 'var(--color-muted)' }}
            >
              Continue in Transient Sandbox
            </button>

            <div className="mt-3 flex justify-center">
              <Link
                href="/signin"
                onClick={handleClose}
                className="inline-flex items-center gap-1 text-[11px] hover:underline"
                style={{ color: '#8ab4f8' }}
              >
                Open full sign-in page
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
