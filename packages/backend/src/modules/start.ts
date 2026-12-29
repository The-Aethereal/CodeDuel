import { prisma } from '@codeduel/database';
import { DomainError } from '@codeduel/server-kit';
import { DAY_MS, gettingStartedSchema, nextDay, visitSchema, type Funnel, type GettingStarted } from '@codeduel/shared';
import type { Ctx } from '../context';
import type { Api } from '../http/endpoint';
import { noteVisit } from '../lib/visits';

/** Short to read and about five minutes to write. The first one that is there and not solved is suggested. */
const FIRST_PROBLEMS = ['touch-count', 'steady-tempo', 'longest-rally'];
/** Everything done stays on screen for a while, to be seen, and then goes by itself. */
const KEEP_DONE_MS = 2 * DAY_MS;

/** Worked out from what the player has done, so it cannot disagree with it and is the same on every device. */
async function gettingStarted(userId: string): Promise<GettingStarted> {
  const [me, solve, duel, picks] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { created_at: true, time_zone: true, start_dismissed_at: true } }),
    prisma.solvedProblem.findFirst({ where: { user_id: userId }, orderBy: { solved_at: 'asc' }, select: { solved_at: true } }),
    prisma.duelRoom.findFirst({
      // Stopping a run is not finishing it. A duel somebody resigned is finished.
      where: { status: 'FINISHED', participants: { some: { user_id: userId } }, NOT: { solo: true, end_reason: 'RESIGNATION' } },
      orderBy: { ended_at: 'asc' }, select: { ended_at: true },
    }),
    prisma.problem.findMany({
      where: { is_published: true, slug: { in: FIRST_PROBLEMS }, solved_by: { none: { user_id: userId } } }, select: { slug: true, title: true },
    }),
  ]);
  if (!me) throw new DomainError('UNAUTHENTICATED', 'This account no longer exists', 401);
  // The next day counts from the first solve: before that there is nothing to come back to.
  const opens = solve && nextDay(solve.solved_at, me.time_zone ?? 'UTC');
  const [back, own] = await Promise.all([
    opens && prisma.submission.findFirst({ where: { user_id: userId, status: 'accepted', submitted_at: { gte: opens } }, orderBy: { submitted_at: 'asc' }, select: { submitted_at: true } }),
    prisma.submission.findFirst({
      where: { user_id: userId, status: 'accepted', room: { status: 'FINISHED' }, problem: { is_published: true } },
      orderBy: { submitted_at: 'desc' }, select: { total_tests: true, room: { select: { code: true } }, problem: { select: { _count: { select: { test_cases: true } } } } },
    }),
  ]);
  // The same condition as for starting it, or the checklist would offer what the server refuses.
  const fair = own && own.total_tests === own.problem._count.test_cases;
  const done = [me.created_at, solve?.solved_at, duel?.ended_at, back?.submitted_at].map((d) => d ?? null);
  const steps = (['account', 'solve', 'duel', 'return'] as const).map((id, i) => ({ id, done_at: done[i]?.toISOString() ?? null }));
  const finished = done.every((d) => d !== null) && Math.max(...done.map(Number)) < Date.now() - KEEP_DONE_MS;
  return {
    show: me.start_dismissed_at === null && !finished, steps,
    first_problem: FIRST_PROBLEMS.flatMap((slug) => picks.find((p) => p.slug === slug) ?? [])[0] ?? null,
    opens_at: opens?.toISOString() ?? null, own_recording: (fair && own.room?.code) || null,
  };
}

/**
 * How far new players get. Whoever signed up yesterday cannot have come back after a week, so the last
 * two count only people for whom enough days have passed, and whose first day was noted: older accounts
 * than this record, or than it is kept, say nothing either way. Days are the player's own.
 */
