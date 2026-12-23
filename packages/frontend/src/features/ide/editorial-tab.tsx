'use client';

import { useState } from 'react';
import type { ProblemDetail } from '@codeduel/shared';
import { Markdown } from '@/components/markdown';
import { Button } from '@/components/ui/button';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useEditorial } from '@/lib/queries';

export function EditorialTab({ problem }: { problem: ProblemDetail }) {
  const [revealed, setRevealed] = useState(problem.user_status === 'solved');
  const { data, error, refetch } = useEditorial(problem.slug, revealed && problem.has_editorial);
  if (!problem.has_editorial) return <EmptyState title="No editorial yet">Nobody has written up the solution to this problem.</EmptyState>;
  if (!revealed) {
    return (
      <EmptyState title="The editorial gives the solution away" action={<Button onClick={() => setRevealed(true)}>Show the editorial</Button>}>
        You have not solved this one yet. A stress test often finds the mistake without spoiling the idea.
      </EmptyState>
    );
  }
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) {
    return (
      <div className="flex flex-col gap-3 p-5" role="status" aria-label="Loading the editorial">
        {[92, 80, 86, 40, 90, 70].map((w, i) => (
          <div key={i} className={`skeleton h-3 ${i === 3 ? 'mb-3' : ''}`} style={{ width: `${w}%` }} />
        ))}
      </div>
    );
  }
  return <Markdown className="px-5 pb-10 pt-4">{data.content}</Markdown>;
}
