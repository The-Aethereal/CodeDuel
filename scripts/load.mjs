/**
 * Plays a launch against a running, seeded deployment and reports what players would feel: response
 * times per route, how long verdicts take, how late live events arrive, and every failure.
 *
 *   node scripts/load.mjs http://127.0.0.1:4000 [--seconds=60] [--online=200] [--duels=50] [--burst=40]
 *
 *   node scripts/load.mjs http://127.0.0.1:4000 --routes=4     each public route alone, 20 connections, 4 s
 *   node scripts/load.mjs http://127.0.0.1:4000 --single=10    ten new C++ programs, one after the other
 *
 * The mix: people sign up at a rate of 1,000 an hour from four addresses; 200 are online, each asking for
 * what the web app asks for at its own intervals; 100 of them sit in 50 live duels and send their editor
 * every 4 seconds; and a third of the way in, everyone in a burst submits a different C++ program at once.
 *
 * Accounts are created through the API first, so start the API with TRUST_PROXY=1 and a high
 * RATE_LIMIT_SCALE, and point it at a database that may fill up with test players. Compare runs only on
 * the same machine with the same settings.
 *
 * It leaves hundreds of invented players, duels and submissions behind, so it refuses any address but this
 * computer's own unless --fill-this-site is given.
 */
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { io } from 'socket.io-client';

