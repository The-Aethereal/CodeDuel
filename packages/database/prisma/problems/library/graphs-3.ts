import { nums, type Rng } from '../kit';
import { line, type LibraryProblem } from './define';

type Edge = [number, number];
const lines = (rows: (number | string)[][]) => rows.map((x) => line(...x)).join('');
const shuffle = <T>(r: Rng, a: T[]) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = r.int(0, i);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
};
const labels = (r: Rng, n: number) => shuffle(r, Array.from({ length: n }, (_, i) => i + 1));
/** A random tree on 1..n. A small span makes it deep; span 1 is a path. */
const tree = (r: Rng, n: number, span = n): Edge[] => {
  const id = labels(r, n);
  return shuffle(r, Array.from({ length: n - 1 }, (_, i): Edge => {
    const [a, b] = [id[i + 1]!, id[i + 1 - r.int(1, Math.min(span, i + 1))]!];
    return r.int(0, 1) ? [a, b] : [b, a];
  }));
};
const randomEdges = (r: Rng, n: number, m: number): Edge[] =>
  Array.from({ length: m }, () => {
    const a = r.int(1, n);
    return [a, ((a - 1 + r.int(1, n - 1)) % n) + 1];
  });
const pairs = (v: number[], m: number) => Array.from({ length: m }, (_, i): Edge => [v[2 * i]!, v[2 * i + 1]!]);
const adjacency = (n: number, edges: Edge[]) => {
  const g = Array.from({ length: n + 1 }, (): number[] => []);
  for (const [a, b] of edges) {
    g[a]!.push(b);
    g[b]!.push(a);
  }
  return g;
};
const grid = (r: Rng, h: number, w: number, alphabet: string) => Array.from({ length: h }, () => r.string(w, alphabet));
const show = (g: string[]) => line(g.length, g[0]!.length) + g.map((x) => `${x}\n`).join('');
const readGrid = (s: string) => s.trim().split('\n').slice(1);
/** Everything that can be reached from the starting vertices. */
const reach = (g: number[][], from: number[]) => {
  const seen = new Set(from);
  for (const v of seen) for (const u of g[v]!) seen.add(u);
  return seen;
};

