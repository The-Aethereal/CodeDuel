'use client';

import type { ReactNode } from 'react';
import { WarningCircle } from '@phosphor-icons/react';
import { describeError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Button } from './button';

export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={cn('skeleton', className)} />;

/** Rows with uneven widths, so a loading table already looks like the table it becomes. */
export function SkeletonRows({ rows = 8, className }: { rows?: number; className?: string }) {
  return (
    <div role="status" aria-label="Loading" className={cn('divide-y divide-line', className)}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex h-9 items-center gap-4 px-3">
          <Skeleton className="size-3" />
          <div className="flex-1">
            <div className="skeleton h-3" style={{ width: `${32 + ((i * 37) % 41)}%` }} />
          </div>
          <Skeleton className="h-3 w-12" />
          <Skeleton className="hidden h-3 w-16 sm:block" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ title, children, action, className }: { title: string; children?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-start gap-3 px-4 py-8', className)}>
      <div>
        <p className="text-sm font-medium">{title}</p>
        {children && <div className="mt-1 max-w-[56ch] text-sm text-muted">{children}</div>}
      </div>
      {action}
    </div>
  );
}

export function ErrorState({ error, onRetry, title = 'This did not load', className }: { error: unknown; onRetry?: () => void; title?: string; className?: string }) {
  return (
    <div role="alert" className={cn('flex items-start gap-3 px-4 py-6', className)}>
      <WarningCircle size={18} className="mt-0.5 shrink-0 text-fail" />
      <div>
        <p className="text-sm font-medium">{title}</p>
        <p className="mt-0.5 max-w-[56ch] text-sm text-muted">{describeError(error)}</p>
        {onRetry && (
          <Button size="sm" className="mt-3" onClick={onRetry}>
            Try again
          </Button>
        )}
      </div>
    </div>
  );
}

export const InlineError = ({ error, className }: { error: unknown; className?: string }) =>
  error ? (
    <p role="alert" className={cn('flex items-start gap-1.5 text-xs text-fail', className)}>
      <WarningCircle size={14} className="mt-px shrink-0" />
      <span>{describeError(error)}</span>
    </p>
  ) : null;
