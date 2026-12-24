'use client';

import { Eye } from '@phosphor-icons/react';
import type { DuelView } from '@codeduel/shared';
import { DifficultyLabel, VerdictLabel } from '@/components/verdict';
import { formatClock } from '@/lib/format';
import { useServerNow } from '@/lib/use-now';
import type { FeedItem } from './use-duel';
import { awaitingEarlier, Bout, EarlierPending } from './duel-header';

export function Spectate({ view, feed }: { view: DuelView; feed: FeedItem[] }) {
  const now = useServerNow(250);
  const [a, b] = view.players;
  const solver = awaitingEarlier(view);
  const name = (id: string) => view.players.find((p) => p.id === id);
  return (
    <>
      <Bout view={view} left={a} right={b} now={now} link />
      {solver && (
        <p role="status" className="bout-note">
          <span>
            <EarlierPending solver={solver} />
          </span>
        </p>
      )}
      <div className="page watch">
        <section aria-labelledby="watch-title">
          <h1 id="watch-title" className="h1">
            {view.problem?.title ?? 'Live duel'}
          </h1>
          <p className="facts mt-2.5">
            <DifficultyLabel value={view.difficulty} />
            <span>{view.rated ? 'Rated' : 'Casual'}</span>
            <span className="flex items-center gap-1.5">
              <Eye size={16} aria-hidden /> <span className="num">{view.spectators}</span> watching
            </span>
          </p>
          <div aria-live="polite" className="mt-9">
            <h2 className="h2">Attempts since you arrived</h2>
            {feed.length === 0 ? (
              <p className="text-muted">Nothing yet. Each verdict shows up here as it lands.</p>
            ) : (
              <ol className="feed">
                {feed.map((f) => {
                  const p = name(f.user_id);
                  return (
                    <li key={f.id} data-side={p?.id === a?.id ? 'you' : 'opp'}>
                      <span className="num muted">{view.starts_at ? formatClock(f.at - Date.parse(view.starts_at)) : ''}</span>
                      <span className="name">{p?.username}</span>
                      <VerdictLabel status={f.status} />
                      <span className="num">
                        {f.passed}/{f.total}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </section>
        <aside>
          <h2 className="h3">Why there is no code here</h2>
          <p className="mt-1 text-muted">A spectator could pass it on to the other player. Both editors are shown second by second in the replay, as soon as the duel ends.</p>
        </aside>
      </div>
    </>
  );
}
