import { GHOST_ID, type ApiErrorBody, type DuelRecap, type DuelReplay, type DuelView, type GhostOffer, type LiveDuel, type Profile, type QueueStatus } from '@codeduel/shared';
import { playGhost, settleDuel } from '@codeduel/server-kit';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { sweep } from '../../src/jobs/sweeper';
import type { RunningServer } from '../../src/server';
import { actor, call, connect, expire, joinRoom, judge, liveDuel, next, prisma, problem, reset, start, stopAll, submit, until, type Actor } from './harness';

let s: RunningServer;
let me: Actor;
beforeAll(async () => {
  await reset();
  s = await start();
});
beforeEach(async () => {
  // Each test has its own problem and recording, so nothing of the ones before may be left to race.
  await prisma.problem.updateMany({ data: { is_published: false } });
  me = await actor(s);
});
afterAll(stopAll);

const MINUTE = 60_000;
const codeOf = (res: { body: unknown }) => (res.body as Partial<ApiErrorBody>).error?.code;
const view = async (code: string, who = me) => (await call(s, who, 'get', `/api/duels/${code}`)).body as DuelView;
const ASK = { recording: true };
const ALONE = { recording: false };
/** Its clock job is taken away, so that only the test decides when time passes. */
const race = async (body: object = ASK, who = me) => {
  const run = (await call(s, who, 'post', '/api/ghosts', body)).body as DuelView;
  await s.ctx.queues['duel-clock'].remove(`${run.id}-ghost`);
  return run;
};
const opponent = (v: DuelView) => v.players.find((p) => p.ghost);
/** Moves the start of a run into the past, as if that much time had gone by. */
const at = (code: string, elapsed: number) =>
  prisma.duelRoom.update({ where: { code }, data: { started_at: new Date(Date.now() - elapsed), ends_at: new Date(Date.now() - elapsed + 30 * MINUTE) } });

/** A finished duel: wrong after 4 minutes, solved after 10, each judged 30 seconds later. */
async function recording(over: object = {}) {
  const [star, other] = [await actor(s, over), await actor(s)];
  const p = await problem();
  const room = await liveDuel(s, star, other);
  await prisma.duelRoom.update({ where: { id: room.id }, data: { problem_id: p.id } }); // there may be other problems to pick from
  const wrong = await submit(s, star, p.id, room.code);
  await judge(s, wrong, 'wrong_answer');
  const right = await submit(s, star, p.id, room.code);
  await prisma.duelSnapshot.create({ data: { room_id: room.id, user_id: star.user.id, at_ms: 5_000, language: 'cpp', source: 'the recorded code' } });
  await judge(s, right, 'accepted');
  const began = new Date('2026-12-20T10:00:00Z');
  const after = (ms: number) => new Date(began.getTime() + ms);
  await prisma.duelRoom.update({ where: { id: room.id }, data: { started_at: began, ends_at: after(30 * MINUTE), ended_at: after(10.5 * MINUTE) } });
  await prisma.submission.update({ where: { id: wrong }, data: { submitted_at: after(4 * MINUTE), judged_at: after(4.5 * MINUTE) } });
  await prisma.submission.update({ where: { id: right }, data: { submitted_at: after(10 * MINUTE), judged_at: after(10.5 * MINUTE) } });
  await prisma.solvedProblem.updateMany({ where: { user_id: star.user.id }, data: { solved_at: after(10 * MINUTE) } });
  return { star, p, room };
}

