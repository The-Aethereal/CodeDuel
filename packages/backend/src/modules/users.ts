import { prisma } from '@codeduel/database';
import { dayNumber, decayRd, localDate, PROVISIONAL_RD, streaks, usernameParam, type AchievementId, type Difficulty, type MatchRecord, type Profile } from '@codeduel/shared';
import type { Ctx } from '../context';
import type { Api } from '../http/endpoint';
import { notFound } from '../http/errors';
import { findUserId } from './auth';
import { racedProblemOf } from './duelAccess';
import { rankOf } from './leaderboard';
import { submissionSummary, toSubmissionItem } from './submissions';

const RATING_POINTS = 200;

/** Everything is aggregated in the database; an active user has thousands of submissions. */
async function profile(username: string): Promise<Profile> {
  const id = await findUserId('username', username);
  const user = id && (await prisma.user.findUnique({ where: { id } }));
  if (!user || user.deleted_at) throw notFound('User');
  const zone = user.time_zone ?? 'UTC';
  const yearAgo = new Date(Date.now() - 365 * 86_400_000);

  const [rank, results, [subs], difficulties, days, activity, tags, ratings, recentSubs, recentDuels, achievements] = await Promise.all([
    rankOf(user.id),
    prisma.matchHistory.groupBy({ by: ['result'], where: { user_id: user.id }, _count: true }),
    prisma.$queryRaw<{ total: number; accepted: number }[]>`
      SELECT count(*)::int AS total, count(*) FILTER (WHERE status = 'accepted')::int AS accepted FROM "Submission"
      WHERE user_id = ${user.id}::uuid AND status NOT IN ('pending', 'queued', 'running', 'system_error')`,
    prisma.$queryRaw<{ difficulty: Difficulty; total: number; solved: number }[]>`
      SELECT p.difficulty, count(*)::int AS total, count(s.user_id)::int AS solved FROM "Problem" p
      LEFT JOIN solved_problems s ON s.problem_id = p.id AND s.user_id = ${user.id}::uuid WHERE p.is_published GROUP BY 1`,
    prisma.$queryRaw<{ day: string }[]>`
      SELECT DISTINCT to_char(submitted_at AT TIME ZONE ${zone}, 'YYYY-MM-DD') AS day FROM "Submission" WHERE user_id = ${user.id}::uuid AND status = 'accepted'`,
    prisma.$queryRaw<{ day: string; n: number }[]>`
      SELECT to_char(submitted_at AT TIME ZONE ${zone}, 'YYYY-MM-DD') AS day, count(*)::int AS n FROM "Submission"
      WHERE user_id = ${user.id}::uuid AND submitted_at > ${yearAgo} GROUP BY 1 ORDER BY 1`,
    prisma.$queryRaw<{ tag: string; total: number; solved: number; attempted: number }[]>`
      SELECT t.name AS tag, count(*)::int AS total, count(s.user_id)::int AS solved, count(a.problem_id)::int AS attempted
      FROM tags t JOIN "_ProblemToTag" pt ON pt."B" = t.id JOIN "Problem" p ON p.id = pt."A" AND p.is_published
      LEFT JOIN solved_problems s ON s.problem_id = p.id AND s.user_id = ${user.id}::uuid
      LEFT JOIN (SELECT DISTINCT problem_id FROM "Submission" WHERE user_id = ${user.id}::uuid) a ON a.problem_id = p.id
      GROUP BY t.name ORDER BY t.name`,
    prisma.matchHistory.findMany({
      where: { user_id: user.id, rated: true }, orderBy: { created_at: 'desc' }, take: RATING_POINTS,
      select: { created_at: true, new_elo: true, elo_change: true, room: { select: { code: true } } },
    }),
    prisma.submission.findMany({
      where: { user_id: user.id, problem: { is_published: true } }, orderBy: { submitted_at: 'desc' }, take: 10, select: submissionSummary,
    }),
    prisma.matchHistory.findMany({
      where: { user_id: user.id }, orderBy: { created_at: 'desc' }, take: 10,
      include: { room: { select: { code: true, problem: { select: { title: true } } } } },
    }),
    prisma.userAchievement.findMany({ where: { user_id: user.id }, orderBy: { earned_at: 'asc' } }),
  ]);
  const opponents = await prisma.user.findMany({
    where: { id: { in: recentDuels.flatMap((d) => d.opponent_id ?? []) } }, select: { id: true, username: true },
  });

  const { rd } = decayRd({ rating: user.rating, rd: user.rating_deviation, vol: user.volatility }, user.last_rated_at);
  const wonLost = (r: string) => results.find((x) => x.result === r)?._count ?? 0;
  const perDifficulty = (k: 'solved' | 'total') => {
    const of = (d: Difficulty) => difficulties.find((x) => x.difficulty === d)?.[k] ?? 0;
    return { easy: of('easy'), medium: of('medium'), hard: of('hard') };
  };
  const streak = streaks(days.map((d) => dayNumber(d.day)), dayNumber(localDate(new Date(), zone)));
  return {
    user: { id: user.id, username: user.username, role: user.role, bio: user.bio, created_at: user.created_at.toISOString() },
    rating: Math.round(user.rating), rd: Math.round(rd), peak_rating: Math.round(user.peak_rating), provisional: rd > PROVISIONAL_RD, rank,
    duels: { wins: wonLost('win'), losses: wonLost('loss'), draws: wonLost('tie') },
    stats: {
      submissions: subs!.total, accepted: subs!.accepted, accuracy: subs!.total ? subs!.accepted / subs!.total : 0,
      solved: perDifficulty('solved'), totals: perDifficulty('total'), streak: streak.current, best_streak: streak.best,
    },
    today: localDate(new Date(), zone),
    activity: Object.fromEntries(activity.map((a) => [a.day, a.n])),
    // Someone can hold a solve without a remaining submission (legacy imports); never report solved > attempted.
    tag_mastery: tags.map((t) => ({ ...t, attempted: Math.max(t.attempted, t.solved) })),
    rating_history: ratings.reverse().map((r) => ({ at: r.created_at.toISOString(), rating: r.new_elo, change: r.elo_change, code: r.room.code })),
    recent_submissions: recentSubs.map(toSubmissionItem),
    recent_duels: recentDuels.map((d) => ({
      code: d.room.code, opponent: opponents.find((o) => o.id === d.opponent_id)?.username ?? null, result: d.result as MatchRecord['result'],
      rated: d.rated, rating_change: d.elo_change, rating_after: d.new_elo, problem_title: d.room.problem?.title ?? null, played_at: d.created_at.toISOString(),
    })),
    achievements: achievements.map((a) => ({ id: a.achievement_id as AchievementId, earned_at: a.earned_at.toISOString() })),
  };
}

