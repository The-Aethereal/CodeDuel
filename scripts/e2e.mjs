/**
 * Plays the product end to end against a running deployment, the way two people would: two new
 * accounts queue for a ranked match, get paired, one fails and then solves the problem, and the
 * recap adds up. Also judges the reference solutions of a random sample of the published problems.
 *
 *   node --env-file=.env scripts/e2e.mjs http://localhost:4000 [--references=<count>|all]
 *
 * One account may submit 12 times a minute, so the default sample of 24 takes about a minute and
 * `all` takes about 25 for 300 problems.
 *
 * Works only on this computer, so that no real player ever meets these two.
 *
 * Needs SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD to read reference solutions.
 */
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { io } from 'socket.io-client';

const args = process.argv.slice(2);
const base = (args.find((x) => !x.startsWith('--')) ?? 'http://localhost:4000').replace(/\/$/, '');
// It puts two scripted players into the ranked queue. On a real site one of them could be paired with a person.
assert(['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname), `${base} is not on this computer. Its queue is for real people only`);
const wanted = args.find((x) => x.startsWith('--references='))?.split('=')[1] ?? '24';
const sampleSize = wanted === 'all' ? Infinity : Number(wanted);
assert(sampleSize >= 0, `--references must be a number or "all", not "${wanted}"`);
const step = (s) => console.log(`${((performance.now() - t0) / 1000).toFixed(1).padStart(6)}s  ${s}`);
const t0 = performance.now();

async function api(method, path, { token, body, expect = [200, 201, 202, 204] } = {}) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(base + path, {
      method,
      headers: { ...(body && { 'content-type': 'application/json' }), ...(token && { authorization: `Bearer ${token}` }) },
      body: body && JSON.stringify(body),
    });
    if (res.status === 429 && attempt < 5 && !expect.includes(429)) {
      await sleep(1000 * Math.min(65, Number(res.headers.get('retry-after')) || 5));
      continue;
    }
    const text = await res.text();
    assert(expect.includes(res.status), `${method} ${path} -> ${res.status} ${text.slice(0, 300)}`);
    return text ? JSON.parse(text) : null;
  }
}

