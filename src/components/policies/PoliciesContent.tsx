'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Database,
  FileText,
  Lock,
  Scale,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

type PolicyKey = 'terms' | 'privacy' | 'storage' | 'ai' | 'acceptable';

interface PolicyDoc {
  key: PolicyKey;
  title: string;
  shortTitle: string;
  icon: typeof FileText;
  updated: string;
  summary: string;
  sections: Array<{ heading: string; body: string }>;
}

const POLICIES: PolicyDoc[] = [
  {
    key: 'terms',
    title: 'Terms of Service',
    shortTitle: 'Terms',
    icon: Scale,
    updated: '2026-12-23',
    summary:
      'BriefReady is a decision-support scoping workspace. Drafts, clauses, and change-order templates are provided for human review and do not constitute legal, financial, or binding contract advice.',
    sections: [
      {
        heading: '1. Nature of Service',
        body: 'BriefReady helps freelancers, agencies, and builders transform informal client messages into structured project briefs, open-decision checklists, and draft scope boundaries. Every output remains editable and requires explicit human review before sharing externally.',
      },
      {
        heading: '2. Draft Clauses & Pricing Boundaries',
        body: 'Boundary clauses, pushback reply templates, and Option A / Option B comparisons are non-binding drafts only. BriefReady never invents legal guarantees, prices, taxes, or delivery commitments; any numbers shown in the Change Cost Calculator come exclusively from your own inputs.',
      },
      {
        heading: '3. Human Approval Requirement',
        body: 'BriefReady never emails clients, messages social platforms, or publishes proposals automatically. Opening WhatsApp, Instagram, Telegram, or Email links only prepares a draft in your own app or clipboard.',
      },
      {
        heading: '4. No Liability for Unreviewed Output',
        body: 'Because substring quote verification confirms textual presence rather than full legal or semantic entailment, you remain responsible for verifying extracted requirements and obtaining written client agreement before starting paid work.',
      },
    ],
  },
  {
    key: 'privacy',
    title: 'Privacy Policy',
    shortTitle: 'Privacy',
    icon: ShieldCheck,
    updated: '2026-12-23',
    summary:
      'Raw client requests are transient by default. API keys stay strictly on the server, and raw client messages are never written to application logs.',
    sections: [
      {
        heading: '1. Data Flow & Live Infrastructure',
        body: 'The static web interface is hosted on Firebase Hosting (briefready-unitycodes.web.app) and communicates with the stateless API backend hosted on Vercel (briefread-api.vercel.app). Analysis requests are transmitted over HTTPS directly to configured AI providers through server-side route handlers.',
      },
      {
        heading: '2. Transient Default Processing',
        body: 'Guest analyses remain in browser memory only and vanish when the tab reloads. BriefReady does not silently save client briefs, attachments, or follow-up replies to any database unless you sign in and explicitly click Save.',
      },
      {
        heading: '3. Authentication & Identity',
        body: 'Optional sign-in uses Firebase Google Authentication (with server-side token verification) and, when configured by an operator, Supabase email/magic-link authentication. Owner access to the private API Key Vault CMS (/cms) is restricted server-side to the authorized owner email.',
      },
      {
        heading: '4. Logging & Secret Redaction',
        body: 'Structured server logs exclude raw client request text, attachments, and API credentials. Only operational metadata (request IDs, durations, provider model IDs, and numeric token counts) is recorded.',
      },
    ],
  },
  {
    key: 'storage',
    title: 'Data Storage & Retention',
    shortTitle: 'Storage',
    icon: Database,
    updated: '2026-12-23',
    summary:
      'Understand exactly what stays in your browser, what moves to optional cloud databases, and how to delete stored records.',
    sections: [
      {
        heading: '1. Browser Memory (Guest Mode)',
        body: 'Unauthenticated guest briefs, task-status overrides, calculator inputs, and optional client contact drafts stay inside your browser session memory. Client plugin contact handles (email, phone, Instagram, Telegram) are only kept locally while you opt in during drafting.',
      },
      {
        heading: '2. Optional Persistent Cloud Stores',
        body: 'When a deployment enables Supabase PostgreSQL and MongoDB Atlas, signed-in workspace members may explicitly save briefs, locked baselines, change orders, and attributed audit logs. When those cloud environment variables are absent, BriefReady honestly operates in transient/stateless mode without faking persistence.',
      },
      {
        heading: '3. File Attachments',
        body: 'Uploaded PDF, DOCX, TXT, image, and audio files are validated (including executable magic-byte blocking) and processed transiently for extraction. Long-term asset storage is enabled only when object storage credentials are configured.',
      },
      {
        heading: '4. Exporting & Deleting Data',
        body: 'You may export briefs as Markdown, JSON, Printable PDF, or a 17-file IDE Blueprint zip at any time. Workspace owners and admins can delete saved briefs directly from the sidebar.',
      },
    ],
  },
  {
    key: 'ai',
    title: 'AI Usage & Quote Integrity',
    shortTitle: 'AI Usage',
    icon: Sparkles,
    updated: '2026-12-23',
    summary:
      'How BriefReady constrains models with Decisions API guardrails, deterministic quote matching, and explicit To be confirmed markers.',
    sections: [
      {
        heading: '1. Zero-Assumption Extraction',
        body: 'Extraction prompts enforce strict schema validation via Zod. Unstated budgets, deadlines, revision caps, hosting ownership, and technical stacks must stay marked To be confirmed instead of being inferred.',
      },
      {
        heading: '2. Deterministic Quote Verification',
        body: 'Every Confirmed requirement is verified server-side against the original client request string. Items with empty or fabricated quotes are automatically downgraded to Unclear or rejected with validation warnings.',
      },
      {
        heading: '3. Substring Proof vs. Semantic Review',
        body: 'A verified substring confirms the client wrote those words; it does not guarantee a paraphrase captured every nuance. Decision signals flag potential overreach and prompt injection, and human review remains mandatory.',
      },
      {
        heading: '4. Server-Only Model Keys & Failover',
        body: 'AI provider API keys (Gemini / OpenRouter / Groq) are stored only in server environment variables or encrypted vault records. The browser never receives provider secrets.',
      },
    ],
  },
  {
    key: 'acceptable',
    title: 'Acceptable Use',
    shortTitle: 'Acceptable Use',
    icon: Lock,
    updated: '2026-12-23',
    summary:
      'Rules for safe, respectful, and lawful use of BriefReady scoping tools and external client handoff links.',
    sections: [
      {
        heading: '1. Lawful Client Data Handling',
        body: 'Only paste client messages or documents you are authorized to review. Avoid submitting highly sensitive personal identifiers, payment card numbers, government IDs, passwords, or private keys into AI extraction requests.',
      },
      {
        heading: '2. No Spam or Automated Outreach',
        body: 'BriefReady prepares human-reviewed messages for WhatsApp, Instagram, Telegram, and Email. You agree not to use exported scripts for unsolicited bulk messaging or deceptive impersonation.',
      },
      {
        heading: '3. Rate Limits & Integrity',
        body: 'Do not attempt to bypass API rate limits, probe private routes such as /cms, or upload executable payloads disguised as project documents. Executable magic bytes (PE, ELF, Mach-O) are blocked automatically.',
      },
    ],
  },
];

