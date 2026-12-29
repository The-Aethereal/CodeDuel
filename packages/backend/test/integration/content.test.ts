import type {
  AdminOverview, AdminProblem, AdminTestCase, ApiErrorBody, DailyChallenge, IntegrityReport, Leaderboard, Page, ProblemDetail, ProblemListItem, Profile,
  RunResult, SubmissionDetail,
} from '@codeduel/shared';
import { redisKeys } from '@codeduel/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { RunningServer } from '../../src/server';
import { actor, call, HIDDEN, http, judge, liveDuel, prisma, problem, reset, start, stopAll, submit, until, type Actor } from './harness';

let s: RunningServer;
let admin: Actor;
beforeAll(async () => {
  await reset();
  s = await start();
  admin = await actor(s, { role: 'admin' });
});
afterAll(stopAll);
const codeOf = (res: { body: unknown }) => (res.body as Partial<ApiErrorBody>).error?.code;

describe('hidden test data', () => {
  it('never reaches anyone but admins, through any endpoint', async () => {
    const [a, b] = [await actor(s), await actor(s)];
    const p = await problem();
    const room = await liveDuel(s, a, b);
    await prisma.duelRoom.update({ where: { id: room.id }, data: { problem_id: p.id } });
    const duelSub = await submit(s, a, p.id, room.code);
    await judge(s, duelSub, 'wrong_answer');
    const mine = `/api/submissions/${duelSub}`;
    await call(s, b, 'post', `/api/duels/${room.code}/resign`);
    const paths = [
      '/api/problems', '/api/problems/daily', `/api/problems/${p.slug}`, `/api/problems/${p.slug}/editorial`, '/api/submissions', mine,
      `/api/duels/${room.code}`, `/api/duels/${room.code}/recap`, `/api/duels/${room.code}/replay`, `/api/users/${a.user.username}`,
      '/api/leaderboard', '/api/duels/live', `/api/admin/problems/${p.id}`, `/api/admin/problems/${p.id}/testcases`,
    ];
    for (const path of paths) {
      for (const who of [a, null]) expect((await call(s, who, 'get', path)).text, path).not.toContain(HIDDEN);
    }
    const detail = (await call(s, a, 'get', mine)).body as SubmissionDetail;
    expect(detail.results).toHaveLength(2);
    expect(detail.results[0]).toMatchObject({ is_sample: true, input: '1 2', expected: '3' });
    expect(Object.keys(detail.results[1]!).sort()).toEqual(['exec_time_ms', 'index', 'is_sample', 'memory_used_mb', 'status']);
    expect((await call(s, b, 'get', mine)).status).toBe(404);
    expect(((await call(s, admin, 'get', mine)).body as SubmissionDetail).results[1]!.input).toContain(HIDDEN);
  });
});

describe('input that cannot be stored', () => {
  it('is the sender\'s error, not ours', async () => {
    const u = await actor(s);
    const p = await problem();
    for (const ch of ['\u0000', '\ud800']) {
      const text = `x${ch}`;
      const all = await Promise.all([
        call(s, u, 'post', '/api/submissions', { problem_id: p.id, language: 'cpp', source_code: text }),
        call(s, u, 'patch', '/api/users/me', { bio: text }),
        call(s, u, 'post', '/api/runs', { mode: 'custom', language: 'cpp', source: 'x', inputs: [text] }),
        http(s).post('/api/auth/login').send({ identifier: text, password: 'whatever1' }),
      ]);
      expect(all.map((r) => [r.status, codeOf(r)])).toEqual(all.map(() => [400, 'VALIDATION']));
    }
    for (const path of ['/api/problems?search=%00', '/api/problems?tags=%00', '/api/users/%00']) expect((await http(s).get(path)).status, path).toBe(400);
    const fine = 'नमस्ते 你好 🤺';
    expect((await call(s, u, 'patch', '/api/users/me', { bio: fine })).body).toEqual({ bio: fine });
  });
});

