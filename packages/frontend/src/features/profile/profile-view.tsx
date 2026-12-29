'use client';

import { Medal } from '@phosphor-icons/react';
import { ACHIEVEMENTS, tierFor, TIERS, type AchievementId, type Difficulty, type Profile } from '@codeduel/shared';
import Link from 'next/link';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { Heatmap } from '@/components/charts/heatmap';
import { RatingChart } from '@/components/charts/rating-chart';
import { Piste } from '@/components/piste';
import { RatingDelta, TierMark } from '@/components/player';
import { Button, ButtonLink } from '@/components/ui/button';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states';
import { VerdictLabel } from '@/components/verdict';
import { ApiError } from '@/lib/api';
import { capitalize, formatAgo, formatCount, formatDate, formatRating, plural } from '@/lib/format';
import { useProfile } from '@/lib/queries';
import { useSession } from '@/lib/use-session';

function Figure({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div>
      <dt className="label">{label}</dt>
      <dd>
        <span className="figure-value">{value}</span>
        {note && <span className="figure-note">{note}</span>}
      </dd>
    </div>
  );
}

/** Solved, then attempted, out of everything there is: two lengths on one track. */
const Bar = ({ solved, attempted = 0, total }: { solved: number; attempted?: number; total: number }) => (
  <span aria-hidden className="bar" style={{ '--solved': total ? solved / total : 0, '--tried': total ? attempted / total : 0 } as CSSProperties} />
);
const OutOf = ({ part, whole }: { part: number; whole: number }) => (
  <span className="num out-of">
    <span className="strong">{part}</span>/{whole}
  </span>
);

function Mastery({ tags }: { tags: Profile['tag_mastery'] }) {
  const [all, setAll] = useState(false);
  const sorted = [...tags].filter((t) => t.total > 0).sort((a, b) => b.solved / b.total - a.solved / a.total || b.solved - a.solved);
  const shown = all ? sorted : sorted.slice(0, 10);
  return (
    <>
      <ul className="bars bars-tags">
        {shown.map((t) => (
          <li key={t.tag} title={`${t.solved} solved, ${t.attempted} attempted, ${t.total} in total`}>
            <span className="bar-name">{t.tag}</span>
            <Bar solved={t.solved} attempted={t.attempted} total={t.total} />
            <OutOf part={t.solved} whole={t.total} />
          </li>
        ))}
      </ul>
      {sorted.length > 10 && (
        <Button size="sm" className="mt-4" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : `Show all ${sorted.length} tags`}
        </Button>
      )}
    </>
  );
}

