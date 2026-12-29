import { localDate, nextDay, startOfDay, type AdminOverview, type DailyChallenge, type DuelView, type GettingStarted, type Profile } from '@codeduel/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { RunningServer } from '../../src/server';
import { actor, call, expire, http, judge, liveDuel, prisma, problem, reset, start, stopAll, submit, type Actor } from './harness';

const INDIA = 'Asia/Kolkata';
const DAY = 86_400_000;
let s: RunningServer;
beforeAll(async () => {
  await reset();
  s = await start();
  await problem({ slug: 'touch-count', title: 'Touch count' });
});
afterAll(stopAll);

const state = async (who: Actor) => (await call(s, who, 'get', '/api/users/me/start')).body as GettingStarted;
const done = async (who: Actor) => (await state(who)).steps.filter((x) => x.done_at).map((x) => x.id);
const ago = (ms: number) => new Date(Date.now() - ms);

describe('the first steps', () => {
  it('tick themselves off by what the player does, down to the next day', async () => {
    const me = await actor(s, { time_zone: INDIA });
    const first = await state(me);
    expect(first).toMatchObject({ show: true, first_problem: { slug: 'touch-count', title: 'Touch count' }, opens_at: null, own_recording: null });
    expect(first.steps.map((x) => [x.id, x.done_at !== null])).toEqual([['account', true], ['solve', false], ['duel', false], ['return', false]]);

    const p = await prisma.problem.findUniqueOrThrow({ where: { slug: 'touch-count' } });
    await judge(s, await submit(s, me, p.id), 'accepted');
    expect(await done(me)).toEqual(['account', 'solve']);
    expect((await state(me)).opens_at).toBe(nextDay(new Date(), INDIA).toISOString());

    // Stopping a run does not finish it; running out of time does.
    const stopped = (await call(s, me, 'post', '/api/ghosts', { recording: false })).body as DuelView;
    await call(s, me, 'post', `/api/duels/${stopped.code}/resign`);
    expect(await done(me)).toEqual(['account', 'solve']);
    const run = (await call(s, me, 'post', '/api/ghosts', { recording: false })).body as DuelView;
    await prisma.duelRoom.update({ where: { code: run.code }, data: { started_at: ago(60_000) } });
    const q = (await prisma.duelRoom.findUniqueOrThrow({ where: { code: run.code } })).problem_id!;
    await judge(s, await submit(s, me, q, run.code), 'accepted');
    expect(await done(me)).toEqual(['account', 'solve', 'duel']);
    expect((await state(me)).own_recording).toBe(run.code);
    // With other tests it would no longer be a fair race, and the server would refuse to start it.
    const extra = await prisma.testCase.create({ data: { problem_id: q, input_data: '1', expected_output: '1', order_index: 99 } });
    expect((await state(me)).own_recording).toBeNull();
    await prisma.testCase.delete({ where: { id: extra.id } });

    // The same evening does not count as coming back, one minute into the next day does.
    await judge(s, await submit(s, me, p.id), 'accepted');
    expect(await done(me)).not.toContain('return');
    const today = startOfDay(localDate(new Date(), INDIA), INDIA);
    await prisma.submission.updateMany({ where: { user_id: me.user.id }, data: { submitted_at: new Date(today.getTime() - 60_000) } });
    await prisma.solvedProblem.updateMany({ where: { user_id: me.user.id }, data: { solved_at: new Date(today.getTime() - 60_000) } });
    expect(await done(me)).not.toContain('return');
    await judge(s, await submit(s, me, p.id), 'accepted');
    expect(await done(me)).toEqual(['account', 'solve', 'duel', 'return']);
    // Coming back for a problem solved before keeps the streak, as the last step suggests doing just that.
    expect(((await call(s, me, 'get', `/api/users/${me.user.username}`)).body as Profile).stats.streak).toBe(2);
    expect((await state(me)).show).toBe(true); // done is worth seeing
    for (const table of ['"User" SET created_at = created_at', '"Submission" SET submitted_at = submitted_at', 'solved_problems SET solved_at = solved_at', 'duel_rooms SET ended_at = ended_at']) await prisma.$executeRawUnsafe(`UPDATE ${table} - interval '5 days'`);
    expect((await state(me)).show).toBe(false); // for a while
  });
  it('count a real duel that ended in any way, and can be put away on one device for all', async () => {
    const [a, b] = [await actor(s), await actor(s)];
    const { code } = await liveDuel(s, a, b);
    await expire(code);
    await call(s, a, 'post', `/api/duels/${code}/resign`);
    expect(await done(a)).toContain('duel');
    expect(await done(b)).toContain('duel');
    expect((await call(s, a, 'patch', '/api/users/me/start', { dismissed: true })).body).toMatchObject({ show: false });
    expect((await state(a)).show).toBe(false);
    expect((await call(s, a, 'patch', '/api/users/me/start', { dismissed: false })).body).toMatchObject({ show: true });
  });
});

