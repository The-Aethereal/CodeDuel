import type { ApiErrorBody, AuthSession } from '@codeduel/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { RunningServer } from '../../src/server';
import { actor, call, connect, http, ORIGIN, prisma, reset, start, stopAll } from './harness';

let s: RunningServer;
beforeAll(async () => {
  await reset();
  s = await start();
});
afterAll(stopAll);

const PASSWORD = 'correct horse battery';
const signup = (username: string, extra: object = {}) =>
  http(s).post('/api/auth/signup').set('Origin', ORIGIN).send({ username, email: `${username}@Example.test`, password: PASSWORD, ...extra });
const cookieOf = (res: { headers: Record<string, unknown> }) => (res.headers['set-cookie'] as string[] | undefined)?.[0] ?? '';
const refresh = (cookie: string) => http(s).post('/api/auth/refresh').set('Cookie', cookie.split(';')[0]!);
const codeOf = (res: { body: unknown }) => (res.body as ApiErrorBody).error?.code;

describe('signup and login', () => {
  it('creates an ordinary account whatever else the body claims', async () => {
    const res = await signup('Ada', { role: 'admin', rating: 3000, is_banned: true, id: 'x' });
    expect(res.status).toBe(201);
    const session = res.body as AuthSession;
    expect(session.user).toMatchObject({ username: 'Ada', email: 'ada@example.test', role: 'participant', rating: 1200, rd: 350 });
    expect(session.expires_in).toBe(900);
    expect(cookieOf(res)).toMatch(/^cd_refresh=.+; Path=\/api\/auth;.*HttpOnly; SameSite=Lax/);
    expect(JSON.stringify(res.body)).not.toContain('password');
  });
  it('refuses a name or email that differs only in case', async () => {
    const name = await signup('ADA', { email: 'other@example.test' });
    expect(name.status).toBe(409);
    expect((name.body as ApiErrorBody).error).toMatchObject({ code: 'CONFLICT', details: [{ path: 'username' }] });
    const email = await signup('someone', { email: 'ADA@example.test' });
    expect((email.body as ApiErrorBody).error.details?.[0]?.path).toBe('email');
  });
  it('lets one of two simultaneous signups win', async () => {
    const both = await Promise.all([signup('Twin', { email: 'a@example.test' }), signup('twin', { email: 'b@example.test' })]);
    expect(both.map((r) => r.status).sort()).toEqual([201, 409]);
  });
  it('reports every invalid field with a request id', async () => {
    const res = await http(s).post('/api/auth/signup').set('X-Request-Id', 'trace-me-please').send({ email: 'nope', username: 'a b', password: 'short' });
    expect(res.status).toBe(400);
    const { error } = res.body as ApiErrorBody;
    expect(error.code).toBe('VALIDATION');
    expect(error.request_id).toBe('trace-me-please');
    expect(res.headers['x-request-id']).toBe('trace-me-please');
    expect(new Set(error.details!.map((d) => d.path))).toEqual(new Set(['email', 'username', 'password']));
  });
  it('answers broken JSON with 400', async () => {
    const res = await http(s).post('/api/auth/login').set('Content-Type', 'application/json').send('{');
    expect([res.status, codeOf(res)]).toEqual([400, 'VALIDATION']);
  });
  it('accepts email or username in any case, and gives nothing away on failure', async () => {
    const login = (identifier: string, password = PASSWORD) => http(s).post('/api/auth/login').send({ identifier, password });
    expect((await login('aDA')).status).toBe(200);
    expect((await login('ADA@EXAMPLE.TEST')).status).toBe(200);
    const wrong = await login('ada', 'wrong password');
    const unknown = await login('nobody', 'wrong password');
    expect(wrong.status).toBe(401);
    expect(codeOf(wrong)).toBe('INVALID_CREDENTIALS');
    expect({ ...(unknown.body as ApiErrorBody).error, request_id: 0 }).toEqual({ ...(wrong.body as ApiErrorBody).error, request_id: 0 });
  });
  it('does not treat an underscore as a wildcard', async () => {
    await signup('x_y');
    expect((await http(s).post('/api/auth/login').send({ identifier: 'xzy', password: PASSWORD })).status).toBe(401);
    expect((await http(s).get('/api/users/xzy')).status).toBe(404);
    expect((await http(s).get('/api/users/X_Y')).status).toBe(200);
  });
  it('refuses foreign origins', async () => {
    const res = await http(s).post('/api/auth/login').set('Origin', 'http://evil.test').send({ identifier: 'ada', password: PASSWORD });
    expect(res.status).toBe(403);
    expect((await http(s).post('/api/auth/refresh').set('Origin', 'http://evil.test')).status).toBe(403);
  });
});

