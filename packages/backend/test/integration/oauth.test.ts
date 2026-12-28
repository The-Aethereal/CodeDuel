import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { ApiErrorBody, AuthSession, PendingSignup, SignInMethods } from '@codeduel/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { RunningServer } from '../../src/server';
import { actor, call, http, ORIGIN, prisma, reset, start, stopAll } from './harness';

/** Plays every provider: answers what `reply` says and records what it was asked. */
let reply: Record<string, unknown>;
let tokenRequests: URLSearchParams[];
let fake: Server;
let s: RunningServer;

const google = (over: object = {}) => ({ sub: 'g-1', email: 'Grace@Example.test', email_verified: true, name: 'Grace Hopper', ...over });

beforeAll(async () => {
  await reset();
  fake = createServer((req, res) => {
    let body = '';
    req.on('data', (d) => (body += d));
    req.on('end', () => {
      const path = req.url!.slice(1);
      if (req.method === 'POST') tokenRequests.push(new URLSearchParams(body));
      const answer = req.method === 'POST' ? (reply.token ?? { access_token: 'provider-token' }) : reply[path];
      res.writeHead(answer ? 200 : 500, { 'content-type': 'application/json' }).end(JSON.stringify(answer ?? {}));
    });
  });
  await new Promise<void>((ok) => fake.listen(0, '127.0.0.1', ok));
  s = await start({
    GOOGLE_CLIENT_ID: 'gid', GOOGLE_CLIENT_SECRET: 'gsecret', GITHUB_CLIENT_ID: 'hid', GITHUB_CLIENT_SECRET: 'hsecret', DISCORD_CLIENT_ID: 'only half',
    oauthTestBase: `http://127.0.0.1:${(fake.address() as AddressInfo).port}`,
  });
});
afterAll(async () => {
  fake.close();
  await stopAll();
});
beforeEach(() => {
  tokenRequests = [];
  reply = { 'openidconnect.googleapis.com/v1/userinfo': google() };
});

const jar = (res: { headers: Record<string, unknown> }) =>
  ((res.headers['set-cookie'] as string[] | undefined) ?? []).map((c) => c.split(';')[0]!).filter((c) => !c.endsWith('=')).join('; ');
const codeOf = (res: { body: unknown }) => (res.body as ApiErrorBody).error?.code;

async function begin(provider = 'google', body: object = {}, token?: string) {
  const r = http(s).post(`/api/auth/oauth/${provider}/start`).set('Origin', ORIGIN);
  if (token) r.set('Authorization', `Bearer ${token}`);
  const res = await r.send(body);
  expect(res.status).toBe(200);
  const url = new URL((res.body as { url: string }).url);
  return { url, state: url.searchParams.get('state')!, cookie: jar(res) };
}
const callback = (provider: string, state: string, cookie: string, extra = 'code=abc') =>
  http(s).get(`/api/auth/oauth/${provider}/callback?state=${state}&${extra}`).set('Cookie', cookie);
async function round(provider = 'google', body: object = {}, token?: string) {
  const b = await begin(provider, body, token);
  const res = await callback(provider, b.state, b.cookie);
  expect(res.status).toBe(303);
  return { to: String(res.headers.location).replace(ORIGIN, ''), cookie: jar(res), res };
}
const finish = (cookie: string, username: string) => http(s).post('/api/auth/oauth/finish').set('Origin', ORIGIN).set('Cookie', cookie).send({ username });