const args = process.argv.slice(2);
const base = (args.find((x) => !x.startsWith('--')) ?? 'http://127.0.0.1:4000').replace(/\/$/, '');
assert(args.includes('--fill-this-site') || ['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname), `${base} is not on this computer. This would fill it with test players`);
const option = (name, fallback) => Number(args.find((x) => x.startsWith(`--${name}=`))?.split('=')[1] ?? fallback);
const [seconds, online, duels, burst, signupsPerHour] = [option('seconds', 60), option('online', 200), option('duels', 50), option('burst', 40), option('signups', 1000)];
assert(duels * 2 <= online && burst <= online, 'more duellists or submitters than people online');
const run = randomBytes(3).toString('hex');
const addresses = ['10.9.0.1', '10.9.0.2', '10.9.0.3', '10.9.0.4'];

const times = new Map();
const failures = new Map();
const note = (map, key, value) => map.set(key, [...(map.get(key) ?? []), value]);
async function api(route, path, { method = 'GET', token, body, ip = addresses[0], quiet = false } = {}) {
  const at = performance.now();
  let status = 0;
  try {
    const res = await fetch(base + path, {
      method, signal: AbortSignal.timeout(30_000),
      headers: { 'x-forwarded-for': ip, ...(body && { 'content-type': 'application/json' }), ...(token && { authorization: `Bearer ${token}` }) },
      body: body && JSON.stringify(body),
    });
    status = res.status;
    const text = await res.text();
    if (!quiet) note(times, route, performance.now() - at);
    if (res.ok) return text ? JSON.parse(text) : null;
    note(failures, `${route} ${status}`, text.slice(0, 160));
  } catch (err) {
    note(failures, `${route} ${status || 'no answer'}`, String(err).slice(0, 160));
  }
  return undefined;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** At most `width` at a time. */
async function each(items, width, fn) {
  const queue = [...items.entries()];
  await Promise.all(Array.from({ length: width }, async () => { for (let next; (next = queue.shift()); ) await fn(next[1], next[0]); }));
}
/** Never the same twice, so the judge has to compile it. */
const program = (i) => `#include <bits/stdc++.h>\nint main(){ long long a=${i}, s=0; std::map<long long,int> m; for(long long x; std::cin>>x;) m[x+a]++, s+=x; std::cout<<s+${Date.now()}<<"\\n"; }`;
async function signup(i, quiet) {
  const username = `load_${run}_${i}`;
  const s = await api('POST /auth/signup', '/api/auth/signup', { method: 'POST', ip: addresses[i % 4], quiet, body: { username, email: `${username}@example.com`, password: 'correct horse battery' } });
  return s && { ...s.user, token: s.access_token, ip: addresses[i % 4] };
}

// ── Each public route alone ─────────────────────────────────────────────────────────────────────
if (option('routes', 0)) {
  const slugs = (await api('', '/api/problems?limit=100', { quiet: true })).items.map((p) => p.slug);
  const names = (await api('', '/api/leaderboard?season=all&limit=100', { quiet: true })).items.map((p) => p.username);
  const some = (list) => list[Math.floor(Math.random() * list.length)];
  console.log('| Route | Requests/s | p50 ms | p95 ms |\n|---|---|---|---|');
  // One popular address, then the same route with a different one each time, which a cache helps far less.
  const routes = {
    '/users/:username, one': () => `/users/${names[0]}`, '/users/:username, any of 100': () => `/users/${some(names)}`,
    '/problems/:slug, one': () => `/problems/${slugs[0]}`, '/problems/:slug, any of 100': () => `/problems/${some(slugs)}`,
    ...Object.fromEntries(['/problems?limit=50', '/problems/daily', '/leaderboard?season=current', '/leaderboard?season=all', '/duels/live'].map((p) => [p, () => p])),
  };
  for (const [name, path] of Object.entries(routes)) {
    const [list, until] = [[], performance.now() + option('routes', 0) * 1000];
    await Promise.all(Array.from({ length: 20 }, async () => {
      while (performance.now() < until) {
        const at = performance.now();
        const res = await fetch(`${base}/api${path()}`);
        await res.arrayBuffer();
        assert.equal(res.status, 200, name);
        list.push(performance.now() - at);
      }
    }));
    list.sort((a, b) => a - b);
    console.log(`| ${name} | ${Math.round(list.length / option('routes', 0))} | ${list[Math.floor(list.length * 0.5)].toFixed(0)} | ${list[Math.floor(list.length * 0.95)].toFixed(0)} |`);
  }
  process.exit(0);
}

// ── One submission at a time, on a judge with nothing else to do ────────────────────────────────
if (option('single', 0)) {
  const [{ id }] = (await api('', '/api/problems?difficulty=easy&limit=1&sort=title', { quiet: true })).items;
  const { token } = await signup(0, true);
  const list = [];
  for (let i = 0; i < option('single', 0); i++) {
    await sleep(2_000);
    const at = performance.now();
    const { submission_id } = await api('', '/api/submissions', { method: 'POST', token, quiet: true, body: { problem_id: id, language: 'cpp', source_code: program(i) } });
    let s;
    do { await sleep(15); s = await api('', `/api/submissions/${submission_id}`, { token, quiet: true }); } while (['pending', 'queued', 'running'].includes(s.status));
    list.push(performance.now() - at);
  }
  list.sort((a, b) => a - b);
  console.log(`One new C++ program, idle judge, ${list.length} times: median ${(list[Math.floor(list.length / 2)] / 1000).toFixed(2)} s, ${(list[0] / 1000).toFixed(2)} to ${(list.at(-1) / 1000).toFixed(2)} s`);
  process.exit(0);
}

// ── Before the clock starts ─────────────────────────────────────────────────────────────────────
console.log(`Preparing ${online} players and ${duels} duels on ${base}`);
const problems = (await api('', '/api/problems?limit=100', { quiet: true })).items;
/** Players with a history, from the loaded data. The new ones have none, which would make profiles look cheap. */
const known = (await api('', '/api/leaderboard?season=all&limit=100', { quiet: true })).items.map((p) => p.username);
const players = [];
await each(Array.from({ length: online }), 12, async (_, i) => { const p = await signup(i, true); if (p) players.push(p); });
assert.equal(players.length, online, `only ${players.length} accounts could be created: ${JSON.stringify([...failures])}`);
const late = [];
await each(players, 25, (p) => new Promise((ok, fail) => {
  p.socket = io(base, { auth: { token: p.token }, transports: ['websocket'], extraHeaders: { 'x-forwarded-for': p.ip } });
  p.socket.once('connect', ok).once('connect_error', fail);
  p.verdicts = new Map();
  p.socket.on('submission:update', (e) => { if (!['pending', 'queued', 'running'].includes(e.status)) p.verdicts.get(e.submission_id)?.(e.status); p.early = { ...p.early, [e.submission_id]: e.status }; });
}));
const rooms = [];
await each(Array.from({ length: duels }), 8, async (_, i) => {
  const [a, b] = [players[i * 2], players[i * 2 + 1]];
  const { code } = await api('', '/api/duels', { method: 'POST', token: a.token, quiet: true, body: { difficulty: 'easy', duration_mins: 30 } });
  await api('', '/api/duels/join', { method: 'POST', token: b.token, quiet: true, body: { code } });
  await api('', `/api/duels/${code}/start`, { method: 'POST', token: a.token, quiet: true });
  for (const p of [a, b]) { p.code = code; await p.socket.timeout(10_000).emitWithAck('duel:join', code); }
  rooms.push(code);
});
assert.equal(failures.size, 0, `the preparation failed: ${JSON.stringify([...failures].map(([k, v]) => [k, v.length, v[0]]))}`);
await sleep(6_000); // the last countdown

// ── The launch ──────────────────────────────────────────────────────────────────────────────────
console.log(`Running for ${seconds} s`);
const end = Date.now() + seconds * 1000;
const work = [];
/** Repeats like a timer in the page would: spread out at first, then at its interval. */
const every = (ms, fn) => work.push((async () => { await sleep(Math.random() * ms); while (Date.now() < end) { const at = Date.now(); await fn(); await sleep(Math.max(0, ms - (Date.now() - at))); } })());
const pick = (list) => list[Math.floor(Math.random() * list.length)];
for (const p of players) {
  const get = (route, path) => api(route, path, { token: p.token, ip: p.ip });
  every(60_000, () => get('GET /duels/active', '/api/duels/active'));
  every(20_000, () => get('GET /matchmaking', '/api/matchmaking'));
  if (p.code) {
    let n = 0;
    every(4_000, () => { p.socket.emit('duel:snapshot', { code: p.code, language: 'cpp', source: `// ${p.username} ${n++}\n`.repeat(60) }); });
    every(5_000, async () => { const at = performance.now(); await p.socket.timeout(10_000).emitWithAck('clock:sync').then(() => late.push(performance.now() - at), () => note(failures, 'socket no answer', '')); });
  } else {
    every(6_000, () => get('GET /duels/live', '/api/duels/live')); // the home page and the arena
    every(12_000, () => pick([
      () => get('GET /problems', `/api/problems?limit=50&page=${1 + Math.floor(Math.random() * 6)}`),
      () => get('GET /problems/:slug', `/api/problems/${pick(problems).slug}`),
      () => get('GET /problems/daily', '/api/problems/daily'),
      () => get('GET /leaderboard', '/api/leaderboard?season=current'),
      () => get('GET /users/:username', `/api/users/${pick(known)}`),
      () => get('GET /users/:username', `/api/users/${pick(players).username}`),
    ])());
  }
}
let joined = online;
if (signupsPerHour) every(3_600_000 / signupsPerHour, () => signup(joined++, false));

const verdicts = [];
const outcomes = {};
// A class signs in: everyone's password is checked at the same moment.
work.push((async () => {
  await sleep((seconds * 1000) * 2 / 3);
  await Promise.all(players.slice(0, burst).map((p) => api('POST /auth/login, all at once', '/api/auth/login', { method: 'POST', ip: p.ip, body: { identifier: p.username, password: 'correct horse battery' } })));
})());
work.push((async () => {
  await sleep((seconds * 1000) / 3);
  await Promise.all(players.slice(-burst).map(async (p, i) => {
    const at = performance.now();
    const sent = await api('POST /submissions', '/api/submissions', { method: 'POST', token: p.token, ip: p.ip, body: { problem_id: problems[i % problems.length].id, language: 'cpp', source_code: program(i) } });
    if (!sent) return;
    const done = ['pending', 'queued', 'running', undefined].includes(p.early?.[sent.submission_id])
      ? await Promise.race([new Promise((r) => p.verdicts.set(sent.submission_id, r)), sleep(180_000).then(() => 'none')])
      : p.early[sent.submission_id];
    if (done === 'none' || done === 'system_error') note(failures, `verdict ${done}`, sent.submission_id);
    else {
      verdicts.push(performance.now() - at);
      outcomes[done] = (outcomes[done] ?? 0) + 1;
    }
  }));
})());
await Promise.all(work);

// ── Report ──────────────────────────────────────────────────────────────────────────────────────
const at = (list, q) => { const s = [...list].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))] ?? NaN; };
const row = (name, list, unit = 1, digits = 0) => `| ${name} | ${list.length} | ${[0.5, 0.95, 1].map((q) => (at(list, q) / unit).toFixed(digits)).join(' | ')} |`;
console.log(`\n| Route | Requests | p50 ms | p95 ms | max ms |\n|---|---|---|---|---|`);
for (const [route, list] of [...times].sort()) console.log(row(route, list));
console.log(row('Socket round trip in a duel', late));
console.log(`\n| | Submissions | p50 s | p95 s | max s |\n|---|---|---|---|---|\n${row(`Verdicts for ${burst} different C++ programs at once`, verdicts, 1000, 1)}`);
console.log(`\nVerdicts: ${JSON.stringify(outcomes)}. The programs are wrong but quick, so a time or compile error here means a starved judge.\n\nFailures: ${failures.size ? '' : 'none'}`);
for (const [what, list] of failures) console.log(`- ${what}: ${list.length} times, for example ${list[0]}`);
for (const p of players) p.socket.disconnect();
process.exit(failures.size ? 1 : 0);
