import { awardForDuel, broadcastDuel, createRedis, playGhost, settleDuel, type DuelDeps } from '@codeduel/server-kit';
import { QUEUES, type DuelClockJob } from '@codeduel/shared';
import { DelayedError, Worker } from 'bullmq';
import type { Ctx } from '../context';
import { duelsStarted } from '../metrics';

export const EXPIRE_RETRY_MS = 3_000;

export function createDuelDeps({ redis, publish, queues, log }: Pick<Ctx, 'redis' | 'publish' | 'queues' | 'log'>): DuelDeps {
  return {
    redis,
    publish,
    async scheduleClock(room) {
      if (!room.solo) duelsStarted.inc();
      const job = (kind: DuelClockJob['kind'], at: Date) => ({
        name: kind,
        data: { roomId: room.id, kind },
        opts: { jobId: `${room.id}-${kind}`, delay: Math.max(0, at.getTime() - Date.now()) },
      });
      // The duel is already committed. If Redis fails here the sweeper still ends it on time, so the
      // players keep their duel instead of getting an error for one that exists.
      await queues[QUEUES.duelClock]
        .addBulk([job('started', room.started_at), job('expire', room.ends_at), ...(room.ghost_room_id ? [job('ghost', room.started_at)] : [])])
        .catch((err: unknown) => log.error({ err, room: room.id }, 'could not schedule duel clock'));
    },
    async onFinished(roomId) {
      // Achievements are decoration; failing to award one must not fail the request that ended the duel.
      await awardForDuel(roomId, publish).catch((err: unknown) => log.error({ err, roomId }, 'awarding failed'));
    },
  };
}

/** Brings a recording back on schedule after its job was lost. Does nothing while the job is still there. */
export async function rescheduleGhost(queues: Ctx['queues'], roomId: string, delay: number): Promise<void> {
  const old = await queues[QUEUES.duelClock].getJob(`${roomId}-ghost`);
  // One that has given up or ended is kept for a while, and its id would keep the new one out.
  if (old && ['failed', 'completed'].includes(await old.getState())) await old.remove();
  await queues[QUEUES.duelClock].add('ghost', { roomId, kind: 'ghost' }, { jobId: `${roomId}-ghost`, delay });
}

export function startDuelClock(ctx: Ctx): Worker<DuelClockJob> {
  const connection = createRedis(ctx.config.REDIS_URL, ctx.log, 'queue');
  const worker = new Worker<DuelClockJob>(
    QUEUES.duelClock,
    async (job, token) => {
      const again = async (ms: number) => {
        await job.moveToDelayed(Date.now() + ms, token);
        throw new DelayedError();
      };
      const { roomId, kind } = job.data;
      if (kind === 'started') {
        const view = await broadcastDuel({ id: roomId }, ctx.duel);
        // This replica's clock runs behind the one that scheduled the job.
        if (view.phase === 'countdown') await again(100);
      } else if (kind === 'ghost') {
        // One job that moves itself from one submission of the recording to the next.
        const next = await playGhost(roomId, ctx.duel);
        if (next !== null) await again(next);
      } else if ((await settleDuel(roomId, ctx.duel)) === 'pending') {
        await again(EXPIRE_RETRY_MS);
      }
    },
    { connection, concurrency: 10 },
  );
  worker.on('error', () => undefined); // connection trouble; createRedis already reports it
  worker.on('failed', (job, err) => ctx.log.error({ err, job: job?.id }, 'duel clock job failed'));
  worker.on('closed', () => void connection.quit().catch(() => undefined));
  return worker;
}
