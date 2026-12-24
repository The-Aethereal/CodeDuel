'use client';

import type { ProblemDetail } from '@codeduel/shared';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states';
import { ApiError } from '@/lib/api';
import { useProblem } from '@/lib/queries';
import { Workspace } from './workspace';

export function ProblemRoom({ slug, initial }: { slug: string; initial: ProblemDetail | null }) {
  const { data, error, refetch } = useProblem(slug, initial);
  if (data) return <Workspace problem={data} />;
  if (error) {
    return (
      <div className="page">
        {error instanceof ApiError && (error.status === 404 || error.status === 400) ? (
          <EmptyState title="There is no problem at this address" action={<ButtonLink href="/problems">Browse problems</ButtonLink>}>
            It may have been renamed or taken down.
          </EmptyState>
        ) : (
          <ErrorState title="The problem did not load" error={error} onRetry={() => void refetch()} />
        )}
      </div>
    );
  }
  return (
    <div className="workspace" role="status" aria-label="Loading the problem">
      <div className="bench flex! gap-[var(--pane-gap,1px)]">
        <div className="pane flex-[42]">
          <div className="pane-bar" />
          <div className="p-6">
            <Skeleton className="h-7 w-64 max-w-full" />
            <Skeleton className="mb-8 mt-4 h-3.5 w-56 max-w-full" />
            {[96, 90, 93, 60, 0, 88, 94, 40].map((w, i) => (
              <div key={i} className="skeleton mb-3.5 h-3.5" style={{ width: `${w}%`, visibility: w ? 'visible' : 'hidden' }} />
            ))}
          </div>
        </div>
        <div className="pane flex-[58] max-md:hidden!">
          <div className="pane-bar" />
          <div className="code-ground p-6">
            {[38, 24, 0, 46, 62, 55].map((w, i) => (
              <div key={i} className="skeleton mb-3 h-3" style={{ width: `${w}%`, visibility: w ? 'visible' : 'hidden' }} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
