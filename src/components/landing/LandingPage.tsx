'use client';

import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileCode2,
  GitBranch,
  HelpCircle,
  LayoutGrid,
  Lock,
  Mic,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { GoogleBrandIcon } from '@/components/GoogleBrandIcon';

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Verbatim Quote Verifier',
    description:
      'Every confirmed requirement must match an exact substring in the client request. Unstated details stay labeled To be confirmed.',
  },
  {
    icon: GitBranch,
    title: 'Decision Gate & Conflicts',
    description:
      'Surface contradictions, missing payment or delivery choices, and vague terms. Human decisions override AI suggestions and version history.',
  },
  {
    icon: FileCode2,
    title: '17-File IDE Blueprint Pack',
    description:
      'Export README.md, MEMORY.md, AGENTS.md, DECISIONS.md, TASKS.md, TESTING.md, .env.example, and 11 architecture docs as one clean .zip.',
  },
  {
    icon: LayoutGrid,
    title: 'Universal Freelancer V2',
    description:
      'Multi-workstream detection across 10+ dynamic categories — YouTube thumbnails, video editing, graphic design, branding, AI, and web apps.',
  },
  {
    icon: Mic,
    title: 'Voice Dictation & Attachments',
    description:
      'Dictate briefs hands-free with automatic post-sentence grammar correction, or drop PDF, DOCX, TXT, image, and audio files in memory.',
  },
  {
    icon: AlertTriangle,
    title: 'Baseline Lock & Change-Order',
    description:
      'Freeze approved scope snapshots and catch later client scope creep with zero invented pricing, fees, or delivery dates.',
  },
];

const WORKFLOW_STEPS = [
  { step: '01', title: 'Paste or Speak', detail: 'Drop raw client messages, PDFs, screenshots, or voice notes.' },
  { step: '02', title: 'Extract & Verify', detail: 'AI extracts scope while deterministic checks verify exact quotes.' },
  { step: '03', title: 'Decision Gate', detail: 'Resolve conflicts, missing choices, and subjective phrasing.' },
  { step: '04', title: 'Approve Scope', detail: 'Edit requirements, add custom items, and lock the baseline.' },
  { step: '05', title: 'Export Blueprint', detail: 'Download 30-section prompts, 17-file IDE packs, or PDFs.' },
];

