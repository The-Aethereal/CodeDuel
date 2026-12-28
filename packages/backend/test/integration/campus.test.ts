import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashToken, newOpaqueToken } from '../../src/lib/tokens';
import type { RunningServer } from '../../src/server';
import { actor, http, prisma, reset, start, stopAll } from './harness';

/** Hundreds of real people behind one address, and one attacker who must still get nowhere. */
let s: RunningServer;
let strict: RunningServer;
/** The cheapest hash there is, so that signing in many people does not measure bcrypt. */
let password_hash: string;
beforeAll(async () => {
  await reset();
  password_hash = await bcrypt.hash('correct horse', 4);
  s = await start({ RATE_LIMIT_SCALE: 1 });
  strict = await start({ RATE_LIMIT_SCALE: 0.01 }); // one hundredth of every limit, to reach the ceilings quickly
});
afterAll(stopAll);

/** Parallel, but in batches: Windows refuses connections beyond a backlog of 200. */
async function times<T>(n: number, run: (i: number) => Promise<T>): Promise<T[]> {
  const out: T[] = [];
  while (out.length < n) out.push(...(await Promise.all(Array.from({ length: Math.min(40, n - out.length) }, (_, i) => run(out.length + i)))));
  return out;
}
const tally = (statuses: number[]) => statuses.reduce<Record<number, number>>((t, x) => ({ ...t, [x]: (t[x] ?? 0) + 1 }), {});

async function session(server: RunningServer): Promise<string> {
  const { user } = await actor(server);
  const token = newOpaqueToken();
  await prisma.refreshToken.create({
    data: { user_id: user.id, family_id: randomUUID(), token_hash: hashToken(token), expires_at: new Date(Date.now() + 3_600_000) },
  });
  return token;
}

describe('one address, many people', () => {
  it('lets more than ten of them sign up within the hour', async () => {
    const codes = await times(12, async (i) =>
      (await http(s).post('/api/auth/signup').set('X-Forwarded-For', '10.1.0.1')
        .send({ username: `fresher_${i}`, email: `fresher_${i}@example.test`, password: 'correct horse' })).status);
    expect(tally(codes)).toEqual({ 201: 12 });
  });
  it('lets sixty of them sign in within five minutes', async () => {
    const users = await times(60, () => actor(s, { password_hash }));
    const codes = await times(60, async (i) =>
      (await http(s).post('/api/auth/login').set('X-Forwarded-For', '10.1.0.2')
        .send({ identifier: users[i]!.user.username, password: 'correct horse' })).status);
    expect(tally(codes)).toEqual({ 200: 60 });
  });
  it('lets seventy of them reload within a minute', async () => {
    const tokens = await times(70, () => session(s));
    const codes = await times(70, async (i) =>
      (await http(s).post('/api/auth/refresh').set('X-Forwarded-For', '10.1.0.3').set('Cookie', `cd_refresh=${tokens[i]}`)).status);
    expect(tally(codes)).toEqual({ 200: 70 });
  });
  it('does not take people for attackers because many sign in at the same moment', async () => {
    // Every password below is right. At one hundredth of the limits, two wrong ones close the address.
    const users = await times(5, () => actor(strict, { password_hash }));
    const codes = await Promise.all(users.map(async ({ user }) =>
      (await http(strict).post('/api/auth/login').set('X-Forwarded-For', '10.1.0.5').send({ identifier: user.username, password: 'correct horse' })).status));
    expect(tally(codes)).toEqual({ 200: 5 });
  });
  it('counts someone who is signed in as themselves on public pages too, and keeps signing in apart from reading', async () => {
    const who = await actor(strict);
    const read = async (token?: string) => {
      const r = http(strict).get('/api/duels/live').set('X-Forwarded-For', '10.1.0.6');
      return (await (token ? r.set('Authorization', `Bearer ${token}`) : r)).status;
    };
    const guests = await times(80, () => read());
    expect(guests).toContain(429); // the address has used up its reading
    expect(await read(who.token)).toBe(200);
    const token = await session(strict);
    expect((await http(strict).post('/api/auth/refresh').set('X-Forwarded-For', '10.1.0.6').set('Cookie', `cd_refresh=${token}`)).status).toBe(200);
  });
  it('lets them look around without an account', async () => {
    const codes = await times(320, async () => (await http(s).get('/api/duels/live').set('X-Forwarded-For', '10.1.0.4')).status);
    expect(tally(codes)).toEqual({ 200: 320 });
  });
});

describe('one attacker', () => {
  it('cannot create accounts without end, and mistakes do not use up the allowance', async () => {
    const signup = async (username: string, password = 'correct horse') =>
      (await http(strict).post('/api/auth/signup').set('X-Forwarded-For', '10.2.0.1').send({ username, email: `${username}@example.test`, password })).status;
    expect(await signup('farm_0')).toBe(201);
    expect([await signup('farm_0'), await signup('farm_x', 'short')]).toEqual([409, 400]);
    const codes: number[] = [];
    for (let i = 1; i <= 5; i++) codes.push(await signup(`farm_${i}`));
    expect(codes).toEqual([201, 201, 201, 201, 429]);
    // Refusals of the hourly limit must not eat into the daily one. Fifteen a day at this scale, five an hour.
    for (let i = 0; i < 4; i++) expect(await signup(`farm_more_${i}`)).toBe(429);
    expect(await strict.ctx.redis.get('rl:signup-day:10.2.0.1')).toBe('5');
  });
  it('cannot keep guessing one password, however often the owner signs in from the same address', async () => {
    const { user } = await actor(s, { password_hash });
    const login = async (password: string) =>
      (await http(s).post('/api/auth/login').set('X-Forwarded-For', '10.2.0.2').send({ identifier: user.username, password })).status;
    for (let i = 0; i < 12; i++) expect(await login('correct horse')).toBe(200);
    const guesses = await times(15, () => login('a guess'));
    expect(tally(guesses)).toEqual({ 401: 10, 429: 5 });
  });
  it('cannot spray one password over many accounts', async () => {
    const users = await times(30, () => actor(s, { password_hash }));
    const codes = await times(240, async (i) =>
      (await http(s).post('/api/auth/login').set('X-Forwarded-For', '10.2.0.3').send({ identifier: users[i % 30]!.user.username, password: 'password1' })).status);
    // Counted once they have failed, so the last batch may run over. The next one is refused.
    expect(tally(codes)[401]).toBeGreaterThanOrEqual(200);
    expect(tally(codes)[401]).toBeLessThan(240);
    const next = await http(s).post('/api/auth/login').set('X-Forwarded-For', '10.2.0.3').send({ identifier: users[0]!.user.username, password: 'password1' });
    expect(next.status).toBe(429);
  });
  it('cannot try refresh tokens without end', async () => {
    const codes = await times(310, async (i) =>
      (await http(s).post('/api/auth/refresh').set('X-Forwarded-For', '10.2.0.4').set('Cookie', `cd_refresh=guess-${i}`)).status);
    expect(tally(codes)).toEqual({ 401: 300, 429: 10 });
  });
  it('cannot make one session refresh in a loop', async () => {
    let token = await session(s);
    const codes: number[] = [];
    for (let i = 0; i < 62; i++) {
      const res = await http(s).post('/api/auth/refresh').set('X-Forwarded-For', `10.3.0.${i}`).set('Cookie', `cd_refresh=${token}`);
      codes.push(res.status);
      token = /cd_refresh=([^;]+)/.exec(String(res.headers['set-cookie']))?.[1] ?? token;
    }
    expect(tally(codes)).toEqual({ 200: 60, 429: 2 });
  });
});