describe('refresh tokens', () => {
  it('rotates, and stores only a hash', async () => {
    const first = cookieOf(await signup('rotor'));
    const second = await refresh(first);
    expect(second.status).toBe(200);
    expect(cookieOf(second)).not.toBe(first);
    expect((await refresh(cookieOf(second))).status).toBe(200);
    const raw = first.split(';')[0]!.split('=')[1]!;
    expect(await prisma.refreshToken.count({ where: { token_hash: raw } })).toBe(0);
  });
  it('accepts simultaneous refreshes of one token', async () => {
    const cookie = cookieOf(await signup('tabs'));
    const all = await Promise.all(Array.from({ length: 5 }, () => refresh(cookie)));
    expect(all.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
    // Each tab holds its own working successor.
    for (const r of all) expect((await refresh(cookieOf(r))).status).toBe(200);
  });
  it('treats reuse after the grace period as theft and ends the whole family', async () => {
    const stolen = cookieOf(await signup('victim'));
    const current = cookieOf(await refresh(stolen));
    const other = cookieOf(await http(s).post('/api/auth/login').send({ identifier: 'victim', password: PASSWORD }));
    await prisma.refreshToken.updateMany({ where: { used_at: { not: null } }, data: { used_at: new Date(Date.now() - 11_000) } });
    const reuse = await refresh(stolen);
    expect([reuse.status, codeOf(reuse)]).toEqual([401, 'UNAUTHENTICATED']);
    expect((await refresh(current)).status).toBe(401);
    expect((await refresh(other)).status).toBe(200); // a separate sign-in is a separate family
  });
  it('rejects expired, unknown and missing tokens', async () => {
    const cookie = cookieOf(await signup('late'));
    await prisma.refreshToken.updateMany({ where: { user: { username: 'late' } }, data: { expires_at: new Date(0) } });
    expect((await refresh(cookie)).status).toBe(401);
    expect((await refresh('cd_refresh=whatever')).status).toBe(401);
    expect((await http(s).post('/api/auth/refresh')).status).toBe(401);
  });
  it('logout ends this session, logout-all every session', async () => {
    const a = await signup('leaver');
    const b = cookieOf(await http(s).post('/api/auth/login').send({ identifier: 'leaver', password: PASSWORD }));
    expect((await http(s).post('/api/auth/logout').set('Cookie', cookieOf(a).split(';')[0]!)).status).toBe(204);
    expect((await refresh(cookieOf(a))).status).toBe(401);
    expect((await refresh(b)).status).toBe(200);
    const { access_token } = a.body as AuthSession;
    expect((await http(s).post('/api/auth/logout-all').set('Authorization', `Bearer ${access_token}`)).status).toBe(204);
    expect(await prisma.refreshToken.count({ where: { user: { username: 'leaver' }, revoked: false } })).toBe(0);
  });
  it('a password change ends the other sessions only', async () => {
    const mine = await signup('changer');
    const other = cookieOf(await http(s).post('/api/auth/login').send({ identifier: 'changer', password: PASSWORD }));
    const auth = { Authorization: `Bearer ${(mine.body as AuthSession).access_token}`, Cookie: cookieOf(mine).split(';')[0]! };
    const change = (current_password: string) => http(s).post('/api/auth/password').set(auth).send({ current_password, new_password: 'another good one' });
    expect((await change('not it')).status).toBe(403);
    expect((await change(PASSWORD)).status).toBe(204);
    expect((await refresh(other)).status).toBe(401);
    expect((await refresh(cookieOf(mine))).status).toBe(200);
    expect((await http(s).post('/api/auth/login').send({ identifier: 'changer', password: 'another good one' })).status).toBe(200);
  });
});

describe('authorisation', () => {
  it('separates guests, users and admins on every route', async () => {
    const user = await actor(s);
    const spec = (await http(s).get('/api/openapi.json')).body as { paths: Record<string, Record<string, { security?: object[] }>> };
    const id = '6f1f3f0e-8f4b-4c58-9b0e-1d2c3b4a5f60';
    let checked = 0;
    for (const [path, ops] of Object.entries(spec.paths)) {
      for (const [method, op] of Object.entries(ops)) {
        if (!op.security || op.security.length > 1) continue;
        const url = path.replace('{id}', id).replace('{code}', 'ABC234').replace('{name}', 'run-queue').replace('{action}', 'resume').replace('{slug}', 'x-y');
        const m = method as 'get' | 'post' | 'patch' | 'delete';
        expect((await call(s, null, m, url)).status, `${m} ${url} as guest`).toBe(401);
        if (path.startsWith('/api/admin')) expect((await call(s, user, m, url)).status, `${m} ${url} as user`).toBe(403);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(35);
    expect((await call(s, user, 'post', '/api/tags', { name: 'graphs' })).status).toBe(403);
  });
  it('checks the admin role in the database, not in the token', async () => {
    const admin = await actor(s, { role: 'admin' });
    expect((await call(s, admin, 'get', '/api/admin/overview')).status).toBe(200);
    await prisma.user.update({ where: { id: admin.user.id }, data: { role: 'participant' } });
    expect((await call(s, admin, 'get', '/api/admin/overview')).status).toBe(403);
  });
  it('a ban takes effect at once: tokens, sessions, sockets and login', async () => {
    const admin = await actor(s, { role: 'admin' });
    const session = await signup('villain');
    const { user, access_token } = session.body as AuthSession;
    const socket = await connect(s, null, access_token);
    const gone = new Promise((r) => socket.once('disconnect', r));
    expect((await call(s, admin, 'patch', `/api/admin/users/${user.id}`, { is_banned: true })).body).toMatchObject({ is_banned: true });
    await gone;
    const me = await http(s).get('/api/auth/me').set('Authorization', `Bearer ${access_token}`);
    expect([me.status, codeOf(me)]).toEqual([403, 'BANNED']);
    expect((await refresh(cookieOf(session))).status).toBe(401);
    expect(codeOf(await http(s).post('/api/auth/login').send({ identifier: 'villain', password: PASSWORD }))).toBe('BANNED');
    await expect(connect(s, null, access_token)).rejects.toThrow();
    await call(s, admin, 'patch', `/api/admin/users/${user.id}`, { is_banned: false });
    expect((await http(s).get('/api/auth/me').set('Authorization', `Bearer ${access_token}`)).status).toBe(200);
  });
  it('admins cannot demote or ban themselves', async () => {
    const admin = await actor(s, { role: 'admin' });
    const url = `/api/admin/users/${admin.user.id}`;
    expect((await call(s, admin, 'patch', url, { role: 'participant' })).status).toBe(403);
    expect((await call(s, admin, 'patch', url, { is_banned: true })).status).toBe(403);
  });
  it('profile edits touch the bio and nothing else', async () => {
    const u = await actor(s);
    expect((await call(s, u, 'patch', '/api/users/me', { bio: ' hi ', role: 'admin', rating: 9999, username: 'root' })).body).toEqual({ bio: 'hi' });
    expect(await prisma.user.findUnique({ where: { id: u.user.id } })).toMatchObject({ role: 'participant', rating: 1200, username: u.user.username, bio: 'hi' });
  });
});