describe('the player’s own day', () => {
  it('is learnt on every visit, and a visit is noted once a day', async () => {
    const me = await actor(s);
    const visit = async (time_zone: string) => { const r = await call(s, me, 'post', '/api/users/me/visit', { time_zone }); return r.status === 200 ? (r.body as { changed: boolean }).changed : r.status; };
    const noted = () => prisma.activityLog.count({ where: { user_id: me.user.id, event_type: 'visit' } });
    expect([await visit('Mars/Olympus'), await visit('UTC'), await visit('UTC')]).toEqual([400, true, false]);
    expect(await noted()).toBe(1);
    // The day before may have had the same date elsewhere: signing up in New York in the evening is already
    // tomorrow in UTC. Another zone starts afresh, so that the next day there is never taken for noted.
    expect([await visit(INDIA), await visit(INDIA)]).toEqual([true, false]);
    expect(await noted()).toBe(2);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: me.user.id } })).time_zone).toBe(INDIA);
  });
  it('is not a visit when an open tab renews its session', async () => {
    const res = await http(s).post('/api/auth/signup').send({ username: 'left_open', email: 'open@example.test', password: 'correct horse' });
    const cookie = (res.headers['set-cookie'] as unknown as string[])[0]!.split(';')[0]!;
    expect((await http(s).post('/api/auth/refresh').set('Cookie', cookie)).status).toBe(200);
    await s.ctx.redis.ping();
    expect(await prisma.activityLog.count({ where: { user: { username: 'left_open' } } })).toBe(0);
  });
  it('decides streak and activity', async () => {
    const [india, utc] = [await actor(s, { time_zone: INDIA }), await actor(s)];
    // 19:00 and 18:00 UTC: one evening in London, but half past midnight and 23:30 in India.
    const [first, second, third] = [30, 29, 28].map((n) => localDate(ago(n * DAY))) as [string, string, string];
    for (const who of [india, utc]) {
      for (const [i, at] of [`${first}T18:00:00Z`, `${first}T19:00:00Z`, `${third}T12:00:00Z`].entries()) {
        const p = await problem({ slug: `streak-${who.user.id.slice(0, 6)}-${i}` });
        await prisma.solvedProblem.create({ data: { user_id: who.user.id, problem_id: p.id, solved_at: new Date(at) } });
        await prisma.submission.create({ data: { user_id: who.user.id, problem_id: p.id, language: 'cpp', source_code: 'x', status: 'accepted', submitted_at: new Date(at) } });
      }
    }
    const profile = async (who: Actor) => (await call(s, null, 'get', `/api/users/${who.user.username}`)).body as Profile;
    const [i, u] = [await profile(india), await profile(utc)];
    expect(i.activity).toEqual({ [first]: 1, [second]: 1, [third]: 1 });
    expect(u.activity).toEqual({ [first]: 2, [third]: 1 });
    expect([i.stats.best_streak, u.stats.best_streak]).toEqual([3, 2]); // the second day is forgiven for the one who missed it
    expect([i.today, u.today]).toEqual([localDate(new Date(), INDIA), localDate(new Date())]);
  });
});

