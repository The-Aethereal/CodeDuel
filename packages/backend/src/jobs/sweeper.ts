import { prisma } from '@codeduel/database';
import { broadcastDuel, ensureSeason, playGhost, settleDuel } from '@codeduel/server-kit';
import { QUEUES } from '@codeduel/shared';
import type { Ctx } from '../context';
import { withLock } from '../lib/redis';
import { syncDuel } from '../realtime/presence';
import { rescheduleGhost } from './duelClock';
import { enqueueSubmission, failSubmission } from './queues';

const SWEEP_MS = 30_000;
const LOBBY_IDLE_MS = 2 * 3_600_000;
const QUEUED_GRACE_MS = 60_000;
const RUNNING_MAX_MS = 10 * 60_000;
const ACTIVITY_KEEP_MS = 400 * 86_400_000;

const ago = (ms: number) => new Date(Date.now() - ms);

/** Ends duels whose clock job was lost, and corrects presence after a replica died with sockets open. */
async function sweepDuels(ctx: Ctx) {
  const running = await prisma.duelRoom.findMany({ where: { status: 'ONGOING' }, select: { id: true, code: true, ends_at: true, ghost_room_id: true } });
  for (const room of running) {
    if (room.ends_at! < new Date()) await settleDuel(room.id, ctx.duel);
    else {
      await syncDuel(ctx, room.code);
      const next = room.ghost_room_id && (await playGhost(room.id, ctx.duel));
      if (next) await rescheduleGhost(ctx.queues, room.id, next);
    }
  }
}

async function sweepLobbies(ctx: Ctx) {
  const cutoff = ago(LOBBY_IDLE_MS);
  const idle = await prisma.duelRoom.findMany({
    where: { status: 'WAITING', created_at: { lt: cutoff }, participants: { none: { joined_at: { gte: cutoff } } } },
    select: { id: true },
  });
  for (const { id } of idle) {
    // The status condition makes this safe against someone pressing start right now.
    const { count } = await prisma.duelRoom.updateMany({
      where: { id, status: 'WAITING' },
      data: { status: 'CANCELLED', end_reason: 'CANCELLED', ended_at: new Date() },
    });
    if (count) await broadcastDuel({ id }, ctx.duel);
  }
}

/** Submissions whose job vanished (a crash between insert and enqueue, a flushed Redis) or whose judge died. */
async function sweepSubmissions(ctx: Ctx) {
  const stale = await prisma.submission.findMany({
    where: { status: { in: ['pending', 'queued', 'running'] }, submitted_at: { lt: ago(QUEUED_GRACE_MS) } },
    orderBy: { submitted_at: 'asc' },
    take: 500,
    select: { id: true, user_id: true, room_id: true, status: true, submitted_at: true, total_tests: true },
  });
  for (const sub of stale) {
    const job = await ctx.queues[QUEUES.submissions].getJob(sub.id);
    const state = (await job?.getState()) ?? 'unknown';
    if (state === 'failed') {
      await failSubmission(ctx, sub);
    } else if (state === 'active') {
      if (Date.now() - (job?.processedOn ?? 0) > RUNNING_MAX_MS) await failSubmission(ctx, sub);
    } else if (state === 'unknown' || state === 'completed') {
      if (sub.status !== 'running') await enqueueSubmission(ctx, sub.id, sub.room_id ? 'duel' : 'practice', true);
      else if (sub.submitted_at < ago(RUNNING_MAX_MS)) await failSubmission(ctx, sub);
    }
  }
}

async function sweepOldRows() {
  await prisma.refreshToken.deleteMany({ where: { expires_at: { lt: new Date() } } });
  await prisma.activityLog.deleteMany({ where: { event_date: { lt: ago(ACTIVITY_KEEP_MS) } } });
}

export async function sweep(ctx: Ctx): Promise<void> {
  const tasks = { duels: sweepDuels, lobbies: sweepLobbies, submissions: sweepSubmissions, rows: sweepOldRows, season: () => ensureSeason() };
  for (const [task, run] of Object.entries(tasks)) {
    await run(ctx).catch((err: unknown) => ctx.log.error({ err, task }, 'sweep task failed'));
  }
}

export function startSweeper(ctx: Ctx): { stop: () => Promise<void> } {
  let running: Promise<unknown> | null = null;
  const timer = setInterval(() => {
    running ??= withLock(ctx.redis, 'lock:sweeper', 120_000, () => sweep(ctx))
      .catch((err: unknown) => ctx.log.warn({ err }, 'sweep failed'))
      .finally(() => {
        running = null;
      });
  }, SWEEP_MS);
  return {
    async stop() {
      clearInterval(timer);
      await running;
    },
  };
}
