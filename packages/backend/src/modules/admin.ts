import type { Prisma } from '@codeduel/database';
import { prisma } from '@codeduel/database';
import { DomainError, leaveLobbies } from '@codeduel/server-kit';
import {
  adminUpdateUserSchema, adminUserQuery, idParam, queueActionParam, QUEUES, redisKeys, rooms,
  type AdminOverview, type AdminUser, type Page, type SubmissionStatus,
} from '@codeduel/shared';
import { z } from 'zod';
import type { Ctx } from '../context';
import { setBanFlag } from '../http/auth';
import type { Api } from '../http/endpoint';
import { notFound } from '../http/errors';
import { leaveQueue } from '../jobs/matchmaker';
import { queueCounts } from '../jobs/queues';
import { revokeSessions, toSessionUser } from './auth';
import { integrityReports } from './integrity';
import { funnel } from './start';
import { grantQueueBoard } from './queueBoard';

const pageOnly = z.object({ page: adminUserQuery.shape.page, limit: adminUserQuery.shape.limit });

const allQueues = (ctx: Ctx) => Promise.all(Object.values(QUEUES).map((name) => queueCounts(ctx, name)));

async function workers(ctx: Ctx): Promise<AdminOverview['workers']> {
  const keys: string[] = [];
  for await (const batch of ctx.redis.scanStream({ match: redisKeys.workerPattern, count: 500 })) keys.push(...(batch as string[]));
  if (!keys.length) return [];
  const raw = await ctx.redis.mget(...new Set(keys));
  return raw.flatMap((r) => (r ? [JSON.parse(r) as AdminOverview['workers'][number]] : [])).sort((a, b) => a.id.localeCompare(b.id));
}

async function overview(ctx: Ctx): Promise<AdminOverview> {
  const dayAgo = new Date(Date.now() - 86_400_000);
  const [newcomers, open_reports, users, problems, published_problems, live_duels, duels_24h, sockets, queues, judges, verdicts, hourly] = await Promise.all([
    ctx.cache.get('funnel', 60_000, funnel), // the page asks every five seconds
    prisma.report.count({ where: { handled_at: null } }),
    prisma.user.count(),
    prisma.problem.count(),
    prisma.problem.count({ where: { is_published: true } }),
    prisma.duelRoom.count({ where: { status: 'ONGOING', solo: false } }),
    prisma.duelRoom.count({ where: { started_at: { gt: dayAgo }, solo: false } }),
    ctx.io.fetchSockets(),
    allQueues(ctx),
    workers(ctx),
    prisma.submission.groupBy({ by: ['status'], where: { submitted_at: { gt: dayAgo } }, _count: true }),
    prisma.$queryRaw<{ hour: Date; submissions: number }[]>`
      SELECT h AS hour, count(s.id)::int AS submissions
      FROM generate_series(date_trunc('hour', now()) - interval '23 hours', date_trunc('hour', now()), interval '1 hour') h
      LEFT JOIN "Submission" s ON s.submitted_at >= h AND s.submitted_at < h + interval '1 hour' GROUP BY h ORDER BY h`,
  ]);
  const verdicts_24h = verdicts.map((v) => ({ status: v.status as SubmissionStatus, count: v._count })).sort((a, b) => b.count - a.count);
  return {
    users, open_reports, problems, published_problems, live_duels, duels_24h, queues, workers: judges, verdicts_24h, funnel: newcomers,
    submissions_24h: verdicts_24h.reduce((n, v) => n + v.count, 0),
    accepted_24h: verdicts_24h.find((v) => v.status === 'accepted')?.count ?? 0,
    online: new Set(sockets.flatMap((s) => s.data.user?.id ?? [])).size,
    hourly: hourly.map((h) => ({ hour: h.hour.toISOString(), submissions: h.submissions })),
  };
}

