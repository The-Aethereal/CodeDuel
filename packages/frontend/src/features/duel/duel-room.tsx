'use client';

import { useCallback, useEffect, useState } from 'react';
import { preloadEditor } from '@/components/code-editor';
import { ButtonLink } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states';
import { ApiError } from '@/lib/api';
import { useProblem } from '@/lib/queries';
import { useInterval } from '@/lib/use-interval';
import { useServerNow } from '@/lib/use-now';
import { Workspace } from '../ide/workspace';
import { Countdown } from './countdown';
import { DuelHeader } from './duel-header';
import { Lobby } from './lobby';
import { OutcomeStrip, ResultSummary } from './result';
import { Spectate } from './spectate';
import { useDuel } from './use-duel';
import { useTelemetry } from './use-telemetry';

function RoomSkeleton() {
  return (
    <div className="page room" role="status" aria-label="Loading the duel">
      <Skeleton className="h-5 w-24" />
      <Skeleton className="mt-4 h-24 w-full max-w-xl" />
      <Skeleton className="mt-14 h-28 w-full" />
      <Skeleton className="mt-8 h-6 w-64" />
    </div>
  );
}

export function DuelRoom({ code }: { code: string }) {
  const duel = useDuel(code);
  const { view, apply, userId, refetch } = duel;
  const isPlayer = !!userId && !!view?.players.some((p) => p.id === userId);
  const phase = view?.phase;
  const live = phase === 'live';
  const { onSource, onPaste } = useTelemetry(code, live && isPlayer);
  const problem = useProblem(isPlayer || live ? view?.problem?.slug : undefined);

  // Someone who was here when it ended keeps their code on screen under the result.
  const [sawLive, setSawLive] = useState(false);
  if (live && isPlayer && !sawLive) setSawLive(true);
  const [dismissed, setDismissed] = useState(false);

  const now = useServerNow(1000, live);
  const overdue = live && !!view?.ends_at && now > Date.parse(view.ends_at) + 1500;
  const poll = useCallback(() => void refetch(), [refetch]);

  const waiting = isPlayer && (phase === 'lobby' || phase === 'countdown');
  useEffect(() => {
    if (waiting) preloadEditor();
  }, [waiting]);

  if (duel.error) {
    const missing = duel.error instanceof ApiError && (duel.error.status === 404 || duel.error.status === 400);
    const forbidden = duel.error instanceof ApiError && duel.error.status === 403;
    return (
      <div className="page">
        {duel.error instanceof ApiError && duel.error.code === 'LOCKED' ? (
          <EmptyState title="Locked while you race" action={<ButtonLink href="/duels">Go to the arena</ButtonLink>}>
            This duel was on the problem you are solving. It opens again after your run.
          </EmptyState>
        ) : missing || forbidden ? (
          <EmptyState
            title={missing ? `There is no duel with the code ${code}` : 'This duel is private'}
            action={<ButtonLink href="/duels">Go to the arena</ButtonLink>}
          >
            {missing ? 'Check the code with whoever sent it. A lobby closes when everyone has left it, or after two hours without a start.' : 'The players turned spectators off. The recap is public once the duel has finished.'}
          </EmptyState>
        ) : (
          <ErrorState title="The duel did not load" error={duel.error} onRetry={poll} />
        )}
      </div>
    );
  }
  if (!view || !duel.ready) return <RoomSkeleton />;

  switch (view.phase) {
    case 'lobby':
      return <Lobby view={view} meId={userId} onView={apply} />;
    case 'countdown':
      return <Countdown view={view} meId={userId} onDue={poll} />;
    case 'cancelled':
      return (
        <div className="page">
          <EmptyState title="This lobby was closed" action={<ButtonLink href="/duels">Go to the arena</ButtonLink>}>
            Everyone left, or it was idle for two hours.
          </EmptyState>
        </div>
      );
    case 'live':
    case 'finished':
      break;
  }

  if (isPlayer && sawLive) {
    const header = <DuelHeader view={view} meId={userId} connection={duel.connection} onView={apply} outcome={view.phase === 'finished' && dismissed && <OutcomeStrip view={view} meId={userId} onView={apply} />} />;
    return (
      <>
        {overdue && <Poll every={2_000} run={poll} />}
        {problem.data ? (
          <Workspace problem={problem.data} duel={{ code, running: live, onSource, onPaste }} header={header} />
        ) : (
          <div className="flex flex-1 flex-col">
            {header}
            {problem.error ? (
              <ErrorState title="The problem did not load" error={problem.error} onRetry={() => void problem.refetch()} />
            ) : (
              <div className="p-5" role="status" aria-label="Loading the problem">
                <Skeleton className="h-6 w-56" />
                <Skeleton className="mt-5 h-3 w-96 max-w-full" />
                <Skeleton className="mt-2.5 h-3 w-80 max-w-full" />
              </div>
            )}
            {!view.problem && <Poll every={1_000} run={poll} />}
          </div>
        )}
        <Dialog open={view.phase === 'finished' && !dismissed} onClose={() => setDismissed(true)} title={view.solo ? 'Run over' : 'Duel over'}>
          <ResultSummary view={view} meId={userId} onView={apply} />
        </Dialog>
      </>
    );
  }
  if (view.phase === 'finished') {
    return (
      <div className="page verdict-page">
        <h1 className="label">
          Duel {view.code}
          {view.problem && `, ${view.problem.title}`}
        </h1>
        <ResultSummary view={view} meId={userId} onView={apply} />
      </div>
    );
  }
  return (
    <>
      {overdue && <Poll every={2_000} run={poll} />}
      <Spectate view={view} feed={duel.feed} />
    </>
  );
}

/** Asks again on a timer while mounted: a safety net for the few transitions a lost message could hide. */
function Poll({ every, run }: { every: number; run: () => void }) {
  useInterval(run, every);
  return null;
}
