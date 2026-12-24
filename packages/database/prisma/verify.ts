/**
 * Checks library problems before they are seeded:
 *
 *   npx tsx prisma/verify.ts [file.ts ...] [--only slug] [--rounds 200]
 *
 * With files, only the problems they export are checked, against the titles and slugs of all others.
 * Every reference is compiled with the judge's compiler image and must agree with `solve` on all tests
 * and on small random inputs, where `brute` has to agree as well. Needs `npm run judge:images`.
 */
/* eslint-disable no-console */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { easy } from './problems/easy';
import { hard } from './problems/hard';
import { Rng } from './problems/kit';
import { medium } from './problems/medium';
import { toSeed, type LibraryProblem } from './problems/library/define';
import { libraryProblems } from './problems/library/index';

const TAGS = new Set(
  `ad hoc,arrays,backtracking,bfs,binary search,bit manipulation,bitmask dp,combinatorics,constructive,data structures,dfs,digit dp,divide and conquer,dynamic programming,fenwick tree,flows,game theory,geometry,graphs,greedy,grid,hash table,hashing,heap,implementation,interactive thinking,intervals,knapsack,linked list,math,matrix,meet in the middle,minimum spanning tree,monotonic stack,number theory,offline queries,parsing,prefix sums,probability,queue,recursion,segment tree,shortest path,simulation,sliding window,sorting,sparse table,sqrt decomposition,stack,string matching,strings,strongly connected components,topological sort,trees,tree dp,trie,two pointers,union find`.split(','),
);
const MAX_BYTES = 1_200_000;

const args = process.argv.slice(2);
const option = (name: string) => {
  const i = args.indexOf(name);
  return i < 0 ? undefined : args.splice(i, 2)[1];
};
const only = option('--only');
const rounds = Number(option('--rounds') ?? 200);

const problems: LibraryProblem[] = [];
for (const f of args) {
  const mod = (await import(pathToFileURL(resolve(f)).href)) as Record<string, unknown>;
  for (const v of Object.values(mod)) if (Array.isArray(v)) problems.push(...(v as LibraryProblem[]));
}
if (args.length === 0) problems.push(...libraryProblems);

/** One container at a time, however many of these run: they would only slow each other's timings. */
async function lock(): Promise<() => void> {
  const path = join(tmpdir(), 'cd-verify.lock');
  for (const end = Date.now() + 600_000; Date.now() < end; await new Promise((r) => setTimeout(r, 300))) {
    try {
      mkdirSync(path);
      return () => rmSync(path, { recursive: true, force: true });
    } catch {
      if (Date.now() - (statSync(path, { throwIfNoEntry: false })?.mtimeMs ?? Date.now()) > 300_000) rmSync(path, { recursive: true, force: true });
    }
  }
  throw new Error(`${path} is held by another run`);
}

const failures: string[] = [];
const notes: string[] = [];
const fail = (p: { slug: string }, why: string) => failures.push(`${p.slug}: ${why}`);

const seen = new Map<string, string>();
const others = [...easy, ...medium, ...hard, ...libraryProblems.filter((p) => !problems.some((q) => q.slug === p.slug))];
for (const p of others) seen.set(p.slug, p.slug).set(p.title.toLowerCase(), p.slug);

const same = (p: LibraryProblem, a: string, b: string): boolean => {
  if (p.checker) {
    const [x, y] = [a, b].map((s) => s.split(/\s+/).filter(Boolean)) as [string[], string[]];
    const tolerance = p.checker.type === 'float' ? p.checker.tolerance : 0;
    return x.length === y.length && x.every((t, i) => t === y[i] || (tolerance > 0 && Math.abs(+t - +y[i]!) <= tolerance * Math.max(1, Math.abs(+t))));
  }
  const norm = (s: string) => s.split('\n').map((l) => l.trimEnd()).join('\n').trimEnd();
  return norm(a) === norm(b);
};
const clip = (s: string) => JSON.stringify(s.length > 160 ? `${s.slice(0, 160)}...` : s);

