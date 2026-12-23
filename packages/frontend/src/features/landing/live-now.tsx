'use client';

import type { Leaderboard, LiveDuel } from '@codeduel/shared';
import Link from 'next/link';
import { TierMark, UserLink } from '@/components/player';
import { LiveDuelList } from '@/features/arena/live-duels';
import { formatRating } from '@/lib/format';
import { useLiveDuels } from '@/lib/queries';

/** Real activity or nothing: when the API is quiet or away, the page simply has one section less. */
export function LiveNow({ initial, top }: { initial: LiveDuel[] | null; top: Leaderboard | null }) {
  const live = useLiveDuels(initial).data ?? [];
  const players = top?.items ?? [];
  if (live.length === 0 && players.length === 0) return null;
  return (
    <section className="page mt-20 grid items-start gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-lg font-semibold tracking-tight">Live now</h2>
          <Link href="/duels" className="text-sm text-muted hover:text-fg">
            All live duels
          </Link>
        </div>
        {live.length > 0 ? <LiveDuelList duels={live.slice(0, 5)} /> : <p className="border-y border-line py-6 text-sm text-muted">No duel is running this minute. The arena shows them as soon as one starts.</p>}
      </div>
      {players.length > 0 && (
        <div>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-lg font-semibold tracking-tight">Top of the ladder</h2>
          </div>
          <ol className="divide-y divide-line border-y border-line">
            {players.slice(0, 8).map((p) => (
              <li key={p.username} className="flex h-9 items-center gap-3 text-sm">
                <span className="num w-5 text-right text-xs text-faint">{p.rank}</span>
                <UserLink username={p.username} className="flex-1" />
                <TierMark rating={p.rating} className="text-muted" />
                <span className="num">{formatRating(p.rating)}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
