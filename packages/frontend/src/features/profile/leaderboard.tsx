'use client';

import { tierFor, TIERS, type Leaderboard, type LeaderboardEntry } from '@codeduel/shared';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { CSSProperties } from 'react';
import { PageHeader } from '@/components/page-header';
import { TierMark, UserLink } from '@/components/player';
import { ButtonLink } from '@/components/ui/button';
import { Select } from '@/components/ui/field';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/states';
import { formatDate, formatPercent, formatRating, plural } from '@/lib/format';
import { useLeaderboard, useSeasons } from '@/lib/queries';

type Scale = (rating: number) => number;
/** Just wide enough for the rows on screen, so their intervals can be compared by eye. */
function scaleFor(entries: LeaderboardEntry[]): Scale {
  const lo = Math.min(...entries.map((e) => e.rating - e.rd));
  const hi = Math.max(...entries.map((e) => e.rating + e.rd));
  return (r) => ((r - lo) / Math.max(1, hi - lo)) * 100;
}

function Row({ e, me, scale }: { e: LeaderboardEntry; me: boolean; scale: Scale }) {
  const games = e.wins + e.losses + e.draws;
  return (
    <tr data-me={me || undefined} data-top={e.rank <= 3 ? e.rank : undefined}>
      <td className="num r ladder-rank">{e.rank}</td>
      <td className="ladder-player">
        <UserLink username={e.username} className="block" />
      </td>
      <td>
        <span className="tier-cell">
          <TierMark rating={e.rating} />
          <span className="max-sm:sr-only">{tierFor(e.rating).name}</span>
        </span>
      </td>
      <td className="num r strong ladder-rating">
        {formatRating(e.rating)}
        <span className="ladder-doubt" title={e.provisional ? 'Provisional: too few recent rated duels' : undefined}>
          {e.provisional ? '?' : ''}
        </span>
      </td>
      <td className="ladder-spread">
        <span aria-hidden className="spread">
          <i style={{ left: `${scale(e.rating - e.rd)}%`, right: `${100 - scale(e.rating + e.rd)}%` }} />
          <b style={{ left: `${scale(e.rating)}%` }} />
        </span>
        <span className="num">&plusmn;{Math.round(e.rd)}</span>
      </td>
      <td className="num r wide">
        {e.wins}-{e.losses}
        {e.draws > 0 && `-${e.draws}`}
      </td>
      <td className="num r wide">{formatPercent(e.wins, games, 0)}</td>
    </tr>
  );
}

/** Your own row is pinned on top when the rows shown do not reach you. */
export function LadderTable({ entries, me, stale = false }: { entries: LeaderboardEntry[]; me: LeaderboardEntry | null; stale?: boolean }) {
  const pinned = me && !entries.some((e) => e.rank === me.rank) ? me : null;
  const scale = scaleFor(pinned ? [...entries, pinned] : entries);
  return (
    <table className="table ladder" data-stale={stale || undefined}>
      <thead>
        <tr>
          <th className="r">Rank</th>
          <th>Player</th>
          <th>Tier</th>
          <th className="r">Rating</th>
          <th className="ladder-spread">Deviation</th>
          <th className="r wide">Record</th>
          <th className="r wide">Won</th>
        </tr>
      </thead>
      {pinned && (
        <tbody className="ladder-pinned">
          <Row e={pinned} me scale={scale} />
        </tbody>
      )}
      <tbody>
        {entries.map((e) => (
          <Row key={e.username} e={e} me={e.username === me?.username} scale={scale} />
        ))}
      </tbody>
    </table>
  );
}

/** Every tier gets the same width, so the empty top is as easy to read as the crowded middle. */
function TierScale({ data }: { data: Leaderboard | undefined }) {
  const mine = data?.me ? tierFor(data.me.rating).id : null;
  const items = data?.items ?? [];
  // Counting is only honest while the whole ladder is on this page.
  const complete = !!data && data.total > 0 && data.total <= data.limit;
  return (
    <section aria-labelledby="tiers" className="tiers">
      <h2 id="tiers" className="sr-only">
        Tiers
      </h2>
      <ol>
        {TIERS.map((t, i) => {
          const top = TIERS[i + 1]?.min;
          const span = i === 0 ? 400 : (top ?? t.min + 400) - t.min;
          const start = i === 0 ? TIERS[1].min - span : t.min;
          const here = items.filter((e) => tierFor(e.rating).id === t.id);
          return (
            <li key={t.id} data-mine={t.id === mine || undefined}>
              <span className="tiers-name">
                <TierMark rating={t.min} />
                {t.name}
              </span>
              <span className="tiers-field" aria-hidden>
                {here.map((e) => (
                  <i
                    key={e.username}
                    data-me={e.username === data?.me?.username || undefined}
                    title={`${e.username}, ${formatRating(e.rating)}`}
                    style={{ '--at': Math.min(0.97, Math.max(0.03, (e.rating - start) / span)) } as CSSProperties}
                  />
                ))}
              </span>
              <span className="tiers-foot">
                <span className="num">{i === 0 ? `below ${top}` : `${t.min}+`}</span>
                {complete && <span className="tiers-count">{here.length === 0 ? 'nobody yet' : plural(here.length, 'player')}</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function LeaderboardView() {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const season = params.get('season') ?? 'current';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const seasons = useSeasons();
  const { data, error, isPlaceholderData, refetch } = useLeaderboard(season, page);
  const go = (s: string, p: number) => {
    const q = new URLSearchParams();
    if (s !== 'current') q.set('season', s);
    if (p > 1) q.set('page', String(p));
    router.replace(q.size ? `${path}?${q}` : path, { scroll: false });
  };
  return (
    <div className="page">
      <PageHeader
        title="Leaderboard"
        actions={
          <Select aria-label="Season" className="w-52" value={season} onChange={(e) => go(e.target.value, 1)}>
            <option value="current">Current season</option>
            {seasons.data
              ?.filter((s) => !s.is_active)
              .map((s) => (
                <option key={s.number} value={s.number}>
                  {s.name}
                </option>
              ))}
            <option value="all">All time</option>
          </Select>
        }
      >
        {data?.season ? `${data.season.name}, ${formatDate(data.season.starts_at)} to ${formatDate(data.season.ends_at)}.` : data ? 'Every rated duel ever played.' : '\u00a0'}
      </PageHeader>
      <TierScale data={data} />
      {error && !data ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : !data ? (
        <SkeletonRows rows={12} />
      ) : data.items.length === 0 ? (
        <EmptyState title="No rated duels yet" action={<ButtonLink href="/duels">Play the first one</ButtonLink>}>
          The ladder fills up as people finish ranked duels.
        </EmptyState>
      ) : (
        <>
          <LadderTable entries={data.items} me={data.me} stale={isPlaceholderData} />
          <div className="ladder-foot">
            <span className="muted">{plural(data.total, 'player')}</span>
            <Pagination page={page} limit={data.limit} total={data.total} onPage={(p) => go(season, p)} />
          </div>
        </>
      )}
      <p className="ladder-note">
        Ratings use Glicko-2, which also tracks how sure it is: the deviation is the range a player&rsquo;s true rating probably lies in. A question mark means the rating is provisional: it moves quickly until you have played more, and becomes provisional again after a long break.
      </p>
    </div>
  );
}
