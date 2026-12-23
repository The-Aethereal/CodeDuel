'use client';

import { Medal } from '@phosphor-icons/react';
import { ACHIEVEMENTS, tierFor, type AchievementId, type Difficulty, type Profile } from '@codeduel/shared';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { Heatmap } from '@/components/charts/heatmap';
import { RatingChart } from '@/components/charts/rating-chart';
import { RatingDelta, TierMark } from '@/components/player';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states';
import { VerdictLabel } from '@/components/verdict';
import { ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { capitalize, formatAgo, formatCount, formatDate, formatRating, plural } from '@/lib/format';
import { useProfile } from '@/lib/queries';
import { useSession } from '@/lib/use-session';

const H2 = ({ children }: { children: ReactNode }) => <h2 className="mb-2 text-sm font-semibold">{children}</h2>;

function Figure({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="min-w-24">
      <dt className="text-xs text-faint">{label}</dt>
      <dd className="text-lg font-semibold">
        {value}
        {note && <span className="ml-1.5 text-xs font-normal text-muted">{note}</span>}
      </dd>
    </div>
  );
}

/** Solved out of attempted out of available: three lengths on one track, one hue. */
function Mastery({ tags }: { tags: Profile['tag_mastery'] }) {
  const [all, setAll] = useState(false);
  const sorted = [...tags].filter((t) => t.total > 0).sort((a, b) => b.solved / b.total - a.solved / a.total || b.solved - a.solved);
  const shown = all ? sorted : sorted.slice(0, 10);
  return (
    <div>
      <ul className="grid gap-x-8 sm:grid-cols-2">
        {shown.map((t) => (
          <li key={t.tag} className="flex h-8 items-center gap-3 border-b border-line text-sm" title={`${t.solved} solved, ${t.attempted} attempted, ${t.total} in total`}>
            <span className="w-32 truncate text-muted">{t.tag}</span>
            <span aria-hidden className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-hover">
              <i className="absolute inset-0 origin-left bg-line-strong" style={{ transform: `scaleX(${t.attempted / t.total})` }} />
              <i className="absolute inset-0 origin-left bg-you-mark" style={{ transform: `scaleX(${t.solved / t.total})` }} />
            </span>
            <span className="num w-10 text-right text-xs">
              {t.solved}
              <span className="text-faint">/{t.total}</span>
            </span>
          </li>
        ))}
      </ul>
      {sorted.length > 10 && (
        <button type="button" className="mt-2 text-xs text-muted hover:text-fg" onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : `Show all ${sorted.length} tags`}
        </button>
      )}
    </div>
  );
}

function Achievements({ earned }: { earned: Profile['achievements'] }) {
  const when = new Map(earned.map((a) => [a.id, a.earned_at]));
  const ids = (Object.keys(ACHIEVEMENTS) as AchievementId[]).sort((a, b) => Number(when.has(b)) - Number(when.has(a)));
  return (
    <ul className="divide-y divide-line border-y border-line">
      {ids.map((id) => {
        const at = when.get(id);
        return (
          <li key={id} className="flex items-center gap-3 py-2">
            <Medal size={18} className={cn('shrink-0', at ? 'text-you' : 'text-line-strong')} />
            <div className="min-w-0 flex-1">
              <p className={cn('text-sm', at ? 'font-medium' : 'text-muted')}>{ACHIEVEMENTS[id].name}</p>
              <p className="text-xs text-faint">{ACHIEVEMENTS[id].description}</p>
            </div>
            <span className="shrink-0 text-xs text-faint">{at ? formatDate(at) : 'not yet'}</span>
          </li>
        );
      })}
    </ul>
  );
}

function ProfileSkeleton() {
  return (
    <div className="page pt-8" role="status" aria-label="Loading the profile">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="mt-3 h-4 w-72" />
      <div className="mt-8 flex gap-10">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-10 w-20" />
        ))}
      </div>
      <Skeleton className="mt-8 h-56 w-full" />
    </div>
  );
}