describe('the daily problem', () => {
  it('fits the level, is the same for everyone of it, and changes at the player’s midnight', async () => {
    for (const difficulty of ['medium', 'hard'] as const) await problem({ difficulty });
    const daily = async (who: Actor | null, query = '') => (await call(s, who, 'get', `/api/problems/daily${query}`)).body as DailyChallenge;
    const [fresh, other, strong] = [await actor(s, { time_zone: INDIA }), await actor(s, { time_zone: INDIA }), await actor(s, { rating: 1800, time_zone: INDIA })];
    const mine = await daily(fresh);
    expect(mine).toMatchObject({ date: localDate(new Date(), INDIA), next_at: nextDay(new Date(), INDIA).toISOString(), problem: { difficulty: 'easy' } });
    expect((await daily(other)).problem.id).toBe(mine.problem.id);
    expect((await daily(strong)).problem.difficulty).toBe('hard');
    expect(await daily(null, `?tz=${INDIA}`)).toMatchObject({ date: mine.date, problem: { id: mine.problem.id }, solved_by_me: false });
    expect((await http(s).get('/api/problems/daily?tz=Mars/Olympus')).status).toBe(400);
    const before = mine.solved_24h;
    await judge(s, await submit(s, fresh, mine.problem.id), 'accepted');
    s.ctx.cache.drop('problems:');
    expect(await daily(fresh)).toMatchObject({ solved_24h: before + 1, solved_by_me: true });
    // A first win lifts the rating to another level at once. Today's problem stays today's.
    const { code, id } = await liveDuel(s, fresh, other, { rated: true });
    await judge(s, await submit(s, fresh, (await prisma.duelRoom.findUniqueOrThrow({ where: { id } })).problem_id!, code), 'accepted');
    expect((await prisma.user.findUniqueOrThrow({ where: { id: fresh.user.id } })).rating).toBeGreaterThan(1300);
    expect((await daily(fresh)).problem.id).toBe(mine.problem.id);
  });
  it('does not change when a problem is added during a day that began before it did in UTC', async () => {
    const zone = 'Pacific/Kiritimati'; // 14 hours ahead
    const who = await actor(s, { time_zone: zone, rating: 1450 });
    const daily = async () => ((await call(s, who, 'get', '/api/problems/daily')).body as DailyChallenge).problem.slug;
    await prisma.problem.updateMany({ data: { created_at: ago(10 * DAY) } });
    s.ctx.cache.drop('problems:');
    const before = await daily();
    const begun = startOfDay(localDate(new Date(), zone), zone);
    for (let i = 0; i < 12; i++) await problem({ difficulty: 'medium', created_at: new Date(begun.getTime() + 1_000) });
    s.ctx.cache.drop('problems:');
    expect(await daily()).toBe(before);
  });
});

describe('what the owner sees', () => {
  it('counts who got how far and who came back, from our own data', async () => {
    await prisma.user.deleteMany();
    const admin = await actor(s, { role: 'admin' });
    const born = (days: number) => ({ created_at: ago(days * DAY), time_zone: INDIA });
    const [today, once, back, regular] = [await actor(s), await actor(s, born(3)), await actor(s, born(3)), await actor(s, born(20))];
    const visit = (who: Actor, day: number) => prisma.activityLog.create({ data: { user_id: who.user.id, event_type: 'visit', event_date: new Date(who.user.created_at.getTime() + day * DAY) } });
    // Two from before the last 30 days. Of the second no visit was ever noted, so whether they came back is not known.
    const [old] = [await actor(s, born(40)), await actor(s, born(40))];
    for (const who of [today, once, back, regular, old]) await visit(who, 0);
    await visit(back, 1);
    await visit(regular, 1);
    await visit(regular, 9);
    const p = await prisma.problem.findUniqueOrThrow({ where: { slug: 'touch-count' } });
    await prisma.solvedProblem.create({ data: { user_id: regular.user.id, problem_id: p.id, solved_at: ago(20 * DAY) } });
    await prisma.submission.create({ data: { user_id: regular.user.id, problem_id: p.id, language: 'cpp', source_code: 'x', status: 'accepted', submitted_at: ago(11 * DAY) } });
    const { funnel } = (await call(s, admin, 'get', '/api/admin/overview')).body as AdminOverview;
    expect(funnel.recent).toEqual({ signups: 4, solved: 1, dueled: 0, returned: 1, next_day: { of: 3, came: 2 }, after_a_week: { of: 1, came: 1 } });
    expect(funnel.all).toEqual({ ...funnel.recent, signups: 6, next_day: { of: 4, came: 2 }, after_a_week: { of: 2, came: 1 } });
  });
});