export function PoliciesContent() {
  const [activeKey, setActiveKey] = useState<PolicyKey>('privacy');
  const active = POLICIES.find((p) => p.key === activeKey) ?? POLICIES[0]!;
  const ActiveIcon = active.icon;

  return (
    <div className="min-h-screen" style={{ background: 'var(--color-canvas)', color: 'var(--color-ink-body)' }}>
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{ borderColor: 'var(--color-border)', background: 'rgba(16, 20, 31, 0.88)' }}
      >
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight"
            style={{ color: 'var(--color-ink)' }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/media/mark.svg" alt="BriefReady logo" className="h-7 w-7 rounded-lg" />
            BriefReady
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/welcome"
              className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-colors hover:bg-white/5"
              style={{ color: 'var(--color-muted)' }}
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Product Home
            </Link>
            <Link
              href="/"
              className="inline-flex items-center rounded-full px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:brightness-110"
              style={{ background: 'var(--color-primary-solid)' }}
            >
              Open Workspace
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="mb-8 max-w-2xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-primary)' }}>
            Transparency &amp; Governance
          </p>
          <h1 className="text-3xl font-semibold tracking-tight" style={{ color: 'var(--color-ink)' }}>
            Policies, Privacy &amp; AI Boundaries
          </h1>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--color-muted)' }}>
            Clear documentation matching the live BriefReady deployment — no placeholder legal claims, hidden tracking, or silent data retention.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <nav
            aria-label="Policy documents"
            className="flex gap-2 overflow-x-auto pb-2 lg:col-span-3 lg:flex-col lg:overflow-visible"
          >
            {POLICIES.map((doc) => {
              const Icon = doc.icon;
              const isActive = doc.key === activeKey;
              return (
                <button
                  key={doc.key}
                  type="button"
                  onClick={() => setActiveKey(doc.key)}
                  className="flex shrink-0 items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition-colors"
                  style={{
                    borderColor: isActive ? 'var(--color-primary)' : 'var(--color-border)',
                    background: isActive ? 'var(--color-primary-soft)' : 'var(--color-surface)',
                    color: isActive ? 'var(--color-ink)' : 'var(--color-muted)',
                  }}
                >
                  <Icon
                    className="h-4 w-4 shrink-0"
                    style={{ color: isActive ? 'var(--color-primary)' : 'var(--color-muted)' }}
                    aria-hidden="true"
                  />
                  <span>{doc.title}</span>
                </button>
              );
            })}
          </nav>

          <article className="br-card space-y-6 p-6 sm:p-8 lg:col-span-9">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-5" style={{ borderColor: 'var(--color-border)' }}>
              <div className="flex items-start gap-3">
                <span
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border"
                  style={{ borderColor: 'var(--color-border-strong)', background: 'var(--color-surface-elevated)' }}
                >
                  <ActiveIcon className="h-5 w-5" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-xl font-semibold" style={{ color: 'var(--color-ink)' }}>
                    {active.title}
                  </h2>
                  <p className="mt-1 text-xs" style={{ color: 'var(--color-muted)' }}>
                    Last updated {active.updated} · Applies to BriefReady live workspace &amp; API
                  </p>
                </div>
              </div>
              <span
                className="rounded-full border px-2.5 py-1 text-xs font-medium"
                style={{
                  borderColor: 'var(--color-confirmed-border)',
                  background: 'var(--color-confirmed-soft)',
                  color: 'var(--color-confirmed)',
                }}
              >
                Transient Default
              </span>
            </div>

            <div
              className="rounded-xl border p-4 text-sm leading-relaxed"
              style={{
                borderColor: 'var(--color-border-strong)',
                background: 'var(--color-canvas)',
                color: 'var(--color-ink)',
              }}
            >
              {active.summary}
            </div>

            <div className="space-y-5">
              {active.sections.map((sec) => (
                <section key={sec.heading} className="space-y-1.5">
                  <h3 className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                    {sec.heading}
                  </h3>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--color-muted)' }}>
                    {sec.body}
                  </p>
                </section>
              ))}
            </div>
          </article>
        </div>
      </main>
    </div>
  );
}