export function ProfileView({ username }: { username: string }) {
  const { data: p, error, refetch, dataUpdatedAt } = useProfile(username);
  const me = useSession().user;
  if (error && !p) {
    return (
      <div className="page pt-6">
        {error instanceof ApiError && error.status === 404 ? (
          <EmptyState title={`Nobody here is called ${username}`} action={<ButtonLink href="/leaderboard">See the leaderboard</ButtonLink>} />
        ) : (
          <ErrorState error={error} onRetry={() => void refetch()} />
        )}
      </div>
    );
  }
  if (!p) return <ProfileSkeleton />;
  const games = p.duels.wins + p.duels.losses + p.duels.draws;
  const mine = me?.id === p.user.id;
  const solved = Object.values(p.stats.solved).reduce((a, b) => a + b, 0);
  return (
    <div className="page pt-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{p.user.username}</h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-muted">
            <TierMark rating={p.rating} />
            {tierFor(p.rating).name}
            {p.user.role === 'admin' ? ', admin' : ''}
            <span className="text-faint">since {formatDate(p.user.created_at)}</span>
          </p>
          {p.user.bio && <p className="mt-2 max-w-[60ch] text-sm">{p.user.bio}</p>}
        </div>
        {mine && <ButtonLink href="/settings">Edit profile</ButtonLink>}
      </header>

      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 sm:flex sm:flex-wrap sm:gap-x-10 border-y border-line py-4">
        <Figure label="Rating" value={<span className="font-mono">{formatRating(p.rating)}</span>} note={p.provisional ? 'provisional' : `\u00b1${Math.round(p.rd)}`} />
        <Figure label="Peak" value={<span className="font-mono">{formatRating(p.peak_rating)}</span>} />
        <Figure label="Rank" value={<span className="font-mono">{p.rank ?? '\u2013'}</span>} />
        <Figure label="Duels" value={<span className="font-mono">{p.duels.wins}-{p.duels.losses}{p.duels.draws > 0 && `-${p.duels.draws}`}</span>} note={games ? `${Math.round((p.duels.wins / games) * 100)}% won` : undefined} />
        <Figure label="Solved" value={<span className="font-mono">{solved}</span>} note={`${Math.round(p.stats.accuracy * 100)}% of ${formatCount(p.stats.submissions)} accepted`} />
        <Figure label="Streak" value={<span className="font-mono">{p.stats.streak}</span>} note={`best ${plural(p.stats.best_streak, 'day')}`} />
      </dl>

      <div className="mt-8 grid items-start gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-10">
          <section>
            <H2>Rating</H2>
            {p.rating_history.length > 0 ? (
              <RatingChart history={p.rating_history} />
            ) : (
              <div className="border-y border-line">
                <EmptyState title="No rated duels yet" action={mine && <ButtonLink href="/duels">Play a ranked duel</ButtonLink>}>
                  The chart starts with the first one.
                </EmptyState>
              </div>
            )}
          </section>
          <section>
            <H2>Activity</H2>
            <Heatmap activity={p.activity} today={dataUpdatedAt} />
          </section>
          <section>
            <H2>Tags</H2>
            <Mastery tags={p.tag_mastery} />
          </section>
          <section>
            <H2>Recent submissions</H2>
            {p.recent_submissions.length === 0 ? (
              <p className="text-sm text-muted">Nothing submitted yet.</p>
            ) : (
              <ul className="divide-y divide-line border-y border-line">
                {p.recent_submissions.map((s) => (
                  <li key={s.id} className="flex h-9 items-center gap-3 text-sm">
                    <VerdictLabel status={s.status} short className="w-8" />
                    <Link href={`/problems/${s.problem.slug}`} className="min-w-0 flex-1 truncate hover:underline">
                      {s.problem.title}
                    </Link>
                    <span className="num text-xs text-muted">
                      {s.passed_tests}/{s.total_tests}
                    </span>
                    <span className="w-20 text-right text-xs text-faint">{formatAgo(s.submitted_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-10">
          <section>
            <H2>Solved</H2>
            <ul>
              {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
                <li key={d} className="flex h-8 items-center gap-3 border-b border-line text-sm">
                  <span className="w-16 text-muted">{capitalize(d)}</span>
                  <span aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-full bg-hover">
                    <i className="block h-full origin-left bg-you-mark" style={{ transform: `scaleX(${p.stats.totals[d] ? p.stats.solved[d] / p.stats.totals[d] : 0})` }} />
                  </span>
                  <span className="num text-xs">
                    {p.stats.solved[d]}
                    <span className="text-faint">/{p.stats.totals[d]}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <H2>Recent duels</H2>
            {p.recent_duels.length === 0 ? (
              <p className="text-sm text-muted">No duels yet.</p>
            ) : (
              <ul className="divide-y divide-line border-y border-line">
                {p.recent_duels.map((d) => (
                  <li key={d.code}>
                    <Link href={`/duels/${d.code}/recap`} className="flex h-11 items-center gap-3 text-sm hover:bg-hover">
                      <span className={cn('w-9 text-xs', d.result === 'win' ? 'font-semibold text-fg' : 'text-muted')}>{d.result === 'win' ? 'Won' : d.result === 'loss' ? 'Lost' : 'Drew'}</span>
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className="block truncate font-medium">{d.opponent ?? 'Deleted player'}</span>
                        <span className="block truncate text-xs text-faint">{d.problem_title ?? 'Deleted problem'}</span>
                      </span>
                      {d.rated ? <RatingDelta value={d.rating_change} className="text-xs" /> : <span className="text-xs text-faint">casual</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section>
            <H2>
              Achievements{' '}
              <span className="num ml-1 text-xs font-normal text-muted">
                {p.achievements.length}/{Object.keys(ACHIEVEMENTS).length}
              </span>
            </H2>
            <Achievements earned={p.achievements} />
          </section>
        </div>
      </div>
    </div>
  );
}