describe('problem browsing', () => {
  it('filters, sorts and reports solve state', async () => {
    const u = await actor(s);
    const [dp, graph] = await Promise.all(['dp', 'graph'].map((name) => call(s, admin, 'post', '/api/tags', { name })));
    const tag = (r: typeof dp) => ({ connect: { id: (r!.body as { id: string }).id } });
    const one = await problem({ slug: 'needle-one', title: 'Needle 100%', tags: { connect: [tag(dp).connect, tag(graph).connect] } } as never);
    const two = await problem({ slug: 'needle-two', title: 'needle_two', difficulty: 'hard', tags: tag(dp) } as never);
    await problem({ slug: 'needle-draft', title: 'Needle draft', is_published: false });
    await judge(s, await submit(s, u, one.id), 'accepted');
    await judge(s, await submit(s, u, two.id), 'wrong_answer');
    const list = async (qs: string, who: Actor | null = u) => ((await call(s, who, 'get', `/api/problems?search=needle&${qs}`)).body as Page<ProblemListItem>).items.map((p) => p.slug);
    expect((await list('sort=title')).sort()).toEqual(['needle-one', 'needle-two']);
    expect(await list('sort=difficulty')).toEqual(['needle-one', 'needle-two']);
    expect(await list('sort=acceptance')).toEqual(['needle-one', 'needle-two']);
    expect(await list('tags=dp,graph')).toEqual(['needle-one']);
    expect(await list('tags=dp&difficulty=hard')).toEqual(['needle-two']);
    expect(await list('status=solved')).toEqual(['needle-one']);
    expect(await list('status=attempted')).toEqual(['needle-two']);
    expect(await list('status=solved', null)).toEqual([]);
    expect(((await http(s).get('/api/problems?search=100%25')).body as Page<ProblemListItem>).items.map((p) => p.slug)).toEqual(['needle-one']);
    expect((await call(s, null, 'get', '/api/problems/needle-draft')).status).toBe(404);
    expect(((await call(s, admin, 'get', '/api/problems/needle-draft')).body as ProblemDetail).slug).toBe('needle-draft');
    expect((await call(s, u, 'get', '/api/problems?limit=5000')).status).toBe(400);
  });
  it('picks the same daily problem all day', async () => {
    const pick = async () => (await call(s, null, 'get', '/api/problems/daily')).body as DailyChallenge;
    const first = await pick();
    await problem();
    expect((await pick()).problem.id).toBe(first.problem.id);
  });
});