describe('racing a recording', () => {
  it('shows what it did at the same elapsed time, and never sends anything ahead of it', async () => {
    const { star, p, room } = await recording();
    expect((await call(s, me, 'get', '/api/ghosts')).body as GhostOffer).toEqual({ recording: true, difficulty: 'easy' });
    const started = await call(s, me, 'post', '/api/ghosts', ASK);
    expect(started.status).toBe(201);
    await s.ctx.queues['duel-clock'].remove(`${(started.body as DuelView).id}-ghost`);
    const { code } = started.body as DuelView;
    // In the countdown neither the problem nor whose recording it is, since that would lead to the problem.
    expect(started.body).toMatchObject({ phase: 'countdown', problem: null, solo: true, rated: false });
    expect(opponent(started.body as DuelView)).toMatchObject({ id: GHOST_ID, ghost: { recorded_at: null }, attempts: 0 });
    expect(started.text).not.toContain(star.user.username);

    const seen = async (elapsed: number) => {
      await at(code, elapsed);
      const res = await call(s, me, 'get', `/api/duels/${code}`);
      const { attempts, passed_tests, last_verdict } = opponent(res.body as DuelView)!;
      return { text: res.text, now: [(res.body as DuelView).phase, attempts, passed_tests, last_verdict] };
    };
    const [early, judging, wrong, second] = [await seen(1 * MINUTE), await seen(4.2 * MINUTE), await seen(5 * MINUTE), await seen(10.2 * MINUTE)];
    expect(early.now).toEqual(['live', 0, 0, null]);
    expect(judging.now).toEqual(['live', 1, 0, 'running']);
    expect(wrong.now).toEqual(['live', 1, 1, 'wrong_answer']);
    expect(second.now).toEqual(['live', 2, 1, 'running']);
    for (const { text } of [early, judging, wrong, second]) {
      expect(text).toContain(star.user.username);
      for (const secret of [room.code, room.id, 'accepted', '10:10', 'the recorded code', 'int main']) expect(text).not.toContain(secret);
    }
    // Nor through the back door: the recorded duel is closed until the run is over, but only to the one racing it.
    for (const path of [`/api/duels/${room.code}`, `/api/duels/${room.code}/recap`, `/api/duels/${room.code}/replay`]) expect(codeOf(await call(s, me, 'get', path)), path).toBe('LOCKED');
    const socket = await connect(s, me);
    expect(await joinRoom(socket, room.code)).toMatchObject({ ok: false });
    expect((await call(s, star, 'get', `/api/duels/${room.code}/recap`)).status).toBe(200);
    // Nor to our own web server, which asks signed out and would put it into the page's title and picture.
    for (const path of [`/api/duels/${room.code}`, `/api/duels/${room.code}/recap`]) expect(codeOf(await call(s, null, 'get', path)), path).toBe('LOCKED');
    // The profile lists when things were solved. The one racing them gets it without this problem.
    const page = async (who: Actor) => (await call(s, who, 'get', `/api/users/${star.user.username}`)).body as Profile;
    const [racer, other] = [await page(me), await page(star)];
    expect([racer.recent_submissions, racer.recent_duels, racer.rating_history]).toEqual([[], [], []]);
    expect(other.recent_submissions).toHaveLength(2);
    expect(other.recent_duels).toHaveLength(1);
    expect(JSON.stringify(racer)).not.toContain(room.code);
    expect((await call(s, me, 'get', `/api/problems/${p.slug}/editorial`)).status).toBe(403);
    // And nobody else can watch.
    expect((await call(s, star, 'get', `/api/duels/${code}`)).status).toBe(403);
    expect(((await call(s, null, 'get', '/api/duels/live')).body as LiveDuel[]).map((d) => d.code)).not.toContain(code);
  });

  it('is won by the earlier accepted submission, and changes nobody’s record', async () => {
    const { p, star } = await recording();
    const before = await prisma.user.findUniqueOrThrow({ where: { id: me.user.id } });
    const { code } = await race();
    await at(code, 9 * MINUTE);
    const id = await submit(s, me, p.id, code);
    await at(code, 10.6 * MINUTE); // the recording has its verdict, mine is still being judged and was earlier
    await prisma.submission.update({ where: { id }, data: { submitted_at: new Date(Date.now() - 1.6 * MINUTE) } });
    const room = await prisma.duelRoom.findUniqueOrThrow({ where: { code } });
    expect(await settleDuel(room.id, s.ctx.duel)).toBe('pending');
    await judge(s, id, 'accepted');
    expect(await view(code)).toMatchObject({ phase: 'finished', winner_id: me.user.id, end_reason: 'SOLVED' });

    const after = await prisma.user.findUniqueOrThrow({ where: { id: me.user.id } });
    expect(after).toEqual({ ...before, problems_solved_count: 1, updated_at: after.updated_at }); // solved is solved, and nothing else moved
    expect(await prisma.matchHistory.count({ where: { room_id: room.id } })).toBe(0);
    expect(await prisma.seasonStanding.count({ where: { user_id: me.user.id } })).toBe(0);
    expect((await prisma.userAchievement.findMany({ where: { user_id: me.user.id } })).map((x) => x.achievement_id)).not.toContain('first_win');
    const profile = (await call(s, null, 'get', `/api/users/${me.user.username}`)).body as Profile;
    expect(profile).toMatchObject({ duels: { wins: 0, losses: 0, draws: 0 }, recent_duels: [], stats: { solved: { easy: 1 } } });

    // Afterwards everything is open, both sides, the recording to its end.
    const recap = (await call(s, me, 'get', `/api/duels/${code}/recap`)).body as DuelRecap;
    expect(recap).toMatchObject({ solo: true, winner_id: me.user.id, has_replay: true });
    expect(recap.players.map((x) => [x.id, x.result, x.solved_at_ms !== null, x.source_code])).toEqual([[me.user.id, 'win', true, 'int main(){}'], [GHOST_ID, 'loss', true, 'int main(){}']]);
    expect(recap.players[1]).toMatchObject({ username: star.user.username, solved_at_ms: 10 * MINUTE, attempts: 2, ghost: { recorded_at: '2026-12-20T10:00:00.000Z' } });
    const replay = (await call(s, me, 'get', `/api/duels/${code}/replay`)).body as DuelReplay;
    expect(replay.tracks.map((t) => [t.user_id, t.frames.map((f) => f.source)])).toEqual([[me.user.id, []], [GHOST_ID, ['the recorded code']]]);
  });

  it('is lost when the recording was earlier, even if its verdict had not come yet', async () => {
    const { p } = await recording();
    const { code } = await race();
    await at(code, 10.2 * MINUTE); // it has submitted and is still being judged
    await judge(s, await submit(s, me, p.id, code), 'accepted');
    expect(await view(code)).toMatchObject({ phase: 'finished', winner_id: GHOST_ID, end_reason: 'SOLVED' });
    expect(((await call(s, me, 'get', `/api/duels/${code}/recap`)).body as DuelRecap).players.map((x) => x.result)).toEqual(['loss', 'win']);
    expect(await prisma.solvedProblem.count({ where: { user_id: me.user.id, problem_id: p.id } })).toBe(1);
  });

  it('moves by itself over the socket, survives a reload, and ends when the recording solves it', async () => {
    await recording();
    const { code, id } = (await call(s, me, 'post', '/api/ghosts', ASK)).body as DuelView; // with its clock job
    const socket = await connect(s, me);
    await joinRoom(socket, code);
    await at(code, 4 * MINUTE - 400);
    const submitted = next(socket, 'duel:state', (v) => opponent(v)?.attempts === 1);
    await s.ctx.queues['duel-clock'].getJob(`${id}-ghost`).then((job) => job!.promote());
    expect(opponent(await submitted)).toMatchObject({ last_verdict: 'running' });
    socket.disconnect();
    const again = await connect(s, me);
    expect(await joinRoom(again, code)).toMatchObject({ ok: true, data: { role: 'player', view: { phase: 'live' } } });
    await at(code, 10.6 * MINUTE);
    const over = next(again, 'duel:state', (v) => v.phase === 'finished');
    expect(await playGhost(id, s.ctx.duel)).toBeNull();
    expect(await over).toMatchObject({ winner_id: GHOST_ID, end_reason: 'SOLVED' });
  });

  it('goes on when its clock job is lost, and runs out of time like a duel', async () => {
    await recording();
    const { code, id } = await race();
    const queue = s.ctx.queues['duel-clock'];
    for (const kind of ['started', 'expire', 'ghost']) await queue.remove(`${id}-${kind}`);
    await at(code, 1 * MINUTE);
    await sweep(s.ctx);
    // Also when the old job is still there, but has given up.
    const job = (await queue.getJob(`${id}-ghost`))!;
    await job.promote();
    await until(async () => (await (await queue.getJob(`${id}-ghost`))?.getState()) === 'delayed'); // it has moved itself on
    await queue.remove(`${id}-ghost`);
    await queue.add('ghost', { roomId: 'broken', kind: 'ghost' }, { jobId: `${id}-ghost`, attempts: 1 });
    await until(async () => (await (await queue.getJob(`${id}-ghost`))?.getState()) === 'failed');
    await sweep(s.ctx);
    const delay = (await queue.getJob(`${id}-ghost`))!.opts.delay!;
    expect(delay).toBeGreaterThan(2.8 * MINUTE);
    expect(delay).toBeLessThanOrEqual(3 * MINUTE);
    // A recording that has not solved it by the end does not win either.
    await prisma.submission.updateMany({ where: { status: 'accepted', room: { raced_by: { some: { id } } } }, data: { status: 'wrong_answer' } });
    await expire(code);
    await sweep(s.ctx);
    expect(await view(code)).toMatchObject({ phase: 'finished', winner_id: null, end_reason: 'TIMEOUT' });
  });
});

