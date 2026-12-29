import { createServer, type Server } from 'node:net';
import type { AddressInfo } from 'node:net';
import type { ApiErrorBody, AuthSession, DuelRecap, DuelView, Profile, SiteInfo } from '@codeduel/shared';
import bcrypt from 'bcrypt';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { RunningServer } from '../../src/server';
import { actor, call, connect, http, judge, liveDuel, ORIGIN, prisma, problem, reset, start, stopAll, submit, until } from './harness';

/** Just enough of a mail server to receive what the API really sends. */
const inbox: { to: string; body: string }[] = [];
let smtp: Server;
let s: RunningServer;
let password_hash: string;
beforeAll(async () => {
  await reset();
  smtp = createServer((socket) => {
    let to = '';
    let data: string | null = null;
    socket.write('220 test\r\n');
    socket.on('data', (chunk) => {
      const text = chunk.toString();
      if (data !== null) {
        data += text;
        if (!data.endsWith('\r\n.\r\n')) return;
        inbox.push({ to, body: data.replace(/=\r\n/g, '').replace(/=([0-9A-F]{2})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16))) });
        data = null;
        return void socket.write('250 stored\r\n');
      }
      if (/^RCPT TO:/i.test(text)) to = /<(.+)>/.exec(text)![1]!;
      if (/^DATA/i.test(text)) { data = ''; return void socket.write('354 go on\r\n'); }
      socket.write(/^QUIT/i.test(text) ? '221 bye\r\n' : '250 ok\r\n');
    });
    socket.on('error', () => undefined);
  });
  await new Promise<void>((ok) => smtp.listen(0, '127.0.0.1', ok));
  password_hash = await bcrypt.hash('correct horse', 4);
  s = await start({ SMTP_URL: `smtp://127.0.0.1:${(smtp.address() as AddressInfo).port}`, MAIL_FROM: 'CodeDuel <duel@example.test>', CONTACT_EMAIL: 'owner@example.test' });
});
beforeEach(() => void inbox.splice(0));
afterAll(async () => {
  smtp.close();
  await stopAll();
});

const codeOf = (res: { body: unknown }) => (res.body as Partial<ApiErrorBody>).error?.code;
const post = (path: string, body: object) => http(s).post(path).set('Origin', ORIGIN).send(body);
const linkTo = async (email: string) => {
  const mail = await until(async () => inbox.find((m) => m.to === email));
  return new RegExp(`${ORIGIN}/reset#([\\w-]{43})`).exec(mail.body)![1]!;
};
const login = async (identifier: string, password: string) => (await post('/api/auth/login', { identifier, password })).status;

describe('a forgotten password', () => {
  it('is replaced through a link that works once and ends every session', async () => {
    const { user } = await actor(s, { password_hash });
    const old = (await post('/api/auth/login', { identifier: user.username, password: 'correct horse' })).headers['set-cookie'] as unknown as string[];
    expect((await post('/api/auth/password/forgot', { email: ` ${user.email.toUpperCase()} ` })).status).toBe(204);
    const token = await linkTo(user.email);
    expect((await post('/api/auth/password/reset', { token, new_password: 'short' })).status).toBe(400); // does not use the link up
    const done = await post('/api/auth/password/reset', { token, new_password: 'a better horse' });
    expect([done.status, (done.body as AuthSession).user.username]).toEqual([200, user.username]);
    expect(codeOf(await post('/api/auth/password/reset', { token, new_password: 'an attacker’s' }))).toBe('UNAUTHENTICATED');
    expect([await login(user.username, 'correct horse'), await login(user.username, 'a better horse')]).toEqual([401, 200]);
    expect((await http(s).post('/api/auth/refresh').set('Cookie', old[0]!.split(';')[0]!)).status).toBe(401);
  });
  it('does not tell who has an account, and only the newest link works', async () => {
    const { user } = await actor(s);
    const banned = await actor(s, { is_banned: true });
    for (const email of ['nobody@example.test', banned.user.email]) expect((await post('/api/auth/password/forgot', { email })).status).toBe(204);
    await post('/api/auth/password/forgot', { email: user.email });
    const first = await linkTo(user.email);
    expect(inbox.map((m) => m.to)).toEqual([user.email]);
    inbox.splice(0);
    await post('/api/auth/password/forgot', { email: user.email });
    const second = await linkTo(user.email);
    expect((await post('/api/auth/password/reset', { token: first, new_password: 'whatever it is' })).status).toBe(401);
    expect((await post('/api/auth/password/reset', { token: second, new_password: 'whatever it is' })).status).toBe(200);
  });
  it('is not offered without a mail server', async () => {
    const bare = await start();
    expect((await http(bare).get('/api/site')).body as SiteInfo).toEqual({ password_reset: false, contact_email: null });
    expect((await http(bare).post('/api/auth/password/forgot').send({ email: 'a@example.test' })).status).toBe(404);
    expect((await http(s).get('/api/site')).body as SiteInfo).toEqual({ password_reset: true, contact_email: 'owner@example.test' });
  });
});

