import { LIMITS, type GhostOffer } from '@codeduel/shared';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { matchTick } from '../../src/jobs/matchmaker';
import type { RunningServer } from '../../src/server';
import { actor, call, liveDuel, prisma, problem, reset, start, stopAll, submit, judge } from './harness';

// What the fairness page says and no other test shows. docs/fair-play.md lists the rest.
let s: RunningServer;
beforeAll(async () => {
  await reset();
  s = await start();
});
afterAll(stopAll);

it('sets a problem neither player has solved, as long as there is one', async () => {
  const [one, two, left] = [await problem(), await problem(), await problem()];
  const [a, b] = [await actor(s), await actor(s)];
  await prisma.solvedProblem.createMany({ data: [{ user_id: a.user.id, problem_id: one.id }, { user_id: b.user.id, problem_id: two.id }] });
  // By chance alone, eight in a row would happen once in 6,561 runs.
  for (let i = 0; i < 8; i++) {
    const duel = await liveDuel(s, a, b);
    expect(duel.problem_id).toBe(left.id);
    await prisma.duelRoom.delete({ where: { id: duel.id } });
  }
  await prisma.solvedProblem.create({ data: { user_id: a.user.id, problem_id: left.id } });
  expect((await liveDuel(s, a, b)).problem_id).not.toBeNull(); // then one of the old ones, rather than no duel
});

it('rates a limited number of duels a day between the same two, and plays the others unrated', async () => {
  const [a, b, c] = [await actor(s), await actor(s), await actor(s)];
  const play = async (one = a, two = b) => {
    const { code, rated } = await liveDuel(s, one, two, { rated: true });
    await call(s, two, 'post', `/api/duels/${code}/resign`);
    return rated;
  };
  for (let i = 0; i < LIMITS.ratedPairPerDay; i++) expect(await play(), `duel ${i + 1}`).toBe(true);
  const before = await prisma.user.findUniqueOrThrow({ where: { id: a.user.id } });
  expect([await play(), await play(b, a)]).toEqual([false, false]);
  expect((await prisma.user.findUniqueOrThrow({ where: { id: a.user.id } })).rating).toBe(before.rating);
  expect(await play(a, c)).toBe(true);
});

it('has nobody in the queue but signed-in people who asked, and never a recording', async () => {
  expect((await call(s, null, 'post', '/api/matchmaking', { mode: 'casual' })).status).toBe(401);
  const [star, me] = [await actor(s), await actor(s)];
  const p = await problem();
  const duel = await liveDuel(s, star, await actor(s));
  await prisma.duelRoom.update({ where: { id: duel.id }, data: { problem_id: p.id } });
  await judge(s, await submit(s, star, p.id, duel.code), 'accepted'); // now there is a recording to race
  expect((await call(s, me, 'get', '/api/ghosts')).body as GhostOffer).toMatchObject({ recording: true });
  await call(s, me, 'post', '/api/matchmaking', { mode: 'casual' });
  for (let i = 0; i < 3; i++) await matchTick(s.ctx); // nobody is made up for them
  const status = await call(s, me, 'get', '/api/matchmaking');
  expect(status.body).toMatchObject({ in_queue: true, players_waiting: { ranked: 0, casual: 1 } });
  expect(await prisma.duelParticipant.count({ where: { user_id: me.user.id } })).toBe(0);
  await call(s, me, 'delete', '/api/matchmaking');
});
