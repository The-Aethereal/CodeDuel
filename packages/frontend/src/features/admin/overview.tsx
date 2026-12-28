'use client';

import { ArrowSquareOut, Pause, Play } from '@phosphor-icons/react';
import { VERDICT_META, type AdminOverview, type Funnel, type QueueCounts } from '@codeduel/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { HourlyChart } from '@/components/charts/hourly-chart';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { ErrorState, Skeleton } from '@/components/ui/states';
import { toast } from '@/components/ui/toast';
import { VerdictLabel } from '@/components/verdict';
import { cn } from '@/lib/cn';
import { apiOrigin } from '@/lib/env';
import { formatAgo, formatCount, formatPercent, plural } from '@/lib/format';
import { adminApi, keys, useOverview } from '@/lib/queries';

const QUEUE_NAMES: Record<string, string> = { 'submission-queue': 'Submissions', 'run-queue': 'Runs', 'duel-clock': 'Duel clock' };

/** How far new players get, and whether they come back. Counted from our own tables, nothing else is recorded. */
function Newcomers({ recent, all }: AdminOverview['funnel']) {
  const share = (n: number, of: number) => (of ? `${formatCount(n)} (${formatPercent(n, of, 0)})` : '-');
  const rows: [string, (f: Funnel) => string][] = [
    ['Signed up', (f) => formatCount(f.signups)],
    ['Solved a problem', (f) => share(f.solved, f.signups)],
    ['Finished a duel or a run', (f) => share(f.dueled, f.signups)],
    ['Solved something on a later day', (f) => share(f.returned, f.signups)],
    ['Came back the next day', (f) => share(f.next_day.came, f.next_day.of)],
    ['Came back in the second week', (f) => share(f.after_a_week.came, f.after_a_week.of)],
  ];
  return (
    <>
      <div className="desk-scroll">
        <table className="table">
          <thead>
            <tr>
              <th>Step</th>
              <th className="r">Last 30 days</th>
              <th className="r">Ever</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, value]) => (
              <tr key={label}>
                <td>{label}</td>
                <td className="num r whitespace-nowrap">{value(recent)}</td>
                <td className="num r whitespace-nowrap">{value(all)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="hint">The last two rows count only accounts that can tell: two days or two weeks old, and with their first day on record. Days are the player&rsquo;s own.</p>
    </>
  );
}

