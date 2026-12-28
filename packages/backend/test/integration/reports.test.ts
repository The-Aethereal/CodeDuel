import type { AdminOverview, AdminReports, ApiErrorBody, Report } from '@codeduel/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { RunningServer } from '../../src/server';
import { actor, call, http, liveDuel, prisma, problem, reset, start, stopAll, type Actor } from './harness';

let s: RunningServer;
let admin: Actor;
beforeAll(async () => {
  await reset();
  s = await start();
  admin = await actor(s, { role: 'admin' });
  await problem();
});
afterAll(stopAll);

const codeOf = (res: { body: unknown }) => (res.body as Partial<ApiErrorBody>).error?.code;
const send = (who: Actor | null, body: object) => call(s, who, 'post', '/api/reports', body);
const mine = async (who: Actor) => (await call(s, who, 'get', '/api/reports')).body as Report[];
const list = async (state: 'open' | 'answered') => ((await call(s, admin, 'get', `/api/admin/reports?state=${state}`)).body as AdminReports).items;
async function finished() {
  const [a, b] = [await actor(s, { password_hash: null }), await actor(s)];
  const { code, id } = await liveDuel(s, a, b);
  await call(s, b, 'post', `/api/duels/${code}/resign`);
  return { a, b, code, id };
}

describe('reporting a player', () => {
  it('reaches the administrators, is answered, and changes nothing by itself', async () => {
    const { a, b, code, id } = await finished();
    const before = await prisma.duelRoom.findUniqueOrThrow({ where: { id } });
    const sent = await send(b, { duel: code, about: a.user.username, reason: 'outside_help', note: 'Forty lines appeared at once' });
    expect(sent.status).toBe(201);
    expect(sent.body).toMatchObject({ duel: { code, about: a.user.username }, problem: null, reason: 'outside_help', answered: null });

    // Sent again, it corrects the first one.
    await send(b, { duel: code, about: a.user.username, reason: 'outside_help', note: 'Forty lines at 3:20' });
    const open = (await list('open')).filter((r) => r.duel?.code === code);
    expect(open).toMatchObject([{ reporter: b.user.username, note: 'Forty lines at 3:20' }]);
    expect(((await call(s, admin, 'get', '/api/admin/overview')).body as AdminOverview).open_reports).toBe(1);

    const path = `/api/admin/reports/${open[0]!.id}`;
    expect((await call(s, a, 'patch', path, { outcome: 'nothing' })).status).toBe(403);
    expect((await call(s, admin, 'patch', path, { outcome: 'nothing', answer: 'It is a template from an earlier duel.' })).status).toBe(200);
    expect(await mine(b)).toMatchObject([{ answered: { outcome: 'nothing', answer: 'It is a template from an earlier duel.' } }]);
    expect((await list('open')).some((r) => r.duel?.code === code)).toBe(false);
    expect((await list('answered'))[0]!.id).toBe(open[0]!.id);
    expect((await send(b, { duel: code, about: a.user.username, reason: 'idle' })).status).toBe(409); // answered is answered

    expect(await prisma.duelRoom.findUniqueOrThrow({ where: { id } })).toEqual(before);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: a.user.id } })).is_banned).toBe(false);
  });
  it('is seen by its sender and the administrators only', async () => {
    const { a, b, code } = await finished();
    await send(b, { duel: code, about: a.user.username, reason: 'idle' });
    expect(await mine(a)).toEqual([]);
    expect((await call(s, a, 'get', '/api/admin/reports')).status).toBe(403);
    expect((await http(s).get('/api/reports')).status).toBe(401);
    // Somebody who only watched the replay may report as well.
    expect((await send(await actor(s), { duel: code, about: a.user.username, reason: 'outside_help' })).status).toBe(201);
  });
  it('is for another administrator when it is about one', async () => {
    const [a, b] = [await actor(s, { role: 'admin' }), await actor(s)];
    const { code } = await liveDuel(s, a, b);
    await call(s, b, 'post', `/api/duels/${code}/resign`);
    const { id } = (await send(b, { duel: code, about: a.user.username, reason: 'outside_help' })).body as Report;
    const seen = (await call(s, a, 'get', '/api/admin/reports?limit=100')).body as AdminReports;
    expect(seen.items.some((r) => r.id === id)).toBe(false);
    expect(seen.about_you).toBe(1);
    expect((await call(s, a, 'patch', `/api/admin/reports/${id}`, { outcome: 'nothing' })).status).toBe(404);
    expect((await call(s, admin, 'patch', `/api/admin/reports/${id}`, { outcome: 'nothing' })).status).toBe(200);
  });
  it('is refused during a duel, about oneself, about strangers and without an explanation', async () => {
    const [a, b] = [await actor(s), await actor(s)];
    const { code } = await liveDuel(s, a, b);
    expect((await send(a, { duel: code, about: b.user.username, reason: 'idle' })).status).toBe(409);
    await call(s, b, 'post', `/api/duels/${code}/resign`);
    expect((await send(a, { duel: code, about: a.user.username, reason: 'idle' })).status).toBe(409);
    expect((await send(a, { duel: code, about: admin.user.username, reason: 'idle' })).status).toBe(404);
    expect(codeOf(await send(a, { duel: code, about: b.user.username, reason: 'other', note: '  ' }))).toBe('VALIDATION');
    expect(codeOf(await send(a, { duel: code, about: b.user.username, reason: 'unclear' }))).toBe('VALIDATION');
    expect((await send(null, { duel: code, about: b.user.username, reason: 'idle' })).status).toBe(401);
  });
});

