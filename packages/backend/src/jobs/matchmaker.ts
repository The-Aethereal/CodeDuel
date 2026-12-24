import { prisma } from '@codeduel/database';
import { createStartedDuel, DomainError } from '@codeduel/server-kit';
import { decayRd, pairQueue, ratingWindow, rooms, type QueueEntry, type QueueMode, type QueueStatus } from '@codeduel/shared';
import type { Ctx } from '../context';
import { withLock } from '../lib/redis';
import { matchWait } from '../metrics';
import { BEATS, claimScanned, enqueue, HEARTBEAT_TIMEOUT_MS, queueKey, removeWaiting } from './queueClaims';

const MODES = ['ranked', 'casual'] as const satisfies readonly QueueMode[];
const DURATION_MINS = 30;
const TICK_MS = 1_000;
const REPEAT_COOLDOWN_SECONDS = 600;

const lastOpponentKey = (userId: string) => `match:last:${userId}`;

export async function waitingCounts(ctx: Ctx): Promise<Record<QueueMode, number>> {
  const [ranked, casual] = await Promise.all(MODES.map((m) => ctx.redis.hlen(queueKey(m))));
  return { ranked: ranked!, casual: casual! };
}

export async function queueStatus(ctx: Ctx, userId: string): Promise<QueueStatus> {
  const [players_waiting, ...raw] = await Promise.all([
    waitingCounts(ctx),
    ...MODES.map((m) => ctx.redis.hget(queueKey(m), userId)),
  ]);
  const i = raw.findIndex(Boolean);
  if (i < 0) return { in_queue: false, mode: null, joined_at: null, players_waiting, rating_window: null };
  const entry = JSON.parse(raw[i]!) as QueueEntry;
  return {
    in_queue: true, mode: MODES[i]!, joined_at: new Date(entry.joinedAt).toISOString(), players_waiting,
    rating_window: Math.round(ratingWindow(entry, Date.now())),
  };
}

export async function joinQueue(ctx: Ctx, userId: string, mode: QueueMode): Promise<QueueStatus> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      rating: true, rating_deviation: true, volatility: true, last_rated_at: true, is_banned: true,
      duel_activities: { where: { room: { status: 'ONGOING' } }, take: 1, select: { room: { select: { code: true } } } },
    },
  });
  if (!user) throw new DomainError('UNAUTHENTICATED', 'This account no longer exists', 401);
  if (user.is_banned) throw new DomainError('BANNED', 'This account is suspended', 403);
  const running = user.duel_activities[0]?.room.code;
  if (running) throw new DomainError('ALREADY_IN_DUEL', `You are already in duel ${running}`, 409);
  const { rating, rd } = decayRd({ rating: user.rating, rd: user.rating_deviation, vol: user.volatility }, user.last_rated_at);
  const now = Date.now();
  await enqueue(ctx.redis, mode, { userId, rating, rd, joinedAt: now }, now, 'join');
  return queueStatus(ctx, userId);
}

/** Takes players out of whichever queue they are in, telling their open tabs. */
export async function leaveQueue(ctx: Ctx, ...userIds: string[]): Promise<void> {
  for (const id of userIds) {
    if (await removeWaiting(ctx.redis, id)) ctx.publish(rooms.user(id), 'match:removed', { reason: 'left' });
  }
}

/** XX: a late heartbeat must not resurrect someone who has left. */
export const heartbeat = (ctx: Ctx, userId: string) => ctx.redis.zadd(BEATS, 'XX', Date.now(), userId);

export async function matchTick(ctx: Ctx): Promise<void> {
  for (const mode of MODES) await matchMode(ctx, mode);
}

async function matchMode(ctx: Ctx, mode: QueueMode): Promise<void> {
  const raw = await ctx.redis.hvals(queueKey(mode));
  if (raw.length === 0) return;
  const now = Date.now();
  let entries = raw.map((r) => JSON.parse(r) as QueueEntry);
  const ids = entries.map((e) => e.userId);
  const [beats, last] = await Promise.all([
    ctx.redis.zmscore(BEATS, ...ids),
    ctx.redis.mget(...ids.map(lastOpponentKey)),
  ]);
  const beatOf = new Map(ids.map((id, i) => [id, Number(beats[i] ?? 0)]));
  const lastOf = new Map(ids.map((id, i) => [id, last[i]]));

  const silent = new Set(entries.filter((e) => now - beatOf.get(e.userId)! > HEARTBEAT_TIMEOUT_MS));
  for (const e of silent) {
    if (await claimScanned(ctx.redis, mode, [e])) ctx.publish(rooms.user(e.userId), 'match:removed', { reason: 'timeout' });
  }
  entries = entries.filter((e) => !silent.has(e));

  // Two players who just met should meet someone else, unless they are the only ones here.
  const canPair = (a: string, b: string) => entries.length <= 2 || (lastOf.get(a) !== b && lastOf.get(b) !== a);
  for (const [a, b] of pairQueue(entries, now, canPair)) {
    const beatsAtClaim = await claimScanned(ctx.redis, mode, [a, b]);
    if (beatsAtClaim) await startMatch(ctx, mode, [a, b], beatsAtClaim);
  }
}

async function startMatch(ctx: Ctx, mode: QueueMode, pair: [QueueEntry, QueueEntry], beatOf: Map<string, number>): Promise<void> {
  const ids: [string, string] = [pair[0].userId, pair[1].userId];
  let room;
  try {
    room = await createStartedDuel(ids, { rated: mode === 'ranked', duration_mins: DURATION_MINS, source: 'MATCHMAKING' }, ctx.duel);
  } catch (err) {
    ctx.log.warn({ err, mode }, 'could not start a matched duel');
    const available = await prisma.user.findMany({
      where: { id: { in: ids }, is_banned: false, duel_activities: { none: { room: { status: 'ONGOING' } } } },
      select: { id: true },
    });
    for (const e of pair) {
      // The player who did nothing wrong keeps their place; the other one is told they are out.
      if (available.some((u) => u.id === e.userId)) await enqueue(ctx.redis, mode, e, beatOf.get(e.userId)!, 'restore');
      else ctx.publish(rooms.user(e.userId), 'match:removed', { reason: 'left' });
    }
    return;
  }
  // Creation committed. A failure to announce it or remember the cooldown
  // cannot make either player eligible for requeue.
  ctx.publish(ids.map(rooms.user), 'match:found', { code: room.code, mode });
  for (const e of pair) matchWait.observe({ mode }, (Date.now() - e.joinedAt) / 1000);
  await ctx.redis
    .multi()
    .set(lastOpponentKey(ids[0]), ids[1], 'EX', REPEAT_COOLDOWN_SECONDS)
    .set(lastOpponentKey(ids[1]), ids[0], 'EX', REPEAT_COOLDOWN_SECONDS)
    .exec();
}

/** Every replica ticks; the lock lets one of them do the work. */
export function startMatchmaker(ctx: Ctx): { stop: () => Promise<void> } {
  let running: Promise<unknown> = Promise.resolve();
  let busy = false;
  const timer = setInterval(() => {
    if (busy) return;
    busy = true;
    running = withLock(ctx.redis, 'lock:matchmaker', 15_000, () => matchTick(ctx))
      .catch((err: unknown) => ctx.log.warn({ err }, 'matchmaking tick failed'))
      .finally(() => {
        busy = false;
      });
  }, TICK_MS);
  return {
    async stop() {
      clearInterval(timer);
      await running;
    },
  };
}
