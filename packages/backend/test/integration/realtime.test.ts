import type { QueueStatus } from '@codeduel/shared';
import { rooms } from '@codeduel/shared';
import { afterAll, beforeAll, expect, it } from 'vitest';
import type { RunningServer } from '../../src/server';
import { matchTick } from '../../src/jobs/matchmaker';
import { sweep } from '../../src/jobs/sweeper';
import { syncDuel } from '../../src/realtime/presence';
import { actor, call, connect, expire, joinRoom, liveDuel, next, prisma, problem, reset, sleep, start, stopAll, submit, until } from './harness';

// Two replicas on one database and Redis, as in production.
let s: RunningServer;
let s2: RunningServer;
beforeAll(async () => {
  await reset();
  [s, s2] = [await start(), await start()];
  await problem();
});
afterAll(stopAll);

it('rejects invalid tokens, accepts none', async () => {
  await expect(connect(s, null, 'garbage')).rejects.toMatchObject({ data: { code: 'UNAUTHENTICATED' } });
  const guest = await connect(s, null);
  const serverNow = await new Promise<number>((r) => guest.emit('clock:sync', r));
  expect(Math.abs(serverNow - Date.now())).toBeLessThan(2_000);
  expect(await joinRoom(guest, 'NOPE99')).toMatchObject({ ok: false });
  expect(await joinRoom(guest, { evil: true } as never)).toMatchObject({ ok: false });
});

it('records a long duel to the end, thinning what came before', async () => {
  const [a, b] = [await actor(s), await actor(s)];
  const room = await liveDuel(s, a, b, { duration_mins: 60 });
  await prisma.duelRoom.update({ where: { id: room.id }, data: { started_at: new Date(Date.now() - 41 * 60_000), ends_at: new Date(Date.now() + 19 * 60_000) } });
  const frame = (user_id: string) => (_: unknown, i: number) => ({ room_id: room.id, user_id, at_ms: i * 4_000, language: 'cpp' as const, source: `v${i}` });
  await prisma.duelSnapshot.createMany({ data: [...Array.from({ length: 600 }, frame(a.user.id)), ...Array.from({ length: 10 }, frame(b.user.id))] });
  const socket = await connect(s, a);
  await joinRoom(socket, room.code);
  socket.emit('duel:snapshot', { code: room.code, language: 'cpp', source: 'the end' });
  await until(() => prisma.duelSnapshot.count({ where: { room_id: room.id, source: 'the end' } }));
  const mine = await prisma.duelSnapshot.findMany({ where: { room_id: room.id, user_id: a.user.id }, orderBy: { at_ms: 'asc' } });
  expect([mine.length, mine[0]!.source, mine[1]!.source, mine.at(-1)!.source]).toEqual([301, 'v0', 'v2', 'the end']);
  expect(await prisma.duelSnapshot.count({ where: { room_id: room.id, user_id: b.user.id } })).toBe(10);
});

it('delivers user events on whichever replica holds the socket', async () => {
  const a = await actor(s);
  const socket = await connect(s2, a);
  const got = next(socket, 'achievement:earned');
  s.ctx.publish(rooms.user(a.user.id), 'achievement:earned', { id: 'first_blood' });
  expect(await got).toEqual({ id: 'first_blood' });
});

it('refreshes the leaderboard on every replica when a duel ends on one of them', async () => {
  const [a, b] = [await actor(s), await actor(s)];
  const names = async () => ((await call(s2, null, 'get', '/api/leaderboard?season=all')).body as { items: { username: string }[] }).items.map((x) => x.username);
  expect(await names()).not.toContain(a.user.username);
  const room = await liveDuel(s, a, b, { rated: true });
  await call(s, b, 'post', `/api/duels/${room.code}/resign`);
  await until(async () => (await names()).includes(a.user.username), 2_000); // far less than the five seconds it is kept
});