async function funnelSince(since: Date): Promise<Funnel> {
  const [r] = await prisma.$queryRaw<Record<'signups' | 'solved' | 'dueled' | 'returned' | 'day_of' | 'day_came' | 'week_of' | 'week_came', number>[]>`
    WITH people AS (
      SELECT id, COALESCE(time_zone, 'UTC') AS tz, (created_at AT TIME ZONE COALESCE(time_zone, 'UTC'))::date AS born FROM "User"
      WHERE role = 'participant' AND deleted_at IS NULL AND created_at >= ${since}
    ), facts AS (
      SELECT p.id, (now() AT TIME ZONE p.tz)::date - p.born AS age,
        (SELECT min(solved_at) FROM solved_problems s WHERE s.user_id = p.id) AS solved_at, p.tz,
        EXISTS (SELECT 1 FROM duel_participants d JOIN duel_rooms r ON r.id = d.room_id WHERE d.user_id = p.id AND r.status = 'FINISHED'
          AND NOT (r.solo AND r.end_reason = 'RESIGNATION')) AS dueled,
        (SELECT array_agg((a.event_date AT TIME ZONE 'UTC' AT TIME ZONE p.tz)::date - p.born) FROM activity_logs a WHERE a.user_id = p.id AND a.event_type = 'visit') AS visits
      FROM people p
    )
    SELECT count(*)::int AS signups, count(solved_at)::int AS solved, count(*) FILTER (WHERE dueled)::int AS dueled,
      count(*) FILTER (WHERE EXISTS (SELECT 1 FROM "Submission" s WHERE s.user_id = f.id AND s.status = 'accepted'
        AND (s.submitted_at AT TIME ZONE f.tz)::date > (f.solved_at AT TIME ZONE f.tz)::date))::int AS returned,
      count(*) FILTER (WHERE age >= 2 AND 0 = ANY(visits))::int AS day_of, count(*) FILTER (WHERE age >= 2 AND 0 = ANY(visits) AND 1 = ANY(visits))::int AS day_came,
      count(*) FILTER (WHERE age >= 14 AND 0 = ANY(visits))::int AS week_of,
      count(*) FILTER (WHERE age >= 14 AND 0 = ANY(visits) AND EXISTS (SELECT 1 FROM unnest(visits) v WHERE v BETWEEN 7 AND 13))::int AS week_came
    FROM facts f`;
  const { signups, solved, dueled, returned } = r!;
  return { signups, solved, dueled, returned, next_day: { of: r!.day_of, came: r!.day_came }, after_a_week: { of: r!.week_of, came: r!.week_came } };
}
export const funnel = async () => {
  const [recent, all] = await Promise.all([funnelSince(new Date(Date.now() - 30 * DAY_MS)), funnelSince(new Date(0))]);
  return { recent, all };
};

export function startRoutes(api: Api, ctx: Ctx): void {
  const path = '/api/users/me/start';
  const returns = 'GettingStarted';
  api.add({ method: 'get', path, auth: 'user', summary: 'Your first steps', returns, handler: ({ user }) => gettingStarted(user.id) });
  api.add({
    method: 'patch', path, auth: 'user', summary: 'Put the first steps away, or bring them back', returns, body: gettingStartedSchema,
    async handler({ user, body }) {
      await prisma.user.update({ where: { id: user.id }, data: { start_dismissed_at: body.dismissed ? new Date() : null } });
      return gettingStarted(user.id);
    },
  });
  api.add({
    method: 'post', path: '/api/users/me/visit', auth: 'user', summary: 'Say that you opened the site, and where your day begins', returns: '{ changed }', body: visitSchema,
    async handler({ user, body: { time_zone } }) {
      const { time_zone: before } = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { time_zone: true } });
      if (time_zone !== before) {
        // The browser and the database keep lists of their own, and queries need a name both know.
        const [known] = await prisma.$queryRaw<object[]>`SELECT 1 FROM pg_timezone_names WHERE name = ${time_zone}`;
        if (!known) throw new DomainError('VALIDATION', 'Unknown time zone', 400);
        await prisma.user.update({ where: { id: user.id }, data: { time_zone } });
        ctx.cache.drop('profile:');
      }
      await noteVisit(ctx, user.id, time_zone);
      return { changed: time_zone !== before };
    },
  });
}