export const graphs3: LibraryProblem[] = [
  {
    slug: 'no-time-to-lose',
    title: 'No time to lose',
    level: 'medium',
    tags: ['topological sort', 'graphs', 'dynamic programming'],
    text: String.raw`Building a stage takes $n$ tasks. Task $i$ takes $d_i$ hours, and some tasks can only start when certain others are finished. There are enough helpers, so any number of tasks can run at the same time and every task starts as early as possible.

A task is **critical** if the whole stage would be finished later should this one task alone take an hour longer than planned. How many tasks are critical?`,
    input: String.raw`The first line contains $n$ and the number of rules $m$. The second line contains $d_1, \dots, d_n$. Each of the next $m$ lines contains $a$ and $b$: task $a$ must be finished before task $b$ starts. The rules never contradict each other, so all tasks can be done.`,
    output: 'The number of critical tasks.',
    limits: String.raw`- $1 \le n \le 10^4$
- $0 \le m \le 2 \cdot 10^4$
- $1 \le d_i \le 10^5$`,
    editorial: String.raw`The stage is ready after $T$ hours, where $T$ is the largest total duration of a chain of tasks that have to follow each other. One extra hour for task $i$ makes every chain through $i$ an hour longer and leaves the others alone. So $i$ is critical exactly when some chain through $i$ has the full length $T$.

Let $x_i$ be the length of the longest chain that ends with task $i$ and $y_i$ that of the longest chain that starts with it, both including $d_i$. The longest chain through $i$ has length $x_i + y_i - d_i$, since the two halves can be chosen independently. Compute $x$ in topological order and $y$ in the reverse order, take $T = \max x_i$, and count the tasks with $x_i + y_i - d_i = T$. This is $O(n + m)$.

Following one longest chain back from the end is not enough, because there may be several chains of length $T$, and tasks on any of them are critical. Repeating the whole computation with each $d_i + 1$ gives the right answer but takes $O(n(n + m))$.`,
    solve: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const d = [0, ...v.slice(0, n)];
      const e = pairs(v.slice(n), m);
      const out = Array.from({ length: n + 1 }, (): number[] => []);
      const waiting = new Int32Array(n + 1);
      for (const [a, b] of e) {
        out[a]!.push(b);
        waiting[b]!++;
      }
      const order: number[] = [];
      for (let i = 1; i <= n; i++) if (!waiting[i]) order.push(i);
      const start = Array<number>(n + 1).fill(0);
      for (const a of order) {
        for (const b of out[a]!) {
          start[b] = Math.max(start[b]!, start[a]! + d[a]!);
          if (--waiting[b]! === 0) order.push(b);
        }
      }
      const total = Math.max(...order.map((i) => start[i]! + d[i]!));
      // The latest finishing time that does not delay anything.
      const latest = Array<number>(n + 1).fill(total);
      for (const a of order.reverse()) for (const b of out[a]!) latest[a] = Math.min(latest[a]!, latest[b]! - d[b]!);
      return String(order.filter((i) => start[i]! + d[i]! === latest[i]).length);
    },
    brute: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const e = pairs(v.slice(n), m);
      const finish = (d: number[]) => {
        const f = [...d];
        for (let round = 0; round < n; round++) for (const [a, b] of e) f[b - 1] = Math.max(f[b - 1]!, f[a - 1]! + d[b - 1]!);
        return Math.max(...f);
      };
      const d = v.slice(0, n);
      return String(d.filter((_, i) => finish(d.map((x, j) => (i === j ? x + 1 : x))) > finish(d)).length);
    },
    samples: [
      ['5 4\n3 2 4 1 6\n1 2\n1 3\n2 4\n3 4\n', 'The stage takes $3 + 4 + 1 = 8$ hours because of tasks 1, 3 and 4. Task 2 has two hours to spare, and so has task 5.'],
      ['3 1\n2 3 5\n1 2\n', 'Two chains take 5 hours: tasks 1 and 2, and task 3 alone.'],
    ],
    small: (r) => {
      const [n, m] = [r.int(1, 7), r.int(0, 8)];
      const id = labels(r, n);
      const e = n === 1 ? [] : randomEdges(r, n, m).map(([a, b]): Edge => [id[Math.min(a, b) - 1]!, id[Math.max(a, b) - 1]!]);
      return line(n, e.length) + line(...r.ints(n, 1, r.pick([1, 3, 6]))) + lines(e);
    },
    tests: (r) => {
      const n = 10_000;
      const make = (d: number[], e: Edge[]) => {
        const id = labels(r, d.length);
        const time = [...d];
        d.forEach((x, i) => (time[id[i]! - 1] = x));
        return line(d.length, e.length) + line(...time) + lines(shuffle(r, e).map(([a, b]) => [id[a - 1]!, id[b - 1]!]));
      };
      const chain = Array.from({ length: n - 1 }, (_, i): Edge => [i + 1, i + 2]);
      const near = (m: number, far: number) => Array.from({ length: m }, (): Edge => {
        const a = r.int(1, n - far);
        return [a, a + r.int(1, far)];
      });
      // A ladder of diamonds: both sides of each are equally long.
      const diamonds = Array.from({ length: 3333 }, (_, i): Edge[] => [[3 * i + 1, 3 * i + 2], [3 * i + 1, 3 * i + 3], [3 * i + 2, 3 * i + 4], [3 * i + 3, 3 * i + 4]]).flat();
      return [
        '1 0\n4\n', '3 0\n5 2 5\n', '4 2\n1 1 1 1\n1 2\n3 4\n', make(r.ints(n, 1, 1e5), chain), make(Array.from({ length: n }, () => 7), diamonds), make(Array.from({ length: n }, (_, i) => (i % 300 === 1 ? 8 : 7)), diamonds),
        make(r.ints(n, 1, 1e5), near(20_000, 30)), make(r.ints(n, 1, 2), near(20_000, 2000)), make(r.ints(n, 1, 3), near(9000, 5)),
      ];
    },
    helpers: String.raw`int d[10005];
ll memo[2][10005];
vector<int> g[2][10005];

ll longest(int side, int v) {
    ll &x = memo[side][v];
    if (x) return x;
    ll best = 0;
    for (int u : g[side][v]) best = max(best, longest(side, u));
    return x = best + d[v];
}`,
    ref: String.raw`int n, m;
cin >> n >> m;
for (int i = 1; i <= n; i++) cin >> d[i];
while (m--) {
    int a, b;
    cin >> a >> b;
    g[0][a].push_back(b), g[1][b].push_back(a);
}
ll total = 0;
for (int i = 1; i <= n; i++) total = max(total, longest(0, i));
int critical = 0;
for (int i = 1; i <= n; i++) critical += longest(0, i) + longest(1, i) - d[i] == total;
cout << critical << '\n';`,
  },
  {
    slug: 'the-paperclip-bracelets',
    title: 'The paperclip bracelets',
    level: 'easy',
    tags: ['graphs', 'dfs', 'union find'],
    text: String.raw`After a long meeting the table is covered with paperclips that people have hooked together. A piece, meaning all clips that hang together directly or through others, can be worn as a bracelet if it is **one single loop**: going from clip to clip you pass every clip of the piece once and come back to the first, and there are no further hooks between them.

How many pieces are bracelets, and how many clips does the largest bracelet have?`,
    input: String.raw`The first line contains the number of clips $n$ and the number of hooks $m$. Each of the next $m$ lines contains two different clips that are hooked together. No pair appears twice.`,
    output: 'The number of bracelets and the size of the largest one. Print two zeros if there is none.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$
- $0 \le m \le 2 \cdot 10^4$`,
    editorial: String.raw`In a loop, every clip is hooked to exactly two others: the one before and the one after. The converse holds as well. If all clips of a connected piece have exactly two hooks, start anywhere and keep walking without turning back. You can only get stuck at a clip you have already visited, and that has to be the first one, as all others have used both hooks. No clip outside the walk can hang on it, so the loop is the whole piece.

So find the connected pieces with a search or with union find, and check that every clip in a piece has two hooks. That gives $O(n + m)$.

It is not enough to compare the number of clips with the number of hooks in a piece. A triangle with a fourth clip dangling from it has four clips and four hooks, but it is no bracelet. Looking only for a cycle fails for the same reason. Single clips and straight chains have clips with fewer than two hooks and drop out on their own.`,
    solve: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const g = adjacency(n, pairs(v, m));
      const seen = Array<boolean>(n + 1).fill(false);
      const sizes = [0];
      for (let i = 1; i <= n; i++) {
        if (seen[i]) continue;
        seen[i] = true;
        const q = [i];
        for (const x of q) {
          for (const y of g[x]!) {
            if (seen[y]) continue;
            seen[y] = true;
            q.push(y);
          }
        }
        if (q.every((x) => g[x]!.length === 2)) sizes.push(q.length);
      }
      return `${sizes.length - 1} ${sizes.reduce((a, b) => Math.max(a, b))}`;
    },
    samples: [
      ['12 12\n1 2\n2 3\n3 1\n4 5\n5 6\n6 7\n7 4\n8 9\n9 10\n10 8\n10 11\n4 12\n', 'Only clips 1, 2 and 3 form a bracelet. The other two loops have an extra clip hanging on them.'],
      ['3 2\n1 2\n2 3\n'],
    ],
    small: (r) => {
      // Loops of random sizes, sometimes spoiled by one more hook or one hook fewer.
      const e: Edge[] = [];
      let n = 0;
      for (let k = r.int(1, 3); k; k--) {
        const size = r.int(1, 5);
        for (let i = 1; i < size; i++) e.push([n + i, n + i + 1]);
        if (size > 2 && r.int(0, 3)) e.push([n + size, n + 1]);
        if (size > 3 && !r.int(0, 3)) e.push([n + 1, n + 3]);
        n += size;
      }
      const id = labels(r, n);
      return line(n, e.length) + lines(shuffle(r, e).map(([a, b]) => [id[a - 1]!, id[b - 1]!]));
    },
    tests: (r) => {
      const n = 20_000;
      const loops = (size: number, spoil: number) => {
        const id = labels(r, n);
        const e: Edge[] = [];
        for (let at = 0; at + size <= n; at += size) {
          const skip = r.next() < spoil ? r.int(0, size - 1) : -1;
          for (let i = 0; i < size; i++) if (i !== skip) e.push([id[at + i]!, id[at + ((i + 1) % size)]!]);
          // The next loop hangs on a spoiled one now and then.
          if (skip >= 0 && at + size < n && r.int(0, 1)) e.push([id[at]!, id[at + size]!]);
        }
        return line(n, e.length) + lines(shuffle(r, e));
      };
      const star = Array.from({ length: 9999 }, (_, i): Edge => [1, i + 2]);
      return ['1 0\n', '3 3\n1 2\n2 3\n3 1\n', '4 4\n1 2\n2 3\n3 1\n3 4\n', '4 6\n1 2\n1 3\n1 4\n2 3\n2 4\n3 4\n', '5 6\n1 2\n2 3\n3 1\n3 4\n4 5\n5 3\n', loops(n, 0), loops(3, 0.3), loops(50, 0.5), line(10_000, 9999) + lines(star)];
    },
    helpers: String.raw`int up[20005];

int find_(int x) {
    while (up[x] != x) x = up[x] = up[up[x]];
    return x;
}`,
    ref: String.raw`int n, m;
cin >> n >> m;
vector<int> deg(n + 1), size(n + 1), bad(n + 1);
iota(up, up + n + 1, 0);
while (m--) {
    int a, b;
    cin >> a >> b;
    deg[a]++, deg[b]++;
    up[find_(a)] = find_(b);
}
for (int v = 1; v <= n; v++) size[find_(v)]++, bad[find_(v)] |= deg[v] != 2;
int cnt = 0, largest = 0;
for (int v = 1; v <= n; v++) if (find_(v) == v && !bad[v]) cnt++, largest = max(largest, size[v]);
cout << cnt << ' ' << largest << '\n';`,
  },
  {
    slug: 'rabbit-and-lettuce',
    title: 'Rabbit and lettuce',
    level: 'hard',
    tags: ['flows', 'grid', 'graphs'],
    text: String.raw`A rabbit has moved into the garden and will eat the last lettuce unless something is done. The garden is a grid, and the rabbit hops between squares that share a side. It cannot enter ponds. You can put boulders on squares of bare soil, which the rabbit cannot enter either. Flower beds must stay as they are: no boulders there, and the rabbit runs right through them.

What is the smallest number of boulders that keeps the rabbit from ever reaching the lettuce?`,
    input: String.raw`The first line contains $h$ and $w$. Each of the next $h$ lines contains $w$ characters: a dot for bare soil, # for a pond, * for a flower bed, and exactly one R (rabbit) and one L (lettuce).`,
    output: String.raw`The smallest number of boulders, or $-1$ if the lettuce cannot be saved. No boulder can be put on the squares of the rabbit and the lettuce.`,
    limits: String.raw`- $1 \le h, w \le 50$
- $h \cdot w \ge 2$`,
    editorial: String.raw`We look for the smallest set of soil squares that separates two points: a minimum cut in which **squares** are cut, not the borders between them. The standard trick turns squares into edges. Split each square into an entrance and an exit, joined by an edge of capacity 1 for soil and unlimited capacity for flower beds, the rabbit and the lettuce. Moving from a square to its neighbour is an unlimited edge from exit to entrance. The maximum flow from rabbit to lettuce equals the smallest number of boulders.

Before that, check the hopeless case: if the rabbit can get through using flower beds only, or is right next to the lettuce, the answer is $-1$.

There are at most 5000 nodes and about 15000 edges. The flow is limited too: it cannot exceed the number of soil squares, and in practice is about the size of the garden's border, so simple augmenting paths are fast enough.

Blocking all free squares around the rabbit gives at most 4 without flower beds, but beds enlarge what has to be enclosed, and a narrow passage far away may need only one boulder. Repeatedly blocking a shortest path is not optimal either.`,
    solve: (s) => {
      const g = readGrid(s);
      const w = g[0]!.length;
      const a = [...g.join('')];
      const near = a.map((_, v) => [v - w, v + w, v % w ? v - 1 : -1, v % w < w - 1 ? v + 1 : -1].filter((u) => u >= 0 && u < a.length && a[u] !== '#'));
      const [from, to] = [a.indexOf('R'), a.indexOf('L')];
      const open = new Set([from]);
      for (const v of open) for (const u of near[v]!) if (a[u] !== '.') open.add(u);
      if (open.has(to)) return '-1';
      // Disjoint routes. next[v] and prev[v] describe the route through a soil square; flows over beds are counts per direction.
      const flow = new Map<number, number>();
      const n = a.length;
      const get = (x: number, y: number) => flow.get(x * 2 * n + y) ?? 0;
      const cap = (x: number, y: number): number => {
        const [p, q] = [x % n, y % n];
        if (p === q) return x < n ? (a[p] === '.' ? 1 : Infinity) : 0;
        return x >= n && y < n ? Infinity : 0;
      };
      for (let total = 0; ; total++) {
        const came = new Map([[from + n, -1]]);
        for (const x of came.keys()) {
          if (x === to) break;
          const p = x % n;
          const targets = x < n ? [x + n, ...near[p]!.map((u) => u + n)] : [p, ...near[p]!];
          for (const y of targets) if (!came.has(y) && cap(x, y) - get(x, y) > 0) came.set(y, x);
        }
        if (!came.has(to)) return String(total);
        for (let y = to; came.get(y)! >= 0; y = came.get(y)!) {
          const x = came.get(y)!;
          flow.set(x * 2 * n + y, get(x, y) + 1);
          flow.set(y * 2 * n + x, get(y, x) - 1);
        }
      }
    },
    brute: (s) => {
      const g = readGrid(s);
      const w = g[0]!.length;
      const a = [...g.join('')];
      const soil = a.flatMap((c, i) => (c === '.' ? [i] : []));
      const safe = (boulders: number[]) => {
        const seen = new Set([a.indexOf('R')]);
        for (const v of seen) for (const u of [v - w, v + w, v % w ? v - 1 : -1, v % w < w - 1 ? v + 1 : -1]) if (a[u] !== undefined && a[u] !== '#' && !boulders.includes(u)) seen.add(u);
        return !seen.has(a.indexOf('L'));
      };
      const pick = (k: number, at: number, chosen: number[]): boolean =>
        k === 0 ? safe(chosen) : soil.slice(at).some((x, i) => pick(k - 1, at + i + 1, [...chosen, x]));
      if (!safe(soil)) return '-1';
      for (let k = 0; ; k++) if (pick(k, 0, [])) return String(k);
    },
    samples: [
      ['4 6\n......\n.R*...\n.#...L\n......\n', 'Two boulders beside the lettuce are not enough, it has three open neighbours. Block all three.'],
      ['3 5\nR.#..\n..*..\n..#.L\n', 'The only way through leads over the flower bed. One boulder on the soil to the right of it is enough.'],
      ['1 4\nR**L\n'],
    ],
    small: (r) => {
      for (;;) {
        const [h, w] = [r.int(1, 4), r.int(1, 4)];
        if (h * w < 2) continue;
        const c = shuffle(r, ['R', 'L', ...r.string(h * w - 2, r.pick(['..#', '..*#', '...**', '....*']))]).join('');
        return show(Array.from({ length: h }, (_, i) => c.slice(i * w, i * w + w)));
      }
    },
    tests: (r) => {
      const place = (g: string[], a: Edge, b: Edge) => {
        const c = g.map((x) => [...x]);
        c[a[0]]![a[1]] = 'R';
        c[b[0]]![b[1]] = 'L';
        return show(c.map((x) => x.join('')));
      };
      const paint = (f: (i: number, j: number) => string, h = 50, w = 50) => Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, j) => f(i, j)).join(''));
      return [
        '1 2\nRL\n', '1 3\nR#L\n', '1 3\nL.R\n', '3 3\nR..\n...\n..L\n',
        place(paint(() => '.'), [25, 10], [25, 40]),
        // Beds in the outer parts, soil in a band: the cut is long.
        place(paint((_, j) => (j < 15 || j > 34 ? '*' : '.')), [3, 3], [46, 46]),
        place(paint((i, j) => (Math.hypot(i - 25, j - 25) < 15 ? '*' : '.')), [25, 25], [0, 0]),
        place(paint((i, j) => (j === 25 && i % 5 ? '#' : Math.abs(j - 25) > 3 ? '*' : '.')), [10, 2], [40, 47]),
        place(grid(r, 50, 50, '..*'), [5, 5], [45, 45]), place(grid(r, 50, 50, '....***##'), [5, 5], [45, 45]), place(grid(r, 50, 50, '.*****###'), [25, 5], [25, 45]), place(grid(r, 50, 50, '***.#'), [1, 1], [48, 48]),
        place(paint((i, j) => (i % 2 ? '#' : j % 9 === 4 ? '.' : '*')).map((x, i) => (i % 2 ? x.slice(1) + '*' : x)), [0, 0], [48, 0]),
      ];
    },
    helpers: String.raw`struct Edge { int to, cap; };
vector<Edge> es;
vector<int> g[5005];
int level[5005], it[5005];
const int INF = 1e9;

void add(int a, int b, int c) {
    g[a].push_back(es.size()), es.push_back({b, c});
    g[b].push_back(es.size()), es.push_back({a, 0});
}

int push(int v, int t, int most) {
    if (v == t) return most;
    for (int &i = it[v]; i < (int)g[v].size(); i++) {
        int e = g[v][i], u = es[e].to;
        if (level[u] != level[v] + 1 || !es[e].cap) continue;
        int x = push(u, t, min(most, es[e].cap));
        if (!x) continue;
        es[e].cap -= x, es[e ^ 1].cap += x;
        return x;
    }
    return 0;
}`,
    ref: String.raw`int h, w;
cin >> h >> w;
string a, row;
for (int i = 0; i < h; i++) cin >> row, a += row;
int n = h * w, s = a.find('R'), t = a.find('L');
for (int v = 0; v < n; v++) {
    if (a[v] == '#') continue;
    add(v, v + n, a[v] == '.' ? 1 : INF);
    if (v % w < w - 1) add(v + n, v + 1, INF), add(v + 1 + n, v, INF);
    if (v + w < n) add(v + n, v + w, INF), add(v + w + n, v, INF);
}
ll flow = 0;
while (flow < INF) {
    fill(level, level + 2 * n, -1);
    fill(it, it + 2 * n, 0);
    queue<int> q;
    q.push(s), level[s] = 0;
    while (!q.empty()) {
        int v = q.front();
        q.pop();
        // A pond has no edge from its entrance to its exit, but its exit must not be used either.
        for (int e : g[v]) if (es[e].cap && level[es[e].to] < 0) level[es[e].to] = level[v] + 1, q.push(es[e].to);
    }
    if (level[t] < 0) break;
    while (int x = push(s, t, INF)) {
        flow += x;
        if (flow >= INF) break;
    }
}
cout << (flow >= INF ? -1 : flow) << '\n';`,
  },
  {
    slug: 'dizzy-signposts',
    title: 'Dizzy signposts',
    level: 'easy',
    tags: ['grid', 'simulation'],
    text: String.raw`On every square of a rectangular moor stands a signpost that points up, right, down or left. A wanderer starts at the square in the top left corner and always walks one square in the direction of the signpost. The posts are loose: each time the wanderer leaves a square, the post there turns a quarter **clockwise**, so it will point elsewhere on the next visit.

After how many steps does the wanderer leave the moor? The step across the edge counts. It can be shown that this always happens.`,
    input: String.raw`The first line contains $h$ and $w$. Each of the next $h$ lines contains $w$ letters: U for up, R for right, D for down and L for left.`,
    output: 'The number of steps, and the row and the column of the last square on the moor, both counted from 1.',
    limits: String.raw`- $1 \le h, w \le 40$`,
    editorial: String.raw`This is a direct simulation, and the interesting question is whether it ends soon enough. Clockwise means U, R, D, L and back to U. With the directions numbered 0 to 3 in this order, a turn is adding 1 modulo 4.

Why is there no endless walk? If there were, some square would be visited again and again without end. Its post would then point in all four directions over and over, so all its neighbours would be visited without end too, and then their neighbours, until a square at the edge sends the wanderer out. Such walks are well studied. They see every place after at most about $2mD$ steps, where $m$ is the number of borders between squares and $D$ the largest distance, which is less than 300000 here.

The usual error is the order: read the direction, turn the post, then move. Turning the post of the square one arrives at gives a different walk. Stopping at the first repeated square, as one would with fixed signposts, is wrong as well.`,
    solve: (s) => {
      const posts = readGrid(s).map((x) => [...x]);
      let [i, j] = [0, 0];
      for (let steps = 1; ; steps++) {
        const d = posts[i]![j]!;
        posts[i]![j] = { U: 'R', R: 'D', D: 'L', L: 'U' }[d]!;
        const [a, b] = [i + (d === 'D' ? 1 : d === 'U' ? -1 : 0), j + (d === 'R' ? 1 : d === 'L' ? -1 : 0)];
        if (posts[a]?.[b] === undefined) return `${steps} ${i + 1} ${j + 1}`;
        [i, j] = [a, b];
      }
    },
    samples: [
      ['2 3\nRLD\nDUR\n', 'The first step leads right, the second one back. The post in the corner now points down, and so on.'],
      ['1 1\nD\n', 'The first step leads off the moor.'],
    ],
    small: (r) => show(grid(r, r.int(1, 5), r.int(1, 5), 'URDL')),
    tests: (r) => {
      // Every post first points towards the middle.
      const inwards = Array.from({ length: 40 }, (_, i) => Array.from({ length: 40 }, (_, j) => (Math.abs(i - 19.5) > Math.abs(j - 19.5) ? (i < 20 ? 'D' : 'U') : j < 20 ? 'R' : 'L')).join(''));
      const row = `${'R'.repeat(39)}L\n`;
      return ['1 1\nU\n', '1 2\nRL\n', '2 2\nRD\nUL\n', `1 40\n${row}`, show(inwards), show(grid(r, 40, 40, 'RD')), show(grid(r, 40, 40, 'URDL')), show(grid(r, 40, 39, 'RRDDL')), show(grid(r, 40, 40, 'R')), show(grid(r, 40, 3, 'DR'))];
    },
    ref: String.raw`int h, w;
cin >> h >> w;
string all, row;
for (int i = 0; i < h; i++) cin >> row, all += row;
vector<int> left(h * w);
const string dirs = "URDL";
const int di[] = {-1, 0, 1, 0}, dj[] = {0, 1, 0, -1};
int v = 0;
ll steps = 0;
while (true) {
    int d = (dirs.find(all[v]) + left[v]++) % 4;
    int i = v / w + di[d], j = v % w + dj[d];
    steps++;
    if (i < 0 || j < 0 || i >= h || j >= w) break;
    v = i * w + j;
}
cout << steps << ' ' << v / w + 1 << ' ' << v % w + 1 << '\n';`,
  },
  {
    slug: 'both-halves-complete',
    title: 'Both halves complete',
    level: 'medium',
    tags: ['trees', 'dfs', 'graphs'],
    text: String.raw`Two sisters inherit a piece of jewellery made of $n$ gems joined by $n - 1$ gold wires, all in one piece. Each gem is of one of $k$ kinds. They want to cut a single wire and take one half each, but they will only do it if **each** half contains gems of all $k$ kinds.

How many of the wires could they cut?`,
    input: String.raw`The first line contains $n$ and $k$. The second line contains $n$ integers, the kinds of the gems. Each of the next $n - 1$ lines contains two gems joined by a wire.`,
    output: 'The number of wires that can be cut.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$
- $1 \le k \le 20$
- The kinds are between 1 and $k$; some kinds may be missing altogether`,
    editorial: String.raw`Hang the jewellery up at gem 1. Cutting the wire above gem $v$ separates the subtree of $v$ from everything else, so there are $n - 1$ cuts and each of them belongs to one subtree.

Count the gems of each kind in every subtree, adding children to parents from the bottom up. Let $c_v[x]$ be the count for kind $x$ and $c[x]$ the count in the whole piece. The lower half is complete if $c_v[x] \ge 1$ for all $x$, the upper half if $c_v[x] \le c[x] - 1$ for all $x$. Checking both for every subtree costs $O(nk)$, about 400000 steps.

Here is the trap. Storing only the **set** of kinds in each subtree, for example as a bitmask, answers the question for the lower half, but the upper half cannot be derived from it: a kind that occurs below may or may not occur above as well. Sets work only if one computes the set above each wire separately, in a second pass from the top down. Counts can be subtracted, sets cannot.

Checking every wire with a new search takes $O(n^2)$ and is too slow.`,
    solve: (s) => {
      const [n, k, ...v] = nums(s) as [number, number, ...number[]];
      const g = adjacency(n, pairs(v.slice(n), n - 1));
      const parent = new Int32Array(n + 1);
      const order = [1];
      for (const x of order) {
        for (const y of g[x]!) {
          if (y === parent[x]) continue;
          parent[y] = x;
          order.push(y);
        }
      }
      const count = Array.from({ length: n + 1 }, (_, i) => {
        const c = new Int32Array(k);
        if (i) c[v[i - 1]! - 1] = 1;
        return c;
      });
      for (const x of order.slice(1).reverse()) count[x]!.forEach((c, i) => (count[parent[x]!]![i]! += c));
      return String(order.slice(1).filter((x) => count[x]!.every((c, i) => c > 0 && c < count[1]![i]!)).length);
    },
    brute: (s) => {
      const [n, k, ...v] = nums(s) as [number, number, ...number[]];
      const e = pairs(v.slice(n), n - 1);
      const kinds = (g: number[][], from: number) => new Set([...reach(g, [from])].map((x) => v[x - 1])).size;
      return String(
        e.filter(([a, b], i) => {
          const g = adjacency(n, e.filter((_, j) => j !== i));
          return kinds(g, a) === k && kinds(g, b) === k;
        }).length,
      );
    },
    samples: [
      ['6 2\n1 2 1 1 2 2\n1 2\n2 3\n3 4\n4 5\n4 6\n', 'The wires between 2 and 3 and between 3 and 4 can be cut.'],
      ['3 2\n1 1 1\n1 2\n1 3\n', 'There is no gem of kind 2.'],
    ],
    small: (r) => {
      const [n, k] = [r.int(1, 10), r.int(1, 3)];
      return line(n, k) + line(...r.ints(n, 1, k)) + lines(tree(r, n, r.pick([1, 2, 10])));
    },
    tests: (r) => {
      const make = (n: number, k: number, span: number, kind: () => number) => line(n, k) + line(...Array.from({ length: n }, kind)) + lines(tree(r, n, span));
      const n = 20_000;
      return [
        '1 1\n1\n', '2 1\n1 1\n2 1\n', '2 2\n1 2\n1 2\n', make(25, 3, 2, () => r.int(1, 3)), make(n, 20, 1, () => r.int(1, 20)), make(n, 20, 3, () => (r.next() < 0.001 ? 20 : r.int(1, 19))), make(n, 5, n, () => r.int(1, 5)), make(15_000, 20, 10, () => r.int(1, 19)),
      ];
    },
    helpers: String.raw`int n, k, full, answer = 0;
int kind[20005], below[20005];
vector<int> g[20005];

void down(int v, int p) {
    below[v] = 1 << (kind[v] - 1);
    for (int u : g[v]) if (u != p) down(u, v), below[v] |= below[u];
}

void up(int v, int p, int above) {
    if (p && above == full && below[v] == full) answer++;
    vector<int> kids;
    for (int u : g[v]) if (u != p) kids.push_back(u);
    int here = above | 1 << (kind[v] - 1);
    vector<int> right(kids.size() + 1);
    for (int i = (int)kids.size() - 1; i >= 0; i--) right[i] = right[i + 1] | below[kids[i]];
    for (int i = 0; i < (int)kids.size(); i++) up(kids[i], v, here | right[i + 1]), here |= below[kids[i]];
}`,
    ref: String.raw`cin >> n >> k;
full = (1 << k) - 1;
for (int i = 1; i <= n; i++) cin >> kind[i];
for (int i = 1; i < n; i++) {
    int a, b;
    cin >> a >> b;
    g[a].push_back(b), g[b].push_back(a);
}
down(1, 0);
up(1, 0, 0);
cout << answer << '\n';`,
  },
  {
    slug: 'paying-the-gossips',
    title: 'Paying the gossips',
    level: 'medium',
    tags: ['strongly connected components', 'graphs', 'dfs'],
    text: String.raw`A theatre wants the whole town to hear about its new play, and posters are out of fashion. Everybody in town tells every piece of news to certain other people, who pass it on in the same way. The theatre can also start the news itself: person $i$ agrees to come to a rehearsal, and to spread the word as usual, for $c_i$ coins.

What is the smallest amount that makes sure all $n$ people hear about the play?`,
    input: String.raw`The first line contains the number of people $n$ and the number of links $m$. The second line contains $c_1, \dots, c_n$. Each of the next $m$ lines contains $a$ and $b$: person $a$ tells all news to person $b$. This does not mean that $b$ tells $a$ anything.`,
    output: 'The smallest number of coins.',
    limits: String.raw`- $1 \le n \le 10^4$
- $0 \le m \le 2 \cdot 10^4$
- $1 \le c_i \le 10^5$, $a \ne b$`,
    editorial: String.raw`People who hear everything from each other, directly or not, form a group: a strongly connected component. Pay any one of them and the whole group knows. Between groups news flows one way only.

A group that no other group talks to cannot hear the news from outside, so somebody in it has to be paid, and the cheapest member is enough. Every other group has a group before it. Going back again and again must end, since groups cannot form a cycle, and it ends at a group without predecessors, which is paid. So all others hear the news for free. The answer is the sum of the cheapest prices over the groups with no incoming link.

Tarjan's or Kosaraju's algorithm finds the groups in $O(n + m)$. Then mark each group that has a link coming in from another group.

Paying only the people whom nobody tells anything is the natural first idea. It misses closed circles: if three people talk only among themselves, each of them does hear from somebody, but nobody ever starts. Taking the cheapest people first until all are reached also overpays.`,
    solve: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const price = v.slice(0, n);
      const out = Array.from({ length: n + 1 }, (): number[] => []);
      for (const [a, b] of pairs(v.slice(n), m)) out[a]!.push(b);
      const visit = (from: number, seen: Uint8Array, done?: number[]) => {
        const stack: Edge[] = [[from, 0]];
        seen[from] = 1;
        while (stack.length) {
          const top = stack[stack.length - 1]!;
          const u = out[top[0]]![top[1]++];
          if (u === undefined) {
            done?.push(top[0]);
            stack.pop();
          } else if (!seen[u]) {
            seen[u] = 1;
            stack.push([u, 0]);
          }
        }
      };
      const finished: number[] = [];
      const seen = new Uint8Array(n + 1);
      for (let i = 1; i <= n; i++) if (!seen[i]) visit(i, seen, finished);
      // Late finishers first: each person who is still unreached is in a group without predecessors.
      const known = new Uint8Array(n + 1);
      const starters: number[] = [];
      for (const x of finished.reverse()) {
        if (known[x]) continue;
        starters.push(x);
        visit(x, known);
      }
      // The members of such a group are exactly the people who can reach the starter.
      const back = Array.from({ length: n + 1 }, (): number[] => []);
      out.forEach((list, a) => list.forEach((b) => back[b]!.push(a)));
      return String(starters.reduce((sum, x) => sum + [...reach(back, [x])].reduce((c, y) => Math.min(c, price[y - 1]!), Infinity), 0));
    },
    brute: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const out = Array.from({ length: n + 1 }, (): number[] => []);
      for (const [a, b] of pairs(v.slice(n), m)) out[a]!.push(b);
      let best = Infinity;
      for (let mask = 1; mask < 1 << n; mask++) {
        const paid = Array.from({ length: n }, (_, i) => i + 1).filter((x) => (mask >> (x - 1)) & 1);
        if (reach(out, paid).size === n) best = Math.min(best, paid.reduce((c, x) => c + v[x - 1]!, 0));
      }
      return String(best);
    },
    samples: [
      ['6 6\n4 2 7 1 3 9\n1 2\n2 3\n3 1\n3 4\n5 4\n4 6\n', 'People 1, 2 and 3 tell each other everything, so pay person 2. Nobody tells person 5 anything. Total $2 + 3$.'],
      ['2 2\n8 6\n1 2\n2 1\n'],
    ],
    small: (r) => {
      const n = r.int(1, 7);
      const e = n === 1 ? [] : randomEdges(r, n, r.int(0, 10));
      return line(n, e.length) + line(...r.ints(n, 1, 9)) + lines(e);
    },
    tests: (r) => {
      const n = 10_000;
      const make = (e: Edge[]) => {
        const id = labels(r, n);
        return line(n, e.length) + line(...r.ints(n, 1, 1e5)) + lines(shuffle(r, e).map(([a, b]) => [id[a - 1]!, id[b - 1]!]));
      };
      const rings = (size: number, links: number): Edge[] => [
        ...Array.from({ length: n }, (_, i): Edge => [i + 1, i % size === size - 1 ? i + 2 - size : i + 2]),
        ...Array.from({ length: links }, (): Edge => {
          const b = r.int(size + 1, n);
          return [r.int(1, b - ((b - 1) % size) - 1), b];
        }),
      ];
      return [
        '1 0\n5\n', '3 0\n1 2 3\n', '3 2\n9 1 1\n1 2\n1 3\n', '4 4\n5 4 3 2\n1 2\n2 1\n3 4\n4 3\n', make(rings(n, 0)), make(rings(5, 1500)), make(rings(100, 60)), make(randomEdges(r, n, 12_000)), make(randomEdges(r, n, 20_000)), make(Array.from({ length: n - 1 }, (_, i): Edge => [i + 1, i + 2])),
      ];
    },
    helpers: String.raw`int tin[10005], low[10005], group_[10005], timer_ = 0, groups = 0;
vector<int> g[10005], st;

void dfs(int v) {
    tin[v] = low[v] = ++timer_;
    st.push_back(v);
    for (int u : g[v]) {
        if (!tin[u]) dfs(u);
        if (!group_[u]) low[v] = min(low[v], low[u]);
    }
    if (low[v] != tin[v]) return;
    groups++;
    while (!group_[v]) group_[st.back()] = groups, st.pop_back();
}`,
    ref: String.raw`int n, m;
cin >> n >> m;
vector<int> c(n + 1);
for (int i = 1; i <= n; i++) cin >> c[i];
while (m--) {
    int a, b;
    cin >> a >> b;
    g[a].push_back(b);
}
for (int i = 1; i <= n; i++) if (!tin[i]) dfs(i);
vector<int> cheapest(groups + 1, INT_MAX), told(groups + 1);
for (int i = 1; i <= n; i++) {
    cheapest[group_[i]] = min(cheapest[group_[i]], c[i]);
    for (int u : g[i]) if (group_[u] != group_[i]) told[group_[u]] = 1;
}
ll total = 0;
for (int i = 1; i <= groups; i++) if (!told[i]) total += cheapest[i];
cout << total << '\n';`,
  },
  {
    slug: 'main-and-backup-cables',
    title: 'Main and backup cables',
    level: 'hard',
    tags: ['trees', 'graphs', 'dfs'],
    text: String.raw`The $n$ stations of a research base are connected by $n - 1$ main cables, just enough to join them all. In addition there are $m$ backup cables, each between two stations. A message can use any cables that are intact.

A test cuts exactly **one main cable and one backup cable** at the same time. For how many of the $(n - 1) \cdot m$ possible choices do some stations lose contact with others?`,
    input: String.raw`The first line contains $n$ and $m$. Each of the next $n - 1$ lines contains the two stations joined by a main cable. Each of the next $m$ lines contains the two different stations joined by a backup cable. Backup cables may run in parallel to main cables or to each other.`,
    output: 'The number of choices after which the base is no longer connected.',
    limits: String.raw`- $2 \le n \le 2 \cdot 10^4$
- $1 \le m \le 2 \cdot 10^4$`,
    editorial: String.raw`Fix the main cable that is cut. The tree falls into two sides, and what matters is how many backup cables cross from one side to the other, say $x$. If $x = 0$, contact is lost whatever backup cable goes, which gives $m$ choices. If $x = 1$, only cutting that one backup cable does it, 1 choice. If $x \ge 2$, none does.

A backup cable between $a$ and $b$ crosses exactly those main cables that lie on the tree path from $a$ to $b$. So we need, for every tree edge, how many of the $m$ paths run over it. Walking along every path costs up to $O(nm)$. Instead write differences at the ends: add 1 at $a$, add 1 at $b$ and subtract 2 at their lowest common ancestor. Then the sum over the subtree of $v$ is the number of paths using the edge above $v$. With binary lifting for the common ancestors the whole solution is $O((n + m) \log n)$.

The answer reaches $4 \cdot 10^8$, and a chain of 20000 stations breaks recursive solutions in languages with a small stack.

Looking for bridges in the complete network finds the case $x = 0$ only.`,
    solve: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const g = adjacency(n, pairs(v, n - 1));
      // Each backup cable gets a random 52-bit mark at both ends. The marks in a subtree cancel out
      // unless exactly one end is inside, so one crossing cable shows up as its own mark.
      let state = 12345n;
      const rand = () => {
        state = (state * 6364136223846793005n + 1442695040888963407n) & 0xffffffffffffffffn;
        return Number(state >> 38n);
      };
      const hi = new Int32Array(n + 1);
      const lo = new Int32Array(n + 1);
      const marks = new Set<number>();
      for (const ends of pairs(v.slice(2 * n - 2), m)) {
        const [x, y] = [rand(), rand()];
        marks.add(x * 2 ** 26 + y);
        for (const e of ends) {
          hi[e]! ^= x;
          lo[e]! ^= y;
        }
      }
      const parent = new Int32Array(n + 1);
      const order = [1];
      for (const x of order) {
        for (const y of g[x]!) {
          if (y === parent[x]) continue;
          parent[y] = x;
          order.push(y);
        }
      }
      let total = 0;
      for (const x of order.slice(1).reverse()) {
        const mark = hi[x]! * 2 ** 26 + lo[x]!;
        total += mark === 0 ? m : marks.has(mark) ? 1 : 0;
        hi[parent[x]!]! ^= hi[x]!;
        lo[parent[x]!]! ^= lo[x]!;
      }
      return String(total);
    },
    brute: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const e = pairs(v, n - 1 + m);
      let total = 0;
      for (let i = 0; i < n - 1; i++) for (let j = n - 1; j < e.length; j++) if (reach(adjacency(n, e.filter((_, t) => t !== i && t !== j)), [1]).size < n) total++;
      return String(total);
    },
    samples: [
      ['4 2\n1 2\n2 3\n2 4\n1 3\n3 1\n', 'Cutting the main cable to station 4 is enough, whichever backup cable goes: 2 choices. The other main cables are protected twice.'],
      ['3 1\n1 2\n2 3\n1 3\n', 'The single backup cable is needed for both main cables.'],
    ],
    small: (r) => {
      const [n, m] = [r.int(2, 8), r.int(1, 5)];
      return line(n, m) + lines(tree(r, n, r.pick([1, 2, 8]))) + lines(randomEdges(r, n, m));
    },
    tests: (r) => {
      const make = (n: number, m: number, span: number) => line(n, m) + lines(tree(r, n, span)) + lines(randomEdges(r, n, m));
      const n = 20_000;
      const chain = Array.from({ length: n - 1 }, (_, i): Edge => [i + 1, i + 2]);
      const hops = Array.from({ length: 9000 }, (): Edge => {
        const a = r.int(1, n - 4);
        return r.int(0, 1) ? [a, a + r.int(1, 4)] : [a + r.int(1, 4), a];
      });
      return ['2 1\n1 2\n1 2\n', '2 2\n1 2\n1 2\n2 1\n', '5 1\n1 2\n1 3\n1 4\n1 5\n2 3\n', make(40, 15, 4), make(10_000, 10_000, 10_000), line(n, hops.length) + lines(shuffle(r, [...chain])) + lines(hops), line(3000, 1) + lines(chain.slice(0, 2999)) + '3000 1\n', make(6000, 20_000, 1), make(10_000, 3000, 3)];
    },
    helpers: String.raw`int up[15][20005], depth_[20005], sum[20005];
vector<int> g[20005];

void dfs(int v, int p) {
    up[0][v] = p;
    for (int k = 1; k < 15; k++) up[k][v] = up[k - 1][up[k - 1][v]];
    for (int u : g[v]) if (u != p) depth_[u] = depth_[v] + 1, dfs(u, v);
}

int lca(int a, int b) {
    if (depth_[a] < depth_[b]) swap(a, b);
    for (int k = 14; k >= 0; k--) if (depth_[a] - (1 << k) >= depth_[b]) a = up[k][a];
    if (a == b) return a;
    for (int k = 14; k >= 0; k--) if (up[k][a] != up[k][b]) a = up[k][a], b = up[k][b];
    return up[0][a];
}

ll n, m, total = 0;

int collect(int v, int p) {
    int x = sum[v];
    for (int u : g[v]) if (u != p) x += collect(u, v);
    if (p) total += x == 0 ? m : x == 1;
    return x;
}`,
    ref: String.raw`cin >> n >> m;
for (int i = 1; i < n; i++) {
    int a, b;
    cin >> a >> b;
    g[a].push_back(b), g[b].push_back(a);
}
dfs(1, 0);
for (int i = 0; i < m; i++) {
    int a, b;
    cin >> a >> b;
    sum[a]++, sum[b]++, sum[lca(a, b)] -= 2;
}
collect(1, 0);
cout << total << '\n';`,
  },
  {
    slug: 'skipping-a-generation',
    title: 'Skipping a generation',
    level: 'easy',
    tags: ['trees', 'arrays', 'hash table'],
    text: String.raw`In a family chronicle every person has a number, and for each person it gives the eye colour and the number of the mother, if she is in the book. People are listed in no particular order.

The chronicler is fascinated by eye colours that skip a generation: a person has the same eye colour as their mother's mother, but the mother's own colour is different. How many **grandmothers** in the book have at least one grandchild for whom this is true?`,
    input: String.raw`The first line contains the number of people $n$. Each of the next $n$ lines describes one person, starting with person 1: the number of the mother, or 0 if she is not in the book, and a lowercase letter for the eye colour.`,
    output: 'The number of such grandmothers.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- Nobody is their own ancestor`,
    editorial: String.raw`For person $i$ with mother $m = m_i$ and grandmother $g = m_m$, the check takes three comparisons: $g$ exists, the colours of $i$ and $g$ are equal, and the colour of $m$ is different. So one pass over all people finds every case.

The question asks for grandmothers, not for grandchildren. Mark $g$ whenever the check succeeds and count the marked people in the end. Counting successes directly would count a grandmother with three such grandchildren three times.

The other traps are in the details. The people are in no particular order, so a mother may be described further down; read everything first and only then look at anybody's mother. If the mother is missing from the book, there is no grandmother to ask about. Storing the letters with an extra entry 0 whose mother is again 0 makes both cases safe, as long as $g = 0$ is rejected at the end. The whole solution is $O(n)$, while searching the book for the children of each woman would take $O(n^2)$.`,
    solve: (s) => {
      const people = s.trim().split('\n').slice(1).map((x) => x.split(' ') as [string, string]);
      const marked = new Set<string>();
      for (const [mother, color] of people) {
        const m = people[+mother - 1];
        const g = m && people[+m[0] - 1];
        if (g && g[1] === color && m[1] !== color) marked.add(m[0]);
      }
      return String(marked.size);
    },
    samples: [
      ['6\n3 b\n3 g\n4 g\n0 b\n3 b\n1 g\n', 'Person 4 has the grandchildren 1, 2 and 5 through person 3. Two of them share her colour, but she counts once. Person 6 has the colour of grandmother 3, and mother 1 has not.'],
      ['3\n0 a\n1 a\n2 a\n', 'The mother has the same colour, so nothing was skipped.'],
    ],
    small: (r) => {
      const n = r.int(1, 9);
      const id = labels(r, n);
      const rows = Array<(number | string)[]>(n);
      id.forEach((x, i) => (rows[x - 1] = [i && r.int(0, 5) ? id[r.int(Math.max(0, i - 3), i - 1)]! : 0, r.pick(['a', 'b'])]));
      return line(n) + lines(rows);
    },
    tests: (r) => {
      const n = 30_000;
      const make = (mother: (i: number) => number, colors: string) => {
        const id = labels(r, n);
        const rows = Array<(number | string)[]>(n);
        id.forEach((x, i) => (rows[x - 1] = [id[mother(i)] ?? 0, r.pick([...colors])]));
        return line(n) + lines(rows);
      };
      return [
        '1\n0 x\n', '3\n2 b\n3 g\n0 b\n', '4\n0 q\n0 q\n0 q\n0 q\n', '5\n0 a\n1 b\n2 a\n2 a\n2 b\n', make((i) => i - 1, 'ab'), make((i) => Math.floor((i - 1) / 2), 'abc'), make((i) => (i < 100 ? -1 : r.int(0, i - 1)), 'abcdefghijklmnopqrstuvwxyz'), make((i) => i - r.int(1, 5000), 'bg'),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<vector<int>> kids(n + 1);
vector<char> color(n + 1);
for (int i = 1; i <= n; i++) {
    int m;
    cin >> m >> color[i];
    kids[m].push_back(i);
}
int cnt = 0;
for (int g = 1; g <= n; g++) {
    bool found = false;
    for (int m : kids[g]) if (color[m] != color[g]) for (int i : kids[m]) found |= color[i] == color[g];
    cnt += found;
}
cout << cnt << '\n';`,
  },
  {
    slug: 'islands-at-every-tide',
    title: 'Islands at every tide',
    level: 'medium',
    tags: ['union find', 'grid', 'offline queries', 'sorting'],
    text: String.raw`A shallow bay is mapped as a grid with the height of the ground in every square. When the tide stands at level $t$, all squares of height **at most** $t$ are under water, no matter where they are. The dry squares form islands: squares that share a side belong to the same island.

For each of $q$ tide levels, how many islands does the bay have?`,
    input: String.raw`The first line contains $h$, $w$ and $q$. Each of the next $h$ lines contains $w$ heights. The last line contains the $q$ tide levels.`,
    output: String.raw`One line with $q$ integers: the numbers of islands for the tide levels, in the order of the input.`,
    limits: String.raw`- $1 \le h, w \le 120$
- $1 \le q \le 10^4$
- All heights and levels are between 0 and $10^6$`,
    editorial: String.raw`Flooding the grid anew for every level costs $O(hwq)$, more than $10^8$ steps with a large constant. We want to reuse work between levels.

While water rises, islands shrink, split and vanish, and splitting is hard to follow. Let the water **fall** instead. Then squares only appear, and each new square starts as an island of its own and may join up to four neighbours that are already dry. Joining is what union find does well: the island count goes up by one for the new square and down by one for every union that really joins two different islands.

So sort the squares by height from high to low and the levels from high to low as well. For each level add all squares with height greater than the level, then store the current count at the position of that level in the input. The cost is $O(hw \log(hw) + q \log q)$.

Details: squares of height exactly $t$ are flooded. Two dry neighbours may already belong to the same island, for instance when a ring closes, and then the count must not drop. Remember to answer in the original order.`,
    solve: (s) => {
      const [h, w, q, ...v] = nums(s) as [number, number, number, ...number[]];
      const a = v.slice(0, h * w);
      const up = Int32Array.from(a, () => -1);
      const find = (x: number) => {
        while (up[x] !== x) x = up[x] = up[up[x]!]!;
        return x;
      };
      const cells = a.map((_, i) => i).sort((x, y) => a[y]! - a[x]!);
      const levels = v.slice(h * w);
      const answer = Array<number>(q).fill(0);
      let [next, islands] = [0, 0];
      for (const i of levels.map((_, i) => i).sort((x, y) => levels[y]! - levels[x]!)) {
        while (next < cells.length && a[cells[next]!]! > levels[i]!) {
          const c = cells[next++]!;
          up[c] = c;
          islands++;
          for (const u of [c - w, c + w, c % w ? c - 1 : -1, c % w < w - 1 ? c + 1 : -1]) {
            if (u < 0 || u >= a.length || up[u]! < 0 || find(u) === find(c)) continue;
            up[find(u)] = find(c);
            islands--;
          }
        }
        answer[i] = islands;
      }
      return answer.join(' ');
    },
    brute: (s) => {
      const [h, w, , ...v] = nums(s) as [number, number, number, ...number[]];
      return v
        .slice(h * w)
        .map((t) => {
          const dry = v.slice(0, h * w).map((x) => x > t);
          let count = 0;
          const flood = (i: number, j: number) => {
            if (i < 0 || j < 0 || i >= h || j >= w || !dry[i * w + j]) return;
            dry[i * w + j] = false;
            [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]].forEach(([a, b]) => flood(a!, b!));
          };
          for (let c = 0; c < h * w; c++) {
            if (!dry[c]) continue;
            count++;
            flood(Math.floor(c / w), c % w);
          }
          return count;
        })
        .join(' ');
    },
    samples: [
      ['3 4 4\n5 1 4 4\n5 2 1 3\n6 3 3 5\n0 3 1 6\n', 'At level 3 the left column, the top right pair and the bottom right square are dry. At level 1 everything dry is still connected.'],
      ['1 3 2\n7 7 7\n7 6\n'],
    ],
    small: (r) => {
      const [h, w, q] = [r.int(1, 4), r.int(1, 4), r.int(1, 5)];
      const hi = r.pick([2, 5, 9]);
      return line(h, w, q) + lines(Array.from({ length: h }, () => r.ints(w, 0, hi))) + line(...r.ints(q, 0, hi));
    },
    tests: (r) => {
      const make = (h: number, w: number, q: number, hi: number, f: (i: number, j: number) => number) =>
        line(h, w, q) + lines(Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, j) => f(i, j)))) + line(...r.ints(q, 0, hi));
      return [
        '1 1 2\n0\n0 1000000\n', '1 1 2\n1\n1 0\n', '3 3 3\n2 2 2\n2 1 2\n2 2 2\n0 1 2\n', make(120, 120, 10_000, 1e6, () => r.int(0, 1e6)), make(120, 120, 10_000, 99, () => r.int(0, 99)),
        make(120, 120, 5000, 1000, (i, j) => ((i + j) % 2 ? 0 : r.int(1, 1000))), make(120, 120, 5000, 400, (i, j) => Math.round(200 + 150 * Math.sin(i / 6) * Math.cos(j / 5)) + r.int(0, 20)), make(1, 120, 200, 50, () => r.int(0, 50)), make(120, 119, 100, 5, (i, j) => (i % 2 && j % 2 ? 0 : 5)),
      ];
    },
    helpers: String.raw`int up[14405];

int find_(int x) {
    while (up[x] != x) x = up[x] = up[up[x]];
    return x;
}`,
    ref: String.raw`int h, w, q;
cin >> h >> w >> q;
int n = h * w;
vector<int> a(n), joins;
for (int &x : a) cin >> x;
// A border between two squares is dry as long as both are. Islands = dry squares - edges of a spanning forest.
vector<array<int, 3>> e;
for (int v = 0; v < n; v++) {
    if (v % w < w - 1) e.push_back({min(a[v], a[v + 1]), v, v + 1});
    if (v + w < n) e.push_back({min(a[v], a[v + w]), v, v + w});
}
sort(e.rbegin(), e.rend());
iota(up, up + n, 0);
for (auto [x, u, v] : e) if (find_(u) != find_(v)) up[find_(u)] = find_(v), joins.push_back(x);
sort(joins.begin(), joins.end());
sort(a.begin(), a.end());
auto above = [](const vector<int> &x, int t) { return x.end() - upper_bound(x.begin(), x.end(), t); };
for (int i = 0; i < q; i++) {
    int t;
    cin >> t;
    cout << above(a, t) - above(joins, t) << " \n"[i == q - 1];
}`,
  },
  {
    slug: 'the-dearest-leg-counts-twice',
    title: 'The dearest leg counts twice',
    level: 'hard',
    tags: ['shortest path', 'graphs', 'heap'],
    text: String.raw`A courier plans a trip from town 1 to town $n$. Every road has a toll. On top of the tolls, the courier must buy insurance for the parcel, and the insurer asks for as much as the **most expensive single toll** on the trip.

So a trip with tolls 3, 5 and 2 costs $3 + 5 + 2 + 5 = 15$. What does the cheapest trip cost?`,
    input: String.raw`The first line contains the number of towns $n$ and the number of roads $m$. Each of the next $m$ lines contains $a$, $b$ and $c$: a road between the towns $a$ and $b$ with toll $c$, usable in both directions.`,
    output: String.raw`The smallest total cost, or $-1$ if town $n$ cannot be reached.`,
    limits: String.raw`- $2 \le n \le 200$
- $1 \le m \le 800$
- $1 \le c \le 10^6$, $a \ne b$`,
    editorial: String.raw`An ordinary shortest path search fails, since the cheapest way to a town may contain an expensive road that spoils the insurance later on. A route to a town is described by two numbers, its sum and its maximum, and neither alone decides.

Fix the maximum first. Suppose the insurance is limited to $L$: only roads with toll at most $L$ may be used. Among these, take the smallest sum $D(L)$ with Dijkstra. The candidate $D(L) + L$ is never too good to be true, because the real maximum on that route is at most $L$. And for the best trip, with maximum $L^*$, the candidate $D(L^*) + L^*$ is at most its cost. So the answer is the minimum of $D(L) + L$ over all tolls $L$ that occur.

This takes at most 800 runs of Dijkstra on 800 roads, $O(m^2 \log m)$. Alternatively, search over pairs of town and largest toll so far, with at most $200 \cdot 800$ states.

A tempting shortcut is to find the shortest path in a graph where one freely chosen road is paid twice. The minimum then chooses the **cheapest** road for doubling, not the dearest one.`,
    solve: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const g = Array.from({ length: n + 1 }, (): Edge[] => []);
      for (let i = 0; i < m; i++) {
        const [a, b, c] = v.slice(3 * i, 3 * i + 3) as [number, number, number];
        g[a]!.push([b, c]);
        g[b]!.push([a, c]);
      }
      let best = Infinity;
      for (const most of new Set(v.filter((_, i) => i % 3 === 2))) {
        const d = Array<number>(n + 1).fill(Infinity);
        d[1] = 0;
        const open = new Set([1]);
        while (open.size) {
          let x = 0;
          for (const y of open) if (x === 0 || d[y]! < d[x]!) x = y;
          open.delete(x);
          for (const [y, c] of g[x]!) {
            if (c > most || d[x]! + c >= d[y]!) continue;
            d[y] = d[x]! + c;
            open.add(y);
          }
        }
        best = Math.min(best, d[n]! + most);
      }
      return String(best === Infinity ? -1 : best);
    },
    brute: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const roads = Array.from({ length: m }, (_, i) => v.slice(3 * i, 3 * i + 3) as [number, number, number]);
      const go = (x: number, seen: number[], sum: number, most: number): number => {
        if (x === n) return sum + most;
        return Math.min(
          Infinity,
          ...roads.flatMap(([a, b, c]) => {
            if (a !== x && b !== x) return [];
            const y = a + b - x;
            return seen.includes(y) ? [] : [go(y, [...seen, y], sum + c, Math.max(most, c))];
          }),
        );
      };
      const best = go(1, [1], 0, 0);
      return String(best === Infinity ? -1 : best);
    },
    samples: [
      ['4 5\n1 2 5\n2 4 4\n1 3 2\n3 2 4\n1 4 9\n', 'Three trips have tolls of 9, 9 and 10 in total. With insurance they cost $9 + 5$, $9 + 9$ and $10 + 4$.'],
      ['3 1\n1 2 7\n'],
    ],
    small: (r) => {
      const [n, m] = [r.int(2, 6), r.int(1, 9)];
      return line(n, m) + lines(randomEdges(r, n, m).map((e) => [...e, r.int(1, r.pick([3, 10, 20]))]));
    },
    tests: (r) => {
      const make = (n: number, e: [number, number, number][]) => line(n, e.length) + lines(shuffle(r, e));
      // Parallel choices: one dear road or a detour of cheap ones, for every step.
      const steps: [number, number, number][] = [];
      for (let i = 1; i < 200; i++) {
        steps.push([i, i + 1, 1000 + 40 * i]);
        for (let j = 1; j <= 3; j++) if (i + j <= 200) steps.push([i, i + j, r.int(300 * j, 6000 * j)]);
      }
      const layers = Array.from({ length: 780 }, (_, i): [number, number, number] => {
        const a = i < 195 ? i + 1 : r.int(1, 195);
        const d = r.int(1, 5);
        return [a, a + d, Math.round(200_000 / r.int(1, 40)) * d];
      });
      return [
        '2 1\n2 1 1000000\n', '2 3\n1 2 5\n1 2 4\n2 1 6\n', '4 2\n1 2 3\n3 4 3\n', '5 5\n1 5 100\n1 2 30\n2 3 30\n3 4 30\n4 5 30\n', make(200, steps), make(200, layers),
        make(200, randomEdges(r, 200, 800).map(([a, b]) => [a, b, r.int(1, 1e6)])), make(200, Array.from({ length: 199 }, (_, i) => [i + 1, i + 2, 1e6])), make(60, randomEdges(r, 60, 800).map(([a, b]) => [a, b, 2000 + 60 * Math.abs(a - b) ** 2 + r.int(0, 500)])),
      ];
    },
    ref: String.raw`int n, m;
cin >> n >> m;
vector<vector<pair<int, int>>> g(n + 1);
vector<int> toll = {0};
while (m--) {
    int a, b, c;
    cin >> a >> b >> c;
    g[a].push_back({b, c}), g[b].push_back({a, c});
    toll.push_back(c);
}
sort(toll.begin(), toll.end());
toll.erase(unique(toll.begin(), toll.end()), toll.end());
for (auto &x : g) for (auto &[u, c] : x) c = lower_bound(toll.begin(), toll.end(), c) - toll.begin();
int k = toll.size();
// State: town and the index of the dearest toll so far.
vector<ll> d((n + 1) * k, LLONG_MAX);
priority_queue<pair<ll, int>, vector<pair<ll, int>>, greater<>> q;
q.push({d[k] = 0, k});
ll best = LLONG_MAX;
while (!q.empty()) {
    auto [x, s] = q.top();
    q.pop();
    if (x > d[s]) continue;
    int v = s / k, most = s % k;
    if (v == n) {
        best = min(best, x + toll[most]);
        continue;
    }
    for (auto [u, c] : g[v]) {
        int to = u * k + max(most, c);
        if (x + toll[c] < d[to]) q.push({d[to] = x + toll[c], to});
    }
}
cout << (best == LLONG_MAX ? -1 : best) << '\n';`,
  },
];