const dir = mkdtempSync(join(tmpdir(), 'cd-verify-'));
const work: { p: LibraryProblem; inputs: string[]; expected: string[]; big: number }[] = [];
for (const p of problems) {
  if (only && p.slug !== only) continue;
  for (const key of new Set([p.slug, p.title.toLowerCase()])) {
    if (seen.has(key)) fail(p, `"${key}" is already used by ${seen.get(key)}`);
    seen.set(key, p.slug);
  }
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug)) fail(p, 'bad slug');
  if (p.tags.length < 1 || p.tags.length > 4) fail(p, 'use 1 to 4 tags');
  for (const t of p.tags) if (!TAGS.has(t)) fail(p, `unknown tag "${t}"`);
  if (p.text.length < 120) fail(p, 'the statement is very short');
  if (p.editorial.length < 150) fail(p, 'the editorial is very short');
  for (const [k, v] of Object.entries({ text: p.text, input: p.input, output: p.output, limits: p.limits, editorial: p.editorial })) {
    if ((v.replace(/\\\$/g, '').match(/\$/g)?.length ?? 0) % 2) fail(p, `odd number of $ in ${k}`);
    if (/[\u2013\u2014]/.test(v)) fail(p, `dash in ${k}; rephrase`);
  }
  try {
    const hidden = p.tests(new Rng(1));
    const official = [...p.samples.map((s) => s[0]), ...hidden];
    const size = official.reduce((n, s) => n + s.length, 0);
    if (hidden.length < 6) fail(p, `only ${hidden.length} hidden tests`);
    if (size > MAX_BYTES) fail(p, `tests take ${Math.round(size / 1024)} KB, over ${Math.round(MAX_BYTES / 1024)}`);
    if (new Set(official).size !== official.length) fail(p, 'the same test appears twice');
    const rng = new Rng(987);
    const small = [...new Set(Array.from({ length: rounds }, () => p.small(rng)))];
    if (small.length < Math.min(25, rounds / 2)) fail(p, `small() makes only ${small.length} different inputs`);
    for (const s of [...official, ...small]) {
      if (!s.endsWith('\n') || /[ \t]\n|\r|undefined|NaN|\[object/.test(s)) {
        fail(p, `malformed input ${clip(s)}`);
        break;
      }
    }
    const t0 = performance.now();
    const expected = official.map((s) => p.solve(s));
    const ms = performance.now() - t0;
    if (ms > 20_000) notes.push(`${p.slug}: solve takes ${(ms / 1000).toFixed(1)} s on all tests`);
    const answersSeen = new Set(expected);
    const yesNo = [...answersSeen].every((a) => /^[A-Za-z]+$/.test(a.trim()));
    if (answersSeen.size < (yesNo ? 2 : 3)) fail(p, 'the tests have too few different answers');
    if (expected.some((e) => e.length > 1_000_000)) fail(p, 'an output is over 1 MB');
    const answers = small.map((s) => p.solve(s));
    if (p.brute) {
      for (const [i, s] of small.entries()) {
        const b = p.brute(s);
        if (!same(p, b, answers[i]!)) {
          fail(p, `brute and solve differ on ${clip(s)}: ${clip(b)} and ${clip(answers[i]!)}`);
          break;
        }
      }
    }
    work.push({ p, inputs: [...official, ...small], expected: [...expected, ...answers], big: official.length });
    const d = join(dir, p.slug);
    mkdirSync(d);
    writeFileSync(join(d, 'main.cpp'), toSeed(p).reference);
    for (const [i, s] of [...official, ...small].entries()) writeFileSync(join(d, `${i}.in`), s);
  } catch (e) {
    fail(p, `threw ${(e as Error).stack?.split('\n').slice(0, 3).join(' ')}`);
  }
}

if (work.length) {
  // One container for the whole batch, three problems at a time.
  writeFileSync(
    join(dir, 'run.sh'),
    `mkdir /tmp/w && tar xf /w/all.tar -C /tmp/w
one() { cd /tmp/w/$1 && mkdir -p /tmp/$1 && if ! timeout 60 g++ @/opt/judge/cpp.flags -Wno-all main.cpp -o /tmp/$1/a 2> compile.txt; then echo fail > status; return; fi
ulimit -s unlimited; n=$(ls *.in | wc -l); for ((i=0;i<n;i++)); do s=$(date +%s%N); timeout 20 /tmp/$1/a < $i.in > $i.out 2>/dev/null; c=$?; e=$(date +%s%N); echo "$c $(( (e-s)/1000000 ))"; done > times; echo ok > status; }
export -f one; ls /tmp/w | xargs -P 3 -I{} bash -c 'one {}'
cd /tmp/w && rm -f */*.in && tar cf /w/out.tar .
`,
  );
  // Thousands of small files are slow to share with a container on Windows and macOS; two archives are not.
  spawnSync('tar', ['-cf', 'all.tar', ...work.map((w) => w.p.slug)], { cwd: dir });
  const unlock = await lock();
  const r = spawnSync('docker', ['run', '--rm', '--network', 'none', '--memory', '1g', '-u', 'root', '--tmpfs', '/tmp:exec', '-v', `${dir}:/w`, '--entrypoint', 'bash', `${process.env.JUDGE_IMAGE_PREFIX || 'codeduel'}/judge-cpp:latest`, '/w/run.sh'], { encoding: 'utf8', maxBuffer: 1 << 26 });
  unlock();
  if (r.status !== 0) failures.push(`docker: ${r.stderr || r.error?.message}`);
  else {
    spawnSync('tar', ['-xf', 'out.tar'], { cwd: dir });
    for (const { p, inputs, expected, big } of work) {
      const d = join(dir, p.slug);
      if (readFileSync(join(d, 'status'), 'utf8').trim() !== 'ok') {
        fail(p, `does not compile: ${readFileSync(join(d, 'compile.txt'), 'utf8').split('\n').slice(0, 4).join(' | ')}`);
        continue;
      }
      const times = readFileSync(join(d, 'times'), 'utf8').trim().split('\n').map((l) => l.split(' ').map(Number) as [number, number]);
      const limit = p.time_ms ?? 2000;
      const slowest = Math.max(...times.slice(0, big).map((t) => t[1]));
      if (slowest > limit * 0.5) fail(p, `ref takes ${slowest} ms of ${limit}`);
      for (const [i, s] of inputs.entries()) {
        if (times[i]![0] !== 0) {
          fail(p, `ref exits with ${times[i]![0]} on ${clip(s)}`);
          break;
        }
        const out = readFileSync(join(d, `${i}.out`), 'utf8');
        if (!same(p, expected[i]!, out)) {
          fail(p, `ref and solve differ on ${i < big ? `test ${i}` : 'small input'} ${clip(s)}: ${clip(out)} and ${clip(expected[i]!)}`);
          break;
        }
      }
    }
  }
}
rmSync(dir, { recursive: true, force: true });
for (const n of notes) console.log(`note  ${n}`);
for (const f of failures) console.log(`FAIL  ${f}`);
const bad = new Set(failures.map((f) => f.split(':')[0]));
console.log(`${work.length} checked, ${bad.size} with problems`);
process.exitCode = failures.length ? 1 : 0;