async function until(what, fn, ms = 60_000) {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`);
    await sleep(300);
  }
}

function connect(token) {
  const socket = io(base, { auth: { token }, transports: ['websocket'] });
  const log = [];
  socket.onAny((event, payload) => log.push({ event, payload }));
  return { socket, log, seen: (e, p = () => true) => log.find((x) => x.event === e && p(x.payload))?.payload };
}

async function player(prefix) {
  const username = `${prefix}_${randomBytes(4).toString('hex')}`;
  const password = randomBytes(12).toString('base64url');
  const s = await api('POST', '/api/auth/signup', { body: { username, email: `${username}@example.com`, password } });
  return { ...s.user, token: s.access_token, ...connect(s.access_token) };
}

const submit = (token, problem_id, language, source_code, duel_code) =>
  api('POST', '/api/submissions', { token, body: { problem_id, language, source_code, duel_code } });
const verdict = (token, id) =>
  until(`verdict of ${id}`, async () => {
    const s = await api('GET', `/api/submissions/${id}`, { token });
    return !['pending', 'queued', 'running'].includes(s.status) && s;
  }, 120_000);

const ready = await api('GET', '/health/ready');
step(`ready ${JSON.stringify(ready)}`);
const admin = (await api('POST', '/api/auth/login', {
  body: { identifier: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD },
})).access_token;

const items = [];
for (let page = 1, total = 1; items.length < total; page++) {
  const list = await api('GET', `/api/problems?limit=100&page=${page}`);
  assert(list.items.length > 0, page === 1 ? 'no published problems; seed first' : `page ${page} of the problems is empty`);
  items.push(...list.items);
  total = list.total;
}
const details = (id) => api('GET', `/api/admin/problems/${id}`, { token: admin });

// ── Reference solutions must pass their own tests ───────────────────────────────────────────────
// Runs next to the duel: the submission rate limit makes this the slow part, and it shows that duel
// submissions overtake practice ones in the queue.
async function checkReferences() {
  const refs = items.map(({ id }) => ({ id, key: Math.random() })).sort((x, y) => x.key - y.key).slice(0, sampleSize);
  const slow = [];
  for (let i = 0; i < refs.length; i += 3) {
    await Promise.all(refs.slice(i, i + 3).map(async ({ id }) => {
      const p = await details(id);
      assert(p.reference_source, `${p.slug} has no reference solution`);
      const { submission_id } = await submit(admin, p.id, p.reference_language, p.reference_source);
      const s = await verdict(admin, submission_id);
      assert.equal(s.status, 'accepted', `${p.slug}: ${s.status} ${s.judge_output ?? ''} (${s.passed_tests}/${s.total_tests})`);
      slow.push([p.slug, s.exec_time_ms]);
    }));
  }
  step(`${refs.length} of ${items.length} reference solutions accepted, slowest ${JSON.stringify(slow.sort((a, b) => b[1] - a[1])[0])}`);
}
const references = checkReferences();
references.catch(() => {}); // reported by the await at the end

// ── A ranked duel through matchmaking ───────────────────────────────────────────────────────────
const [a, b] = await Promise.all([player('ada'), player('bix')]);
const watcher = connect();
// Match events are transient. Queue only after both sockets can receive them.
await until('player and spectator sockets', () => [a, b, watcher].every((p) => p.socket.connected), 20_000);
await Promise.all([a, b].map((p) => api('POST', '/api/matchmaking', { token: p.token, body: { mode: 'ranked' } })));
const beat = setInterval(() => [a, b].forEach((p) => p.socket.emit('match:heartbeat')), 5000);
const { code } = await until('a match', () => a.seen('match:found'));
clearInterval(beat);
assert.equal((await until('the other match event', () => b.seen('match:found'))).code, code);
step(`matched in duel ${code}`);

const [ja, jb, jw] = await Promise.all([a, b, watcher].map((p) => p.socket.timeout(10_000).emitWithAck('duel:join', code)));
for (const ack of [ja, jb, jw]) assert(ack.ok, ack.error);
assert.equal(jb.data.role, 'player');
assert.equal(jw.data.role, 'spectator');
assert.equal(ja.data.role, 'player');
if (ja.data.view.phase === 'countdown') assert.equal(ja.data.view.problem, null, 'problem leaked during the countdown');
const live = await until('the duel to go live', async () => {
  const v = await api('GET', `/api/duels/${code}`, { token: a.token });
  return v.phase === 'live' && v;
});
const problem = await details(live.problem.id);
step(`live on ${problem.slug}, rated ${live.rated}`);

a.socket.emit('duel:snapshot', { code, language: 'python', source: 'print("thinking")\n' });
b.socket.emit('duel:snapshot', { code, language: 'cpp', source: problem.reference_source.slice(0, 200) });
const other = items.find((p) => p.id !== problem.id);
await api('POST', '/api/submissions', {
  token: a.token, body: { problem_id: other.id, language: 'python', source_code: 'print(1)', duel_code: code }, expect: [400, 403, 409],
});
const wrong = await submit(a.token, problem.id, 'python', 'print("no idea")\n', code);
assert.equal((await verdict(a.token, wrong.submission_id)).status, 'wrong_answer');
const right = await submit(b.token, problem.id, problem.reference_language, problem.reference_source, code);
assert.equal((await verdict(b.token, right.submission_id)).status, 'accepted');
const done = await until('the result', () => a.seen('duel:state', (v) => v.phase === 'finished'));
assert.equal(done.winner_id, b.id);
assert(done.players.find((p) => p.id === b.id).rating_change > 0);
assert(done.players.find((p) => p.id === a.id).rating_change < 0);
assert(watcher.seen('duel:progress'), 'spectator saw no progress');
assert(!JSON.stringify(watcher.log).includes('no idea'), 'spectator saw code');
step('finished, ratings moved, spectator saw progress but no code');

const recap = await api('GET', `/api/duels/${code}/recap`);
assert(recap.players.every((p) => p.source_code === null), 'recap leaked code to a signed-out visitor');
assert.equal(recap.end_reason, 'SOLVED');
assert((await api('GET', `/api/duels/${code}/replay`, { token: a.token })).tracks.some((t) => t.frames.length > 0), 'empty replay');
const profile = await api('GET', `/api/users/${b.username}`);
assert.equal(profile.duels.wins, 1);
assert(profile.achievements.some((x) => x.id === 'first_win'));
const board = await api('GET', '/api/leaderboard?season=current', { token: b.token });
assert(board.me, 'winner is missing from the leaderboard');
step('recap, replay, profile and leaderboard agree');

for (const s of [a.socket, b.socket, watcher.socket]) s.disconnect();
await references;
step('ok');
process.exit(0);
