'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface Tab<T extends string> {
  id: T;
  label: ReactNode;
}

export function TabList<T extends string>({
  label,
  tabs,
  value,
  onChange,
  idBase,
  className,
}: {
  label: string;
  tabs: readonly Tab<T>[];
  value: T;
  onChange: (id: T) => void;
  /** Ties tabs to their panels: panel ids are `${idBase}-panel-${id}`. */
  idBase: string;
  className?: string;
}) {
  const move = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const i = tabs.findIndex((t) => t.id === value);
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    const next = e.key === 'Home' ? tabs[0] : e.key === 'End' ? tabs.at(-1) : step ? tabs[(i + step + tabs.length) % tabs.length] : undefined;
    if (!next) return;
    e.preventDefault();
    onChange(next.id);
    e.currentTarget.querySelector<HTMLElement>(`[data-tab="${next.id}"]`)?.focus();
  };
  return (
    <div role="tablist" aria-label={label} onKeyDown={move} className={cn('flex h-9 min-w-0 items-stretch gap-0.5 overflow-x-auto no-scrollbar', className)}>
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          data-tab={t.id}
          id={`${idBase}-tab-${t.id}`}
          aria-controls={`${idBase}-panel-${t.id}`}
          aria-selected={t.id === value}
          tabIndex={t.id === value ? 0 : -1}
          onClick={() => onChange(t.id)}
          className={cn(
            'relative flex items-center gap-1.5 whitespace-nowrap px-2.5 text-xs transition-colors focus-visible:-outline-offset-2',
            t.id === value
              ? 'text-fg after:absolute after:inset-x-2.5 after:bottom-0 after:h-px after:bg-you-mark'
              : 'text-muted hover:text-fg',
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export const TabPanel = ({ idBase, id, className, children }: { idBase: string; id: string; className?: string; children: ReactNode }) => (
  <div role="tabpanel" id={`${idBase}-panel-${id}`} aria-labelledby={`${idBase}-tab-${id}`} className={className}>
    {children}
  </div>
);
