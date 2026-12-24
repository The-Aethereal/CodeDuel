'use client';

import { PageHeader } from '@/components/page-header';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { formatClock } from '@/lib/format';
import { useActiveDuel, useLiveDuels } from '@/lib/queries';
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
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-l-2 border-you-mark bg-you-wash px-4 py-3">
      <div>
        <p className="text-sm font-medium">{running ? 'You have a duel in progress' : 'Your lobby is open'}</p>
        <p className="text-sm text-muted">
          {running && duel.ends_at && now ? (
            <>
              {duel.players.map((p) => p.username).join(' against ')}, <span className="num text-fg">{formatClock(Date.parse(duel.ends_at) - now)}</span> left
            </>
          ) : (
            <>
              Room <span className="num text-fg">{duel.code}</span>. Finish or leave it before starting another.
            </>
          )}
        </p>
      </div>
      <ButtonLink variant="primary" href={`/duels/${duel.code}`}>
        {running ? 'Return to the duel' : 'Open the lobby'}
      </ButtonLink>
    </div>
  );
}

export function Arena() {
  const { status } = useSession();
  const live = useLiveDuels();
  const active = useActiveDuel();
  const blocked = !!active.data;
  return (
    <div className="page">
      <PageHeader title="Arena">Two people, one problem. The first accepted solution wins. If time runs out, it is a draw.</PageHeader>
      <ResumeBanner />
      <div className="grid items-start gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-10">
          <section aria-label="Find an opponent">
            <QueuePanel blocked={blocked} />
          </section>
          <section className="flex flex-wrap items-center justify-between gap-3 border-y border-line bg-panel px-4 py-4">
            <div>
              <h2 className="text-sm font-semibold">Bug Sprint</h2>
              <p className="mt-1 text-sm text-muted">Warm up with five debugging puzzles. A match takes priority if you’re in the queue.</p>
            </div>
            <ButtonLink href="/sprint">Play a sprint</ButtonLink>
          </section>
          <section>
            <div className="mb-2 flex items-baseline justify-between">
              <h2 className="text-sm font-semibold">Live now</h2>
              {live.data && live.data.length > 0 && <span className="num text-xs text-muted">{live.data.length}</span>}
            </div>
            {live.data ? (
              live.data.length > 0 ? (
                <LiveDuelList duels={live.data} />
              ) : (
                <div className="border-y border-line">
                  <EmptyState title="Nobody is dueling right now">Start one: queue up above, or open a lobby and send the link to a friend.</EmptyState>
                </div>
              )
            ) : live.error ? (
              <ErrorState title="Live duels did not load" error={live.error} onRetry={() => void live.refetch()} />
            ) : (
              <LiveDuelSkeleton />
            )}
          </section>
        </div>
        <aside className="flex flex-col gap-8 lg:border-l lg:border-line lg:pl-8">
          <section>
            <h2 className="mb-3 text-sm font-semibold">Join a friend</h2>
            <JoinForm />
          </section>
          <section className="border-t border-line pt-6">
            <h2 className="mb-3 text-sm font-semibold">Open a lobby</h2>
            {status === 'anonymous' ? (
              <p className="text-sm text-muted">Sign in to open a lobby and invite someone.</p>
            ) : (
              <CreateForm disabled={blocked || status !== 'authenticated'} />
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