it('tracks presence across tabs and replicas', async () => {
  const [a, b] = [await actor(s), await actor(s)];
  const room = await liveDuel(s, a, b);
  const watcher = await connect(s, b);
  await joinRoom(watcher, room.code);
  const [tab1, tab2] = [await connect(s, a), await connect(s2, a)];
  await joinRoom(tab1, room.code);
  await joinRoom(tab2, room.code);
  const connected = async () => ((await call(s, b, 'get', `/api/duels/${room.code}`)).body as { players: { connected: boolean }[] }).players[0]!.connected;
  tab1.disconnect();
  await sleep(200);
  expect(await connected()).toBe(true);

  // A page refresh: the new socket arrives around the time the old one goes.
  const [again] = await Promise.all([connect(s, a).then(async (x) => (await joinRoom(x, room.code), x)), tab2.disconnect()]);
  await sleep(200);
  expect(await connected()).toBe(true);

  const gone = next(watcher, 'duel:state', (v) => !v.players[0]!.connected);
  again.disconnect();
  await gone;
  const back = next(watcher, 'duel:state', (v) => v.players[0]!.connected);
  await joinRoom(await connect(s2, a), room.code);
  await back;
  const events = (await prisma.duelEvent.findMany({ where: { room_id: room.id }, orderBy: { at: 'asc' } })).map((e) => e.type);
  // The refresh may or may not have been seen as a short gap; the log has to alternate either way.
  expect(events.length % 2).toBe(0);
  events.forEach((type, i) => expect(type).toBe(i % 2 ? 'reconnected' : 'disconnected'));
});

it('corrects presence left behind by a crashed replica', async () => {
  const [a, b] = [await actor(s), await actor(s)];
  const room = await liveDuel(s, a, b);
  await s.ctx.redis.hset(`duel:presence:${room.id}`, a.user.id, JSON.stringify({ connected: true, since: Date.now() - 5_000 }));
  await syncDuel(s.ctx, room.code);
  expect(await prisma.duelEvent.findMany({ where: { room_id: room.id } })).toMatchObject([{ type: 'disconnected', user_id: a.user.id }]);
});

it('matches two waiting players into one duel', async () => {
  const [a, b] = [await actor(s), await actor(s)];
  const [sa, sb] = [await connect(s, a), await connect(s2, b)];
  const found = Promise.all([next(sa, 'match:found'), next(sb, 'match:found')]);
  const joined = (await call(s, a, 'post', '/api/matchmaking', { mode: 'ranked' })).body as QueueStatus;
  expect(joined).toMatchObject({ in_queue: true, mode: 'ranked', players_waiting: { ranked: 1, casual: 0 } });
  expect(joined.rating_window).toBeGreaterThan(80);
  await call(s2, b, 'post', '/api/matchmaking', { mode: 'ranked' });
  const [ea, eb] = await found;
  expect(ea).toEqual(eb);
  const room = await prisma.duelRoom.findUniqueOrThrow({ where: { code: ea.code }, include: { participants: true } });
  expect(room).toMatchObject({ rated: true, source: 'MATCHMAKING', status: 'ONGOING', duration_mins: 30 });
  expect(room.participants.map((p) => p.user_id).sort()).toEqual([a.user.id, b.user.id].sort());
  expect(((await call(s, a, 'get', '/api/matchmaking')).body as QueueStatus).in_queue).toBe(false);
  expect((await call(s, a, 'post', '/api/matchmaking', { mode: 'casual' })).status).toBe(409);
});

it('drops silent players, keeps those with a heartbeat, and lets people leave', async () => {
  const [a, b] = [await actor(s, { rating: 400 }), await actor(s, { rating: 2600 })]; // too far apart to be matched
  const [sa, sb] = [await connect(s, a), await connect(s, b)];
  for (const u of [a, b]) await call(s, u, 'post', '/api/matchmaking', { mode: 'casual' });
  const removed = next(sa, 'match:removed');
  const old = Date.now() - 31_000;
  await s.ctx.redis.zadd('match:beats', old, a.user.id, old, b.user.id);
  sb.emit('match:heartbeat');
  await until(async () => Number(await s.ctx.redis.zscore('match:beats', b.user.id)) > old || null);
  expect(await removed).toEqual({ reason: 'timeout' });
  expect(((await call(s, b, 'get', '/api/matchmaking')).body as QueueStatus).in_queue).toBe(true);
  const left = next(sb, 'match:removed');
  expect((await call(s, b, 'delete', '/api/matchmaking')).body).toMatchObject({ in_queue: false });
  expect(await left).toEqual({ reason: 'left' });
});

