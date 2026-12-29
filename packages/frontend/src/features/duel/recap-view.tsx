'use client';

import { DELETED_PREFIX, LANGUAGES, type DuelRecap, type DuelRecapPlayer } from '@codeduel/shared';
import Link from 'next/link';
import { useMemo, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { TierMark, UserLink } from '@/components/player';
import { Button, ButtonLink } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/copy-button';
import { EmptyState, ErrorState, InlineError, Skeleton } from '@/components/ui/states';
import { DifficultyLabel, VerdictLabel } from '@/components/verdict';
import { ApiError } from '@/lib/api';
import { formatDate, formatDelta, formatElapsed, formatMb, formatMs, formatRating, youFirst } from '@/lib/format';
import { fetchDuel, keys, useRecap, useReplay } from '@/lib/queries';
import { useSession } from '@/lib/use-session';
import { ReportButton } from '../report/report';
import { RaceButton, recordedOn } from './race';
import { recapHeadline } from './recap-text';
import { Replay } from './replay-player';
import { RematchButton } from './result';

const DASH = '\u2013';

function Compare({ recap }: { recap: DuelRecap }) {
  const people = recap.players.slice(0, 2); // one of them on a run without a recording
  const rows: [string, (p: DuelRecapPlayer) => ReactNode][] = [
    ['Tests passed', (p) => `${p.best_passed}/${p.total_tests || DASH}`],
    ['Attempts', (p) => p.attempts],
    ['Solved at', (p) => (p.solved_at_ms === null ? DASH : formatElapsed(p.solved_at_ms))],
    ['Best verdict', (p) => (p.best ? <VerdictLabel status={p.best.status} /> : DASH)],
    ['Language', (p) => (p.best ? <span className="compare-word">{LANGUAGES[p.best.language].name}</span> : DASH)],
    ['Slowest test', (p) => formatMs(p.best?.exec_time_ms ?? null)],
    ['Peak memory', (p) => formatMb(p.best?.memory_used_mb ?? null)],
  ];
  if (recap.rated) {
    rows.push([
      'Rating after',
      (p) => (
        <>
          {formatRating(p.rating_after)} <span className="muted">{formatDelta(p.rating_change)}</span>
        </>
      ),
    ]);
  }
  return (
    <table className="table compare">
      <thead>
        <tr>
          <th>
            <span className="sr-only">Measure</span>
          </th>
          {people.map((p, i) => (
            <th key={p.id} className={i ? 'opp' : 'you'}>
              <span className="compare-name">
                <UserLink username={p.username} />
                <TierMark rating={p.rating_after} />
              </span>
              {p.ghost && <span className="ghost-tag">{recordedOn(p.ghost.recorded_at)}</span>}
              {p.is_winner && <span className="compare-won">winner</span>}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, cell]) => (
          <tr key={label}>
            <td className="muted">{label}</td>
            {people.map((p) => (
              <td key={p.id} className="num">
                {cell(p)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The same words as `recapHeadline`, with each name in its player's colour. */
function Headline({ recap }: { recap: DuelRecap }) {
  if (recap.solo) return <h1 className="display-2" data-long>{recapHeadline(recap).title}</h1>;
  const winner = recap.players.findIndex((p) => p.is_winner);
  const name = (i: number) => <span className={i ? 'opp' : 'you'}>{recap.players[i]?.username}</span>;
  const long = Math.max(...recap.players.map((p) => p.username.length)) > 13;
  return (
    <h1 className="display-2" data-long={long || undefined}>
      {winner < 0 ? (
        <>
          {name(0)} and {name(1)} drew
        </>
      ) : (
        <>
          {name(winner)} beat {name(1 - winner)}
        </>
      )}
    </h1>
  );
}

export function RecapView({ code, initial, moment }: { code: string; initial: DuelRecap | null; moment?: number | undefined }) {
  const session = useSession();
  const qc = useQueryClient();
  const signedIn = session.status === 'authenticated';
  const { data, error, refetch } = useRecap(code, initial);
  const meId = session.user?.id;
  const recap = useMemo(() => data && { ...data, players: youFirst(data.players, meId) }, [data, meId]);
  const replay = useReplay(code, signedIn && !!recap?.has_replay && !recap.code_locked);
  const mine = !!recap?.players.some((p) => p.id === session.user?.id);
  // Only the players can ask for a rematch, so only they need the room's live state.
  const room = useQuery({ queryKey: keys.duel(code), queryFn: () => fetchDuel(code), enabled: mine && !recap?.solo, refetchInterval: 5_000 });

  if (error && !recap) {
    const status = error instanceof ApiError ? error.status : 0;
    return (
      <div className="page">
        {status === 404 ? (
          <EmptyState className="recap-missing" title={`There is no duel with the code ${code}`} action={<ButtonLink href="/duels">Go to the arena</ButtonLink>} />
        ) : error instanceof ApiError && error.code === 'ROOM_CLOSED' ? (
          <EmptyState className="recap-missing" title="This lobby was closed" action={<ButtonLink href="/duels">Go to the arena</ButtonLink>}>
            Everyone left before a duel began, so there is nothing to look back on.
          </EmptyState>
        ) : status === 403 ? (
          signedIn ? (
            <EmptyState className="recap-missing" title="Locked while you race" action={<ButtonLink href="/duels">Go to the arena</ButtonLink>}>
              This duel was on the problem you are solving, and it would give the recording away. It opens again after your run.
            </EmptyState>
          ) : (
            <EmptyState className="recap-missing" title="Somebody is racing this recording" action={<ButtonLink href={`/login?next=${encodeURIComponent(`/duels/${code}/recap`)}`}>Sign in</ButtonLink>}>
              Until they are done, only players who are signed in can see how it went.
            </EmptyState>
          )
        ) : status === 409 ? (
          <EmptyState className="recap-missing" title="This duel has not finished yet" action={<ButtonLink href={`/duels/${code}`}>Watch it live</ButtonLink>}>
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
      <div className="page" role="status" aria-label="Loading the recap">
        <Skeleton className="h-14 w-full max-w-2xl" />
        <Skeleton className="mt-4 h-5 w-64" />
        <Skeleton className="mt-16 h-8 w-full" />
        <div className="recap-grid">
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      </div>
    );
  }
  const h = recapHeadline(recap);
  const url = typeof window === 'undefined' ? '' : window.location.origin + `/duels/${recap.code}/recap`;
  // Someone sent here to see one moment still lands on it after signing in.
  const next = `/duels/${recap.code}/recap${moment === undefined ? '' : `?t=${moment}`}`;
  const signedOut = session.status === 'anonymous';
  // The recap a visitor's server rendered carries no code. A signed-in one arrives a moment later.
  const codeless = recap.players.every((p) => p.source_code === null) && recap.players.some((p) => p.best);
  return (
    <div className="page recap">
      <header className="recap-head">
        <div>
          <Headline recap={recap} />
          <p>{h.reason}</p>
        </div>
        <div className="actions">
          {recap.players.some((p) => p.id === meId && p.solved_at_ms !== null) && <RaceButton want={{ own: recap.code }}>Race yourself on this</RaceButton>}
          {mine && !recap.solo && room.data && session.user && <RematchButton view={room.data} meId={session.user.id} onView={(v) => qc.setQueryData(keys.duel(code), v)} />}
          <CopyButton text={url} label="Copy the link">
            Copy link
          </CopyButton>
          {!recap.solo && <ReportButton target={{ duel: recap.code, players: recap.players.filter((p) => p.id !== meId && !p.username.startsWith(DELETED_PREFIX)).map((p) => p.username) }}>Report a player</ReportButton>}
        </div>
      </header>
      <p className="facts recap-facts">
        {recap.problem && <Link href={`/problems/${recap.problem.slug}`}>{recap.problem.title}</Link>}
        {recap.problem && <DifficultyLabel value={recap.problem.difficulty} />}
        <span>{recap.solo ? 'Run' : recap.rated ? 'Rated' : 'Casual'}</span>
        <span>
          <span className="num strong">{formatElapsed(recap.elapsed_ms)}</span> of {recap.duration_mins} min
        </span>
        <span>{formatDate(recap.ended_at)}</span>
      </p>
      <Replay
        key={`${recap.code}:${moment}`}
        moment={moment}
        recap={recap}
        replay={replay.data}
        aside={<Compare recap={recap} />}
        status={
          !recap.has_replay ? (
            <p className="muted">No replay was recorded for this duel.</p>
          ) : signedOut ? (
            <p className="muted">Sign in to replay both editors, in step with the score.</p>
          ) : recap.code_locked ? (
            <p className="muted">The replay is locked while your duel is running.</p>
          ) : replay.error ? (
            <>
              <InlineError error={replay.error} />
              <Button size="sm" onClick={() => void replay.refetch()}>
                Load the replay again
              </Button>
            </>
          ) : (
            <p role="status" className="muted blink">
              Loading the replay
            </p>
          )
        }
        locked={
          signedOut ? (
            <EmptyState className="code-locked" title="Sign in to read the code" action={<div className="actions"><ButtonLink href={`/signup?next=${encodeURIComponent(next)}`}>Create an account</ButtonLink><ButtonLink variant="ghost" href={`/login?next=${encodeURIComponent(next)}`}>Sign in</ButtonLink></div>}>
              Both solutions and the full replay are open to anyone with an account.
            </EmptyState>
          ) : recap.code_locked ? (
            <EmptyState className="code-locked" title="Locked while you duel" action={<ButtonLink href="/duels">Go to the arena</ButtonLink>}>
              This code could give your problem away. It opens again as soon as your duel is over.
            </EmptyState>
          ) : codeless ? (
            <Skeleton className="h-96" />
          ) : null
        }
      />
    </div>
  );
}
