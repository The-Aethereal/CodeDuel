'use client';

import { TIERS, type LeaderboardEntry } from '@codeduel/shared';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { PageHeader } from '@/components/page-header';
import { TierMark, UserLink } from '@/components/player';
import { ButtonLink } from '@/components/ui/button';
import { Select } from '@/components/ui/field';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/states';
import { cn } from '@/lib/cn';
import { formatDate, formatPercent, formatRating, plural } from '@/lib/format';
import { useLeaderboard, useSeasons } from '@/lib/queries';
import { tierFor } from '@codeduel/shared';

function Row({ e, me }: { e: LeaderboardEntry; me: boolean }) {
  const games = e.wins + e.losses + e.draws;
  return (
    <tr className={cn('border-b border-line last:border-0 [&>td]:h-9 [&>td]:px-3', me ? 'bg-you-wash' : 'hover:bg-hover')}>
      <td className={cn('num text-right', e.rank <= 3 ? 'font-semibold' : 'text-muted')}>{e.rank}</td>
      <td className="max-w-0">
        <UserLink username={e.username} className={cn('block', me && 'text-you')} />
      </td>
      <td>
        <span className="flex items-center gap-1.5 text-xs text-muted">
          <TierMark rating={e.rating} />
          <span className="hidden sm:inline">{tierFor(e.rating).name}</span>
        </span>
      </td>
      <td className="num text-right font-semibold">
        {formatRating(e.rating)}
        <span className="inline-block w-[1ch] text-left font-normal text-faint" title={e.provisional ? 'Provisional: too few recent rated duels' : undefined}>
          {e.provisional ? '?' : ''}
        </span>
      </td>
      <td className="num hidden text-right text-xs text-muted md:table-cell">&plusmn;{Math.round(e.rd)}</td>
      <td className="num hidden text-right text-xs text-muted sm:table-cell">
        {e.wins}-{e.losses}
        {e.draws > 0 && `-${e.draws}`}
      </td>
      <td className="num hidden text-right text-xs text-muted sm:table-cell">{formatPercent(e.wins, games, 0)}</td>
    </tr>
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
  const me = data?.me;
  const pinned = me && !data.items.some((e) => e.rank === me.rank);
  return (
    <div className="page">
      <PageHeader
        title="Leaderboard"
        actions={
          <Select aria-label="Season" className="w-48" value={season} onChange={(e) => go(e.target.value, 1)}>
            <option value="current">Current season</option>
            {seasons.data?.filter((s) => !s.is_active).map((s) => (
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
      <div className="grid items-start gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_230px]">
        <div>
          {error && !data ? (
            <ErrorState error={error} onRetry={() => void refetch()} />
          ) : !data ? (
            <SkeletonRows rows={14} className="border-y border-line" />
          ) : data.items.length === 0 ? (
            <div className="border-y border-line">
              <EmptyState title="No rated duels yet" action={<ButtonLink href="/duels">Play the first one</ButtonLink>}>
                The ladder fills up as people finish ranked duels.
              </EmptyState>
            </div>
          ) : (
            <>
              <table className={cn('w-full border-b border-line text-sm transition-opacity', isPlaceholderData && 'opacity-60')}>
                <thead className="text-left text-xs text-faint">
                  <tr className="border-y border-line [&>th]:h-8 [&>th]:px-3 [&>th]:font-normal">
                    <th className="w-14 text-right">Rank</th>
                    <th>Player</th>
                    <th className="w-10 sm:w-28">Tier</th>
                    <th className="w-20 text-right">Rating</th>
                    <th className="hidden w-20 text-right md:table-cell">Deviation</th>
                    <th className="hidden w-20 text-right sm:table-cell">Record</th>
                    <th className="hidden w-16 text-right sm:table-cell">Won</th>
                  </tr>
                </thead>
                {pinned && (
                  <tbody className="border-b-2 border-line-strong">
                    <Row e={me} me />
                  </tbody>
                )}
                <tbody>
                  {data.items.map((e) => (
                    <Row key={e.username} e={e} me={e.username === me?.username} />
                  ))}
                </tbody>
              </table>
              <div className="flex items-center justify-between">
                <span className="text-xs text-faint">{plural(data.total, 'player')}</span>
                <Pagination page={page} limit={data.limit} total={data.total} onPage={(p) => go(season, p)} />
              </div>
            </>
          )}
        </div>
        <aside className="text-sm">
          <h2 className="mb-1 font-semibold">Tiers</h2>
          <ol className="divide-y divide-line border-y border-line">
            {TIERS.toReversed().map((t) => (
              <li key={t.id} className="flex h-8 items-center gap-2 text-muted">
                <TierMark rating={t.min} />
                <span className="flex-1 text-fg">{t.name}</span>
                <span className="num text-xs">{t.min === 0 ? 'below 1100' : `${t.min}+`}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-xs leading-5 text-muted">
            Ratings use Glicko-2, which also tracks how sure it is. A question mark means the rating is provisional: it moves quickly until you have played more, and becomes provisional again after a long break.
          </p>
        </aside>
      </div>
    </div>
  );
}
