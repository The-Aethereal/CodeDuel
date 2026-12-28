import { ensureSeason } from '@codeduel/server-kit';
import { seasonSoftReset } from '@codeduel/shared';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import type { RunningServer } from '../../src/server';
import { actor, call, judge, liveDuel, prisma, problem, reset, start, stopAll, submit, until } from './harness';

let s: RunningServer;
let p: Awaited<ReturnType<typeof problem>>;
beforeAll(async () => {
  await reset();
  s = await start();
  p = await problem();
});
/** Each test begins in a season that is about to end. */
let season: Awaited<ReturnType<typeof ensureSeason>>;
let later: Date;
beforeEach(async () => {
  season = await ensureSeason();
  later = new Date(season.ends_at.getTime() + 86_400_000);
});
afterAll(stopAll);

const seasoned = { rating: 2000, peak_rating: 2000, rating_deviation: 60, last_rated_at: new Date() };
const standing = (season_id: string, user_id: string) => prisma.seasonStanding.findUnique({ where: { season_id_user_id: { season_id, user_id } } });

it('keeps the final standings when a duel runs across the end of the season', async () => {
  const [a, b] = [await actor(s, seasoned), await actor(s, seasoned)];
  await prisma.seasonStanding.create({ data: { season_id: season.id, user_id: a.user.id, rating: 2000, peak_rating: 2000, wins: 7 } });
  const room = await liveDuel(s, a, b, { rated: true });
  const next = await ensureSeason(later);
  expect(next.number).toBe(season.number + 1);
  await judge(s, await submit(s, a, p.id, room.code), 'accepted');

  expect(await standing(season.id, a.user.id)).toMatchObject({ rating: 2000, peak_rating: 2000, wins: 7 });
  expect(await standing(season.id, b.user.id)).toBeNull();
  const winner = await prisma.user.findUniqueOrThrow({ where: { id: a.user.id } });
  expect(winner.rating).toBeGreaterThan(1800); // 2000 was pulled to 1800, and the win counts on top
  expect(await standing(next.id, a.user.id)).toMatchObject({ rating: winner.rating, wins: 1, losses: 0 });
  expect(await standing(next.id, b.user.id)).toMatchObject({ wins: 0, losses: 1 });
  expect(await prisma.matchHistory.findMany({ where: { room_id: room.id }, select: { season_id: true } })).toEqual([{ season_id: next.id }, { season_id: next.id }]);
});

it('does not overwrite a rating that changes while the season closes', async () => {
  const { user } = await actor(s, seasoned);
  let closing!: Promise<unknown>;
  await prisma.$transaction(async (tx) => {
    // As a duel would: hold the player, then write the new rating.
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id}::uuid FOR UPDATE`;
    closing = ensureSeason(later);
    await until(async () => {
      const [row] = await prisma.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM pg_locks l JOIN pg_stat_activity a USING (pid) WHERE NOT l.granted AND a.datname = current_database()`;
      return row!.n > 0;
    });
    await tx.user.update({ where: { id: user.id }, data: { rating: 2100 } });
  }, { timeout: 15_000 });
  await closing;
  const after = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  expect(after.rating).toBeCloseTo(seasonSoftReset({ rating: 2100, rd: 60, vol: 0.06 }).rating, 6);
});

it('counts every duel exactly once when many finish while the season closes', async () => {
  const pairs = await Promise.all(Array.from({ length: 12 }, async () => [await actor(s, seasoned), await actor(s, seasoned)] as const));
  const rooms = [];
  for (const [a, b] of pairs) rooms.push(await liveDuel(s, a, b, { rated: true }));
  const [results] = await Promise.all([
    Promise.all(rooms.map((r, i) => call(s, pairs[i]![1], 'post', `/api/duels/${r.code}/resign`))),
    ensureSeason(later),
  ]);
  expect(results.map((r) => r.status)).toEqual(rooms.map(() => 200));
  const history = await prisma.matchHistory.findMany({ where: { room_id: { in: rooms.map((r) => r.id) } }, include: { user: true } });
  expect(history).toHaveLength(24);
  for (const h of history) {
    // Rated before the reset, the result was pulled towards the middle with everything else; rated after, it stands.
    const expected = h.season_id === season.id ? seasonSoftReset({ rating: h.new_elo, rd: 0, vol: 0 }).rating : h.new_elo;
    expect(Math.abs(h.user.rating - expected)).toBeLessThan(1);
  }
});
