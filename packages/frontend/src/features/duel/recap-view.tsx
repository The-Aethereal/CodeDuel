'use client';

import { LANGUAGES, type DuelRecap, type DuelRecapPlayer } from '@codeduel/shared';
import Link from 'next/link';
import { useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CodeEditor } from '@/components/code-editor';
import { Piste } from '@/components/piste';
import { TierMark, UserLink } from '@/components/player';
import { ButtonLink } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/copy-button';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states';
import { DifficultyLabel, VerdictLabel } from '@/components/verdict';
import { ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatDate, formatDelta, formatElapsed, formatMb, formatMs, formatRating, youFirst } from '@/lib/format';
import { fetchDuel, keys, useRecap, useReplay } from '@/lib/queries';
import { useSession } from '@/lib/use-session';
import { recapHeadline } from './recap-text';
import { ReplayPlayer } from './replay-player';
import { RematchButton } from './result';
import { TimelineChart } from './timeline-chart';

function Compare({ recap }: { recap: DuelRecap }) {
  const [a, b] = recap.players;
  if (!a || !b) return null;
  const rows: [string, (p: DuelRecapPlayer) => React.ReactNode][] = [
    ['Tests passed', (p) => `${p.best_passed}/${p.total_tests || '\u2013'}`],
    ['Attempts', (p) => p.attempts],
    ['Solved at', (p) => (p.solved_at_ms === null ? '\u2013' : formatElapsed(p.solved_at_ms))],
    ['Best verdict', (p) => (p.best ? <VerdictLabel status={p.best.status} className="font-sans!" /> : '\u2013')],
    ['Language', (p) => (p.best ? <span className="font-sans!">{LANGUAGES[p.best.language].name}</span> : '\u2013')],
    ['Slowest test', (p) => formatMs(p.best?.exec_time_ms ?? null)],
    ['Peak memory', (p) => formatMb(p.best?.memory_used_mb ?? null)],
    ...(recap.rated
      ? ([
          [
            'Rating after',
            (p) => (
              <>
                {formatRating(p.rating_after)} <span className="text-muted">({formatDelta(p.rating_change)})</span>
              </>
            ),
          ],
        ] as [string, (p: DuelRecapPlayer) => React.ReactNode][])
      : []),
  ];
  return (
    <table className="w-full table-fixed text-sm [overflow-wrap:anywhere]">
      <thead>
        <tr className="border-b border-line [&>th]:h-8 [&>th]:text-left [&>th]:font-medium">
          <th className="w-24 font-normal! sm:w-32">
            <span className="sr-only">Measure</span>
          </th>
          <th className="text-you">{a.username}</th>
          <th className="text-opp">{b.username}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, cell]) => (
          <tr key={label} className="border-b border-line [&>td]:h-8 [&>td]:pr-3">
            <td className="text-xs text-faint">{label}</td>
            <td className="num text-[13px]">{cell(a)}</td>
            <td className="num text-[13px]">{cell(b)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Solutions({ recap }: { recap: DuelRecap }) {
  return (
    <div className="grid min-w-0 grid-cols-1 overflow-hidden rounded-md border border-line md:grid-cols-2 md:divide-x md:divide-line">
      {recap.players.map((p, i) => (
        <section key={p.id} aria-label={`${p.username}'s best solution`} className="min-w-0">
          <header className="flex h-8 items-center gap-2 border-b border-line bg-panel pl-3 pr-1 text-xs">
            <i aria-hidden className={cn('h-3 w-1', i === 0 ? 'bg-you-mark' : 'bg-opp-mark')} />
            <span className="truncate font-medium">{p.username}</span>
            {p.best && <span className="text-faint">{LANGUAGES[p.best.language].name}</span>}
            <span className="ml-auto">{p.source_code && <CopyButton text={p.source_code} label={`Copy ${p.username}'s code`} />}</span>
          </header>
          {p.source_code && p.best ? (
            <CodeEditor className="h-80" compact readOnly label={`${p.username}'s solution`} language={p.best.language} value={p.source_code} />
          ) : (
            <p className="p-4 text-sm text-muted">{p.username} did not submit anything.</p>
          )}
        </section>
      ))}
    </div>
  );
}

export function RecapView({ code, initial, moment }: { moment?: number; code: string; initial: DuelRecap | null }) {
  const session = useSession();
  const qc = useQueryClient();
  const signedIn = session.status === 'authenticated';
  const { data, error, refetch } = useRecap(code, initial);
  const meId = session.user?.id;
  const recap = useMemo(() => data && { ...data, players: youFirst(data.players, meId) }, [data, meId]);
  const replay = useReplay(code, signedIn && !!recap?.has_replay);
  const mine = !!recap?.players.some((p) => p.id === session.user?.id);
  // Only the players can ask for a rematch, so only they need the room's live state.
  const room = useQuery({ queryKey: keys.duel(code), queryFn: () => fetchDuel(code), enabled: mine, refetchInterval: 5_000 });

  if (error && !recap) {
    const status = error instanceof ApiError ? error.status : 0;
    return (
      <div className="page pt-6">
        {status === 404 ? (
          <EmptyState title={`There is no duel with the code ${code}`} action={<ButtonLink href="/duels">Go to the arena</ButtonLink>} />
        ) : status === 409 ? (
          <EmptyState title="This duel has not finished yet" action={<ButtonLink href={`/duels/${code}`}>Watch it live</ButtonLink>}>
            The recap appears as soon as it ends.
          </EmptyState>
        ) : (
          <ErrorState error={error} onRetry={() => void refetch()} />
        )}
      </div>
    );
  }
  if (!recap) {
    return (
      <div className="page pt-8" role="status" aria-label="Loading the recap">
        <Skeleton className="h-8 w-72" />
        <Skeleton className="mt-3 h-4 w-48" />
        <Skeleton className="mt-8 h-7 w-full" />
        <Skeleton className="mt-10 h-52 w-full" />
      </div>
    );
  }
  const [a, b] = recap.players;
  const h = recapHeadline(recap);
  const next = `/duels/${recap.code}/recap` + (moment === undefined ? '' : `?t=${moment}`);
  const url = typeof window === 'undefined' ? '' : window.location.origin + `/duels/${recap.code}/recap`;
  return (
    <div className="page pt-8">
      <header className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{h.title}</h1>
          <p className="mt-1 text-sm text-muted">{h.reason}</p>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
            {recap.problem && (
              <Link href={`/problems/${recap.problem.slug}`} className="text-sm font-medium text-fg hover:underline">
                {recap.problem.title}
              </Link>
            )}
            {recap.problem && <DifficultyLabel value={recap.problem.difficulty} />}
            <span>{recap.rated ? 'Rated' : 'Casual'}</span>
            <span>
              <span className="num">{formatElapsed(recap.elapsed_ms)}</span> of {recap.duration_mins} min
            </span>
            <span>{formatDate(recap.ended_at)}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {signedIn && recap.has_replay && <ButtonLink href="#replay">Watch replay</ButtonLink>}
          {mine && room.data && session.user && <RematchButton view={room.data} meId={session.user.id} onView={(v) => qc.setQueryData(keys.duel(code), v)} />}
          <CopyButton text={url} label="Copy the link">
            Copy link
          </CopyButton>
        </div>
      </header>

      <div className="mt-7">
        <div className="mb-2 flex items-end justify-between gap-4">
          {[a, b].map((p, i) => p && (
            <div key={p.id} className={cn('flex min-w-0 items-center gap-2', i > 0 && 'flex-row-reverse')}>
              <UserLink username={p.username} className={cn('text-lg', i ? 'text-opp' : 'text-you')} />
              <TierMark rating={p.rating_after} className="text-muted" />
              {p.is_winner && <span className="text-xs text-muted">winner</span>}
            </div>
          ))}
        </div>
        <Piste size="lg" total={Math.max(a?.total_tests ?? 0, b?.total_tests ?? 0)} left={a?.best_passed ?? 0} right={b?.best_passed ?? 0} leftName={a?.username ?? ''} rightName={b?.username ?? ''} />
      </div>

      <section className="mt-9 grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)]">
        <div>
          <h2 className="mb-2 text-sm font-semibold">How it went</h2>
          <TimelineChart recap={recap} />
        </div>
        <div>
          <h2 className="mb-1 text-sm font-semibold">Side by side</h2>
          <Compare recap={recap} />
        </div>
      </section>

      <section className="mt-10">
        <h2 className="mb-2 text-sm font-semibold">Best solutions</h2>
        {signedIn ? (
          <Solutions recap={recap} />
        ) : session.status === 'anonymous' ? (
          <div className="border-y border-line">
            <EmptyState title="Sign in to read the code" action={<ButtonLink href={`/login?next=${encodeURIComponent(next)}`}>Sign in</ButtonLink>}>
              Both solutions and the full replay are open to anyone with an account.
            </EmptyState>
          </div>
        ) : (
          <Skeleton className="h-80" />
        )}
      </section>

      {signedIn && recap.has_replay && (
        <section id="replay" className="mt-10 scroll-mt-16">
          <h2 className="mb-2 text-sm font-semibold">Replay</h2>
          {replay.data ? <ReplayPlayer key={`${recap.code}:${moment}`} moment={moment} recap={recap} replay={replay.data} /> : replay.error ? <ErrorState title="The replay did not load" error={replay.error} onRetry={() => void replay.refetch()} /> : <Skeleton className="h-96" />}
        </section>
      )}
    </div>
  );
}
