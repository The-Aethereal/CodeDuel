import type { ApiErrorBody } from '@codeduel/shared';
import { afterAll, beforeAll, expect, it } from 'vitest';
import type { RunningServer } from '../../src/server';
import { actor, call, http, problem, reset, start, stopAll } from './harness';

let s: RunningServer;
beforeAll(async () => {
  await reset();
  s = await start({ RATE_LIMIT_SCALE: 1, METRICS_TOKEN: 'scrape-me' });
});
afterAll(stopAll);

it('limits login attempts per address and account', async () => {
  const attempt = (ip: string, identifier = 'someone') =>
    http(s).post('/api/auth/login').set('X-Forwarded-For', ip).send({ identifier, password: 'guessing' });
  for (let i = 0; i < 10; i++) expect((await attempt('10.0.0.1')).status).toBe(401);
  const blocked = await attempt('10.0.0.1', 'SomeOne');
  expect(blocked.status).toBe(429);
  expect((blocked.body as ApiErrorBody).error.code).toBe('RATE_LIMITED');
  expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
  expect(blocked.headers['ratelimit-remaining']).toBe('0');
  expect((await attempt('10.0.0.1', 'somebody_else')).status).toBe(401);
  expect((await attempt('10.0.0.2')).status).toBe(401);
}, 30_000);

it('limits submissions per user, exactly, under concurrency', async () => {
  const [a, b, p] = [await actor(s), await actor(s), await problem()];
  const send = (who: typeof a) => call(s, who, 'post', '/api/submissions', { problem_id: p.id, language: 'cpp', source_code: 'x' });
  const codes = (await Promise.all(Array.from({ length: 16 }, () => send(a)))).map((r) => (r.body as Partial<ApiErrorBody>).error?.code ?? 'ok');
  const count = (c: string) => codes.filter((x) => x === c).length;
  // 12 pass the rate limiter; of those only 3 may be in flight together.
  expect([count('RATE_LIMITED'), count('TOO_MANY_IN_FLIGHT'), count('ok')]).toEqual([4, 9, 3]);
  expect((await send(b)).status).toBe(202);
});

it('fails open when Redis is unusable', async () => {
  const evaluate = s.ctx.redis.eval.bind(s.ctx.redis);
  s.ctx.redis.eval = (() => Promise.reject(new Error('redis is down'))) as never;
  try {
    expect((await http(s).get('/api/problems')).status).toBe(200);
  } finally {
    s.ctx.redis.eval = evaluate as never;
  }
});

it('serves health, protected metrics and docs', async () => {
  expect((await http(s).get('/health/live')).status).toBe(200);
  expect((await http(s).get('/health/ready')).body).toEqual({ status: 'ok', checks: { database: 'ok', redis: 'ok' } });
  expect((await http(s).get('/metrics')).status).toBe(401);
  const metrics = (await http(s).get('/metrics').set('Authorization', 'Bearer scrape-me')).text;
  expect(metrics).toMatch(/codeduel_http_request_duration_seconds_count\{[^}]*route="\/api\/submissions"[^}]*status="202"/);
  expect(metrics).toMatch(/codeduel_queue_jobs\{[^}]*queue="submission-queue",state="waiting"[^}]*\} 4/);
  expect((await http(s).get('/api/docs/')).text).toContain('swagger');
  const missing = await http(s).get('/api/nope');
  expect([missing.status, (missing.body as ApiErrorBody).error.code]).toEqual([404, 'NOT_FOUND']);
});

it('keeps the queue board behind a cookie only admins can get', async () => {
  const [admin, user] = [await actor(s, { role: 'admin' }), await actor(s)];
  expect((await http(s).get('/admin/queues')).status).toBe(401);
  expect((await http(s).get('/admin/queues').set('Cookie', `cd_queues=${admin.token}`)).status).toBe(401); // an access token is no board token
  expect((await call(s, user, 'post', '/api/admin/queues-session')).status).toBe(403);
  const grant = await call(s, admin, 'post', '/api/admin/queues-session');
  const cookie = (grant.headers['set-cookie'] as unknown as string[])[0]!;
  expect(cookie).toMatch(/Path=\/admin\/queues;.*HttpOnly/);
  expect((await http(s).get('/admin/queues').set('Cookie', cookie.split(';')[0]!)).status).toBe(200);
});
