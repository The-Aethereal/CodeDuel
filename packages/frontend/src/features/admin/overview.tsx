'use client';

import { ArrowSquareOut, Pause, Play } from '@phosphor-icons/react';
import { VERDICT_META, type AdminOverview, type QueueCounts } from '@codeduel/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { HourlyChart } from '@/components/charts/hourly-chart';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { ErrorState, Skeleton } from '@/components/ui/states';
import { toast } from '@/components/ui/toast';
import { VerdictLabel } from '@/components/verdict';
import { apiOrigin } from '@/lib/env';
import { formatAgo, formatCount, formatPercent, plural } from '@/lib/format';
import { adminApi, keys, useOverview } from '@/lib/queries';

const QUEUE_NAMES: Record<string, string> = { 'submission-queue': 'Submissions', 'run-queue': 'Runs', 'duel-clock': 'Duel clock' };

function Queues({ queues }: { queues: QueueCounts[] }) {
  const qc = useQueryClient();
  const act = useMutation({
    mutationFn: (v: { name: string; action: 'pause' | 'resume' | 'retry-failed' | 'clean-failed' }) => adminApi.queueAction(v.name, v.action),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.admin }),
    onError: (e) => toast.error('The queue did not change', e),
  });
  const pending = (name: string, action: string) => act.isPending && act.variables.name === name && act.variables.action === action;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[620px] text-sm">
        <thead className="text-left text-xs text-faint">
          <tr className="border-y border-line [&>th]:h-8 [&>th]:pr-4 [&>th]:font-normal">
            <th>Queue</th>
            {['Waiting', 'Active', 'Delayed', 'Failed', 'Done'].map((h) => (
              <th key={h} className="text-right">
                {h}
              </th>
            ))}
            <th>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {queues.map((q) => (
            <tr key={q.name} className="border-b border-line [&>td]:h-10 [&>td]:pr-4">
              <td>
                {QUEUE_NAMES[q.name] ?? q.name}
                {q.paused && <span className="ml-2 text-xs text-slow">paused</span>}
              </td>
              <td className="num text-right">{formatCount(q.waiting)}</td>
              <td className="num text-right">{formatCount(q.active)}</td>
              <td className="num text-right">{formatCount(q.delayed)}</td>
              <td className={`num text-right ${q.failed ? 'text-fail' : ''}`}>{formatCount(q.failed)}</td>
              <td className="num text-right text-muted">{formatCount(q.completed)}</td>
              <td className="pr-0!">
                <div className="flex justify-end gap-1.5">
                  {q.failed > 0 && (
                    <>
                      <Button size="sm" pending={pending(q.name, 'retry-failed')} onClick={() => act.mutate({ name: q.name, action: 'retry-failed' })}>
                        Retry failed
                      </Button>
                      <Button size="sm" variant="ghost" pending={pending(q.name, 'clean-failed')} onClick={() => act.mutate({ name: q.name, action: 'clean-failed' })}>
                        Clear failed
                      </Button>
                    </>
                  )}
                  <Button size="sm" icon={q.paused ? <Play size={13} /> : <Pause size={13} />} pending={pending(q.name, 'pause') || pending(q.name, 'resume')} onClick={() => act.mutate({ name: q.name, action: q.paused ? 'resume' : 'pause' })}>
                    {q.paused ? 'Resume' : 'Pause'}
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Verdicts({ data }: { data: AdminOverview['verdicts_24h'] }) {
  const total = data.reduce((n, v) => n + v.count, 0);
  const max = Math.max(1, ...data.map((v) => v.count));
  if (total === 0) return <p className="text-sm text-muted">Nothing was judged in the last 24 hours.</p>;
  return (
    <ul>
      {data.map((v) => (
        <li key={v.status} title={VERDICT_META[v.status].label} className="grid h-7 grid-cols-[130px_1fr_44px_44px] items-center gap-3 text-xs">
          <VerdictLabel status={v.status} className="truncate animate-none!" />
          <span aria-hidden className="h-2 overflow-hidden">
            <i className="block h-full origin-left rounded-r-sm bg-control" style={{ transform: `scaleX(${v.count / max})` }} />
          </span>
          <span className="num text-right">{formatCount(v.count)}</span>
          <span className="num text-right text-faint">{formatPercent(v.count, total, 0)}</span>
        </li>
      ))}
    </ul>
  );
}

export function Overview() {
  const { data, error, refetch } = useOverview();
  const board = useMutation({
    mutationFn: adminApi.queuesSession,
    onError: (e) => toast.error('The queue board did not open', e),
  });
  const openBoard = () => {
    // Opened now, while the click still counts as a user gesture; pointed at the board once we have the cookie.
    const tab = window.open('', '_blank');
    board.mutate(undefined, {
      onSuccess: ({ url }) => {
        if (tab) {
          tab.opener = null;
          tab.location.href = new URL(url, apiOrigin()).href;
        } else toast.error('Your browser blocked the new tab. Allow pop-ups for this site and try again.');
      },
      onError: () => tab?.close(),
    });
  };
  if (error && !data) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) {
    return (
      <div className="pt-7" role="status" aria-label="Loading">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="mt-6 h-14 w-full" />
        <Skeleton className="mt-8 h-40 w-full" />
      </div>
    );
  }
  const figures: [string, string, string?][] = [
    ['Online now', formatCount(data.online)],
    ['Live duels', formatCount(data.live_duels), `${formatCount(data.duels_24h)} today`],
    ['Submissions, 24 h', formatCount(data.submissions_24h), `${formatPercent(data.accepted_24h, data.submissions_24h, 0)} accepted`],
    ['Users', formatCount(data.users)],
    ['Problems', formatCount(data.published_problems), `${data.problems - data.published_problems} drafts`],
  ];
  const stuck = data.workers.length === 0;
  return (
    <>
      <PageHeader title="Overview" />
      {stuck && (
        <p role="alert" className="mb-5 border-l-2 border-fail bg-fail-wash px-4 py-2.5 text-sm">
          No judge is running. Submissions wait in the queue until a worker connects.
        </p>
      )}
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:flex sm:flex-wrap sm:gap-x-10 border-y border-line py-4">
        {figures.map(([label, value, note]) => (
          <div key={label} className="min-w-24">
            <dt className="text-xs text-faint">{label}</dt>
            <dd className="font-mono text-lg font-semibold">
              {value}
              {note && <span className="ml-2 font-sans text-xs font-normal text-muted">{note}</span>}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-8 grid items-start gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section>
          <h2 className="mb-2 text-sm font-semibold">Submissions per hour</h2>
          <HourlyChart data={data.hourly} />
        </section>
        <section>
          <h2 className="mb-2 text-sm font-semibold">Verdicts, 24 h</h2>
          <Verdicts data={data.verdicts_24h} />
        </section>
      </div>
      <section className="mt-9">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Queues</h2>
          <Button size="sm" variant="ghost" icon={<ArrowSquareOut size={14} />} pending={board.isPending} onClick={openBoard}>
            Open the queue board
          </Button>
        </div>
        <Queues queues={data.queues} />
      </section>
      <section className="mt-9">
        <h2 className="mb-2 text-sm font-semibold">Judges</h2>
        {data.workers.length > 0 && (
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-faint">
              <tr className="border-y border-line [&>th]:h-8 [&>th]:font-normal">
                <th>Host</th>
                <th className="text-right">Busy</th>
                <th className="text-right">Up since</th>
                <th className="text-right">Last seen</th>
              </tr>
            </thead>
            <tbody>
              {data.workers.map((w) => (
                <tr key={w.id} className="border-b border-line [&>td]:h-9">
                  <td className="num text-xs">{w.hostname}</td>
                  <td className="num text-right text-xs">
                    {w.active}/{w.concurrency}
                  </td>
                  <td className="text-right text-xs text-muted">{formatAgo(w.started_at)}</td>
                  <td className="text-right text-xs text-muted">{formatAgo(w.last_seen)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="mt-2 text-xs text-faint">{plural(data.workers.length, 'judge')} connected</p>
      </section>
    </>
  );
}