it('requeues the innocent player when a match cannot start', async () => {
  const [good, bad] = [await actor(s), await actor(s)];
  const sb = await connect(s, bad);
  const removed = next(sb, 'match:removed');
  await call(s, good, 'post', '/api/matchmaking', { mode: 'casual' });
  const place = ((await call(s, good, 'get', '/api/matchmaking')).body as QueueStatus).joined_at;
  // Banned directly in the database, as if it happened between pairing and creation.
  await prisma.user.update({ where: { id: bad.user.id }, data: { is_banned: true } });
  await s.ctx.redis.hset('match:queue:casual', bad.user.id, JSON.stringify({ userId: bad.user.id, rating: 1200, rd: 350, joinedAt: Date.now() }));
  await s.ctx.redis.zadd('match:beats', Date.now(), bad.user.id);
  await removed;
  await until(async () => ((await call(s, good, 'get', '/api/matchmaking')).body as QueueStatus).in_queue);
  expect((await call(s, good, 'get', '/api/matchmaking')).body).toMatchObject({ in_queue: true, joined_at: place });
  await call(s, good, 'delete', '/api/matchmaking');
});

it('does not pair the same two again while others wait', async () => {
  const [a, b, c] = [await actor(s), await actor(s), await actor(s, { rating: 1290 })];
  await s.ctx.redis.set(`match:last:${a.user.id}`, b.user.id, 'EX', 60);
  const now = Date.now();
  await s.ctx.redis.set('lock:matchmaker', 'test', 'PX', 3_000); // hold the background tick
  for (const u of [a, b, c]) {
    await s.ctx.redis.hset('match:queue:casual', u.user.id, JSON.stringify({ userId: u.user.id, rating: u.user.rating, rd: 350, joinedAt: now }));
    await s.ctx.redis.zadd('match:beats', now, u.user.id);
  }
  await matchTick(s.ctx);
  const room = await prisma.duelRoom.findFirstOrThrow({ where: { participants: { some: { user_id: c.user.id } } }, include: { participants: true } });
  expect(room.participants).toHaveLength(2);
});

it('sweeps up lost clocks, idle lobbies and lost submissions', async () => {
  const [a, b, c, d] = await Promise.all([actor(s), actor(s), actor(s), actor(s)]);
  const lost = await liveDuel(s, a, b);
  await expire(lost.code);
  const open = (await call(s, c, 'post', '/api/duels', { difficulty: 'easy' })).body as { code: string };
  const old = new Date(Date.now() - 3 * 3_600_000);
  await prisma.duelRoom.update({ where: { code: open.code }, data: { created_at: old, participants: { updateMany: { where: {}, data: { joined_at: old } } } } });

  const { id: problemId } = await prisma.problem.findFirstOrThrow();
  const [orphan, stuck] = [await submit(s, d, problemId), await submit(s, d, problemId)];
  const queue = s.ctx.queues['submission-queue'];
  for (const id of [orphan, stuck]) await queue.remove(id);
  await prisma.submission.update({ where: { id: orphan }, data: { submitted_at: old } });
  await prisma.submission.update({ where: { id: stuck }, data: { submitted_at: old, status: 'running' } });

  await sweep(s.ctx);
  expect(await prisma.duelRoom.findUnique({ where: { id: lost.id } })).toMatchObject({ status: 'FINISHED', end_reason: 'TIMEOUT' });
  expect(await prisma.duelRoom.findUnique({ where: { code: open.code } })).toMatchObject({ status: 'CANCELLED' });
  expect(await queue.getJob(orphan)).toBeTruthy();
  expect(await prisma.submission.findUnique({ where: { id: stuck } })).toMatchObject({ status: 'system_error' });
});