/** Every spelling of the name starts with this, so one drop reaches them all. */
const profileKey = (username: string) => `profile:${username.toLowerCase()}:`;
const PROFILE_TTL_MS = 5_000;

/**
 * A profile says when its owner solved things. To someone racing a recording that would be the end of the
 * race told in advance, so what belongs to their problem is left out for them until the run is over.
 */
async function withoutProblem(p: Profile, problemId: string): Promise<Profile> {
  const codes = [...p.recent_duels, ...p.rating_history].map((d) => d.code).concat(p.recent_submissions.flatMap((s) => s.duel_code ?? []));
  const [problem, rooms] = await Promise.all([
    prisma.problem.findUnique({ where: { id: problemId }, select: { slug: true } }),
    prisma.duelRoom.findMany({ where: { code: { in: codes }, problem_id: problemId }, select: { code: true } }),
  ]);
  const other = (d: { code: string }) => !rooms.some((r) => r.code === d.code);
  return { ...p, recent_submissions: p.recent_submissions.filter((s) => s.problem.slug !== problem?.slug), recent_duels: p.recent_duels.filter(other), rating_history: p.rating_history.filter(other) };
}

export function userRoutes(api: Api, ctx: Ctx): void {
  api.add({
    method: 'get', path: '/api/users/:username', auth: 'optional', summary: 'Public profile', returns: 'Profile', params: usernameParam,
    async handler({ params: { username }, user }) {
      // Accounts from version 1 may differ only in case, and an exact match goes first. So the spelling belongs to the key.
      const key = profileKey(username);
      // The same answer for everyone. But someone who has just finished a duel looks at their own page to see it there.
      if (user?.username.toLowerCase() === username.toLowerCase()) ctx.cache.drop(key);
      const found = await ctx.cache.get(key + username, PROFILE_TTL_MS, () => profile(username));
      const raced = user && (await racedProblemOf(user.id));
      return raced ? withoutProblem(found, raced) : found;
    },
  });
}
