import { randomUUID } from 'node:crypto';
import { prisma } from '@codeduel/database';
import { DomainError } from '@codeduel/server-kit';
import { createRunSchema, idParam, QUEUES, redisKeys, RUN_TTL_SECONDS, type RunResult } from '@codeduel/shared';
import type { Ctx } from '../context';
import type { Api } from '../http/endpoint';
import { FieldError, notFound } from '../http/errors';
import { enqueueRun, jobsAhead } from '../jobs/queues';
import { runningDuelOf } from './duelAccess';

/** Kept beside the result rather than in it: the result is what the judge overwrites and clients see. */
const ownerKey = (id: string) => `${redisKeys.run(id)}:owner`;
const activeKey = (userId: string) => `runs:of:${userId}`;
/** Runs share a few slots and a stress test can hold one for 45 seconds, so nobody gets to fill the queue. */
const MAX_ACTIVE = 3;

/** Whether this run is within its owner's share. It has been added already, so parallel requests see each other. */
async function withinShare(ctx: Ctx, userId: string): Promise<boolean> {
  const ids = await ctx.redis.smembers(activeKey(userId));
  const stored = await ctx.redis.mget(ids.map(redisKeys.run));
  const over = ids.filter((_, i) => {
    const raw = stored[i];
    return !raw || ['done', 'failed'].includes((JSON.parse(raw) as RunResult).status);
  });
  if (over.length) await ctx.redis.srem(activeKey(userId), ...over);
  return ids.length - over.length <= MAX_ACTIVE;
}

export function runRoutes(api: Api, ctx: Ctx): void {
  api.add({
    method: 'post', path: '/api/runs', auth: 'user', summary: 'Run code on samples, custom input or a stress test', returns: '{ run_id }', status: 202,
    limit: { name: 'run', limit: 30, windowSeconds: 60 }, body: createRunSchema,
    async handler({ user, body }) {
      if (body.problem_id) {
        const p = await prisma.problem.findUnique({
          where: { id: body.problem_id }, select: { is_published: true, _count: { select: { test_cases: { where: { is_sample: true } } } } },
        });
        if (!p || !(p.is_published || user.role === 'admin')) throw notFound('Problem');
        if (body.mode === 'samples' && p._count.test_cases === 0) throw new FieldError('problem_id', 'This problem has no sample tests');
      }
      const id = randomUUID();
      const initial: RunResult = {
        id, mode: body.mode, status: 'queued', compile_error: null, cases: [], error: null,
        stress: body.mode === 'stress' ? { rounds_done: 0, rounds_total: body.rounds, counterexample: null, note: null } : null,
      };
      try {
        // Written before enqueueing: a fast judge must not have its result overwritten by "queued".
        await ctx.redis
          .multi()
          .set(redisKeys.run(id), JSON.stringify(initial), 'EX', RUN_TTL_SECONDS)
          .set(ownerKey(id), user.id, 'EX', RUN_TTL_SECONDS)
          .sadd(activeKey(user.id), id)
          .expire(activeKey(user.id), RUN_TTL_SECONDS)
          .exec();
        if (!(await withinShare(ctx, user.id))) throw new DomainError('TOO_MANY_IN_FLIGHT', 'Wait for your earlier runs to finish', 429);
        const duel = await runningDuelOf(user.id);
        const inDuel = duel?.live && !duel.over;
        // A stress test can hold a slot for 45 seconds, so even in a duel it lets the opponent's samples go first.
        const kind = body.mode === 'stress' ? (inDuel ? 'duelStress' : 'stress') : inDuel ? 'duel' : 'practice';
        await enqueueRun(ctx, { runId: id, userId: user.id, payload: body }, kind);
      } catch (err) {
        await ctx.redis.srem(activeKey(user.id), id).catch(() => undefined);
        if (err instanceof DomainError) {
          await ctx.redis.del(redisKeys.run(id), ownerKey(id));
          throw err;
        }
        ctx.log.error({ err, run: id }, 'could not enqueue run');
        await ctx.redis.del(redisKeys.run(id), ownerKey(id)).catch(() => undefined);
        throw new DomainError('UNAVAILABLE', 'The judge is unavailable right now, please try again', 503);
      }
      return { run_id: id };
    },
  });

  api.add({
    method: 'get', path: '/api/runs/:id', auth: 'user', summary: 'State of one of your runs', returns: 'RunResult', params: idParam,
    async handler({ user, params }) {
      const [owner, raw] = await ctx.redis.mget(ownerKey(params.id), redisKeys.run(params.id));
      if (owner !== user.id || !raw) throw notFound('Run');
      const run = JSON.parse(raw) as RunResult;
      return run.status === 'queued' ? { ...run, ahead: await jobsAhead(ctx, QUEUES.runs, params.id) } : run;
    },
  });
}
