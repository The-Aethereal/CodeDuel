import { createHash } from 'node:crypto';
import { prisma } from '@codeduel/database';
import { DomainError, getDuelView } from '@codeduel/server-kit';
import { integritySchema, LIMITS, roomCodeSchema, rooms, snapshotSchema, type ClientToServerEvents } from '@codeduel/shared';
import { ZodError } from 'zod';
import type { Ctx } from '../context';
import { authenticateToken } from '../http/auth';
import { heartbeat } from '../jobs/matchmaker';
import { consume } from '../lib/redis';
import { assertStorable } from '../lib/text';
import { assertCanView } from '../modules/duelAccess';
import type { IoSocket } from './io';
import { syncDuel } from './presence';

/** Generous for a person, even one mashing keys; a loop hits it at once. */
const BURST = 60;
const PER_SECOND = 20;

function eventBudget() {
  let tokens = BURST;
  let at = Date.now();
  return () => {
    const now = Date.now();
    tokens = Math.min(BURST, tokens + ((now - at) / 1000) * PER_SECOND);
    at = now;
    return tokens >= 1 && tokens-- >= 1;
  };
}

function describe(err: unknown): string | null {
  if (err instanceof DomainError) return err.message;
  if (err instanceof ZodError) return err.issues[0]?.message ?? 'Invalid payload';
  return null;
}

/** The live duel behind an event from one of its players, or null when the event should be dropped. */
async function liveDuelFor(userId: string, code: string) {
  const now = new Date();
  return prisma.duelRoom.findFirst({
    where: { code, status: 'ONGOING', started_at: { lte: now }, ends_at: { gt: now }, participants: { some: { user_id: userId } } },
    select: { id: true, started_at: true, solo: true },
  });
}

async function saveSnapshot(ctx: Ctx, userId: string, raw: unknown) {
  const { code, language, source } = snapshotSchema.parse(raw);
  assertStorable(source);
  const key = `duel:snap:${code}:${userId}`;
  // Slightly under the client's interval, so timer jitter does not drop every other snapshot. The key
  // is per user, so several tabs share one allowance.
  if ((await ctx.redis.set(`${key}:gate`, 1, 'PX', LIMITS.snapshotIntervalMs - 500, 'NX')) !== 'OK') return;
  const digest = createHash('sha1').update(language).update('\0').update(source).digest('base64');
  if ((await ctx.redis.get(`${key}:last`)) === digest) return;
  const room = await liveDuelFor(userId, code);
  if (!room) return;
  if ((await prisma.duelSnapshot.count({ where: { room_id: room.id, user_id: userId } })) >= LIMITS.snapshotsPerPlayer) {
    // Drop every other frame rather than the rest of the duel: the end is what people want to see.
    await prisma.$executeRaw`DELETE FROM duel_snapshots WHERE id IN (
      SELECT id FROM (SELECT id, row_number() OVER (ORDER BY at_ms, id) AS n FROM duel_snapshots
        WHERE room_id = ${room.id}::uuid AND user_id = ${userId}::uuid) f WHERE n % 2 = 0)`;
  }
  await prisma.duelSnapshot.create({
    data: { room_id: room.id, user_id: userId, language, source, at_ms: Date.now() - room.started_at!.getTime() },
  });
  await ctx.redis.set(`${key}:last`, digest, 'EX', 3 * 3600);
}

async function saveIntegrity(ctx: Ctx, userId: string, raw: unknown) {
  const { code, kind, amount } = integritySchema.parse(raw);
  if (!(await consume(ctx.redis, `integrity:${userId}`, 60, 60_000)).ok) return;
  const room = await liveDuelFor(userId, code);
  // Nobody has to be protected from someone who races a recording.
  if (room && !room.solo) await prisma.integritySignal.create({ data: { room_id: room.id, user_id: userId, kind, amount } });
}

export function attachRealtime(ctx: Ctx): void {
  ctx.io.use((socket, next) => {
    const token: unknown = socket.handshake.auth.token;
    socket.data.user = null;
    socket.data.duels = [];
    if (token === undefined || token === null || token === '') return next();
    authenticateToken(ctx, String(token)).then(
      (user) => {
        socket.data.user = user;
        next();
      },
      (err: unknown) => {
        const known = err instanceof DomainError;
        if (!known) ctx.log.error({ err }, 'socket authentication failed');
        next(Object.assign(new Error(known ? err.message : 'Try again shortly'), { data: { code: known ? err.code : 'UNAVAILABLE' } }));
      },
    );
  });
  ctx.io.on('connection', (socket) => {
    // Before anything async, so no event published after the handshake can be missed.
    if (socket.data.user) void socket.join(rooms.user(socket.data.user.id));
    register(ctx, socket);
  });
}

function register(ctx: Ctx, socket: IoSocket): void {
  const allowed = eventBudget();
  const userId = socket.data.user?.id;

  /** Nothing a client sends may take the process down, so every handler runs behind this. */
  const on = <E extends keyof ClientToServerEvents>(
    event: E,
    handler: (...args: Parameters<ClientToServerEvents[E]>) => unknown,
    onError?: (args: Parameters<ClientToServerEvents[E]>, message: string) => void,
  ) => {
    const listener = async (...args: Parameters<ClientToServerEvents[E]>) => {
      try {
        if (!allowed()) return onError?.(args, 'Too many requests, slow down');
        await handler(...args);
      } catch (err) {
        const message = describe(err);
        if (message === null) ctx.log.error({ err, event }, 'socket handler failed');
        onError?.(args, message ?? 'Something went wrong');
      }
    };
    socket.on(event as string as never, listener as never);
  };
  const sync = (code: string) => syncDuel(ctx, code).catch((err: unknown) => ctx.log.warn({ err, code }, 'presence sync failed'));

  on(
    'duel:join',
    async (raw, ack) => {
      const code = roomCodeSchema.parse(raw);
      const role = await assertCanView(code, userId);
      // Joining after the disconnect event would leave a ghost in the room forever.
      if (!socket.connected) return;
      await socket.join(rooms.duel(code));
      if (!socket.data.duels.includes(code)) socket.data.duels.push(code);
      await sync(code);
      const view = await getDuelView({ code }, ctx.redis);
      if (typeof ack === 'function') ack({ ok: true, data: { view, role } });
    },
    ([, ack], error) => {
      if (typeof ack === 'function') ack({ ok: false, error });
    },
  );
  on('duel:leave', async (raw) => {
    const code = roomCodeSchema.parse(raw);
    if (!socket.data.duels.includes(code)) return;
    socket.data.duels = socket.data.duels.filter((c) => c !== code);
    await socket.leave(rooms.duel(code));
    await sync(code);
  });
  on('duel:snapshot', (raw) => userId && saveSnapshot(ctx, userId, raw));
  on('duel:integrity', (raw) => userId && saveIntegrity(ctx, userId, raw));
  on('clock:sync', (ack) => {
    if (typeof ack === 'function') ack(Date.now());
  });
  on('match:heartbeat', () => userId && heartbeat(ctx, userId));
  socket.on('disconnect', () => {
    for (const code of socket.data.duels) void sync(code);
  });
}