describe('authoring', () => {
  const draft = { title: 'New one', slug: 'new-one', description: 'x', difficulty: 'easy' };
  it('enforces publishing rules and keeps tests in order', async () => {
    const bad = await call(s, admin, 'post', '/api/admin/problems', { ...draft, is_published: true });
    expect((bad.body as ApiErrorBody).error.details?.[0]?.path).toBe('is_published');
    expect((await call(s, admin, 'post', '/api/admin/problems', { ...draft, checker_type: 'custom' })).status).toBe(400);
    const created = await call(s, admin, 'post', '/api/admin/problems', { ...draft, submissions_count: 999 });
    expect(created.status).toBe(201);
    const p = created.body as AdminProblem;
    expect(p).toMatchObject({ is_published: false, submissions: 0, test_case_count: 0 });
    expect(codeOf(await call(s, admin, 'post', '/api/admin/problems', draft))).toBe('CONFLICT');

    const base = `/api/admin/problems/${p.id}`;
    expect((await call(s, admin, 'patch', base, { is_published: true })).status).toBe(400);
    const t = (await call(s, admin, 'post', `${base}/testcases`, { input_data: '1', expected_output: '1', is_sample: true })).body as AdminTestCase;
    const bulk = { mode: 'append', cases: [{ input_data: '2', expected_output: '2' }, { input_data: '3', expected_output: '3' }] };
    expect((await call(s, admin, 'post', `${base}/testcases/bulk`, bulk)).body).toEqual({ created: 2, total: 3 });
    const tests = async () => (await call(s, admin, 'get', `${base}/testcases`)).body as AdminTestCase[];
    const ids = (await tests()).map((x) => x.id);
    expect((await call(s, admin, 'post', `${base}/testcases/reorder`, { ids: ids.slice(1) })).status).toBe(400);
    expect((await call(s, admin, 'post', `${base}/testcases/reorder`, { ids: [...ids].reverse() })).status).toBe(204);
    expect((await tests()).map((x) => x.input_data)).toEqual(['3', '2', '1']);
    // Editing one field must not reset the others.
    expect((await call(s, admin, 'patch', `/api/admin/testcases/${t.id}`, { explanation: 'why' })).body).toMatchObject({ is_sample: true, explanation: 'why' });

    expect((await call(s, admin, 'patch', base, { is_published: true })).body).toMatchObject({ is_published: true });
    await call(s, admin, 'post', `${base}/testcases/bulk`, { mode: 'replace', cases: [{ input_data: '9', expected_output: '9' }] });
    const [last] = await tests();
    expect((await call(s, admin, 'delete', `/api/admin/testcases/${last!.id}`)).status).toBe(409);
    expect((await call(s, admin, 'delete', base)).status).toBe(204);
    expect((await call(s, admin, 'get', base)).status).toBe(404);
  });

  it('keeps a problem in place while a duel is on it', async () => {
    const [a, b] = [await actor(s), await actor(s)];
    const p = await problem();
    const room = await liveDuel(s, a, b);
    await prisma.duelRoom.update({ where: { id: room.id }, data: { problem_id: p.id } });
    const hide = () => call(s, admin, 'patch', `/api/admin/problems/${p.id}`, { is_published: false });
    expect((await hide()).status).toBe(409);
    expect((await call(s, admin, 'patch', `/api/admin/problems/${p.id}`, { title: 'A clearer title' })).status).toBe(200);
    expect((await call(s, a, 'get', `/api/problems/${p.slug}`)).status).toBe(200);
    await call(s, a, 'post', `/api/duels/${room.code}/resign`);
    expect((await hide()).status).toBe(200);
  });

  it('rejudges practice submissions without double counting or touching duels', async () => {
    const [a, b] = [await actor(s), await actor(s)];
    const p = await problem();
    const room = await liveDuel(s, a, b);
    await prisma.duelRoom.update({ where: { id: room.id }, data: { problem_id: p.id } });
    const duelSub = await submit(s, a, p.id, room.code);
    await judge(s, duelSub, 'accepted');
    const c = await actor(s);
    const good = await submit(s, c, p.id);
    await judge(s, good, 'accepted');
    await judge(s, await submit(s, c, p.id), 'wrong_answer');
    const counters = async () => {
      const x = await prisma.problem.findUniqueOrThrow({ where: { id: p.id } });
      return [x.submissions_count, x.accepted_count];
    };
    const solved = async () => (await prisma.user.findUniqueOrThrow({ where: { id: c.user.id } })).problems_solved_count;
    // Three attempts from a moment ago, about to be judged again.
    const patient = await actor(s);
    const q = await problem();
    for (let i = 0; i < 3; i++) await judge(s, await submit(s, patient, q.id), 'wrong_answer');
    expect((await call(s, admin, 'post', `/api/admin/problems/${q.id}/rejudge`)).body).toEqual({ requeued: 3 });
    await submit(s, patient, q.id); // does not have to wait for them
    expect(await counters()).toEqual([3, 2]);

    const res = await call(s, admin, 'post', `/api/admin/problems/${p.id}/rejudge`);
    expect([res.status, res.body]).toEqual([202, { requeued: 2 }]);
    expect(await counters()).toEqual([1, 1]);
    expect(await solved()).toBe(1); // kept until the new verdict is in
    expect(await s.ctx.queues['submission-queue'].getJob(good)).toBeTruthy();
    for (const sub of await prisma.submission.findMany({ where: { problem_id: p.id, status: 'queued' } })) await judge(s, sub.id, 'wrong_answer');
    expect(await counters()).toEqual([3, 1]);
    expect(await solved()).toBe(0);
    expect(await prisma.submission.findUnique({ where: { id: duelSub } })).toMatchObject({ status: 'accepted' });
    expect(await prisma.duelRoom.findUnique({ where: { id: room.id } })).toMatchObject({ status: 'FINISHED', winner_id: a.user.id });
  });
});

