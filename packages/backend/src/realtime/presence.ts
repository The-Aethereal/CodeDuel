import { prisma } from '@codeduel/database';
import { broadcastDuel, getPresence, getSpectators, phaseOf, setPresence, setSpectators } from '@codeduel/server-kit';
import { rooms } from '@codeduel/shared';
import type { Ctx } from '../context';
import { withLock } from '../lib/redis';

const queued = new WeakMap<Ctx, Map<string, Promise<void>>>();

/**
 * Brings the stored presence of a duel in line with the sockets that are actually in its room, on any
 * replica, and broadcasts the state if anything changed.
 *
 * Joining and leaving do not count up and down; they each ask for a sync afterwards. Syncs of one
 * duel are serialised by a lock, so the last one sees every change and a refresh (new socket in, old
 * socket out, in any order) or a crashed replica can never leave a wrong count behind.
 */
export function syncDuel(ctx: Ctx, code: string): Promise<void> {
  if (ctx.closing) return Promise.resolve(); // our own shutdown is not the players leaving
  const pending = queued.get(ctx) ?? new Map<string, Promise<void>>();
  queued.set(ctx, pending);
  // A sync that has not read the sockets yet will see this caller's change too.
  const waiting = pending.get(code);
  if (waiting) return waiting;
  const run = withLock(
    ctx.redis,
    `lock:presence:${code}`,
    10_000,
    async () => {
      pending.delete(code);
      await reconcile(ctx, code);
    },
    8_000,
  ).finally(() => {
    if (pending.get(code) === run) pending.delete(code);
  }) as Promise<void>;
  pending.set(code, run);
  return run;
}

async function reconcile(ctx: Ctx, code: string): Promise<void> {
  const room = await prisma.duelRoom.findUnique({
    where: { code },
    select: { id: true, status: true, started_at: true, allow_spectators: true, participants: { select: { user_id: true } } },
  });
  if (!room) return;
  const [sockets, before, spectatorsBefore] = await Promise.all([
    ctx.io.in(rooms.duel(code)).fetchSockets(),
    getPresence(ctx.redis, room.id),
    getSpectators(ctx.redis, room.id),
  ]);
  const players = new Set(room.participants.map((p) => p.user_id));
  const phase = phaseOf(room);
  const outsiders = sockets.filter((s) => !players.has(s.data.user?.id ?? ''));
  // Anyone may look at an open lobby, but once a private duel starts only the players may stay.
  const evict = !room.allow_spectators && (phase === 'countdown' || phase === 'live');
  if (evict) for (const s of outsiders) s.leave(rooms.duel(code));
  const spectators = evict ? 0 : new Set(outsiders.map((s) => s.data.user?.id ?? s.id)).size;

  let changed = spectators !== spectatorsBefore;
  if (changed) await setSpectators(ctx.redis, room.id, spectators);
  const here = new Set(sockets.map((s) => s.data.user?.id));
  for (const id of players) {
    const was = before.get(id);
    const connected = here.has(id);
    if ((was?.connected ?? false) === connected) continue;
    changed = true;
    await setPresence(ctx.redis, room.id, id, connected);
    if (was && phase === 'live') {
      await prisma.duelEvent.create({ data: { room_id: room.id, user_id: id, type: connected ? 'reconnected' : 'disconnected' } });
    }
  }
  if (changed) await broadcastDuel({ code }, ctx.duel);
}
