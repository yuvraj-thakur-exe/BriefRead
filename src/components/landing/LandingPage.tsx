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
  MessageCircle,
  Mic,
  PlayCircle,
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
    title: 'Decision Gate & Exclusions',
    description:
      'Surface contradictions, vague terms, explicit Not Included exclusions, and 5 draft-only boundary clauses before work starts.',
  },
  {
    icon: MessageCircle,
    title: 'Client Plugins & Reply Matcher',
    description:
      'Export 3-format clarification drafts for WhatsApp, Email, Instagram, or Telegram, then match pasted replies with quote verification.',
  },
  {
    icon: FileCode2,
    title: '17-File IDE Blueprint Pack',
    description:
      'Export README.md, MEMORY.md, AGENTS.md, DECISIONS.md, TASKS.md, TESTING.md, .env.example, and architecture docs as one clean zip.',
  },
  {
    icon: LayoutGrid,
    title: 'Universal Freelancer V2',
    description:
      'Multi-workstream detection across YouTube thumbnails, video editing, graphic design, branding, AI workflows, and web apps.',
  },
  {
    icon: AlertTriangle,
    title: 'Baseline Lock & 3-Tone Pushback',
    description:
      'Freeze approved scope, detect scope creep, copy collaborative/professional/firm scripts, and compute changes from your own rates.',
  },
];

const WORKFLOW_STEPS = [
  { step: '01', title: 'Paste or Speak', detail: 'Drop raw client messages, PDFs, screenshots, or voice notes.' },
  { step: '02', title: 'Extract & Verify', detail: 'AI extracts scope while deterministic checks verify exact quotes.' },
  { step: '03', title: 'Align & Clarify', detail: 'Compare Option A vs B, send 3-format drafts, match client replies.' },
  { step: '04', title: 'Lock & Protect', detail: 'Pin baseline scope, exclusions, draft clauses, and change-order math.' },
  { step: '05', title: 'Export Blueprint', detail: 'Download 30-section prompts, 17-file IDE packs, or print-ready PDFs.' },
];

const PRODUCT_TOURS = [
  {
    id: 'overview',
    title: 'Workspace Overview Tour',
    duration: 'Silent captioned walkthrough',
    description: 'See how BriefReady turns a raw informal brief into verified requirements, open decisions, and clear boundaries.',
    videoSrc: '/media/briefread-overview.mp4',
    posterSrc: '/media/briefread-overview.png',
    captionSrc: '/media/briefread-overview.vtt',
  },
  {
    id: 'workflow',
    title: 'End-to-End Scoping Workflow',
    duration: 'Silent captioned walkthrough',
    description: 'Follow the full loop from extraction and Option A/B planning to client reply matching and baseline protection.',
    videoSrc: '/media/briefread-workflow.mp4',
    posterSrc: '/media/briefread-workflow.png',
    captionSrc: '/media/briefread-workflow.vtt',
  },
];