function Queues({ queues }: { queues: QueueCounts[] }) {
  const qc = useQueryClient();
  const act = useMutation({
    mutationFn: (v: { name: string; action: 'pause' | 'resume' | 'retry-failed' | 'clean-failed' }) => adminApi.queueAction(v.name, v.action),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.admin }),
    onError: (e) => toast.error('The queue did not change', e),
  });
  const pending = (name: string, action: string) => act.isPending && act.variables.name === name && act.variables.action === action;
  return (
    <div className="desk-scroll">
      <table className="table min-w-[640px]">
        <thead>
          <tr>
            <th>Queue</th>
            {['Waiting', 'Active', 'Delayed', 'Failed', 'Done'].map((h) => (
              <th key={h} className="r">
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
            <tr key={q.name}>
              <td className="whitespace-nowrap">
                <span className="font-semibold">{QUEUE_NAMES[q.name] ?? q.name}</span>
                {q.paused && (
                  <span className="desk-flag ml-2" data-tone="slow">
                    paused
                  </span>
                )}
              </td>
              <td className={cn('num r', q.waiting > 0 && 'strong')}>{formatCount(q.waiting)}</td>
              <td className={cn('num r', q.active > 0 && 'strong')}>{formatCount(q.active)}</td>
              <td className="num r">{formatCount(q.delayed)}</td>
              <td className={cn('num r', q.failed > 0 && 'desk-alarm')}>{formatCount(q.failed)}</td>
              <td className="num r muted">{formatCount(q.completed)}</td>
              <td>
                <div className="flex justify-end gap-2">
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
                  <Button size="sm" icon={q.paused ? <Play size={14} aria-hidden /> : <Pause size={14} aria-hidden />} pending={pending(q.name, 'pause') || pending(q.name, 'resume')} onClick={() => act.mutate({ name: q.name, action: q.paused ? 'resume' : 'pause' })}>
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
  if (total === 0) return <p className="muted">Nothing was judged in the last 24 hours.</p>;
  return (
    <ul className="desk-mix">
      {data.map((v) => (
        <li key={v.status} title={VERDICT_META[v.status].label}>
          <VerdictLabel status={v.status} className="truncate" />
          <i aria-hidden style={{ transform: `scaleX(${v.count / max})` }} />
          <span className="num r">{formatCount(v.count)}</span>
          <span className="num r muted">{formatPercent(v.count, total, 0)}</span>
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
      <div role="status" aria-label="Loading">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="mt-7 h-24 w-full" />
        <Skeleton className="mt-9 h-44 w-full" />
      </div>
    );
  }
  const stuck = data.workers.length === 0;
  const sum = (k: 'waiting' | 'failed') => data.queues.reduce((n, q) => n + q[k], 0);
  const failed = sum('failed');
  const paused = data.queues.filter((q) => q.paused).length;
  const seats = data.workers.reduce((n, w) => n + w.concurrency, 0);
  const busy = data.workers.reduce((n, w) => n + w.active, 0);
  const now: { label: string; value: number; note?: string; tone?: 'fail' | 'slow' | undefined }[] = [
    { label: 'Judges', value: data.workers.length, note: stuck ? 'none connected' : `${busy} of ${seats} slots busy`, tone: stuck ? 'fail' : undefined },
    { label: 'Jobs waiting', value: sum('waiting'), note: paused ? `${plural(paused, 'queue')} paused` : 'all queues running', tone: paused ? 'slow' : undefined },
    { label: 'Jobs failed', value: failed, note: failed ? 'retry or clear them below' : 'nothing to do', tone: failed ? 'fail' : undefined },
    { label: 'Live duels', value: data.live_duels, note: `${formatCount(data.duels_24h)} in 24 h` },
    { label: 'Online now', value: data.online },
  ];
  const day: [string, string][] = [
    [formatCount(data.submissions_24h), `submissions in 24 h, ${formatPercent(data.accepted_24h, data.submissions_24h, 0)} accepted`],
    [formatCount(data.users), 'users'],
    [formatCount(data.open_reports), data.open_reports === 1 ? 'open report' : 'open reports'],
    [formatCount(data.published_problems), `problems, ${plural(data.problems - data.published_problems, 'draft')}`],
  ];
  return (
    <>
      <PageHeader title="Overview" />
      {stuck && (
        <p role="alert" className="desk-notice" data-tone="fail">
          No judge is running. Submissions wait in the queue until a worker connects.
        </p>
      )}
      <dl className="desk-now">
        {now.map((f) => (
          <div key={f.label} data-tone={f.tone}>
            <dt>{f.label}</dt>
            <dd>
              {formatCount(f.value)}
              {f.note && <span>{f.note}</span>}
            </dd>
          </div>
        ))}
      </dl>
      <dl className="desk-day">
        {day.map(([value, label]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className="num strong">{value}</dd>
          </div>
        ))}
      </dl>
      <section className="desk-section">
        <h2 className="h2">New players</h2>
        <Newcomers recent={data.funnel.recent} all={data.funnel.all} />
      </section>
      <section className="desk-section">
        <div className="desk-section-head">
          <h2 className="h2">Queues</h2>
          <Button size="sm" variant="ghost" icon={<ArrowSquareOut size={16} aria-hidden />} pending={board.isPending} onClick={openBoard}>
            Open the queue board
          </Button>
        </div>
        <Queues queues={data.queues} />
      </section>
      <div className="desk-pair">
        <section className="desk-section">
          <h2 className="h2">Submissions per hour</h2>
          <HourlyChart data={data.hourly} />
        </section>
        <section className="desk-section">
          <h2 className="h2">Verdicts, 24 h</h2>
          <Verdicts data={data.verdicts_24h} />
        </section>
      </div>
      <section className="desk-section">
        <h2 className="h2">Judges</h2>
        {data.workers.length > 0 && (
          <div className="desk-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Host</th>
                  <th className="r">Busy</th>
                  <th className="r wide">Up since</th>
                  <th className="r">Last seen</th>
                </tr>
              </thead>
              <tbody>
                {data.workers.map((w) => (
                  <tr key={w.id}>
                    <td className="num">{w.hostname}</td>
                    <td className="num r">
                      {w.active}/{w.concurrency}
                    </td>
                    <td className="r muted wide">{formatAgo(w.started_at)}</td>
                    <td className="r muted">{formatAgo(w.last_seen)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="hint mt-2">{plural(data.workers.length, 'judge')} connected</p>
      </section>
    </>
  );
}
