'use client';

import { TIERS } from '@codeduel/shared';
import { formatRating } from '@/lib/format';
import { useLeaderboard } from '@/lib/queries';

/**
 * The ratings you would accept, drawn around your own on the ladder's real scale. It widens while you
 * wait. The marks are the players on this season's ladder, not the people in the queue.
 */
export function RatingScope({ me, window }: { me: { username: string; rating: number } | null; window: number | null }) {
  const players = (useLeaderboard('current', 1).data?.items ?? []).filter((p) => p.username !== me?.username);
  const ratings = [...players.map((p) => p.rating), ...(me ? [me.rating] : [])];
  // Wide enough for every tier, and wider still when someone stands beyond them.
  const lo = Math.min(700, ...ratings.map((r) => r - 60));
  const hi = Math.max(2150, ...ratings.map((r) => r + 60));
  const at = (r: number) => ((Math.min(hi, Math.max(lo, r)) - lo) / (hi - lo)) * 100;
  const tiers = TIERS.filter((t) => t.min > 0);
  const range = me && window !== null ? { from: Math.max(0, me.rating - window), to: me.rating + window } : null;
  return (
    <div className="scope">
      <div
        className="scope-field"
        role="img"
        aria-label={range ? `Looking for players rated ${formatRating(range.from)} to ${formatRating(range.to)}` : `The ladder, from ${tiers[0]!.name} to ${tiers.at(-1)!.name}`}
      >
        {range && <i className="scope-window" style={{ left: `${at(range.from)}%`, right: `${100 - at(range.to)}%` }} />}
        {tiers.map((t) => (
          <i key={t.id} className="scope-tier" style={{ left: `${at(t.min)}%` }} />
        ))}
        {players.map((p) => (
          <i
            key={p.username}
            className="scope-player"
            data-in={(range && p.rating >= range.from && p.rating <= range.to) || undefined}
            style={{ left: `${at(p.rating)}%` }}
            title={`${p.username}, ${formatRating(p.rating)}`}
          />
        ))}
        {me && <i className="scope-me" style={{ left: `${at(me.rating)}%` }} />}
      </div>
      <div className="scope-labels" aria-hidden>
        {tiers.map((t) => (
          <span key={t.id} style={{ left: `${at(t.min)}%` }}>
            {t.name}
          </span>
        ))}
      </div>
      <p className="scope-read">
        {range && me && (
          <>
            <span className="num strong">{formatRating(range.from)}</span> to <span className="num strong">{formatRating(range.to)}</span>
            <span className="muted"> around your {formatRating(me.rating)}. </span>
          </>
        )}
        {players.length > 0 && <span className="muted">Each mark is a player on this season&rsquo;s ladder. </span>}
        <span className="muted">
          You meet someone near your own rating, and the longer you wait the wider the range gets. Foil, Épée, Sabre and the others are ranks: more rating, higher rank.
        </span>
      </p>
    </div>
  );
}
