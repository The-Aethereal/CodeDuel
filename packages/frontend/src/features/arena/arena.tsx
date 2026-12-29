'use client';

import { shownName } from '@codeduel/shared';
import Link from 'next/link';
import { PageHeader } from '@/components/page-header';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { LadderTable } from '@/features/profile/leaderboard';
import { formatClock } from '@/lib/format';
import { useActiveDuel, useLeaderboard, useLiveDuels } from '@/lib/queries';
import { useServerNow } from '@/lib/use-now';
import { useSession } from '@/lib/use-session';
import { LiveDuelList, LiveDuelSkeleton } from './live-duels';
import { CreateForm, JoinForm } from './lobby-forms';
import { QueuePanel } from './queue-panel';

function ResumeBanner() {
  const { data: duel } = useActiveDuel();
  const now = useServerNow(1000, !!duel);
  if (!duel) return null;
  const running = duel.phase === 'live' || duel.phase === 'countdown';
  return (
    <section aria-label="Your duel" className="resume">
      <div>
        <p className="h2">{duel.solo ? 'Your run is still going' : running ? 'You have a duel in progress' : 'Your lobby is open'}</p>
        <p>
          {running && duel.ends_at && now ? (
            <>
              {duel.players.map(shownName).join(' against ')},{' '}
              <span className="num strong">{formatClock(Date.parse(duel.ends_at) - now)}</span> left
            </>
          ) : (
            <>
              Room <span className="num strong">{duel.code}</span>. Finish or leave it before
              starting another.
            </>
          )}
        </p>
      </div>
      <ButtonLink variant="primary" href={`/duels/${duel.code}`}>
        {duel.solo ? 'Return to the run' : running ? 'Return to the duel' : 'Open the lobby'}
      </ButtonLink>
    </section>
  );
}

/** The same season standings the rating scope is drawn from. Nothing is shown until someone has played. */
function SeasonTop() {
  const { data } = useLeaderboard('current', 1);
  if (!data || data.items.length === 0) return null;
  return (
    <section>
      <div className="arena-head">
        <h2 className="h2">This season</h2>
        <Link href="/leaderboard" className="arena-more">
          Full leaderboard
        </Link>
      </div>
      <LadderTable entries={data.items.slice(0, 5)} me={data.me} />
    </section>
  );
}

export function Arena() {
  const { status } = useSession();
  const live = useLiveDuels();
  const active = useActiveDuel();
  const blocked = !!active.data;
  return (
    <div className="page arena">
      <PageHeader title="Arena">
        Two people, one problem. The first accepted solution wins. If time runs out, it is a draw.
      </PageHeader>
      <ResumeBanner />
      <p className="fair-link arena-fair">
        Only real people are in this queue. <Link href="/fair-play">How duels are kept fair</Link>
      </p>
      <section aria-label="Find an opponent">
        <QueuePanel blocked={blocked} />
      </section>
      <section className="warm-up">
        <h2 className="h2">Bug Sprint</h2>
        <p>Warm up with five debugging puzzles. A match takes priority if you are in the queue.</p>
        <ButtonLink href="/sprint">Play a sprint</ButtonLink>
      </section>
      <div className="arena-grid">
        <div className="arena-main">
          <section>
            <h2 className="h2">
              Live now
              {live.data && live.data.length > 0 && (
                <span className="arena-count num">{live.data.length}</span>
              )}
            </h2>
            {live.data ? (
              live.data.length > 0 ? (
                <LiveDuelList duels={live.data} />
              ) : (
                <EmptyState className="arena-quiet" title="Nobody is dueling right now">
                  Start one: queue up above, or open a lobby and send the link to a friend.
                </EmptyState>
              )
            ) : live.error ? (
              <ErrorState
                title="Live duels did not load"
                error={live.error}
                onRetry={() => void live.refetch()}
              />
            ) : (
              <LiveDuelSkeleton />
            )}
          </section>
          <SeasonTop />
        </div>
        <aside className="friends">
          <section>
            <h2 className="h2">Join a friend</h2>
            <JoinForm />
          </section>
          <section>
            <h2 className="h2">Open a lobby</h2>
            {status === 'anonymous' ? (
              <p className="muted">With an account you can open a lobby and invite someone.</p>
            ) : (
              <CreateForm disabled={blocked || status !== 'authenticated'} />
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
