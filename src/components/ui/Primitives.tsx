'use client';

import type { ButtonHTMLAttributes, HTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(' ');
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}) {
  const styles = {
    primary: 'bg-[var(--primary)] text-[var(--primary-ink)] border-transparent hover:opacity-90',
    secondary: 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)] hover:border-[var(--border-strong)]',
    ghost: 'bg-transparent text-[var(--muted-foreground)] border-transparent hover:text-[var(--foreground)] hover:bg-[var(--surface-raised)]',
    danger: 'bg-[var(--danger)] text-white border-transparent hover:opacity-90',
  };
  const sizes = {
    sm: 'px-2.5 py-1.5 text-xs',
    md: 'px-3.5 py-2 text-sm',
    lg: 'px-5 py-2.5 text-sm',
  };
  return (
    <button
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-lg border font-medium transition-all duration-150 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed',
        styles[variant],
        sizes[size],
        className
      )}
      {...props}
    />
  );
}

export function IconButton({
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={cx(
        'inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-[var(--muted-foreground)] transition-colors duration-150 hover:border-[var(--border)] hover:bg-[var(--card)] hover:text-[var(--foreground)]',
        className
      )}
      {...props}
    />
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cx(
        'w-full rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2 text-sm text-[var(--foreground)] placeholder-[var(--muted-foreground)] transition-colors duration-150 focus:border-[var(--primary)] focus:outline-none',
        className
      )}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cx(
        'w-full rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2 text-sm text-[var(--foreground)] placeholder-[var(--muted-foreground)] transition-colors duration-150 focus:border-[var(--primary)] focus:outline-none',
        className
      )}
      {...props}
    />
  );
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cx(
        'rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2 text-sm text-[var(--foreground)] transition-colors duration-150 focus:border-[var(--primary)] focus:outline-none',
        className
      )}
      {...props}
    />
  );
}