export function LandingPage() {
  return (
    <div className="min-h-screen" style={{ background: '#121212', color: '#fcfcfc' }}>
      {/* Top Header */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur"
        style={{ borderColor: '#242424', background: 'rgba(18, 18, 18, 0.9)' }}
      >
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/welcome" className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight" style={{ color: '#ffffff' }}>
            <span
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border"
              style={{ borderColor: '#333333', background: '#1f1f1f' }}
            >
              <ShieldCheck className="h-4 w-4" style={{ color: '#8ab4f8' }} aria-hidden="true" />
            </span>
            BriefReady
          </Link>

          <nav className="hidden items-center gap-6 text-xs font-medium md:flex" style={{ color: '#9ca3af' }} aria-label="Primary navigation">
            <a href="#features" className="transition-colors hover:text-white">Features</a>
            <a href="#workflow" className="transition-colors hover:text-white">Workflow</a>
            <a href="#security" className="transition-colors hover:text-white">Security</a>
            <Link href="/freelancer" className="transition-colors hover:text-white">Freelancer Studio</Link>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/signin"
              className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors hover:bg-white/10"
              style={{ borderColor: '#333333', background: '#1a1a1a', color: '#e5e7eb' }}
            >
              <GoogleBrandIcon className="h-3.5 w-3.5" />
              Sign In
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:brightness-110"
              style={{ background: 'var(--color-primary-solid)' }}
            >
              Open App
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-14 sm:px-6 sm:pt-20">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
            <div className="space-y-6 lg:col-span-7">
              <div
                className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-medium"
                style={{ borderColor: '#2a2a2a', background: '#1a1a1a', color: '#8ab4f8' }}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Zero-Assumption Project Scoping Platform
              </div>

              <h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-5xl" style={{ color: '#ffffff' }}>
                Stop quoting ambiguous client requests.
              </h1>

              <p className="max-w-xl text-sm leading-relaxed sm:text-base" style={{ color: '#9ca3af' }}>
                Turn messy emails, PDFs, voice notes, and WhatsApp briefs into verbatim-quoted requirements, Decision Gate approvals, change-order deltas, and 17-file IDE starter packs before writing a single line of code.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:brightness-110"
                  style={{ background: 'var(--color-primary-solid)' }}
                >
                  Start Scoping Free
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Link
                  href="/signin"
                  className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold transition-colors hover:brightness-95"
                  style={{ background: '#f1f3f5', color: '#141416' }}
                >
                  <GoogleBrandIcon className="h-4 w-4" />
                  Continue with Google
                </Link>
                <Link
                  href="/freelancer"
                  className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2.5 text-xs font-medium transition-colors hover:bg-white/5"
                  style={{ borderColor: '#333333', color: '#e5e7eb' }}
                >
                  Freelancer Studio V2
                </Link>
              </div>
            </div>

            {/* Live Evidence Card Preview */}
            <div className="lg:col-span-5">
              <div
                className="space-y-3 rounded-2xl border p-5 shadow-2xl"
                style={{ borderColor: '#2c2c2c', background: '#1a1a1a' }}
              >
                <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: '#262626' }}>
                  <span className="font-mono text-[11px]" style={{ color: '#9ca3af' }}>
                    Evidence Preview · Zero Assumptions
                  </span>
                  <span className="rounded-full px-2 py-0.5 font-mono text-[10px]" style={{ background: '#242424', color: '#34d399' }}>
                    Verified
                  </span>
                </div>

                <div className="flex items-start gap-2.5 rounded-xl border p-3 text-xs" style={{ borderColor: 'var(--color-confirmed-border)', background: 'var(--color-confirmed-soft)' }}>
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--color-confirmed)' }} aria-hidden="true" />
                  <div>
                    <p className="font-semibold" style={{ color: '#ffffff' }}>5-page marketing website</p>
                    <p className="mt-1 font-mono text-[11px]" style={{ color: '#d1d5db' }}>
                      &ldquo;Home, Services, Doctors, Insurance, and Contact&rdquo;
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-xl border p-3 text-xs" style={{ borderColor: 'var(--color-unclear-border)', background: 'var(--color-unclear-soft)' }}>
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--color-unclear)' }} aria-hidden="true" />
                  <div>
                    <p className="font-semibold" style={{ color: '#ffffff' }}>Unclear term: &ldquo;modern &amp; premium&rdquo;</p>
                    <p className="mt-0.5 text-[11px]" style={{ color: '#d1d5db' }}>
                      Flagged for concrete visual direction in Decision Gate.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-xl border p-3 text-xs" style={{ borderColor: '#3a3a3a', background: '#222222' }}>
                  <HelpCircle className="mt-0.5 h-4 w-4 shrink-0" style={{ color: '#9ca3af' }} aria-hidden="true" />
                  <div>
                    <p className="font-semibold" style={{ color: '#ffffff' }}>Budget &amp; Hosting Ownership</p>
                    <p className="mt-0.5 font-mono text-[11px]" style={{ color: '#9ca3af' }}>
                      [OPEN DECISION — ASK BEFORE CODING]
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Grid */}
        <section id="features" className="border-t py-16" style={{ borderColor: '#222222' }}>
          <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#8ab4f8' }}>
                Built for Real Delivery Teams
              </p>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl" style={{ color: '#ffffff' }}>
                Everything needed to move from messy brief to build-ready spec
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => {
                const Icon = f.icon;
                return (
                  <article
                    key={f.title}
                    className="space-y-3 rounded-2xl border p-5 transition-colors hover:border-[#3a3a3a]"
                    style={{ borderColor: '#262626', background: '#181818' }}
                  >
                    <span
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border"
                      style={{ borderColor: '#303030', background: '#222222' }}
                    >
                      <Icon className="h-4 w-4" style={{ color: '#8ab4f8' }} aria-hidden="true" />
                    </span>
                    <h3 className="text-sm font-semibold" style={{ color: '#ffffff' }}>
                      {f.title}
                    </h3>
                    <p className="text-xs leading-relaxed" style={{ color: '#9ca3af' }}>
                      {f.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Workflow */}
        <section id="workflow" className="border-t py-16" style={{ borderColor: '#222222', background: '#151515' }}>
          <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#8ab4f8' }}>
                End-to-End Lifecycle
              </p>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl" style={{ color: '#ffffff' }}>
                Five explicit gates from intake to code
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {WORKFLOW_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-2xl border p-4"
                  style={{ borderColor: '#282828', background: '#1a1a1a' }}
                >
                  <span className="font-mono text-xs font-semibold" style={{ color: '#8ab4f8' }}>
                    {item.step}
                  </span>
                  <h3 className="mt-2 text-sm font-semibold" style={{ color: '#ffffff' }}>
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed" style={{ color: '#9ca3af' }}>
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Security & Privacy */}
        <section id="security" className="border-t py-16" style={{ borderColor: '#222222' }}>
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div
              className="grid grid-cols-1 gap-6 rounded-2xl border p-7 md:grid-cols-12 md:items-center"
              style={{ borderColor: '#2c2c2c', background: '#181818' }}
            >
              <div className="space-y-2 md:col-span-8">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: '#34d399' }}>
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  Privacy-First Architecture
                </div>
                <h2 className="text-xl font-semibold" style={{ color: '#ffffff' }}>
                  Transient by default. Server-only API keys. Human-reviewed output.
                </h2>
                <p className="text-xs leading-relaxed" style={{ color: '#9ca3af' }}>
                  Drafts stay strictly in memory until you choose to save them. BriefReady never exposes LLM credentials to the browser, never logs raw client messages, and never sends outbound emails or quotes automatically.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 md:col-span-4 md:justify-end">
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold text-white hover:brightness-110"
                  style={{ background: 'var(--color-primary-solid)' }}
                >
                  Launch Workspace
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t py-8" style={{ borderColor: '#222222' }}>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs sm:px-6" style={{ color: '#9ca3af' }}>
          <p>BriefReady · Team We Code Coders (Unity Code)</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/" className="hover:text-white">Workspace</Link>
            <Link href="/freelancer" className="hover:text-white">Freelancer Studio</Link>
            <Link href="/signin" className="hover:text-white">Sign In</Link>
            <a
              href="https://github.com/yuvraj-thakur-exe/BriefRead"
              target="_blank"
              rel="noreferrer"
              className="hover:text-white"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