describe('signing in through a provider', () => {
  it('offers only providers that are fully set up', async () => {
    expect((await http(s).get('/api/auth/providers')).body).toEqual(['google', 'github']);
    expect((await http(s).post('/api/auth/oauth/discord/start').send({})).status).toBe(404);
    expect((await http(s).post('/api/auth/oauth/myspace/start').send({})).status).toBe(400);
  });

  it('creates an account under a chosen name, then recognises it', async () => {
    const { url } = await begin();
    expect(url.searchParams.get('redirect_uri')).toBe(`${ORIGIN}/api/auth/oauth/google/callback`);
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');

    const first = await round('google', { next: '/duels/ABC234' });
    expect(first.to).toBe('/oauth/username');
    expect(await prisma.user.count({ where: { email: 'grace@example.test' } })).toBe(0);
    expect(tokenRequests[0]!.get('code_verifier')).toHaveLength(43);

    const pending = await http(s).get('/api/auth/oauth/pending').set('Cookie', first.cookie);
    expect(pending.body as PendingSignup).toEqual({ provider: 'google', email: 'grace@example.test', suggested_username: 'Grace_Hopper', next: '/duels/ABC234' });

    await actor(s, { username: 'taken_name' });
    expect((await finish(first.cookie, 'TAKEN_name')).status).toBe(409);
    const made = await finish(first.cookie, 'grace');
    expect(made.status).toBe(201);
    expect((made.body as AuthSession).user).toMatchObject({ username: 'grace', role: 'participant' });
    expect((await finish(first.cookie, 'grace2')).status).toBe(401); // used up

    const again = await round('google', { next: '/problems' });
    expect(again.to).toBe('/oauth?next=%2Fproblems');
    const session = await http(s).post('/api/auth/refresh').set('Cookie', again.cookie);
    expect((session.body as AuthSession).user.username).toBe('grace');
    // A password guess must fail like any other, not crash on the missing hash.
    expect(codeOf(await http(s).post('/api/auth/login').send({ identifier: 'grace', password: 'whatever1' }))).toBe('INVALID_CREDENTIALS');
  });

  it('never joins an existing account by email', async () => {
    await actor(s, { email: 'victim@example.test' });
    reply['openidconnect.googleapis.com/v1/userinfo'] = google({ sub: 'g-2', email: 'VICTIM@example.test' });
    const r = await round();
    expect(r.to).toBe('/login?error=email_taken&provider=google&next=%2Fproblems');
    expect(r.cookie).toBe('');
  });

  it('uses only addresses the provider has verified', async () => {
    reply['openidconnect.googleapis.com/v1/userinfo'] = google({ sub: 'g-3', email: 'x@example.test', email_verified: false });
    expect((await round()).to).toContain('error=no_email');
    reply = {
      'api.github.com/user': { id: 77, login: 'octo-cat', email: 'public@example.test' },
      'api.github.com/user/emails': [{ email: 'public@example.test', primary: true, verified: false }, { email: 'other@example.test', primary: false, verified: true }],
    };
    expect((await round('github')).to).toContain('error=no_email');
    reply['api.github.com/user/emails'] = [{ email: 'octo@example.test', primary: true, verified: true }];
    const ok = await round('github');
    expect((await http(s).get('/api/auth/oauth/pending').set('Cookie', ok.cookie)).body).toMatchObject({ email: 'octo@example.test', suggested_username: 'octo_cat' });
  });

  it('refuses a round trip from another browser, a replay, a refusal and a failing provider', async () => {
    const mine = await begin();
    const theirs = await begin();
    const to = async (r: ReturnType<typeof callback>) => String((await r).headers.location);
    expect(await to(callback('google', mine.state, ''))).toContain('error=expired');
    expect(await to(callback('google', mine.state, theirs.cookie))).toContain('error=expired');
    expect(await to(callback('github', mine.state, mine.cookie))).toContain('error=expired');
    const used = await begin();
    expect(await to(callback('google', used.state, used.cookie))).toContain('/oauth');
    expect(await to(callback('google', used.state, used.cookie))).toContain('error=expired');
    const denied = await begin();
    expect(await to(callback('google', denied.state, denied.cookie, 'error=access_denied'))).toContain('error=cancelled');
    reply = {};
    expect((await round()).to).toContain('error=failed');
    reply = { token: { error: 'bad_verification_code' } };
    expect((await round('github')).to).toContain('error=failed');
  });

  it('only ever returns to this site', async () => {
    for (const next of ['https://evil.test', '//evil.test', '/\\evil.test', 'javascript:alert(1)']) {
      expect((await http(s).post('/api/auth/oauth/google/start').send({ next })).status).toBe(400);
    }
    expect((await http(s).post('/api/auth/oauth/google/start').set('Origin', 'https://evil.test').send({})).status).toBe(403);
  });

  it('keeps suspended accounts out', async () => {
    const { user } = await actor(s, { is_banned: true });
    await prisma.identity.create({ data: { user_id: user.id, provider: 'google', subject: 'g-banned', label: 'x' } });
    reply['openidconnect.googleapis.com/v1/userinfo'] = google({ sub: 'g-banned' });
    const r = await round();
    expect(r.to).toContain('error=banned');
    expect(r.cookie).toBe('');
  });
});

describe('connected accounts', () => {
  const methods = async (who: Awaited<ReturnType<typeof actor>>) => (await call(s, who, 'get', '/api/auth/methods')).body as SignInMethods;

  it('connects, signs in with, and disconnects a provider', async () => {
    const a = await actor(s);
    reply['openidconnect.googleapis.com/v1/userinfo'] = google({ sub: 'g-link', email: 'link@example.test' });
    expect((await round('google', { link: true }, a.token)).to).toBe('/settings?connected=google');
    expect(await methods(a)).toEqual({ has_password: true, providers: [{ id: 'google', connected_as: 'link@example.test' }, { id: 'github', connected_as: null }] });
    expect((await round()).to).toContain('/oauth?next=');

    const b = await actor(s);
    expect((await round('google', { link: true }, b.token)).to).toBe('/settings?error=in_use&provider=google');
    expect((await http(s).post('/api/auth/oauth/google/start').send({ link: true })).status).toBe(401);

    expect((await call(s, a, 'delete', '/api/auth/oauth/google')).status).toBe(204);
    expect((await methods(a)).providers[0]!.connected_as).toBeNull();
  });

  it('connects nothing to an account that was closed on the way', async () => {
    const a = await actor(s);
    reply['openidconnect.googleapis.com/v1/userinfo'] = google({ sub: 'g-late', email: 'late@example.test' });
    const b = await begin('google', { link: true }, a.token);
    await prisma.user.update({ where: { id: a.user.id }, data: { is_banned: true } });
    expect(String((await callback('google', b.state, b.cookie)).headers.location)).toContain('error=banned');
    expect(await prisma.identity.count({ where: { user_id: a.user.id } })).toBe(0);
  });

  it('will not remove the last way in, until a password is set', async () => {
    const a = await actor(s, { password_hash: null });
    await prisma.identity.create({ data: { user_id: a.user.id, provider: 'google', subject: 'g-only', label: 'only' } });
    expect((await call(s, a, 'delete', '/api/auth/oauth/google')).status).toBe(409);
    expect((await call(s, a, 'post', '/api/auth/password', { new_password: 'a brand new one' })).status).toBe(204);
    expect((await call(s, a, 'delete', '/api/auth/oauth/google')).status).toBe(204);
    // From now on the current password is needed again.
    expect((await call(s, a, 'post', '/api/auth/password', { new_password: 'yet another one' })).status).toBe(403);
  });
});