describe('answers from memory', () => {
  const read = async <T>(path: string, who: Actor | null = null) => (await call(s, who, 'get', path)).body as T;
  it('are never someone else’s', async () => {
    const [a, b, p] = [await actor(s, { rating: 800, last_rated_at: new Date() }), await actor(s, { rating: 700, last_rated_at: new Date() }), await problem()];
    const season = await prisma.season.findFirstOrThrow({ where: { is_active: true } });
    for (const u of [a, b]) await prisma.seasonStanding.create({ data: { season_id: season.id, user_id: u.user.id, rating: u.user.rating, peak_rating: u.user.rating } });
    s.ctx.cache.drop('board:'); // written behind the API's back
    await judge(s, await submit(s, a, p.id), 'accepted');
    for (const which of ['all', 'current']) {
      const path = `/api/leaderboard?season=${which}`;
      const [mine, theirs, nobody] = [await read<Leaderboard>(path, a), await read<Leaderboard>(path, b), await read<Leaderboard>(path)];
      expect([mine.me?.username, theirs.me?.username, nobody.me]).toEqual([a.user.username, b.user.username, null]);
      expect(mine.items).toEqual(nobody.items);
      for (const board of [mine, theirs]) expect(board.items).toContainEqual(board.me); // counted alone or ranked with everyone, the same line
    }
    for (const path of ['/api/problems?limit=100', `/api/problems/${p.slug}`]) {
      const status = async (who: Actor | null) => {
        const body = await read<Page<ProblemListItem> | ProblemDetail>(path, who);
        return ('items' in body ? body.items.find((x) => x.id === p.id) : body)?.user_status;
      };
      expect([await status(a), await status(b), await status(null)], path).toEqual(['solved', 'unsolved', undefined]);
    }
  });
  it('keep two accounts apart whose names differ only in case, as some from version 1 do', async () => {
    const [upper, lower] = [await actor(s, { username: 'Twin_Case' }), await actor(s, { username: 'twin_case' })];
    for (let i = 0; i < 2; i++) for (const u of [upper, lower]) expect((await read<Profile>(`/api/users/${u.user.username}`)).user.id).toBe(u.user.id);
  });
  it('do not keep that something was missing', async () => {
    expect((await call(s, null, 'get', '/api/problems/soon-here')).status).toBe(404);
    await problem({ slug: 'soon-here' });
    expect((await call(s, null, 'get', '/api/problems/soon-here')).status).toBe(200);
  });
  it('are up to date for whoever changed something', async () => {
    const [u, p] = [await actor(s), await problem()];
    const profile = `/api/users/${u.user.username}`;
    expect((await read<Profile>(profile)).user.bio).toBeNull();
    await call(s, u, 'patch', '/api/users/me', { bio: 'new here' });
    expect((await read<Profile>(profile, u)).user.bio).toBe('new here');
    expect((await read<Profile>(profile)).user.bio).toBe('new here'); // and with that for everyone
    expect((await read<ProblemDetail>(`/api/problems/${p.slug}`)).title).toBe(p.title);
    await call(s, admin, 'patch', `/api/admin/problems/${p.id}`, { title: 'Said more clearly' });
    expect((await read<ProblemDetail>(`/api/problems/${p.slug}`)).title).toBe('Said more clearly');
    await call(s, admin, 'patch', `/api/admin/problems/${p.id}`, { is_published: false });
    expect((await call(s, null, 'get', `/api/problems/${p.slug}`)).status).toBe(404);
  });
});

