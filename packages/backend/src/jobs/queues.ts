import { finalizeSubmission, injectTrace, settleDuel } from '@codeduel/server-kit';
import { QUEUES, RUN_TTL_SECONDS, type DuelClockJob, type QueueCounts, type RunJob, type SubmissionJob } from '@codeduel/shared';
import { Queue, type JobsOptions } from 'bullmq';
import type { Redis } from 'ioredis';
import type { Ctx } from '../context';
import { timeout } from '../lib/redis';

export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];

const RETRY: JobsOptions = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 1_000 },
  removeOnComplete: { age: 3_600, count: 1_000 },
  removeOnFail: { age: 7 * 86_400, count: 1_000 },
};

export function createQueues(connection: Redis) {
  return {
    [QUEUES.submissions]: new Queue<SubmissionJob>(QUEUES.submissions, { connection, defaultJobOptions: RETRY }),
    // Someone is watching a run live; a retry minutes later helps nobody. The job holds their code, which is
    // kept no longer than the result.
    [QUEUES.runs]: new Queue<RunJob>(QUEUES.runs, { connection, defaultJobOptions: { attempts: 1, removeOnComplete: true, removeOnFail: { age: RUN_TTL_SECONDS } } }),
    [QUEUES.duelClock]: new Queue<DuelClockJob>(QUEUES.duelClock, { connection, defaultJobOptions: { ...RETRY, attempts: 10 } }),
  };
}
export type Queues = ReturnType<typeof createQueues>;

/** BullMQ serves jobs without a priority first, then ascending numbers. */
const PRIORITY = { duel: undefined, practice: 10, rejudge: 100 } as const;

/** `requeue` clears a finished job with the same id first; BullMQ would otherwise ignore the new one. */
export async function enqueueSubmission(ctx: Ctx, id: string, kind: keyof typeof PRIORITY, requeue = false): Promise<void> {
  const queue = ctx.queues[QUEUES.submissions];
  const add = async () => {
    if (requeue) await queue.remove(id);
    await queue.add('judge', { submissionId: id, trace: injectTrace() }, { jobId: id, priority: PRIORITY[kind] });
  };
  await timeout(add(), 3_000, 'enqueue');
}

export async function enqueueRun(ctx: Ctx, job: RunJob): Promise<void> {
  await timeout(ctx.queues[QUEUES.runs].add('run', { ...job, trace: injectTrace() }, { jobId: job.runId }), 3_000, 'enqueue');
}

/** Gives up on a submission the judge can no longer deliver, and lets a duel waiting on it move on. */
export async function failSubmission(ctx: Ctx, sub: { id: string; user_id: string | null; room_id: string | null; total_tests: number }): Promise<void> {
  const output = 'The judge could not process this submission. It does not count against you; please submit again.';
  const { stored } = await finalizeSubmission(sub.id, {
    status: 'system_error', passed_tests: 0, total_tests: sub.total_tests, exec_time_ms: null, memory_used_mb: null, judge_output: output,
  });
  if (!stored) return;
  if (sub.user_id) {
    ctx.publish(`user:${sub.user_id}`, 'submission:update', {
      submission_id: sub.id, status: 'system_error', passed_tests: 0, total_tests: sub.total_tests, score: 0,
      exec_time_ms: null, memory_used_mb: null, judge_output: output,
    });
  }
  if (sub.room_id) await settleDuel(sub.room_id, ctx.duel);
}

export async function queueCounts(ctx: Ctx, name: QueueName): Promise<QueueCounts> {
  const queue = ctx.queues[name];
  const [c, paused] = await Promise.all([
    queue.getJobCounts('waiting', 'prioritized', 'paused', 'active', 'delayed', 'failed', 'completed'),
    queue.isPaused(),
  ]);
  const n = (k: string) => c[k] ?? 0;
  return {
    name, paused, waiting: n('waiting') + n('prioritized') + n('paused'),
    active: n('active'), delayed: n('delayed'), failed: n('failed'), completed: n('completed'),
  };
}