export function LandingPage() {
  return (
    <div className="min-h-screen" style={{ background: 'var(--color-canvas)', color: 'var(--color-ink-body)' }}>
      {/* Top Header */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{ borderColor: 'var(--color-border)', background: 'rgba(16, 20, 31, 0.88)' }}
      >
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/welcome"
            className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight"
            style={{ color: 'var(--color-ink)' }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/media/mark.svg" alt="BriefReady logo" className="h-7 w-7 rounded-lg" />
            BriefReady
          </Link>

          <nav
            className="hidden items-center gap-6 text-xs font-medium md:flex"
            style={{ color: 'var(--color-muted)' }}
            aria-label="Primary navigation"
          >
            <a href="#tours" className="transition-colors hover:text-white">Tours</a>
            <a href="#features" className="transition-colors hover:text-white">Features</a>
            <a href="#workflow" className="transition-colors hover:text-white">Workflow</a>
            <Link href="/freelancer" className="transition-colors hover:text-white">Freelancer Studio</Link>
            <Link href="/policies" className="transition-colors hover:text-white">Policies</Link>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/signin"
              className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors hover:bg-white/10"
              style={{
                borderColor: 'var(--color-border-strong)',
                background: 'var(--color-surface)',
                color: 'var(--color-ink)',
              }}
            >
              <GoogleBrandIcon className="h-3.5 w-3.5" />
              Sign In
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:brightness-110"
              style={{ background: 'var(--color-primary-solid)' }}
            >
              Open Studio
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 pb-14 pt-12 sm:px-6 sm:pt-18">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
            <div className="space-y-6 lg:col-span-7">
              <div
                className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium"
                style={{
                  borderColor: 'var(--color-border-strong)',
                  background: 'var(--color-primary-soft)',
                  color: 'var(--color-primary)',
                }}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Zero-Assumption AI Scoping Studio
              </div>

              <h1
                className="text-4xl font-semibold leading-tight tracking-tight sm:text-5xl"
                style={{ color: 'var(--color-ink)' }}
              >
                Turn messy client briefs into quote-verified specs.
              </h1>

              <p
                className="max-w-xl text-sm leading-relaxed sm:text-base"
                style={{ color: 'var(--color-muted)' }}
              >
                Transform emails, PDFs, voice notes, and chat threads into verbatim-quoted requirements, Option A vs Option B plans, client reply matchers, scope-protection clauses, and 17-file IDE blueprints before committing a quote.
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
                  style={{ background: '#f8fafc', color: '#10141f' }}
                >
                  <GoogleBrandIcon className="h-4 w-4" />
                  Continue with Google
                </Link>
                <Link
                  href="/freelancer"
                  className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2.5 text-xs font-medium transition-colors hover:bg-white/5"
                  style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}
                >
                  Freelancer Studio V2
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs" style={{ color: 'var(--color-muted)' }}>
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5" style={{ color: 'var(--color-confirmed)' }} aria-hidden="true" />
                  Transient by default
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Mic className="h-3.5 w-3.5" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
                  Voice &amp; multimodal intake
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5" style={{ color: 'var(--color-confirmed)' }} aria-hidden="true" />
                  Zero auto-send guarantee
                </span>
              </div>
            </div>

            {/* Right Evidence Preview + Vector Backdrop */}
            <div className="lg:col-span-5">
              <div
                className="space-y-3 rounded-2xl border p-5 shadow-2xl"
                style={{
                  borderColor: 'var(--color-border-strong)',
                  background: 'var(--color-surface)',
                }}
              >
                <div className="overflow-hidden rounded-xl border" style={{ borderColor: 'var(--color-border)' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/media/hero.svg"
                    alt="BriefReady structured scope preview artwork"
                    className="h-32 w-full object-cover"
                  />
                </div>

                <div className="flex items-center justify-between border-b pb-2.5" style={{ borderColor: 'var(--color-border)' }}>
                  <span className="font-mono text-xs" style={{ color: 'var(--color-muted)' }}>
                    Evidence Preview · v2.0
                  </span>
                  <span
                    className="rounded-full border px-2 py-0.5 font-mono text-xs"
                    style={{
                      borderColor: 'var(--color-confirmed-border)',
                      background: 'var(--color-confirmed-soft)',
                      color: 'var(--color-confirmed)',
                    }}
                  >
                    Verified
                  </span>
                </div>

                <div
                  className="flex items-start gap-2.5 rounded-xl border p-3 text-xs"
                  style={{ borderColor: 'var(--color-confirmed-border)', background: 'var(--color-confirmed-soft)' }}
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--color-confirmed)' }} aria-hidden="true" />
                  <div>
                    <p className="font-semibold" style={{ color: 'var(--color-ink)' }}>5-page marketing website</p>
                    <p className="mt-1 font-mono text-xs" style={{ color: 'var(--color-ink-body)' }}>
                      &ldquo;Home, Services, Doctors, Insurance, and Contact&rdquo;
                    </p>
                  </div>
                </div>

                <div
                  className="flex items-start gap-2.5 rounded-xl border p-3 text-xs"
                  style={{ borderColor: 'var(--color-unclear-border)', background: 'var(--color-unclear-soft)' }}
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--color-unclear)' }} aria-hidden="true" />
                  <div>
                    <p className="font-semibold" style={{ color: 'var(--color-ink)' }}>Unclear term: &ldquo;modern &amp; premium&rdquo;</p>
                    <p className="mt-0.5 text-xs" style={{ color: 'var(--color-ink-body)' }}>
                      Flagged for concrete references before quoting.
                    </p>
                  </div>
                </div>

                <div
                  className="flex items-start gap-2.5 rounded-xl border p-3 text-xs"
                  style={{ borderColor: 'var(--color-border-strong)', background: 'var(--color-canvas)' }}
                >
                  <HelpCircle className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--color-muted)' }} aria-hidden="true" />
                  <div>
                    <p className="font-semibold" style={{ color: 'var(--color-ink)' }}>Budget &amp; Hosting Ownership</p>
                    <p className="mt-0.5 font-mono text-xs" style={{ color: 'var(--color-muted)' }}>
                      To be confirmed
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Captioned Product Tour Videos */}
        <section id="tours" className="border-t py-14" style={{ borderColor: 'var(--color-border)' }}>
          <div className="mx-auto max-w-6xl space-y-8 px-4 sm:px-6">
            <div className="max-w-2xl space-y-2">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-primary)' }}>
                <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Guided Walkthroughs
              </p>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl" style={{ color: 'var(--color-ink)' }}>
                Watch BriefReady in action
              </h2>
              <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
                Captioned silent previews — press play to inspect the scoping workflow and evidence guardrails.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {PRODUCT_TOURS.map((tour) => (
                <article key={tour.id} className="br-card br-interactive-card overflow-hidden">
                  <div className="aspect-video w-full bg-black">
                    <video
                      controls
                      preload="metadata"
                      poster={tour.posterSrc}
                      className="h-full w-full object-cover"
                    >
                      <source src={tour.videoSrc} type="video/mp4" />
                      <track
                        kind="captions"
                        src={tour.captionSrc}
                        srcLang="en"
                        label="English captions"
                        default
                      />
                    </video>
                  </div>
                  <div className="space-y-1.5 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                        {tour.title}
                      </h3>
                      <span
                        className="rounded-full border px-2 py-0.5 text-xs"
                        style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-muted)' }}
                      >
                        {tour.duration}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--color-muted)' }}>
                      {tour.description}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Feature Grid */}
        <section id="features" className="border-t py-14" style={{ borderColor: 'var(--color-border)' }}>
          <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-primary)' }}>
                Built for Real Delivery Teams
              </p>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl" style={{ color: 'var(--color-ink)' }}>
                Everything needed to move from messy brief to build-ready spec
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => {
                const Icon = f.icon;
                return (
                  <article
                    key={f.title}
                    className="br-card br-interactive-card space-y-3 p-5"
                  >
                    <span
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border"
                      style={{
                        borderColor: 'var(--color-border-strong)',
                        background: 'var(--color-surface-elevated)',
                      }}
                    >
                      <Icon className="h-4 w-4" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
                    </span>
                    <h3 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                      {f.title}
                    </h3>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--color-muted)' }}>
                      {f.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Workflow */}
        <section
          id="workflow"
          className="border-t py-14"
          style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface-subtle)' }}
        >
          <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-primary)' }}>
                End-to-End Lifecycle
              </p>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl" style={{ color: 'var(--color-ink)' }}>
                Five explicit gates from intake to code
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {WORKFLOW_STEPS.map((item) => (
                <div key={item.step} className="br-card p-4">
                  <span className="font-mono text-xs font-semibold" style={{ color: 'var(--color-primary)' }}>
                    {item.step}
                  </span>
                  <h3 className="mt-2 text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--color-muted)' }}>
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Security & Privacy */}
        <section id="security" className="border-t py-14" style={{ borderColor: 'var(--color-border)' }}>
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="br-card grid grid-cols-1 gap-6 p-7 md:grid-cols-12 md:items-center">
              <div className="space-y-2 md:col-span-8">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--color-confirmed)' }}>
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  Privacy-First Architecture
                </div>
                <h2 className="text-xl font-semibold" style={{ color: 'var(--color-ink)' }}>
                  Transient by default. Server-only API keys. Human-reviewed output.
                </h2>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--color-muted)' }}>
                  Guest drafts stay strictly in browser memory. BriefReady never exposes LLM credentials to the browser, never logs raw client messages, and never sends outbound emails or social messages automatically.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 md:col-span-4 md:justify-end">
                <Link
                  href="/policies"
                  className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2.5 text-xs font-medium transition-colors hover:bg-white/5"
                  style={{ borderColor: 'var(--color-border-strong)', color: 'var(--color-ink)' }}
                >
                  Read Policies
                </Link>
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold text-white hover:brightness-110"
                  style={{ background: 'var(--color-primary-solid)' }}
                >
                  Launch Studio
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t py-8" style={{ borderColor: 'var(--color-border)' }}>
        <div
          className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs sm:px-6"
          style={{ color: 'var(--color-muted)' }}
        >
          <p>BriefReady · Team We Code Coders (Unity Code)</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/" className="hover:text-white">Workspace</Link>
            <Link href="/freelancer" className="hover:text-white">Freelancer Studio</Link>
            <Link href="/policies" className="hover:text-white">Policies &amp; Privacy</Link>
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