describe('runs', () => {
  it('put someone in a duel first, and tell the others their place', async () => {
    const queue = s.ctx.queues['run-queue'];
    await queue.drain();
    const [a, b, x, y] = [await actor(s), await actor(s), await actor(s), await actor(s)];
    const code = { language: 'python', source: 'x' };
    const run = async (who: Actor, body: object) => ((await call(s, who, 'post', '/api/runs', { ...code, ...body })).body as { run_id: string }).run_id;
    const ahead = async (who: Actor, id: string) => ((await call(s, who, 'get', `/api/runs/${id}`)).body as RunResult).ahead;
    const stress = await run(x, { mode: 'stress', brute: code, generator: code });
    const custom = await run(y, { mode: 'custom', inputs: ['1'] });
    expect([await ahead(x, stress), await ahead(y, custom)]).toEqual([1, 0]);
    await liveDuel(s, a, b);
    const [first, second] = [await run(a, { mode: 'custom', inputs: ['1'] }), await run(b, { mode: 'custom', inputs: ['1'] })];
    const theirStress = await run(a, { mode: 'stress', brute: code, generator: code });
    expect([await ahead(a, first), await ahead(b, second), await ahead(a, theirStress), await ahead(y, custom), await ahead(x, stress)]).toEqual([0, 1, 2, 3, 4]);

    const p = await problem();
    const [one, two] = [await submit(s, x, p.id), await submit(s, y, p.id)];
    const place = async (who: Actor, id: string) => ((await call(s, who, 'get', `/api/submissions/${id}`)).body as SubmissionDetail).ahead;
    expect((await place(y, two))! - (await place(x, one))!).toBe(1);
    await judge(s, one, 'accepted');
    expect(await place(x, one)).toBeNull();
  });
  it('leave room for everyone else', async () => {
    const [u, other] = [await actor(s), await actor(s)];
    const code = { language: 'python', source: 'x' };
    const run = (who: Actor) => call(s, who, 'post', '/api/runs', { mode: 'stress', ...code, brute: code, generator: code });
    const burst = await Promise.all(Array.from({ length: 12 }, () => run(u)));
    const taken = burst.filter((r) => r.status === 202).map((r) => (r.body as { run_id: string }).run_id);
    expect(taken.length).toBeLessThanOrEqual(3); // together they may all see each other and back off, never slip past
    for (let i = taken.length; i < 3; i++) taken.push(((await run(u)).body as { run_id: string }).run_id);
    expect(codeOf(await run(u))).toBe('TOO_MANY_IN_FLIGHT');
    expect((await run(other)).status).toBe(202);
    await s.ctx.redis.set(redisKeys.run(taken[0]!), JSON.stringify({ id: taken[0], status: 'done' } as RunResult), 'EX', 60);
    expect((await run(u)).status).toBe(202);
  });
  it('are stored before queueing and visible to their owner only', async () => {
    const [u, other] = [await actor(s), await actor(s)];
    const p = await problem();
    const res = await call(s, u, 'post', '/api/runs', { mode: 'samples', problem_id: p.id, language: 'python', source: 'print(3)' });
    expect(res.status).toBe(202);
    const { run_id } = res.body as { run_id: string };
    expect((await call(s, u, 'get', `/api/runs/${run_id}`)).body).toMatchObject({ id: run_id, mode: 'samples', status: 'queued', cases: [] });
    expect((await call(s, other, 'get', `/api/runs/${run_id}`)).status).toBe(404);
    const job = await s.ctx.queues['run-queue'].getJob(run_id);
    // The job holds the code. The page about stored data promises 15 minutes at most.
    expect(job!.opts).toMatchObject({ removeOnComplete: true, removeOnFail: { age: 900 } });
    expect(job!.data).toMatchObject({ runId: run_id, userId: u.user.id, payload: { mode: 'samples', source: 'print(3)' } });
    await s.ctx.redis.set(redisKeys.run(run_id), JSON.stringify({ id: run_id, status: 'done' } as RunResult), 'EX', 60);
    expect((await call(s, u, 'get', `/api/runs/${run_id}`)).body).toMatchObject({ status: 'done' });
    expect((await call(s, u, 'post', '/api/runs', { mode: 'custom', language: 'cpp', source: ' ', inputs: ['1'] })).status).toBe(400);
  });
  it('a submission that cannot be queued fails cleanly', async () => {
    const u = await actor(s);
    const p = await problem();
    const queue = s.ctx.queues['submission-queue'];
    const add = queue.add.bind(queue);
    queue.add = (() => Promise.reject(new Error('redis is down'))) as never;
    const res = await call(s, u, 'post', '/api/submissions', { problem_id: p.id, language: 'cpp', source_code: 'x' });
    queue.add = add;
    expect([res.status, codeOf(res)]).toEqual([503, 'UNAVAILABLE']);
    expect(await prisma.submission.findFirst({ where: { user_id: u.user.id } })).toMatchObject({ status: 'system_error' });
    expect(await prisma.problem.findUnique({ where: { id: p.id } })).toMatchObject({ submissions_count: 0 });
  });
});

