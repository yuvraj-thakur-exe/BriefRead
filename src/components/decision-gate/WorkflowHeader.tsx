'use client';

import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  FileSearch,
  GitBranch,
  ListChecks,
  Loader2,
  Sparkles,
  FileText,
} from 'lucide-react';
import type { SaveSyncStatus } from '@/store/decision-workflow-store';

export type WorkflowStep = 'analysis' | 'decisions' | 'requirements' | 'generate' | 'prompt';

interface WorkflowHeaderProps {
  briefId: string;
  projectName?: string;
  currentStep: WorkflowStep;
  saveStatus?: SaveSyncStatus;
  saveError?: string | null;
  onRetrySave?: () => void;
  decisionCompletionPct?: number;
  hasOutdatedPrompt?: boolean;
  onSelectStepTab?: (step: 'decisions' | 'requirements') => void;
}

export function WorkflowHeader({
  briefId,
  projectName,
  currentStep,
  saveStatus = 'idle',
  saveError,
  onRetrySave,
  decisionCompletionPct,
  hasOutdatedPrompt,
  onSelectStepTab,
}: WorkflowHeaderProps) {
  const encodedId = encodeURIComponent(briefId);

  const steps: Array<{
    id: WorkflowStep;
    label: string;
    href: string;
    icon: typeof FileSearch;
  }> = [
    { id: 'analysis', label: 'Analysis', href: '/', icon: FileSearch },
    {
      id: 'decisions',
      label: 'Decisions',
      href: `/briefs/${encodedId}/decisions`,
      icon: GitBranch,
    },
    {
      id: 'requirements',
      label: 'Requirements',
      href: `/briefs/${encodedId}/decisions?tab=requirements`,
      icon: ListChecks,
    },
    {
      id: 'generate',
      label: 'Generate Prompt',
      href: `/briefs/${encodedId}/generate`,
      icon: Sparkles,
    },
    {
      id: 'prompt',
      label: 'Final Prompt',
      href: `/briefs/${encodedId}/prompt`,
      icon: FileText,
    },
  ];

  return (
    <header
      className="sticky top-0 z-20 border-b backdrop-blur no-print"
      style={{
        borderColor: 'var(--color-border)',
        background: 'rgba(25, 25, 25, 0.94)',
      }}
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors hover:bg-white/5"
              style={{
                borderColor: 'var(--color-border-strong)',
                color: 'var(--color-ink)',
              }}
            >
              BriefReady
            </Link>
            <ChevronRight className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--color-muted)' }} aria-hidden="true" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                {projectName ?? `Brief ${briefId}`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {typeof decisionCompletionPct === 'number' && (
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium tabular-nums"
                style={{
                  borderColor: 'var(--color-border-strong)',
                  background: '#222222',
                  color: 'var(--color-ink)',
                }}
              >
                Decisions: {decisionCompletionPct}%
              </span>
            )}

            {hasOutdatedPrompt && (
              <span
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-medium"
                style={{
                  borderColor: 'var(--color-unclear-border)',
                  background: 'var(--color-unclear-soft)',
                  color: 'var(--color-unclear)',
                }}
              >
                <AlertCircle className="h-3 w-3" aria-hidden="true" />
                Prompt outdated
              </span>
            )}

            {saveStatus === 'saving' && (
              <span className="inline-flex items-center gap-1 text-[11px]" style={{ color: 'var(--color-muted)' }}>
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                Saving...
              </span>
            )}
            {saveStatus === 'saved' && (
              <span className="inline-flex items-center gap-1 text-[11px]" style={{ color: 'var(--color-confirmed)' }}>
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                Saved
              </span>
            )}
            {saveStatus === 'error' && (
              <span className="inline-flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--color-missing)' }}>
                <AlertCircle className="h-3 w-3" aria-hidden="true" />
                {saveError ?? 'Save failed'}
                {onRetrySave && (
                  <button
                    type="button"
                    onClick={onRetrySave}
                    className="underline hover:opacity-80"
                  >
                    Retry
                  </button>
                )}
              </span>
            )}
          </div>
        </div>

        <nav aria-label="BriefReady workflow progress" className="flex items-center gap-1 overflow-x-auto pb-0.5">
          {steps.map((step, idx) => {
            const Icon = step.icon;
            const active = currentStep === step.id;
            const isTabOverride =
              onSelectStepTab && (step.id === 'decisions' || step.id === 'requirements');

            const content = (
              <>
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="whitespace-nowrap">{step.label}</span>
              </>
            );

            const className =
              'inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors';
            const style = active
              ? {
                  background: 'var(--color-primary-solid)',
                  color: '#ffffff',
                }
              : {
                  background: 'transparent',
                  color: 'var(--color-muted)',
                  border: '1px solid transparent',
                };

            return (
              <div key={step.id} className="flex shrink-0 items-center gap-1">
                {isTabOverride ? (
                  <button
                    type="button"
                    onClick={() => onSelectStepTab(step.id as 'decisions' | 'requirements')}
                    className={`${className} hover:bg-white/5`}
                    style={style}
                    aria-current={active ? 'step' : undefined}
                  >
                    {content}
                  </button>
                ) : (
                  <Link
                    href={step.href}
                    className={`${className} hover:bg-white/5`}
                    style={style}
                    aria-current={active ? 'step' : undefined}
                  >
                    {content}
                  </Link>
                )}
                {idx < steps.length - 1 && (
                  <ChevronRight
                    className="h-3.5 w-3.5 shrink-0"
                    style={{ color: '#444444' }}
                    aria-hidden="true"
                  />
                )}
              </div>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
