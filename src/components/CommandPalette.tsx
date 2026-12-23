'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  FileCode2,
  FileSearch,
  GitCompare,
  Globe,
  History,
  Kanban,
  KeyRound,
  LayoutGrid,
  ListChecks,
  LogIn,
  MessageCircle,
  MessageSquareText,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';

export interface CommandPaletteAction {
  id: string;
  label: string;
  group: 'Workspace' | 'Pages';
  hint?: string;
  icon: typeof FileSearch;
  onSelect: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  hasBrief: boolean;
  isOwnerCms: boolean;
  onNavigateView: (
    view:
      | 'home'
      | 'brief'
      | 'plan'
      | 'dod'
      | 'questions'
      | 'plugins'
      | 'change_order'
      | 'blueprint'
      | 'history'
  ) => void;
}

export function CommandPalette({
  open,
  onClose,
  hasBrief,
  isOwnerCms,
  onNavigateView,
}: CommandPaletteProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      setQuery('');
      inputRef.current?.focus();
    }, 10);
    return () => window.clearTimeout(t);
  }, [open]);

  const actions = useMemo<CommandPaletteAction[]>(() => {
    const goView = (
      view:
        | 'home'
        | 'brief'
        | 'plan'
        | 'dod'
        | 'questions'
        | 'plugins'
        | 'change_order'
        | 'blueprint'
        | 'history'
    ) => {
      onNavigateView(view);
      onClose();
    };
    const goRoute = (href: string) => {
      onClose();
      router.push(href);
    };

    const items: CommandPaletteAction[] = [
      { id: 'home', label: 'New Brief Composer', group: 'Workspace', hint: 'Paste or upload', icon: Search, onSelect: () => goView('home') },
      { id: 'brief', label: 'Evidence Brief & Boundaries', group: 'Workspace', hint: hasBrief ? 'Quotes & exclusions' : 'Analyze first', icon: FileSearch, onSelect: () => goView('brief') },
      { id: 'plan', label: 'Action Plan & Solution Options', group: 'Workspace', hint: 'Option A vs B', icon: Kanban, onSelect: () => goView('plan') },
      { id: 'dod', label: 'Definition of Done', group: 'Workspace', hint: 'Verified items only', icon: ListChecks, onSelect: () => goView('dod') },
      { id: 'questions', label: 'Client Questions', group: 'Workspace', hint: '3-format export', icon: MessageSquareText, onSelect: () => goView('questions') },
      { id: 'plugins', label: 'Client Plugins & Reply Matcher', group: 'Workspace', hint: 'WhatsApp / Email / TG', icon: MessageCircle, onSelect: () => goView('plugins') },
      { id: 'change_order', label: 'Change-Order & Pushback Scripts', group: 'Workspace', hint: 'Baseline diff + estimator', icon: GitCompare, onSelect: () => goView('change_order') },
      { id: 'blueprint', label: 'IDE Blueprint (17 Docs)', group: 'Workspace', hint: 'ZIP export', icon: FileCode2, onSelect: () => goView('blueprint') },
      { id: 'history', label: 'Audit Trail & History', group: 'Workspace', icon: History, onSelect: () => goView('history') },
      { id: 'page-freelancer', label: 'Freelancer Studio V2', group: 'Pages', hint: '/freelancer', icon: LayoutGrid, onSelect: () => goRoute('/freelancer') },
      { id: 'page-welcome', label: 'Product Home & Video Tours', group: 'Pages', hint: '/welcome', icon: Globe, onSelect: () => goRoute('/welcome') },
      { id: 'page-policies', label: 'Policies, Privacy & AI Rules', group: 'Pages', hint: '/policies', icon: ShieldCheck, onSelect: () => goRoute('/policies') },
      { id: 'page-signin', label: 'Sign In (Google / Email)', group: 'Pages', hint: '/signin', icon: LogIn, onSelect: () => goRoute('/signin') },
    ];

    if (isOwnerCms) {
      items.push({
        id: 'page-cms',
        label: 'Private API Key Vault CMS',
        group: 'Pages',
        hint: '/cms',
        icon: KeyRound,
        onSelect: () => goRoute('/cms'),
      });
    }

    return items;
  }, [hasBrief, isOwnerCms, onClose, onNavigateView, router]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q) ||
        (a.hint ?? '').toLowerCase().includes(q)
    );
  }, [actions, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-20 backdrop-blur-sm no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Quick command palette"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border shadow-2xl"
        style={{
          borderColor: 'var(--color-border-strong)',
          background: 'var(--color-surface)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-2.5 border-b px-4 py-3"
          style={{ borderColor: 'var(--color-border)' }}
        >
          <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--color-muted)' }} aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && filtered[0]) {
                filtered[0].onSelect();
              }
            }}
            placeholder="Jump to workspace view, plugin, or page..."
            aria-label="Command palette search"
            className="w-full bg-transparent text-sm placeholder:text-[#93a1b8] focus:outline-none"
            style={{ color: 'var(--color-ink)' }}
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 hover:bg-white/10"
            style={{ color: 'var(--color-muted)' }}
            aria-label="Close command palette"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ul className="max-h-80 overflow-y-auto p-2" role="listbox">
          {filtered.length === 0 ? (
            <li className="px-3 py-6 text-center text-xs" style={{ color: 'var(--color-muted)' }}>
              No matching views or pages.
            </li>
          ) : (
            filtered.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={item.onSelect}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-xs transition-colors hover:bg-white/[0.06]"
                    style={{ color: 'var(--color-ink)' }}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
                      <span className="font-medium">{item.label}</span>
                    </span>
                    <span className="flex items-center gap-2 text-xs" style={{ color: 'var(--color-muted)' }}>
                      {item.hint && <span className="hidden sm:inline">{item.hint}</span>}
                      <span
                        className="rounded border px-1.5 py-0.5 text-xs"
                        style={{ borderColor: 'var(--color-border-strong)' }}
                      >
                        {item.group}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>

        <div
          className="flex items-center justify-between border-t px-4 py-2 text-xs"
          style={{ borderColor: 'var(--color-border)', color: 'var(--color-muted)' }}
        >
          <span>Press Enter to open first result</span>
          <span className="font-mono">Ctrl+K / Esc</span>
        </div>
      </div>
    </div>
  );
}
