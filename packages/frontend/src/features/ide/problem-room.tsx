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
      <div className="page pt-6">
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
    <div className="grid flex-1 md:grid-cols-[42fr_58fr] md:divide-x md:divide-line" role="status" aria-label="Loading the problem">
      <div className="p-5 pt-14">
        <Skeleton className="h-6 w-52" />
        <Skeleton className="mb-6 mt-3 h-3 w-64" />
        {[96, 90, 93, 60, 0, 88, 94, 40].map((w, i) => (
          <div key={i} className="skeleton mb-2.5 h-3" style={{ width: `${w}%`, visibility: w ? 'visible' : 'hidden' }} />
        ))}
      </div>
      <div className="hidden p-5 pt-14 md:block">
        {[38, 24, 0, 46, 62, 55].map((w, i) => (
          <div key={i} className="skeleton mb-2.5 h-3" style={{ width: `${w}%`, visibility: w ? 'visible' : 'hidden' }} />
        ))}
      </div>
    </div>
  );
}