describe('a run', () => {
  it('is what the player asked for, or nothing', async () => {
    const p = await problem();
    const ask = async (body: object, who = me) => (await call(s, who, 'post', '/api/ghosts', body)).status;
    expect([await ask({}), await ask(ASK)]).toEqual([400, 409]); // there is no recording, and nothing else is slipped in
    const first = await race(ALONE);
    await at(first.code, 3 * MINUTE);
    await judge(s, await submit(s, me, p.id, first.code), 'accepted');
    // Somebody solved it meanwhile. Whoever clicked "against the clock" still gets that.
    const late = await actor(s);
    const run = await race(ALONE, late);
    expect((await prisma.duelRoom.findUniqueOrThrow({ where: { id: run.id } })).ghost_room_id).toBeNull();
  });
  it('leaves an open lobby alone when it cannot start', async () => {
    await problem();
    const { code } = (await call(s, me, 'post', '/api/duels', { difficulty: 'easy' })).body as DuelView;
    expect((await call(s, me, 'post', '/api/ghosts', { own: 'ZZZZ99' })).status).toBe(404);
    expect((await call(s, me, 'post', '/api/ghosts', ASK)).status).toBe(409);
    expect(await view(code)).toMatchObject({ phase: 'lobby', players: [{ id: me.user.id }] });
  });
  it('can start for two people at once against each other’s recordings', async () => {
    const [one, two] = [await recording({ rating: 1201 }), await recording({ rating: 1202 })];
    for (let round = 0; round < 6; round++) {
      const res = await Promise.all([[one, two], [two, one]].map(([who, other]) => call(s, who!.star, 'post', '/api/ghosts', ASK).then((r) => [r.status, r.text.includes('error') ? r.text : '', other!.room.id])));
      expect(res.map((r) => r[0])).toEqual([201, 201]);
      await prisma.duelRoom.deleteMany({ where: { solo: true } });
    }
  });

  it('is on one’s own when there is nothing suitable, and then a recording for others', async () => {
    const p = await problem();
    expect((await call(s, me, 'get', '/api/ghosts')).body).toEqual({ recording: false, difficulty: 'easy' });
    const { code } = await race(ALONE);
    await at(code, 3 * MINUTE);
    expect(await view(code)).toMatchObject({ phase: 'live', solo: true, players: [{ id: me.user.id, ghost: null }] });
    await judge(s, await submit(s, me, p.id, code), 'accepted');
    expect(await view(code)).toMatchObject({ phase: 'finished', winner_id: me.user.id });
    expect(((await call(s, me, 'get', `/api/duels/${code}/recap`)).body as DuelRecap).players).toHaveLength(1);

    const other = await actor(s);
    const theirs = await race(ASK, other);
    await at(theirs.code, 1 * MINUTE);
    expect(opponent(await view(theirs.code, other))).toMatchObject({ username: me.user.username });
  });

  it('never uses a recording of someone who said no, of a known problem, or against other tests', async () => {
    const { star, p } = await recording();
    const offered = async (who = me) => ((await call(s, who, 'get', '/api/ghosts')).body as GhostOffer).recording;
    expect([await offered(), await offered(star)]).toEqual([true, false]);
    expect((await call(s, star, 'patch', '/api/users/me/recordings', { ghosts_allowed: false })).body).toEqual({ ghosts_allowed: false });
    expect(await offered()).toBe(false);
    await call(s, star, 'patch', '/api/users/me/recordings', { ghosts_allowed: true });
    const extra = await prisma.testCase.create({ data: { problem_id: p.id, input_data: '5', expected_output: '5', order_index: 9 } });
    expect(await offered()).toBe(false);
    await prisma.testCase.delete({ where: { id: extra.id } });
    expect(await offered()).toBe(true);
    const tried = await prisma.submission.create({ data: { user_id: me.user.id, problem_id: p.id, language: 'cpp', source_code: 'x', status: 'wrong_answer' } });
    expect(await offered()).toBe(false);
    await prisma.submission.delete({ where: { id: tried.id } });
    await prisma.solvedProblem.create({ data: { user_id: me.user.id, problem_id: p.id } });
    expect(await offered()).toBe(false);
  });

  it('can be against oneself, which keeps the two apart', async () => {
    const { star, p, room } = await recording();
    expect((await call(s, me, 'post', '/api/ghosts', { own: room.code })).status).toBe(404);
    await call(s, star, 'patch', '/api/users/me/recordings', { ghosts_allowed: false }); // still their own
    const { code } = await race({ own: room.code }, star);
    await at(code, 5 * MINUTE);
    const live = await view(code, star);
    expect(live.players.map((x) => [x.id, x.username, x.attempts])).toEqual([[star.user.id, star.user.username, 0], [GHOST_ID, star.user.username, 1]]);
    await judge(s, await submit(s, star, p.id, code), 'accepted');
    expect(await view(code, star)).toMatchObject({ winner_id: star.user.id });
    // A second solve of a known problem is no fair race for anybody else.
    await call(s, star, 'patch', '/api/users/me/recordings', { ghosts_allowed: true });
    const other = await race();
    expect((await prisma.duelRoom.findUniqueOrThrow({ where: { id: other.id } })).ghost_room_id).toBe(room.id);
  });

  it('takes a player out of the queue, and is one duel among the one they may have', async () => {
    await problem();
    await call(s, me, 'post', '/api/matchmaking', { mode: 'casual' });
    const { code } = await race(ALONE);
    expect(((await call(s, me, 'get', '/api/matchmaking')).body as QueueStatus).in_queue).toBe(false);
    expect((await call(s, me, 'post', '/api/matchmaking', { mode: 'casual' })).status).toBe(409);
    expect((await call(s, me, 'post', '/api/ghosts', ALONE)).status).toBe(409);
    expect(((await call(s, me, 'get', '/api/duels/active')).body as DuelView).code).toBe(code);
    expect((await call(s, me, 'post', `/api/duels/${code}/claim`)).status).toBe(409);
    expect((await call(s, me, 'post', `/api/duels/${code}/resign`)).body).toMatchObject({ winner_id: null, end_reason: 'RESIGNATION' });
    expect((await call(s, me, 'post', `/api/duels/${code}/rematch`)).status).toBe(409);
    expect((await call(s, me, 'post', '/api/matchmaking', { mode: 'casual' })).status).toBe(200);
    await call(s, me, 'delete', '/api/matchmaking');
  });

  it('starts once, however often it is clicked', async () => {
    await problem();
    const all = await Promise.all(Array.from({ length: 5 }, () => call(s, me, 'post', '/api/ghosts', ALONE)));
    expect(all.map((r) => r.status).sort()).toEqual([201, 409, 409, 409, 409]);
    const rooms = await until(() => prisma.duelRoom.findMany({ where: { creator_id: me.user.id, status: 'ONGOING' } }));
    expect(rooms).toHaveLength(1);
  });
});
