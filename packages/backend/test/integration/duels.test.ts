import type { ApiErrorBody, DuelRecap, DuelReplay, DuelView, LiveDuel } from '@codeduel/shared';
import { broadcastDuel, settleDuel } from '@codeduel/server-kit';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { RunningServer } from '../../src/server';
import {
  actor, call, caughtUp, connect, expire, joinRoom, judge, leave, liveDuel, lobby, next, prisma, problem, reset, start, stopAll, submit, until, type Actor,
} from './harness';

let s: RunningServer;
let a: Actor;
let b: Actor;
let p: Awaited<ReturnType<typeof problem>>;
beforeAll(async () => {
  await reset();
  s = await start();
  p = await problem();
});
beforeEach(async () => {
  [a, b] = await Promise.all([actor(s), actor(s)]);
});
afterAll(stopAll);

const codeOf = (res: { body: unknown }) => (res.body as Partial<ApiErrorBody>).error?.code;
const submitRaw = (who: Actor, over: object) =>
  call(s, who, 'post', '/api/submissions', { problem_id: p.id, language: 'cpp', source_code: 'x', ...over });
const view = async (code: string, who: Actor | null = null) => (await call(s, who, 'get', `/api/duels/${code}`)).body as DuelView;

describe('lobby', () => {
  it('gives the last seat to exactly one of two simultaneous joiners', async () => {
    const c = await actor(s);
    const { code } = (await call(s, a, 'post', '/api/duels', { difficulty: 'easy' })).body as DuelView;
    const res = await Promise.all([b, c].map((u) => call(s, u, 'post', '/api/duels/join', { code })));
    expect(res.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(codeOf(res.find((r) => r.status === 409)!)).toBe('ROOM_FULL');
    expect(await prisma.duelParticipant.count({ where: { room: { code } } })).toBe(2);
  });
  it('ignores fields a client must not set', async () => {
    const res = await call(s, a, 'post', '/api/duels', { difficulty: 'easy', status: 'FINISHED', winner_id: a.user.id, problem_id: p.id, code: 'AAAAAA' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ phase: 'lobby', winner_id: null, problem: null });
    expect((res.body as DuelView).code).not.toBe('AAAAAA');
  });
  it('only the host starts, and only with two players', async () => {
    const { code } = (await call(s, a, 'post', '/api/duels', { difficulty: 'easy' })).body as DuelView;
    expect((await call(s, a, 'post', `/api/duels/${code}/start`)).status).toBe(409);
    await call(s, b, 'post', '/api/duels/join', { code });
    expect(codeOf(await call(s, b, 'post', `/api/duels/${code}/start`))).toBe('FORBIDDEN');
    expect(((await call(s, b, 'get', '/api/duels/active')).body as DuelView).code).toBe(code);
    expect((await call(s, a, 'post', `/api/duels/${code}/leave`)).status).toBe(204);
    expect((await view(code)).players).toMatchObject([{ id: b.user.id, is_host: true }]);
    expect((await call(s, a, 'get', '/api/duels/active')).body).toBeNull();
  });
  it('hides private duels from outsiders until they are over', async () => {
    const outsider = await actor(s);
    const { code } = await liveDuel(s, a, b, { allow_spectators: false });
    expect((await call(s, outsider, 'get', `/api/duels/${code}`)).status).toBe(403);
    expect(((await call(s, null, 'get', '/api/duels/live')).body as LiveDuel[]).some((d) => d.code === code)).toBe(false);
    const watcher = await connect(s, null);
    expect(await joinRoom(watcher, code)).toMatchObject({ ok: false });
    await call(s, a, 'post', `/api/duels/${code}/resign`);
    expect((await call(s, outsider, 'get', `/api/duels/${code}`)).status).toBe(200);
  });
  it('removes lobby onlookers when a private duel starts', async () => {
    const watcher = await connect(s, null);
    const { code } = (await call(s, a, 'post', '/api/duels', { difficulty: 'easy', allow_spectators: false })).body as DuelView;
    expect(await joinRoom(watcher, code)).toMatchObject({ ok: true, data: { role: 'spectator' } });
    await call(s, b, 'post', '/api/duels/join', { code });
    await call(s, a, 'post', `/api/duels/${code}/start`);
    let leaked = false;
    watcher.on('duel:state', () => (leaked = true));
    const host = await connect(s, a);
    await joinRoom(host, code);
    const sent = next(host, 'duel:state', (v) => v.phase === 'finished');
    await call(s, a, 'post', `/api/duels/${code}/resign`);
    await sent;
    await caughtUp(watcher);
    expect(leaked).toBe(false);
  });
});

describe('lobbies from more than one device', () => {
  it('leaves a player with one lobby, whatever arrives together', async () => {
    const [host, other] = [await actor(s), await actor(s)];
    const { code } = (await call(s, other, 'post', '/api/duels', { difficulty: 'easy' })).body as DuelView;
    const made = await Promise.all([
      ...Array.from({ length: 4 }, () => call(s, host, 'post', '/api/duels', { difficulty: 'easy' })), call(s, host, 'post', '/api/duels/join', { code }),
    ]);
    expect(made.filter((r) => r.status < 300)).not.toHaveLength(0);
    expect(made.every((r) => [200, 201, 409].includes(r.status))).toBe(true);
    expect(await prisma.duelRoom.count({ where: { status: 'WAITING', participants: { some: { user_id: host.user.id } } } })).toBe(1);
  });
  it('does not start against someone who was suspended', async () => {
    const admin = await actor(s, { role: 'admin' });
    const code = await lobby(s, a, b, { rated: true });
    await call(s, admin, 'patch', `/api/admin/users/${b.user.id}`, { is_banned: true });
    expect((await view(code)).players).toHaveLength(1);
    expect((await call(s, a, 'post', `/api/duels/${code}/start`)).status).toBe(409);
    // Suspended in the very moment before the start.
    const c = await actor(s);
    const again = await lobby(s, a, c);
    await prisma.user.update({ where: { id: c.user.id }, data: { is_banned: true } });
    expect(codeOf(await call(s, a, 'post', `/api/duels/${again}/start`))).toBe('CONFLICT');
  });
  it('says that a closed lobby has no recap, and keeps the code of another duel to itself', async () => {
    const { code } = (await call(s, a, 'post', '/api/duels', { difficulty: 'easy' })).body as DuelView;
    await call(s, a, 'post', `/api/duels/${code}/leave`);
    expect(codeOf(await call(s, a, 'get', `/api/duels/${code}/recap`))).toBe('ROOM_CLOSED');
    const done = await liveDuel(s, a, b);
    await call(s, a, 'post', `/api/duels/${done.code}/resign`);
    const secret = await liveDuel(s, b, await actor(s), { allow_spectators: false });
    await call(s, b, 'post', `/api/duels/${done.code}/rematch`);
    const busy = await call(s, a, 'post', `/api/duels/${done.code}/rematch`);
    expect(codeOf(busy)).toBe('ALREADY_IN_DUEL');
    expect(busy.text).not.toContain(secret.code);
  });
});

describe('duel submissions', () => {
  it('are not held up by practice that is waiting to be judged', async () => {
    const other = await problem({ difficulty: 'hard' });
    for (let i = 0; i < 3; i++) await submit(s, a, other.id);
    expect(codeOf(await submitRaw(a, { problem_id: other.id }))).toBe('TOO_MANY_IN_FLIGHT');
    const { code } = await liveDuel(s, a, b);
    for (let i = 0; i < 3; i++) await submit(s, a, p.id, code);
    expect(codeOf(await submitRaw(a, { duel_code: code }))).toBe('TOO_MANY_IN_FLIGHT');
  });
  it('are refused before the start, without naming the problem', async () => {
    const code = await lobby(s, a, b);
    expect(codeOf(await submitRaw(a, { duel_code: code }))).toBe('DUEL_NOT_RUNNING');
    const started = (await call(s, a, 'post', `/api/duels/${code}/start`)).body as DuelView;
    expect(started).toMatchObject({ phase: 'countdown', problem: null });
    expect(codeOf(await submitRaw(a, { duel_code: code }))).toBe('DUEL_NOT_RUNNING');
    // Every editorial is locked, so probing them reveals nothing either.
    const other = await problem({ difficulty: 'hard' });
    for (const slug of [p.slug, other.slug]) expect(codeOf(await call(s, a, 'get', `/api/problems/${slug}/editorial`))).toBe('LOCKED');
  });
  it('are refused for the wrong problem, by outsiders and after the deadline', async () => {
    const { code } = await liveDuel(s, a, b);
    const other = await problem({ difficulty: 'hard' });
    expect(codeOf(await submitRaw(a, { duel_code: code, problem_id: other.id }))).toBe('WRONG_PROBLEM');
    expect(codeOf(await submitRaw(await actor(s), { duel_code: code }))).toBe('NOT_PARTICIPANT');
    expect(codeOf(await call(s, a, 'get', `/api/problems/${p.slug}/editorial`))).toBe('LOCKED');
    expect((await call(s, a, 'get', `/api/problems/${other.slug}/editorial`)).status).toBe(200);
    await expire(code);
    expect(codeOf(await submitRaw(a, { duel_code: code }))).toBe('DUEL_NOT_RUNNING');
  });
  it('are attached even when the client forgets the code', async () => {
    const { code } = await liveDuel(s, a, b);
    const id = await submit(s, a, p.id);
    expect((await call(s, a, 'get', `/api/submissions/${id}`)).body).toMatchObject({ duel_code: code });
  });
});

describe('result', () => {
  it('belongs to whoever submitted first, even if judged later', async () => {
    const room = await liveDuel(s, a, b);
    const slow = await submit(s, a, p.id, room.code);
    const fast = await submit(s, b, p.id, room.code);
    await judge(s, fast, 'accepted');
    expect((await view(room.code)).phase).toBe('live');
    await judge(s, slow, 'accepted');
    expect(await view(room.code)).toMatchObject({ phase: 'finished', winner_id: a.user.id, end_reason: 'SOLVED' });
  });
  it('is rated once however often it is settled', async () => {
    const room = await liveDuel(s, a, b, { rated: true });
    const id = await submit(s, b, p.id, room.code);
    await judge(s, id, 'accepted');
    const outcomes = await Promise.all(Array.from({ length: 5 }, () => settleDuel(room.id, s.ctx.duel)));
    expect(new Set(outcomes)).toEqual(new Set(['noop']));
    const history = await prisma.matchHistory.findMany({ where: { room_id: room.id } });
    expect(history).toHaveLength(2);
    const [winner, loser] = await Promise.all([b, a].map((u) => prisma.user.findUniqueOrThrow({ where: { id: u.user.id } })));
    expect(winner!.rating).toBeGreaterThan(1200);
    expect(loser!.rating).toBeLessThan(1200);
    expect(await prisma.seasonStanding.findMany({ where: { user_id: b.user.id } })).toMatchObject([{ wins: 1, losses: 0 }]);
  });
  it('is a draw when time runs out, decided by the clock job alone', async () => {
    const room = await liveDuel(s, a, b);
    const job = (await s.ctx.queues['duel-clock'].getJob(`${room.id}-expire`))!;
    await expire(room.code);
    await job.promote();
    const done = await until(async () => {
      const v = await view(room.code);
      return v.phase === 'finished' && v;
    });
    expect(done).toMatchObject({ winner_id: null, end_reason: 'TIMEOUT' });
  });
  it('goes to the opponent on resignation', async () => {
    const room = await liveDuel(s, a, b);
    expect(codeOf(await call(s, await actor(s), 'post', `/api/duels/${room.code}/resign`))).toBe('NOT_PARTICIPANT');
    expect((await call(s, a, 'post', `/api/duels/${room.code}/resign`)).body).toMatchObject({ winner_id: b.user.id, end_reason: 'RESIGNATION' });
    expect(codeOf(await call(s, b, 'post', `/api/duels/${room.code}/resign`))).toBe('DUEL_NOT_RUNNING');
  });
  it('can be claimed once the opponent has been gone long enough, and not before', async () => {
    const room = await liveDuel(s, a, b);
    const [sa, sb, sb2] = [await connect(s, a), await connect(s, b), await connect(s, b)];
    for (const x of [sa, sb, sb2]) await joinRoom(x, room.code);
    const claim = () => call(s, a, 'post', `/api/duels/${room.code}/claim`);

    await leave(s, sb, room.code); // the second tab is still open
    expect((await view(room.code)).players[1]).toMatchObject({ connected: true });
    const gone = next(sa, 'duel:state', (v) => !v.players[1]!.connected);
    sb2.disconnect();
    expect((await gone).players[1]!.disconnected_at).not.toBeNull();
    expect((await claim()).status).toBe(409);

    const long = Date.now() - 91_000;
    await prisma.duelRoom.update({ where: { id: room.id }, data: { started_at: new Date(long - 1000) } });
    await s.ctx.redis.hset(`duel:presence:${room.id}`, b.user.id, JSON.stringify({ connected: false, since: long }));
    expect((await claim()).body).toMatchObject({ winner_id: a.user.id, end_reason: 'ABANDONED' });
    expect(await prisma.duelEvent.findMany({ where: { room_id: room.id } })).toMatchObject([{ type: 'disconnected', user_id: b.user.id }]);
  });
  it('waits for the verdict on what an absent player had already submitted', async () => {
    const room = await liveDuel(s, a, b);
    const theirs = await submit(s, b, p.id, room.code);
    await prisma.duelRoom.update({ where: { id: room.id }, data: { started_at: new Date(Date.now() - 95_000) } });
    const claim = () => call(s, a, 'post', `/api/duels/${room.code}/claim`);
    const early = await claim();
    expect([early.status, codeOf(early)]).toEqual([409, 'CONFLICT']);
    expect((early.body as ApiErrorBody).error.message).toMatch(/being judged/);
    await judge(s, theirs, 'accepted');
    expect(await view(room.code)).toMatchObject({ phase: 'finished', winner_id: b.user.id, end_reason: 'SOLVED' });
  });
  it('can be claimed by someone who has solved it, once the judge counts as stuck', async () => {
    const room = await liveDuel(s, a, b);
    await prisma.duelRoom.update({ where: { id: room.id }, data: { started_at: new Date(Date.now() - 20 * 60_000) } });
    const stuck = await submit(s, b, p.id, room.code);
    await judge(s, await submit(s, a, p.id, room.code), 'accepted');
    const claim = () => call(s, a, 'post', `/api/duels/${room.code}/claim`);
    expect((await claim()).status).toBe(409);
    await prisma.submission.update({ where: { id: stuck }, data: { submitted_at: new Date(Date.now() - 6 * 60_000) } });
    expect((await claim()).body).toMatchObject({ winner_id: a.user.id });
  });
  it('can be claimed after a wrong answer, and when the judge never answers', async () => {
    const room = await liveDuel(s, a, b);
    await prisma.duelRoom.update({ where: { id: room.id }, data: { started_at: new Date(Date.now() - 20 * 60_000) } });
    await judge(s, await submit(s, b, p.id, room.code), 'wrong_answer');
    const stuck = await submit(s, b, p.id, room.code);
    expect((await call(s, a, 'post', `/api/duels/${room.code}/claim`)).status).toBe(409);
    await prisma.submission.update({ where: { id: stuck }, data: { submitted_at: new Date(Date.now() - 6 * 60_000) } });
    expect((await call(s, a, 'post', `/api/duels/${room.code}/claim`)).body).toMatchObject({ winner_id: a.user.id, end_reason: 'ABANDONED' });
  });
});

describe('rematch', () => {
  it('creates one room when both click at once, and never shows an unfinished code', async () => {
    const room = await liveDuel(s, a, b);
    await call(s, a, 'post', `/api/duels/${room.code}/resign`);
    const socket = await connect(s, a);
    await joinRoom(socket, room.code);
    const codes: (string | null)[] = [];
    socket.on('duel:state', (v) => codes.push(v.rematch.next_code));
    const agreed = next(socket, 'duel:state', (v) => v.rematch.next_code !== null);
    const res = await Promise.all([a, b, a, b].map((u) => call(s, u, 'post', `/api/duels/${room.code}/rematch`)));
    expect(res.every((r) => r.status === 200)).toBe(true);
    const code = (await agreed).rematch.next_code!;
    expect(code).toMatch(/^[A-Z0-9]{6}$/);
    expect(codes.filter((c) => c !== null).every((c) => c === code)).toBe(true);
    expect(await prisma.duelRoom.count({ where: { creator_id: { in: [a.user.id, b.user.id] }, status: 'ONGOING' } })).toBe(1);
    expect(await view(code)).toMatchObject({ phase: 'countdown', problem: null });
  });
});

describe('code of older duels', () => {
  it('is locked for a player who is duelling on the same problem, and entirely during the countdown', async () => {
    const [x, y] = [await actor(s), await actor(s)];
    const old = await liveDuel(s, x, y);
    await prisma.duelSnapshot.create({ data: { room_id: old.id, user_id: x.user.id, at_ms: 1, language: 'cpp', source: 'the answer' } });
    await judge(s, await submit(s, x, p.id, old.code), 'accepted');
    const other = await problem({ difficulty: 'hard' });
    const elsewhere = await liveDuel(s, x, y, { difficulty: 'hard' });
    await prisma.duelRoom.update({ where: { id: elsewhere.id }, data: { problem_id: other.id } });
    await judge(s, await submit(s, x, other.id, elsewhere.code), 'accepted');
    const read = async (code: string, who: Actor) => {
      const recap = (await call(s, who, 'get', `/api/duels/${code}/recap`)).body as DuelRecap;
      const replay = await call(s, who, 'get', `/api/duels/${code}/replay`);
      return { code: recap.players.map((q) => q.source_code), locked: recap.code_locked, replay: codeOf(replay) ?? replay.status };
    };
    const open = { code: ['int main(){}', null], locked: false, replay: 200 };
    const shut = { code: [null, null], locked: true, replay: 'LOCKED' };
    expect(await read(old.code, a)).toEqual(open);

    const code = await lobby(s, a, b);
    await call(s, a, 'post', `/api/duels/${code}/start`);
    expect([await read(old.code, a), await read(elsewhere.code, a)]).toEqual([shut, shut]);
    await prisma.duelRoom.update({ where: { code }, data: { started_at: new Date(Date.now() - 1000), problem_id: p.id } });
    expect([await read(old.code, a), await read(elsewhere.code, a)]).toEqual([shut, open]);
    expect(await read(old.code, x)).toEqual(open); // nobody else is affected
    await call(s, a, 'post', `/api/duels/${code}/resign`);
    expect(await read(old.code, a)).toEqual(open);
  });
});

describe('a whole duel over sockets', () => {
  it('runs from lobby to replay', async () => {
    const host = await connect(s, a);
    const guest = await connect(s, b);
    const watcher = await connect(s, null);
    const { code } = (await call(s, a, 'post', '/api/duels', { difficulty: 'easy', rated: true })).body as DuelView;
    expect(await joinRoom(host, code)).toMatchObject({ ok: true, data: { role: 'player' } });
    const seated = next(host, 'duel:state', (v) => v.players.length === 2);
    await call(s, b, 'post', '/api/duels/join', { code });
    await seated;
    await joinRoom(guest, code);
    const watched = next(host, 'duel:state', (v) => v.spectators === 1);
    expect(await joinRoom(watcher, code)).toMatchObject({ ok: true, data: { role: 'spectator' } });
    await watched;

    // Countdown: nobody learns the problem, not even from the HTTP view.
    const states: DuelView[] = [];
    watcher.on('duel:state', (v) => states.push(v));
    const revealed = next(guest, 'duel:state', (v) => v.phase === 'live');
    await call(s, a, 'post', `/api/duels/${code}/start`);
    expect(await view(code, a)).toMatchObject({ phase: 'countdown', problem: null });
    expect(((await call(s, null, 'get', '/api/duels/live')).body as LiveDuel[]).map((d) => d.code)).not.toContain(code);
    expect((await revealed).problem).toMatchObject({ id: p.id });
    expect(states.filter((v) => v.phase === 'countdown').length).toBeGreaterThan(0);
    expect(states.every((v) => v.phase === 'live' || v.problem === null)).toBe(true);
    expect(Date.now()).toBeGreaterThanOrEqual(Date.parse((await view(code)).starts_at!));

    // Snapshots: throttled, only from players.
    const snap = (who: typeof host, source: string) => who.emit('duel:snapshot', { code, language: 'cpp', source });
    snap(host, 'int a;');
    snap(host, 'int a; int b;');
    snap(watcher, 'spectator');
    host.emit('duel:snapshot', { nonsense: true } as never);
    host.emit('duel:integrity', { code, kind: 'paste', amount: 11 });
    watcher.emit('duel:integrity', { code, kind: 'paste', amount: 99 });
    await until(() => prisma.duelSnapshot.count({ where: { room: { code } } }));
    await until(() => prisma.integritySignal.count({ where: { room: { code } } }));

    const wrong = await submit(s, b, p.id, code);
    const progress = next(host, 'duel:state', (v) => v.players[1]!.attempts === 1 && v.players[1]!.last_verdict === 'wrong_answer');
    await judge(s, wrong, 'wrong_answer');
    await broadcastDuel({ code }, s.ctx.duel);
    expect((await progress).players[1]).toMatchObject({ passed_tests: 1, total_tests: 2 });

    const finished = Promise.all([host, guest, watcher].map((x) => next(x, 'duel:state', (v) => v.phase === 'finished')));
    await judge(s, await submit(s, a, p.id, code), 'accepted');
    for (const v of await finished) {
      expect(v).toMatchObject({ winner_id: a.user.id, end_reason: 'SOLVED' });
      expect(v.players[0]!.rating_change).toBeGreaterThan(0);
      expect(v.players[1]!.rating_change).toBeLessThan(0);
    }

    const signedIn = (await call(s, b, 'get', `/api/duels/${code}/recap`)).body as DuelRecap;
    expect(signedIn).toMatchObject({ winner_id: a.user.id, has_replay: true, end_reason: 'SOLVED' });
    expect(signedIn.players[0]).toMatchObject({ is_winner: true, result: 'win', attempts: 1, best_passed: 2, source_code: 'int main(){}' });
    expect(signedIn.players[0]!.rating_after - signedIn.players[0]!.rating_before).toBe(signedIn.players[0]!.rating_change);
    expect(signedIn.timeline.map((t) => t.type)).toEqual(expect.arrayContaining(['started', 'submitted', 'judged', 'finished']));
    const guestView = (await call(s, null, 'get', `/api/duels/${code}/recap`)).body as DuelRecap;
    expect(guestView.players.map((x) => x.source_code)).toEqual([null, null]);

    const replay = (await call(s, b, 'get', `/api/duels/${code}/replay`)).body as DuelReplay;
    expect(replay.tracks.map((t) => t.frames.map((f) => f.source))).toEqual([['int a;'], []]);
    expect(await prisma.integritySignal.findMany({ where: { room: { code } } })).toMatchObject([{ user_id: a.user.id, amount: 11 }]);
    expect(await prisma.userAchievement.count({ where: { user_id: a.user.id, achievement_id: 'first_win' } })).toBe(1);
  }, 30_000);
  it('keeps recap and replay closed while the duel runs', async () => {
    const { code } = await liveDuel(s, a, b);
    expect((await call(s, a, 'get', `/api/duels/${code}/recap`)).status).toBe(409);
    expect((await call(s, a, 'get', `/api/duels/${code}/replay`)).status).toBe(409);
  });
});
