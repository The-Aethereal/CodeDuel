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
        <div className="attempt-split">
          <CodeEditor className="code-ground" compact readOnly label="Submitted code" language={data.language} value={data.source_code} />
          <div className="relative">
            <SubmissionPanel
              checker={problem.checker_type}
              limits={effectiveLimits(data.language, problem)}
              isActive={false}
              isUsed
              error={null}
              emptyText=""
              progress={{
                id: data.id,
                ahead: null,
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
      <EmptyState title="With an account your attempts are kept" action={<ButtonLink href={`/signup?next=/problems/${problem.slug}`}>Create an account</ButtonLink>}>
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
    <div>
      <table className="table attempts">
        <thead>
          <tr>
            <th>Verdict</th>
            <th className="r">Tests</th>
            <th className="r extra">Time</th>
            <th className="r extra">Memory</th>
            <th>Language</th>
            <th className="r">When</th>
          </tr>
        </thead>
        <tbody>
          {items.map((s) => (
            <tr key={s.id}>
              <td>
                <button type="button" onClick={() => setOpen(s.id)}>
                  <VerdictLabel status={s.status} />
                </button>
              </td>
              <td className="num r">
                {s.passed_tests}/{s.total_tests}
              </td>
              <td className="num r extra">{formatMs(s.exec_time_ms)}</td>
              <td className="num r extra">{formatMb(s.memory_used_mb)}</td>
              <td className="muted">{LANGUAGES[s.language].name}</td>
              <td className="r muted whitespace-nowrap">{formatAgo(s.submitted_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="px-4">
        <Pagination page={page} limit={data.limit} total={data.total} onPage={setPage} />
      </div>
      <SubmissionDialog id={open} problem={problem} onClose={() => setOpen(null)} onRestore={onRestore} />
    </div>
  );
}