describe('taking an address back', () => {
  it('cuts off whoever registered it first and connected their own sign-in', async () => {
    const { user } = await actor(s, { password_hash });
    await prisma.identity.createMany({ data: [
      { user_id: user.id, provider: 'google', subject: 'g-squatter', label: 'squatter@example.test' }, { user_id: user.id, provider: 'github', subject: 'h-owner', label: user.email },
    ] });
    await post('/api/auth/password/forgot', { email: user.email });
    expect((await post('/api/auth/password/reset', { token: await linkTo(user.email), new_password: 'mine again now' })).status).toBe(200);
    expect(await prisma.identity.findMany({ where: { user_id: user.id }, select: { provider: true } })).toEqual([{ provider: 'github' }]);
  });
});

describe('deleting an account', () => {
  it('takes along what is still being judged', async () => {
    const [a, b] = [await actor(s, { password_hash: null }), await actor(s)];
    const p = await problem({ difficulty: 'hard' });
    const room = await liveDuel(s, a, b, { difficulty: 'hard' });
    await prisma.duelRoom.update({ where: { id: room.id }, data: { problem_id: p.id } });
    const pending = [await submit(s, a, p.id, room.code), await submit(s, a, (await problem()).id)];
    await call(s, a, 'post', `/api/duels/${room.code}/resign`);
    expect((await call(s, a, 'delete', '/api/users/me', { username: a.user.username })).status).toBe(204);
    // The judge comes back with a verdict and finds nothing to write to.
    for (const id of pending) await expect(judge(s, id, 'accepted')).rejects.toThrow();
    expect(await prisma.solvedProblem.count({ where: { user_id: a.user.id } })).toBe(0);
    expect(await prisma.submission.count({ where: { user_id: a.user.id } })).toBe(0);
  });
  it('cannot be blocked by someone who takes the placeholder’s name', async () => {
    const a = await actor(s, { password_hash: null });
    const name = `deleted_${a.user.id.replaceAll('-', '').slice(0, 12)}`;
    expect((await post('/api/auth/signup', { username: name, email: 'squat@example.test', password: 'correct horse' })).status).toBe(400);
    await actor(s, { username: name });
    expect((await call(s, a, 'delete', '/api/users/me', { username: a.user.username })).status).toBe(204);
  });
  it('erases the person and leaves the opponent’s history whole', async () => {
    const [a, b] = [await actor(s, { password_hash, bio: 'my story', time_zone: 'Asia/Kolkata', start_dismissed_at: new Date() }), await actor(s)];
    const p = await problem();
    const room = await liveDuel(s, a, b, { rated: true }); // a hosts, so the room hangs on the account
    await prisma.duelRoom.update({ where: { id: room.id }, data: { problem_id: p.id } });
    await prisma.duelSnapshot.create({ data: { room_id: room.id, user_id: a.user.id, at_ms: 1, language: 'cpp', source: 'my typing' } });
    await prisma.identity.create({ data: { user_id: a.user.id, provider: 'google', subject: 'g-gone', label: a.user.email } });
    const remove = (body: object) => call(s, a, 'delete', '/api/users/me', body);
    const sure = { username: a.user.username, password: 'correct horse' };
    expect(codeOf(await remove(sure))).toBe('CONFLICT'); // still duelling
    await judge(s, await submit(s, a, p.id, room.code), 'accepted');
    await judge(s, await submit(s, a, p.id), 'wrong_answer');
    const before = (await http(s).get(`/api/users/${b.user.username}`)).body as Profile;

    expect((await remove({ ...sure, username: 'someone_else' })).status).toBe(400);
    expect((await remove({ ...sure, password: 'a guess' })).status).toBe(403);
    const socket = await connect(s, a);
    const gone = new Promise((r) => socket.once('disconnect', r));
    expect((await remove(sure)).status).toBe(204);
    await gone;

    expect(codeOf(await call(s, a, 'get', '/api/auth/me'))).toBe('BANNED');
    expect(await login(a.user.username, 'correct horse')).toBe(401);
    expect((await http(s).get(`/api/users/${a.user.username}`)).status).toBe(404);
    const row = await prisma.user.findUniqueOrThrow({ where: { id: a.user.id } });
    expect(row).toMatchObject({ bio: null, password_hash: null, is_banned: true, problems_solved_count: 0, time_zone: null, start_dismissed_at: null });
    expect((await http(s).get(`/api/users/${row.username}`)).status).toBe(404);
    const everything = JSON.stringify([
      row, await prisma.submission.findMany({ where: { user_id: a.user.id }, include: { test_results: true } }), await prisma.duelSnapshot.findMany(),
      await prisma.identity.findMany(), await prisma.refreshToken.findMany({ where: { user_id: a.user.id } }),
    ]);
    for (const trace of [a.user.username, a.user.email, 'my story', 'my typing', 'int main']) expect(everything).not.toContain(trace);
    expect(((await http(s).get('/api/leaderboard?season=all')).body as { items: { username: string }[] }).items.map((x) => x.username)).toEqual([b.user.username]);

    const after = (await http(s).get(`/api/users/${b.user.username}`)).body as Profile;
    expect({ ...after, recent_duels: [], rank: 0 }).toEqual({ ...before, recent_duels: [], rank: 0 });
    expect(after.recent_duels).toMatchObject([{ code: room.code, result: 'loss', opponent: row.username }]);
    const recap = (await call(s, b, 'get', `/api/duels/${room.code}/recap`)).body as DuelRecap;
    expect(recap.players.map((x) => [x.result, x.best?.status, x.source_code])).toEqual([['win', 'accepted', null], ['loss', undefined, null]]);
    // The name is free again, and nobody can bring the old account back.
    expect((await post('/api/auth/signup', { username: a.user.username, email: a.user.email, password: 'a new person' })).status).toBe(201);
    const admin = await actor(s, { role: 'admin' });
    expect((await call(s, admin, 'patch', `/api/admin/users/${a.user.id}`, { is_banned: false })).status).toBe(409);
    expect((await call(s, admin, 'delete', '/api/users/me', { username: admin.user.username })).status).toBe(409);
  });
  it('closes an open lobby and works without a password', async () => {
    const a = await actor(s, { password_hash: null });
    const { code } = (await call(s, a, 'post', '/api/duels', { difficulty: 'easy' })).body as DuelView;
    expect((await call(s, a, 'delete', '/api/users/me', { username: a.user.username.toUpperCase() })).status).toBe(204);
    expect(await prisma.duelRoom.findUnique({ where: { code } })).toMatchObject({ status: 'CANCELLED' });
  });
});
