import { prisma, Prisma } from '@codeduel/database';
import { DomainError } from '@codeduel/server-kit';
import {
  createTagSchema, dailyQuery, difficultyForRating, localDate, startOfDay, nextDay, problemListQuery, slugParam, type DailyChallenge, type Difficulty, type Page, type ProblemDetail, type ProblemListItem,
  RATING_BASE, type SolveState, type Tag,
} from '@codeduel/shared';
import type { z } from 'zod';
import type { Ctx } from '../context';
import type { Api } from '../http/endpoint';
import { FieldError, notFound } from '../http/errors';
import { solutionLocked } from './duelAccess';

export const problemSummary = {
  id: true, slug: true, title: true, difficulty: true, submissions_count: true, accepted_count: true,
  tags: { select: { id: true, name: true }, orderBy: { name: 'asc' } },
} satisfies Prisma.ProblemSelect;
type Summary = Prisma.ProblemGetPayload<{ select: typeof problemSummary }>;

export function toListItem(p: Summary, status?: SolveState): ProblemListItem {
  return {
    id: p.id, slug: p.slug, title: p.title, difficulty: p.difficulty, tags: p.tags,
    submissions: p.submissions_count, accepted: p.accepted_count, ...(status ? { user_status: status } : {}),
  };
}

/** Missing entries mean "unsolved". */
async function solveStates(userId: string, problemIds: string[]): Promise<Map<string, SolveState>> {
  const [attempted, solved] = await Promise.all([
    prisma.submission.groupBy({ by: ['problem_id'], where: { user_id: userId, problem_id: { in: problemIds } } }),
    prisma.solvedProblem.findMany({ where: { user_id: userId, problem_id: { in: problemIds } }, select: { problem_id: true } }),
  ]);
  return new Map<string, SolveState>([
    ...attempted.map((a) => [a.problem_id, 'attempted'] as const),
    ...solved.map((s) => [s.problem_id, 'solved'] as const),
  ]);
}

const ORDER = {
  newest: Prisma.sql`p.created_at DESC`,
  title: Prisma.sql`lower(p.title)`,
  difficulty: Prisma.sql`p.difficulty`,
  acceptance: Prisma.sql`p.accepted_count::float / NULLIF(p.submissions_count, 0) DESC NULLS LAST`,
};

