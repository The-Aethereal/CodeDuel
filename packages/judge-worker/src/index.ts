import { createHash, randomUUID } from 'node:crypto';
import { prisma } from '@codeduel/database';
import { createLogger, createRedis, initMetrics, onShutdown, withSpan } from '@codeduel/server-kit';
import { QUEUES, redisKeys, WORKER_TTL_SECONDS, type RunJob, type SubmissionJob } from '@codeduel/shared';
import { Worker, type Job } from 'bullmq';
import { env } from './env';
import { startHttpServer } from './http';
import { ArtifactCache } from './judge/cache';
import { Judge } from './judge/judge';
import { queueWait } from './metrics';
import { abandonRun, processRun } from './processors/run';
import { abandonSubmission, judgeSubmission } from './processors/submission';
import { createPublisher } from './publisher';
import { SandboxHost } from './sandbox/host';

const REAP_INTERVAL_MS = 60_000;
/** Leaves room to clean containers up before the 25 s shutdown deadline. */
const DRAIN_MS = 18_000;

const log = createLogger('judge-worker');
initMetrics('judge-worker');

const workerId = `${env.HOSTNAME}-${randomUUID().slice(0, 8)}`;
const startedAt = new Date().toISOString();
const redis = createRedis(env.REDIS_URL, log);
const queueRedis = createRedis(env.REDIS_URL, log, 'queue');
const host = new SandboxHost({
  workerId,
  deployment: createHash('sha256').update(env.REDIS_URL).digest('hex').slice(0, 12),
  log,
  imagePrefix: env.JUDGE_IMAGE_PREFIX,
  imageTag: env.JUDGE_IMAGE_TAG,
  runtime: env.JUDGE_RUNTIME,
});
const judge = new Judge(host, new ArtifactCache(env.JUDGE_CACHE_DIR, env.JUDGE_CACHE_MAX_MB * 1024 * 1024));
const deps = { judge, redis, publish: createPublisher(redis), log };

let active = 0;

async function heartbeat() {
  const beat = {
    id: workerId,
    hostname: env.HOSTNAME,
    active,
    concurrency: env.JUDGE_CONCURRENCY * 2,
    started_at: startedAt,
    last_seen: new Date().toISOString(),
  };
  await redis.set(redisKeys.worker(workerId), JSON.stringify(beat), 'EX', WORKER_TTL_SECONDS);
}

async function reap() {
  const removed = await host.reap(async (id) => (await redis.exists(redisKeys.worker(id))) === 1);
  if (removed) log.warn({ removed }, 'removed orphaned sandboxes');
}

function every(ms: number, what: string, task: () => Promise<void>) {
  const timer = setInterval(() => void task().catch((err: unknown) => log.warn({ err }, `${what} failed`)), ms);
  return () => clearInterval(timer);
}

const isLastAttempt = (job: Job) => job.attemptsMade + 1 >= (job.opts.attempts ?? 1);

function startWorker<T extends SubmissionJob | RunJob>(
  queue: string,
  handle: (job: Job<T>) => Promise<void>,
  abandon: (data: T) => Promise<void>,
): Worker<T> {
  const worker = new Worker<T>(
    queue,
    async (job) => {
      queueWait.observe({ queue }, Math.max(0, Date.now() - job.timestamp - (job.delay ?? 0)) / 1000);
      active++;
      try {
        await withSpan(`judge ${queue}`, { 'job.id': job.id ?? '' }, () => handle(job), job.data.trace);
      } finally {
        active--;
      }
    },
    {
      connection: queueRedis,
      concurrency: env.JUDGE_CONCURRENCY,
      // When a worker dies, another picks its jobs up within 20 seconds rather than BullMQ's default
      // minute: someone may be in a duel. Locks renew at half their duration, off the judging path.
      lockDuration: 15_000,
      stalledInterval: 5_000,
      maxStalledCount: 2,
    },
  );
  worker.on('error', (err) => log.error({ err, queue }, 'queue worker error'));
  worker.on('failed', (job, err) => {
    log.warn({ err, queue, job: job?.id, attempt: job?.attemptsMade }, 'job failed');
    // BullMQ fails a job that stalled too often without calling the handler, and the handler itself
    // may have been unable to store its verdict. Either way nobody else will pick the job up.
    if (job && (job.finishedOn || job.attemptsMade >= (job.opts.attempts ?? 1))) {
      void abandon(job.data).catch((e: unknown) => log.error({ err: e, queue, job: job.id }, 'could not abandon job'));
    }
  });
  return worker;
}

try {
  await host.verify();
  await heartbeat().catch((err: Error) => {
    throw new Error(`Cannot reach Redis (${err.message}). Is it running, and is REDIS_URL right?`);
  });
} catch (err) {
  log.fatal((err as Error).message);
  process.exit(1);
}
await reap().catch((err: unknown) => log.warn({ err }, 'initial reap failed'));
const stopTimers = [every((WORKER_TTL_SECONDS * 1000) / 3, 'heartbeat', heartbeat), every(REAP_INTERVAL_MS, 'reap', reap), every(REAP_INTERVAL_MS, 'warm-up', () => judge.warmUp())];
void judge.warmUp();

const workers = [
  startWorker<SubmissionJob>(
    QUEUES.submissions,
    (job) => judgeSubmission(deps, job.data.submissionId, isLastAttempt(job)),
    (data) => abandonSubmission(deps, data.submissionId),
  ),
  startWorker<RunJob>(
    QUEUES.runs,
    (job) => processRun(deps, job.data, isLastAttempt(job)),
    (data) => abandonRun(deps, data),
  ),
];

const server = startHttpServer(env.WORKER_METRICS_PORT, async () => {
  if (workers.some((w) => !w.isRunning())) throw new Error('not consuming jobs');
  await Promise.all([host.ping(), redis.ping(), prisma.$queryRaw`SELECT 1`]);
});

onShutdown(log, [
  [
    'drain jobs',
    async () => {
      const drained = Promise.all(workers.map((w) => w.close()));
      const timeout = new Promise<'timeout'>((r) => setTimeout(() => r('timeout'), DRAIN_MS).unref());
      if ((await Promise.race([drained, timeout])) === 'timeout') {
        // Their jobs stall and another worker takes over from the start.
        log.warn({ active }, 'jobs still running at the drain deadline');
      }
    },
  ],
  ['timers', () => stopTimers.forEach((stop) => stop())],
  ['sandboxes', () => host.closeAll()],
  ['heartbeat key', () => redis.del(redisKeys.worker(workerId))],
  ['http', () => new Promise((resolve) => server.close(resolve))],
  ['redis', () => Promise.all([redis.quit(), queueRedis.quit()])],
  ['database', () => prisma.$disconnect()],
]);

log.info({ worker: workerId, concurrency: env.JUDGE_CONCURRENCY, port: env.WORKER_METRICS_PORT }, 'judge worker ready');