it('reports a problem once until it is answered, and never names a hidden one', async () => {
  const me = await actor(s);
  const p = await problem();
  await send(me, { problem: p.slug, reason: 'unclear' });
  await send(me, { problem: p.slug, reason: 'wrong_statement', note: 'Sample 2 prints 5' });
  const [one, ...rest] = await mine(me);
  expect(rest).toEqual([]);
  expect(one).toMatchObject({ problem: { slug: p.slug }, duel: null, reason: 'wrong_statement', note: 'Sample 2 prints 5' });
  await call(s, admin, 'patch', `/api/admin/reports/${one!.id}`, { outcome: 'acted' });
  expect((await send(me, { problem: p.slug, reason: 'unclear' })).status).toBe(201);
  expect(await mine(me)).toHaveLength(2);
  // Sent twice at once it is still one, and an answer is never overwritten by what arrives after it.
  const you = await actor(s);
  await Promise.all(['unclear', 'wrong_verdict', 'wrong_statement'].map((reason) => send(you, { problem: p.slug, reason })));
  expect(await mine(you)).toHaveLength(1);
  const [{ id }] = (await mine(you)) as [Report];
  const answers = await Promise.all(['acted', 'nothing'].map((outcome) => call(s, admin, 'patch', `/api/admin/reports/${id}`, { outcome })));
  expect(answers.map((r) => r.status).sort()).toEqual([200, 409]);

  const hidden = await problem({ is_published: false });
  expect((await send(me, { problem: hidden.slug, reason: 'unclear' })).status).toBe(404);
});

it('goes with the account, in both directions', async () => {
  const { a, b, code } = await finished();
  await send(a, { duel: code, about: b.user.username, reason: 'idle' });
  await send(b, { duel: code, about: a.user.username, reason: 'name' });
  const where = { room: { code } };
  expect(await prisma.report.count({ where })).toBe(2);
  expect((await call(s, a, 'delete', '/api/users/me', { username: a.user.username })).status).toBe(204);
  expect(await prisma.report.count({ where })).toBe(0);
  // The recap is still there, under a name that means nobody. It cannot be used to write about them again.
  const gone = await prisma.user.findUniqueOrThrow({ where: { id: a.user.id } });
  expect((await send(b, { duel: code, about: gone.username, reason: 'other', note: 'I know who that was' })).status).toBe(404);
});