/** One page of matching ids. Raw SQL because Prisma can neither order by a ratio nor require every tag at once. */
export async function searchProblems(q: z.output<typeof problemListQuery>, userId: string | undefined, drafts: boolean) {
  const where: Prisma.Sql[] = [drafts ? Prisma.sql`TRUE` : Prisma.sql`p.is_published`];
  if (q.search) {
    const like = `%${q.search.replace(/[\\%_]/g, '\\$&')}%`;
    where.push(Prisma.sql`(p.title ILIKE ${like} OR p.slug ILIKE ${like})`);
  }
  if (q.difficulty) where.push(Prisma.sql`p.difficulty = ${q.difficulty}::"Difficulty"`);
  const tags = [...new Set((q.tags ?? '').split(',').map((t) => t.trim().toLowerCase()).filter(Boolean))];
  if (tags.length) {
    where.push(Prisma.sql`(SELECT count(DISTINCT lower(t.name)) FROM "_ProblemToTag" pt JOIN tags t ON t.id = pt."B"
      WHERE pt."A" = p.id AND lower(t.name) = ANY(${tags})) = ${tags.length}`);
  }
  if (q.status && userId) {
    const solved = Prisma.sql`EXISTS (SELECT 1 FROM solved_problems s WHERE s.problem_id = p.id AND s.user_id = ${userId}::uuid)`;
    const tried = Prisma.sql`EXISTS (SELECT 1 FROM "Submission" s WHERE s.problem_id = p.id AND s.user_id = ${userId}::uuid)`;
    where.push(q.status === 'solved' ? solved : q.status === 'attempted' ? Prisma.sql`(${tried} AND NOT ${solved})` : Prisma.sql`NOT (${tried} OR ${solved})`);
  } else if (q.status && q.status !== 'unsolved') {
    where.push(Prisma.sql`FALSE`);
  }
  const filter = Prisma.join(where, ' AND ');
  const [rows, [count]] = await Promise.all([
    prisma.$queryRaw<{ id: string }[]>`SELECT p.id FROM "Problem" p WHERE ${filter} ORDER BY ${ORDER[q.sort]}, p.id
      LIMIT ${q.limit} OFFSET ${(q.page - 1) * q.limit}`,
    prisma.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM "Problem" p WHERE ${filter}`,
  ]);
  return { ids: rows.map((r) => r.id), total: count!.n };
}

/** `findMany({ id: { in } })` loses the order of the ids. */
export function inOrder<T extends { id: string }>(ids: string[], rows: T[]): T[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

/** What everyone of one level sees of a date's problem. */
async function dailyFor(date: string, difficulty: Difficulty) {
  // The date begins first in the zones 14 hours ahead of UTC. What is added after that waits, everywhere.
  const since = new Date(Date.parse(date) - 14 * 3_600_000);
  // Ranking by a hash of date and id keeps the pick stable when other problems come and go, unlike an
  // index into a list. Problems added today wait their turn for the same reason; if there are only such
  // problems (a fresh install) the oldest one stands in, which later additions cannot displace.
  const [pick] = await prisma.$queryRaw<{ id: string }[]>`
    SELECT id FROM "Problem" WHERE is_published
    ORDER BY (difficulty = ${difficulty}::"Difficulty") DESC, (created_at < ${since}) DESC, CASE WHEN created_at < ${since} THEN md5(${date} || id::text) END, created_at, id LIMIT 1`;
  if (!pick) throw notFound('Daily problem');
  const [problem, solvers] = await Promise.all([
    prisma.problem.findUniqueOrThrow({ where: { id: pick.id }, select: problemSummary }),
    prisma.submission.groupBy({ by: ['user_id'], where: { problem_id: pick.id, status: 'accepted', submitted_at: { gte: new Date(Date.now() - 86_400_000) } } }),
  ]);
  return { problem: toListItem(problem), solved_24h: solvers.length };
}

const withStatus = (item: ProblemListItem, states: Map<string, SolveState> | null): ProblemListItem =>
  states ? { ...item, user_status: states.get(item.id) ?? 'unsolved' } : item;

const TTL_MS = 10_000;
/** Everything cached about problems starts with this; editing any of them drops it all. */
export const PROBLEM_KEYS = 'problems:';

export function problemRoutes(api: Api, ctx: Ctx): void {
  async function daily(userId: string | undefined, tz: string | undefined): Promise<DailyChallenge> {
    const me = userId ? await prisma.user.findUnique({ where: { id: userId }, select: { rating: true, time_zone: true } }) : null;
    const zone = me?.time_zone ?? tz ?? 'UTC';
    const now = new Date();
    const date = localDate(now, zone);
    // The rating the day began with, or a win would exchange today's problem for another.
    const won = userId && await prisma.matchHistory.findFirst({
      where: { user_id: userId, rated: true, created_at: { gte: startOfDay(date, zone) } }, orderBy: { created_at: 'asc' }, select: { new_elo: true, elo_change: true },
    });
    // A first visit begins at the starting rating, so visitors get an easy one.
    const difficulty = difficultyForRating(won ? won.new_elo - won.elo_change : me?.rating ?? RATING_BASE);
    const today = await ctx.cache.get(`${PROBLEM_KEYS}daily:${date}:${difficulty}`, TTL_MS, () => dailyFor(date, difficulty));
    const problem = withStatus(today.problem, userId ? await solveStates(userId, [today.problem.id]) : null);
    return { date, next_at: nextDay(now, zone).toISOString(), ...today, problem, solved_by_me: problem.user_status === 'solved' };
  }

  api.add({
    method: 'get', path: '/api/problems', auth: 'optional', summary: 'Published problems', returns: 'Page<ProblemListItem>', query: problemListQuery,
    async handler({ query, user }): Promise<Page<ProblemListItem>> {
      const load = async () => {
        const { ids, total } = await searchProblems(query, user?.id, false);
        const rows = await prisma.problem.findMany({ where: { id: { in: ids } }, select: problemSummary });
        return { items: inOrder(ids, rows).map((p) => toListItem(p)), total };
      };
      // Kept only for what the site itself asks for again and again. A filter by status depends on who asks,
      // and every other combination would let one visitor fill the memory with copies.
      const common = !query.status && !query.search && !query.tags && query.page <= 10;
      const { items, total } = common ? await ctx.cache.get(`${PROBLEM_KEYS}list:${JSON.stringify(query)}`, TTL_MS, load) : await load();
      const states = user ? await solveStates(user.id, items.map((p) => p.id)) : null;
      return { items: items.map((p) => withStatus(p, states)), total, page: query.page, limit: query.limit };
    },
  });

  api.add({
    method: 'get', path: '/api/problems/daily', auth: 'optional', summary: 'Problem of the day at your level; the day begins at your midnight', returns: 'DailyChallenge', query: dailyQuery,
    handler: ({ user, query }) => daily(user?.id, query.tz),
  });

  api.add({
    method: 'get', path: '/api/problems/:slug', auth: 'optional', summary: 'One problem with its samples', returns: 'ProblemDetail', params: slugParam,
    async handler({ params, user }): Promise<ProblemDetail> {
      const p = await ctx.cache.get(`${PROBLEM_KEYS}one:${params.slug}`, TTL_MS, async () => (await prisma.problem.findUnique({
        where: { slug: params.slug },
        select: {
          ...problemSummary, is_published: true, description: true, input_format: true, output_format: true, constraints: true,
          time_limit_ms: true, memory_limit_mb: true, checker_type: true, editorial: true,
          test_cases: { where: { is_sample: true }, orderBy: [{ order_index: 'asc' }, { id: 'asc' }] },
        },
      })) ?? Promise.reject(notFound('Problem'))); // not kept, because it may be created any moment
      if (!(p.is_published || user?.role === 'admin')) throw notFound('Problem');
      const status = user ? ((await solveStates(user.id, [p.id])).get(p.id) ?? 'unsolved') : undefined;
      return {
        ...toListItem(p, status),
        description: p.description, input_format: p.input_format, output_format: p.output_format, constraints: p.constraints,
        time_limit_ms: p.time_limit_ms, memory_limit_mb: p.memory_limit_mb, checker_type: p.checker_type,
        samples: p.test_cases.map((t) => ({ id: t.id, input: t.input_data, output: t.expected_output, explanation: t.explanation })),
        has_editorial: Boolean(p.editorial),
      };
    },
  });

  api.add({
    method: 'get', path: '/api/problems/:slug/editorial', auth: 'optional', summary: 'Editorial; locked while you duel on the problem',
    returns: '{ content: string }', params: slugParam,
    async handler({ params, user }) {
      const p = await prisma.problem.findUnique({ where: { slug: params.slug }, select: { id: true, is_published: true, editorial: true } });
      if (!p || !(p.is_published || user?.role === 'admin')) throw notFound('Problem');
      if (await solutionLocked(user?.id, p.id)) throw new DomainError('LOCKED', 'Editorials are locked while your duel is running', 403);
      if (!p.editorial) throw notFound('Editorial');
      return { content: p.editorial };
    },
  });

  api.add({
    method: 'get', path: '/api/tags', auth: 'public', summary: 'All tags', returns: 'Tag[]',
    handler: () => ctx.cache.get(`${PROBLEM_KEYS}tags`, 60_000, (): Promise<Tag[]> => prisma.tag.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } })),
  });
  api.add({
    method: 'post', path: '/api/tags', auth: 'admin', summary: 'Create a tag', returns: 'Tag', status: 201, body: createTagSchema, drops: [PROBLEM_KEYS],
    async handler({ body }): Promise<Tag> {
      if (await prisma.tag.findUnique({ where: { name: body.name } })) throw new FieldError('name', 'That tag already exists', 'CONFLICT', 409);
      return prisma.tag.create({ data: { name: body.name }, select: { id: true, name: true } });
    },
  });
}