const userInclude = { _count: { select: { submissions: true } } } satisfies Prisma.UserInclude;
const toAdminUser = (u: Prisma.UserGetPayload<{ include: typeof userInclude }>): AdminUser => ({
  ...toSessionUser(u), is_banned: u.is_banned, created_at: u.created_at.toISOString(), submissions: u._count.submissions,
});

export function adminRoutes(api: Api, ctx: Ctx): void {
  const auth = 'admin' as const;
  api.add({ method: 'get', path: '/api/admin/overview', auth, summary: 'Platform at a glance', returns: 'AdminOverview', handler: () => overview(ctx) });
  api.add({ method: 'get', path: '/api/admin/queues', auth, summary: 'Job counts per queue', returns: 'QueueCounts[]', handler: () => allQueues(ctx) });
  api.add({
    method: 'post', path: '/api/admin/queues/:name/:action', auth, summary: 'Pause, resume, retry or clean a queue', returns: 'QueueCounts', params: queueActionParam,
    async handler({ params: { name, action }, user }) {
      const queue = ctx.queues[name];
      ctx.log.info({ queue: name, action, admin: user.id }, 'queue action');
      if (action === 'pause') await queue.pause();
      else if (action === 'resume') await queue.resume();
      else if (action === 'retry-failed') await queue.retryJobs({ state: 'failed' });
      else await queue.clean(0, 10_000, 'failed');
      return queueCounts(ctx, name);
    },
  });
  api.add({
    method: 'post', path: '/api/admin/queues-session', auth, summary: 'Sets the cookie that opens the queue board', returns: '{ url, expires_in }',
    handler: ({ res, user }) => grantQueueBoard(ctx, res, user),
  });

  api.add({
    method: 'get', path: '/api/admin/users', auth, summary: 'Users, newest first', returns: 'Page<AdminUser>', query: adminUserQuery,
    async handler({ query: { search, page, limit } }): Promise<Page<AdminUser>> {
      const contains = search && { contains: search.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const };
      const where: Prisma.UserWhereInput = contains ? { OR: [{ username: contains }, { email: contains }] } : {};
      const [rows, total] = await Promise.all([
        prisma.user.findMany({ where, include: userInclude, orderBy: [{ created_at: 'desc' }, { id: 'asc' }], take: limit, skip: (page - 1) * limit }),
        prisma.user.count({ where }),
      ]);
      return { items: rows.map(toAdminUser), total, page, limit };
    },
  });
  api.add({
    method: 'patch', path: '/api/admin/users/:id', auth, summary: 'Change role or suspend', returns: 'AdminUser', params: idParam, body: adminUpdateUserSchema,
    async handler({ params: { id }, body, user }) {
      if (id === user.id && (body.role === 'participant' || body.is_banned)) {
        throw new DomainError('FORBIDDEN', 'You cannot demote or suspend yourself', 403);
      }
      const target = await prisma.user.findUnique({ where: { id }, select: { deleted_at: true } });
      if (!target) throw notFound('User');
      if (target.deleted_at) throw new DomainError('CONFLICT', 'The owner has deleted this account', 409);
      const row = await prisma.user.update({ where: { id }, data: body, include: userInclude });
      ctx.log.info({ admin: user.id, target: id, change: body }, 'user updated by admin');
      ctx.cache.drop('profile:', 'board:');
      if (body.is_banned !== undefined) await setBanFlag(ctx, id, body.is_banned);
      if (body.is_banned) {
        await revokeSessions(id);
        await leaveQueue(ctx, id);
        await leaveLobbies(id, ctx.duel);
        ctx.io.in(rooms.user(id)).disconnectSockets(true);
      }
      return toAdminUser(row);
    },
  });
  api.add({
    method: 'get', path: '/api/admin/integrity', auth, summary: 'Duels with integrity signals, newest first', returns: 'Page<IntegrityReport>', query: pageOnly,
    handler: ({ query }) => integrityReports(query.page, query.limit),
  });
}