describe('standings, profiles and admin', () => {
  it('reflect a rated duel', async () => {
    const [a, b, idle] = [await actor(s), await actor(s), await actor(s)];
    const p = await problem({ difficulty: 'medium' });
    const room = await liveDuel(s, a, b, { rated: true, difficulty: 'medium' });
    expect(room.problem_id).toBe(p.id);
    await prisma.integritySignal.createMany({
      data: [
        { room_id: room.id, user_id: a.user.id, kind: 'paste', amount: 12 },
        { room_id: room.id, user_id: a.user.id, kind: 'paste', amount: 4 },
        { room_id: room.id, user_id: a.user.id, kind: 'multi_tab', amount: 0 },
      ],
    });
    await judge(s, await submit(s, a, p.id, room.code), 'accepted');

    for (const season of ['current', 'all', '1']) {
      const board = (await call(s, b, 'get', `/api/leaderboard?season=${season}`)).body as Leaderboard;
      const names = board.items.map((e) => e.username);
      expect(names.indexOf(a.user.username)).toBeGreaterThanOrEqual(0);
      expect(names.indexOf(a.user.username)).toBeLessThan(names.indexOf(b.user.username));
      expect(names).not.toContain(idle.user.username);
      expect(board.me).toMatchObject({ username: b.user.username, losses: 1, provisional: true });
      expect(board.total).toBe(board.items.length);
    }
    expect((await call(s, null, 'get', '/api/leaderboard?season=99')).status).toBe(404);
    // `me` is there even when it is on another page.
    const far = (await call(s, b, 'get', '/api/leaderboard?limit=1&page=1')).body as Leaderboard;
    expect([far.items.length, far.me?.username]).toEqual([1, b.user.username]);

    const profile = (await call(s, null, 'get', `/api/users/${a.user.username.toUpperCase()}`)).body as Profile;
    expect(profile).toMatchObject({ rank: 1, duels: { wins: 1, losses: 0, draws: 0 }, provisional: true });
    expect(profile.stats).toMatchObject({ submissions: 1, accepted: 1, accuracy: 1, solved: { easy: 0, medium: 1, hard: 0 }, streak: 1, best_streak: 1 });
    expect(profile.activity).toEqual({ [new Date().toISOString().slice(0, 10)]: 1 });
    expect(profile.recent_duels).toMatchObject([{ code: room.code, opponent: b.user.username, result: 'win', rated: true }]);
    expect(profile.rating_history).toHaveLength(1);
    expect(JSON.stringify(profile)).not.toContain('@example.test');

    const report = await until(async () =>
      ((await call(s, admin, 'get', '/api/admin/integrity')).body as Page<IntegrityReport>).items.find((r) => r.duel_code === room.code));
    expect(report).toMatchObject({ user: { username: a.user.username, won: true }, largest_paste_ratio: 1, attention: 65 });
    expect(report.signals).toContainEqual({ kind: 'paste', count: 2, total: 16 });
  });
  it('overview, users and queue controls work', async () => {
    await s.ctx.redis.set(redisKeys.worker('w1'), JSON.stringify({ id: 'w1', hostname: 'h', active: 0, concurrency: 2, started_at: '', last_seen: '' }), 'EX', 30);
    const o = (await call(s, admin, 'get', '/api/admin/overview')).body as AdminOverview;
    expect(o.hourly).toHaveLength(24);
    expect(o.hourly.reduce((n, h) => n + h.submissions, 0)).toBe(o.submissions_24h);
    expect(o.queues.map((q) => q.name)).toEqual(['submission-queue', 'run-queue', 'duel-clock']);
    expect(o.workers).toMatchObject([{ id: 'w1' }]);
    const queue = (action: string) => call(s, admin, 'post', `/api/admin/queues/run-queue/${action}`);
    expect((await queue('pause')).body).toMatchObject({ paused: true });
    expect((await queue('resume')).body).toMatchObject({ paused: false });
    expect((await queue('obliterate')).status).toBe(400);
    const u = await actor(s);
    const found = (await call(s, admin, 'get', `/api/admin/users?search=${u.user.username.slice(0, 6).toUpperCase()}`)).body as Page<{ username: string }>;
    expect(found.items.map((x) => x.username)).toContain(u.user.username);
  });
});