export function Badge({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: 'neutral' | 'accent' | 'success' | 'warning' | 'danger';
  children: ReactNode;
  className?: string;
}) {
  const tones = {
    neutral: 'border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)]',
    accent: 'border-[var(--primary)]/30 bg-[var(--primary)]/10 text-[var(--primary)]',
    success: 'border-[var(--success)]/30 bg-[var(--success)]/10 text-[var(--success)]',
    warning: 'border-[var(--warning)]/30 bg-[var(--warning)]/10 text-[var(--warning)]',
    danger: 'border-[var(--danger)]/30 bg-[var(--danger)]/10 text-[var(--danger)]',
  };
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium', tones[tone], className)}>
      {children}
    </span>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const initial = (name.trim()[0] ?? 'U').toUpperCase();
  return (
    <span
      className={cx(
        'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] text-xs font-semibold text-[var(--primary-ink)]',
        className
      )}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
}

export function Tabs({
  items,
  value,
  onChange,
}: {
  items: Array<{ id: string; label: string }>;
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div role="tablist" className="inline-flex gap-1 border-b border-[var(--border)]">
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={cx(
              'border-b-2 px-3 py-2 text-sm font-medium transition-colors duration-150',
              active
                ? 'border-[var(--primary)] text-[var(--foreground)]'
                : 'border-transparent text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
            )}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

export function Tooltip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span title={label} className="inline-flex">
      {children}
    </span>
  );
}

export function Dropdown({ trigger, children }: { trigger: ReactNode; children: ReactNode }) {
  return (
    <details className="relative">
      <summary className="list-none cursor-pointer">{trigger}</summary>
      <div className="absolute right-0 z-40 mt-2 min-w-[200px] rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg)] p-1.5 backdrop-blur-md shadow-lg">
        {children}
      </div>
    </details>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={title}>
      <div className="w-full max-w-lg rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-bg)] p-6 shadow-2xl backdrop-blur-xl">
        <div className="mb-4 flex items-center justify-between gap-4 border-b border-[var(--border)] pb-3">
          <h2 className="font-serif text-xl text-[var(--foreground)]">{title}</h2>
          <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Drawer({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="fixed inset-0 bg-black/40" onClick={onClose} aria-hidden="true" />
      <aside className="relative z-10 flex h-full w-72 flex-col border-r border-[var(--border)] bg-[var(--sidebar)] p-4 shadow-xl">
        {children}
      </aside>
    </div>
  );
}

export function Toast({ message, tone = 'neutral' }: { message: string; tone?: 'neutral' | 'success' | 'danger' }) {
  const border = tone === 'success' ? 'border-[var(--success)]' : tone === 'danger' ? 'border-[var(--danger)]' : 'border-[var(--border-strong)]';
  return (
    <div role="status" className={cx('rounded-xl border bg-[var(--glass-bg)] px-4 py-2.5 text-sm text-[var(--foreground)] shadow-lg backdrop-blur-md', border)}>
      {message}
    </div>
  );
}

export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx('animate-pulse rounded-lg bg-[var(--border)]/60', className)} {...props} />;
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--card)]/60 px-6 py-12 text-center">
      <h3 className="font-serif text-xl text-[var(--foreground)]">{title}</h3>
      <p className="mt-2 max-w-md text-sm text-[var(--muted-foreground)]">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
      <div>
        {eyebrow ? <p className="mb-1 text-xs font-medium uppercase tracking-widest text-[var(--brass)]">{eyebrow}</p> : null}
        <h1 className="font-serif text-3xl tracking-tight text-[var(--foreground)]">{title}</h1>
        {description ? <p className="mt-1 max-w-2xl text-sm text-[var(--muted-foreground)]">{description}</p> : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function SectionHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-base font-semibold text-[var(--foreground)]">{title}</h2>
        {description ? <p className="text-xs text-[var(--muted-foreground)]">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function Breadcrumbs({ items }: { items: Array<{ label: string; href?: string }> }) {
  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
      {items.map((item, idx) => (
        <span key={item.label} className="inline-flex items-center gap-2">
          {idx > 0 ? <span aria-hidden="true">/</span> : null}
          {item.href ? (
            <a href={item.href} className="hover:text-[var(--foreground)]">{item.label}</a>
          ) : (
            <span className="font-medium text-[var(--foreground)]">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

export function DataTable({
  headers,
  rows,
}: {
  headers: string[];
  rows: ReactNode[][];
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--card)]">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-[var(--border)] text-xs font-medium uppercase tracking-wider text-[var(--muted-foreground)]">
            {headers.map((h) => (
              <th key={h} className="px-4 py-3">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, rIdx) => (
            <tr key={rIdx} className="border-b border-[var(--border)]/70 last:border-0 hover:bg-[var(--surface-raised)]/60">
              {cells.map((cell, cIdx) => (
                <td key={cIdx} className="px-4 py-3">{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CommandPalette({
  open,
  query,
  onQueryChange,
  onClose,
  items,
}: {
  open: boolean;
  query: string;
  onQueryChange: (v: string) => void;
  onClose: () => void;
  items: Array<{ id: string; label: string; group?: string; onSelect: () => void }>;
}) {
  if (!open) return null;
  const filtered = items.filter((i) => i.label.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-20 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Command palette">
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-bg)] shadow-2xl backdrop-blur-xl">
        <div className="flex items-center gap-2 border-b border-[var(--border)] px-4 py-3">
          <Input value={query} onChange={(e) => onQueryChange(e.target.value)} placeholder="Search pages or switch theme…" autoFocus />
          <Button variant="ghost" size="sm" onClick={onClose}>Esc</Button>
        </div>
        <div className="max-h-72 overflow-y-auto p-2">
          {filtered.length ? filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => { item.onSelect(); onClose(); }}
              className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-[var(--foreground)] hover:bg-[var(--primary)]/10"
            >
              <span>{item.label}</span>
              {item.group ? <span className="text-xs text-[var(--muted-foreground)]">{item.group}</span> : null}
            </button>
          )) : <p className="p-4 text-center text-sm text-[var(--muted-foreground)]">No matching commands.</p>}
        </div>
      </div>
    </div>
  );
}
