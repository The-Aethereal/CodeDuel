'use client';

import type { Leaderboard, LiveDuel } from '@codeduel/shared';
import Link from 'next/link';
import { TierMark, UserLink } from '@/components/player';
import { ButtonLink } from '@/components/ui/button';
import { LiveDuelList } from '@/features/arena/live-duels';
import { formatRating } from '@/lib/format';
import { useLiveDuels } from '@/lib/queries';
import { Apart } from './apart';

/** Real activity or nothing: when the API is quiet or away, the page simply has one section less. */
export function LiveNow({ initial, top }: { initial: LiveDuel[] | null; top: Leaderboard | null }) {
  const live = useLiveDuels(initial, 15_000).data ?? [];
  const players = top?.items ?? [];
  if (live.length === 0 && players.length === 0) return null;
  return (
    <section className="now" data-alone={players.length === 0 || undefined}>
      <div>
        <div className="section-head">
          <h2 className="h2">Live now</h2>
          <Link href="/duels" className="more-link">
            All live duels
          </Link>
        </div>
        {live.length > 0 ? <LiveDuelList duels={live.slice(0, 5)} /> : <Apart total={24} left={8} right={8} resting />}
        {live.length < 3 && (
          <div className="on-guard">
            {live.length > 0 ? (
              <p>There is room for more. A duel shows up here as soon as it starts.</p>
            ) : (
              <p>
                <span className="strong">The strip is free.</span> No duel is running this minute. They show up here as soon as one starts.
              </p>
            )}
            <ButtonLink href="/duels">Take a side</ButtonLink>
          </div>
        )}
      </div>
      {players.length > 0 && (
        <div>
          <div className="section-head">
            <h2 className="h2">Top of the ladder</h2>
          </div>
          <ol className="rank-list">
            {players.slice(0, 8).map((p) => (
              <li key={p.username}>
                <span className="rank num">{p.rank}</span>
                <UserLink username={p.username} />
                <TierMark rating={p.rating} className="text-muted" />
                <span className="num strong">{formatRating(p.rating)}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