function Achievements({ earned }: { earned: Profile['achievements'] }) {
  const when = new Map(earned.map((a) => [a.id, a.earned_at]));
  const ids = (Object.keys(ACHIEVEMENTS) as AchievementId[]).sort((a, b) => Number(when.has(b)) - Number(when.has(a)));
  return (
    <ul className="medals">
      {ids.map((id) => {
        const at = when.get(id);
        return (
          <li key={id} data-earned={!!at || undefined}>
            <Medal size={22} weight={at ? 'fill' : undefined} aria-hidden />
            <span>
              <span className="medal-name">{ACHIEVEMENTS[id].name}</span>
              <span className="hint">{ACHIEVEMENTS[id].description}</span>
              {/* Colour alone would not say it. */}
              <span className="medal-when">{at ? formatDate(at) : 'Not yet'}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Where the rating stands inside its tier, and how far the next one is. */
function TierScale({ rating }: { rating: number }) {
  const tier = tierFor(rating);
  const next = TIERS[TIERS.indexOf(tier) + 1];
  if (!next) return null;
  const toGo = Math.max(1, Math.ceil(next.min - rating));
  return (
    <div className="tier-scale">
      <Bar solved={Math.max(0, rating - tier.min)} total={next.min - tier.min} />
      <p>
        <span className="num strong">{toGo}</span> to {next.name}
      </p>
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <div className="page" role="status" aria-label="Loading the profile">
      <div className="flex justify-between gap-6">
        <Skeleton className="h-14 w-72" />
        <Skeleton className="h-20 w-40 max-sm:hidden" />
      </div>
      <Skeleton className="mt-10 h-8 w-full" />
      <div className="mt-6 flex gap-10">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-11 w-20" />
        ))}
      </div>
      <Skeleton className="mt-12 h-72 w-full" />
    </div>
  );
}

const RESULT = { win: 'Won', loss: 'Lost', tie: 'Drew' } as const;

export function ProfileView({ username }: { username: string }) {
  const { data: p, error, refetch } = useProfile(username);
  const me = useSession().user;
  if (error && !p) {
    return (
      <div className="page">
        {error instanceof ApiError && error.status === 404 ? (
          <EmptyState title={`Nobody here is called ${username}`} action={<ButtonLink href="/leaderboard">See the leaderboard</ButtonLink>} />
        ) : (
          <ErrorState error={error} onRetry={() => void refetch()} />
        )}
      </div>
    );
  }
  if (!p) return <ProfileSkeleton />;
  const { wins, losses, draws } = p.duels;
  const games = wins + losses + draws;
  const mine = me?.id === p.user.id;
  const solved = Object.values(p.stats.solved).reduce((a, b) => a + b, 0);
  return (
    <div className="page profile">
      <header className="record">
        <div className="record-who">
          <h1 className="display-2">{p.user.username}</h1>
          <p className="facts">
            <span>Here since {formatDate(p.user.created_at)}</span>
            {p.user.role === 'admin' && <span>Admin</span>}
          </p>
          {p.user.bio && <p className="record-bio">{p.user.bio}</p>}
          {mine && <ButtonLink href="/settings">Edit profile</ButtonLink>}
        </div>
        <div className="record-rating">
          <p className="record-tier">
            <TierMark rating={p.rating} />
            {tierFor(p.rating).name}
          </p>
          <p className="record-number">
            <span className="sr-only">Rating </span>
            {formatRating(p.rating)}
          </p>
          <p className="hint">{p.provisional ? 'Provisional: too few recent rated duels' : `Give or take ${Math.round(p.rd)}`}</p>
          <TierScale rating={p.rating} />
        </div>
      </header>

      {/* The record drawn like a duel: wins from the left, losses from the right, draws left open between. */}
      {games > 0 && (
        <section className="record-strip" aria-label="Duels">
          <p>
            <span className="you">
              <span className="strip-number">{wins}</span> won
            </span>
            <span className="strip-middle">
              {plural(games, 'duel')}, {Math.round((wins / games) * 100)}% won{draws > 0 && `, ${draws} drawn`}
            </span>
            <span className="opp">
              <span className="strip-number">{losses}</span> lost
            </span>
          </p>
          <div aria-hidden>
            <Piste size="lg" total={games} left={wins} right={losses} />
          </div>
        </section>
      )}

      <dl className="figures">
        <Figure label="Rank" value={p.rank ?? '\u2013'} note="of all time" />
        <Figure label="Peak" value={formatRating(p.peak_rating)} note={tierFor(p.peak_rating).name} />
        <Figure label="Solved" value={solved} note={p.stats.submissions > 0 ? `${Math.round(p.stats.accuracy * 100)}% of ${formatCount(p.stats.submissions)} accepted` : undefined} />
        <Figure label="Streak" value={p.stats.streak} note={`best ${plural(p.stats.best_streak, 'day')}. One missed day is forgiven`} />
      </dl>

      <div className="profile-grid">
        <div>
          <section>
            <h2 className="h2">Rating</h2>
            {p.rating_history.length > 0 ? (
              <RatingChart history={p.rating_history} />
            ) : (
              <EmptyState title="No rated duels yet" action={mine && <ButtonLink href="/duels">Play a ranked duel</ButtonLink>}>
                The chart starts with the first one.
              </EmptyState>
            )}
          </section>
          <section>
            <h2 className="h2">Activity</h2>
            <Heatmap activity={p.activity} today={p.today} />
          </section>
          <section>
            <h2 className="h2">Tags</h2>
            <Mastery tags={p.tag_mastery} />
          </section>
        </div>
        <div>
          <section>
            <h2 className="h2">Recent duels</h2>
            {p.recent_duels.length === 0 ? (
              <p className="muted">No duels yet.</p>
            ) : (
              <ul className="bouts">
                {p.recent_duels.map((d) => (
                  <li key={d.code}>
                    <Link href={`/duels/${d.code}/recap`} data-result={d.result}>
                      <span className="bout-result">{RESULT[d.result]}</span>
                      <span className="bout-who">
                        <span className="name">{d.opponent ?? 'Deleted player'}</span>
                        <span className="hint">{d.problem_title ?? 'Deleted problem'}</span>
                      </span>
                      {d.rated ? <RatingDelta value={d.rating_change} /> : <span className="hint">casual</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section>
            <h2 className="h2">Solved</h2>
            <ul className="bars">
              {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
                <li key={d}>
                  <span className="bar-name">{capitalize(d)}</span>
                  <Bar solved={p.stats.solved[d]} total={p.stats.totals[d]} />
                  <OutOf part={p.stats.solved[d]} whole={p.stats.totals[d]} />
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <section className="profile-wide">
        <h2 className="h2">Recent submissions</h2>
        {p.recent_submissions.length === 0 ? (
          <p className="muted">Nothing submitted yet.</p>
        ) : (
          <ul className="attempts-list">
            {p.recent_submissions.map((s) => (
              <li key={s.id}>
                <VerdictLabel status={s.status} short />
                <Link href={`/problems/${s.problem.slug}`} className="name-link">
                  {s.problem.title}
                </Link>
                <span className="num muted">
                  {s.passed_tests}/{s.total_tests}
                </span>
                <span className="hint">{formatAgo(s.submitted_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="profile-wide">
        <h2 className="h2">
          Achievements <OutOf part={p.achievements.length} whole={Object.keys(ACHIEVEMENTS).length} />
        </h2>
        <Achievements earned={p.achievements} />
      </section>
    </div>
  );
}
