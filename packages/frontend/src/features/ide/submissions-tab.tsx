'use client';

import { LANGUAGES, effectiveLimits, type LanguageId, type ProblemDetail } from '@codeduel/shared';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { CodeEditor } from '@/components/code-editor';
import { Button, ButtonLink } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/copy-button';
import { Dialog } from '@/components/ui/dialog';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState, Skeleton, SkeletonRows } from '@/components/ui/states';
import { VerdictLabel } from '@/components/verdict';
import { formatAgo, formatMb, formatMs } from '@/lib/format';
import { submissionOptions, useSubmissions } from '@/lib/queries';
import { useSession } from '@/lib/use-session';
import { SubmissionPanel } from './run-panel';

type Restore = (language: LanguageId, source: string) => void;

function SubmissionDialog({ id, problem, onClose, onRestore }: { id: string | null; problem: ProblemDetail; onClose: () => void; onRestore: Restore }) {
  const { data, error, refetch } = useQuery({ ...submissionOptions(id ?? ''), enabled: id !== null });
  return (
    <Dialog
      open={id !== null}
      onClose={onClose}
      wide
      title={data ? `${LANGUAGES[data.language].name}, ${formatAgo(data.submitted_at)}` : 'Submission'}
      footer={
        data && (
          <>
            <CopyButton text={data.source_code} label="Copy code">
              Copy code
            </CopyButton>
            <Button
              variant="primary"
              onClick={() => {
                onRestore(data.language, data.source_code);
                onClose();
              }}
            >
              Restore this code
            </Button>
          </>
        )
      }
    >
      {error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : !data ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-80" />
          <Skeleton className="h-40" />
        </div>
      ) : (
        <div className="-m-4 grid lg:grid-cols-2 lg:divide-x lg:divide-line">
          <CodeEditor className="h-[46dvh] border-b border-line lg:h-[62dvh] lg:border-b-0" compact readOnly label="Submitted code" language={data.language} value={data.source_code} />
          <div className="relative overflow-y-auto lg:h-[62dvh]">
            <SubmissionPanel
              checker={problem.checker_type}
              limits={effectiveLimits(data.language, problem)}
              isActive={false}
              isUsed
              error={null}
              emptyText=""
              progress={{
                id: data.id,
                status: data.status,
                passed: data.passed_tests,
                total: data.total_tests,
                tests: Object.fromEntries(data.results.map((r) => [r.index, { verdict: r.status, exec_time_ms: r.exec_time_ms ?? 0 }])),
                detail: data,
              }}
            />
          </div>
        </div>
      )}
    </Dialog>
  );
}

export function SubmissionsTab({ problem, duelCode, onRestore }: { problem: ProblemDetail; duelCode?: string | undefined; onRestore: Restore }) {
  const { status } = useSession();
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const { data, error, refetch } = useSubmissions(problem.id, page);
  if (status === 'anonymous') {
    return (
      <EmptyState title="Sign in to see your submissions" action={<ButtonLink href={`/login?next=/problems/${problem.slug}`}>Sign in</ButtonLink>}>
        Every attempt is kept with its verdict and code, so you can go back to an earlier version.
      </EmptyState>
    );
  }
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) return <SkeletonRows rows={6} />;
  const items = duelCode ? data.items.filter((s) => s.duel_code === duelCode) : data.items;
  if (items.length === 0) {
    return <EmptyState title="No submissions yet">{duelCode ? 'Your attempts in this duel will be listed here.' : 'Submit a solution and it will be listed here with its verdict and code.'}</EmptyState>;
  }
  return (
    <div className="@container">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-faint">
          <tr className="border-b border-line [&>th]:h-8 [&>th]:px-3 [&>th]:font-normal">
            <th>Verdict</th>
            <th className="text-right">Tests</th>
            <th className="hidden text-right @md:table-cell">Time</th>
            <th className="hidden text-right @md:table-cell">Memory</th>
            <th>Language</th>
            <th className="text-right">When</th>
          </tr>
        </thead>
        <tbody>
          {items.map((s) => (
            <tr key={s.id} className="group relative border-b border-line hover:bg-hover [&>td]:h-9 [&>td]:px-3">
              <td>
                <button type="button" className="text-left after:absolute after:inset-0" onClick={() => setOpen(s.id)}>
                  <VerdictLabel status={s.status} />
                </button>
              </td>
              <td className="num text-right text-xs text-muted">
                {s.passed_tests}/{s.total_tests}
              </td>
              <td className="num hidden text-right text-xs text-muted @md:table-cell">{formatMs(s.exec_time_ms)}</td>
              <td className="num hidden text-right text-xs text-muted @md:table-cell">{formatMb(s.memory_used_mb)}</td>
              <td className="text-xs text-muted">{LANGUAGES[s.language].name}</td>
              <td className="whitespace-nowrap text-right text-xs text-muted">{formatAgo(s.submitted_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="px-3">
        <Pagination page={page} limit={data.limit} total={data.total} onPage={setPage} />
      </div>
      <SubmissionDialog id={open} problem={problem} onClose={() => setOpen(null)} onRestore={onRestore} />
    </div>
  );
}
