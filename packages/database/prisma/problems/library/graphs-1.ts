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

export const graphs1: LibraryProblem[] = [
  {
    slug: 'the-letter-that-came-back',
    title: 'The letter that came back',
    level: 'easy',
    tags: ['graphs', 'simulation'],
    text: String.raw`Nobody in the village opens letters any more. The resident of house $i$ sends every letter that arrives on to house $f_i$, which may even be house $i$ itself. Each house puts its own stamp on a letter when it arrives.

A letter is delivered to house $s$. Sooner or later it arrives at a house whose stamp it already carries, and the postman throws it away there. Which house is that, and how many times was the letter sent on before it was thrown away?`,
    input: String.raw`The first line contains $n$ and $s$. The second line contains $f_1, \dots, f_n$.`,
    output: 'Two integers: the house where the letter is thrown away, and how many times it was sent on.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $1 \le s, f_i \le n$`,
    editorial: String.raw`Follow the letter and remember which houses have stamped it. There are only $n$ houses, so after at most $n$ steps it must arrive somewhere for the second time. Each step costs $O(1)$ with an array of flags, which gives $O(n)$ in total.

The tempting mistake is to wait until the letter returns to $s$. That need not ever happen: the route has the shape of the Greek letter rho, a tail that leads into a loop, and $s$ may be on the tail. The house we look for is the entrance of the loop. Searching a list of visited houses instead of an array of flags is correct but takes $O(n^2)$, which is too slow when the tail and the loop are long.

It can even be done without extra memory: two pointers with different speeds meet inside the loop, and restarting one of them from $s$ makes them meet again at the entrance.`,
    solve: (s) => {
      const [n, start, ...f] = nums(s) as [number, number, ...number[]];
      const stamped = Array<boolean>(n + 1).fill(false);
      let [at, sent] = [start, 0];
      while (!stamped[at]) {
        stamped[at] = true;
        at = f[at - 1]!;
        sent++;
      }
      return `${at} ${sent}`;
    },
    samples: [
      ['5 1\n2 3 4 2 1\n', 'The letter visits 1, 2, 3, 4 and arrives at 2 again. It never comes back to house 1.'],
      ['3 2\n1 2 3\n', 'Resident 2 sends the letter to their own house.'],
    ],
    small: (r) => {
      const n = r.int(1, 8);
      return line(n, r.int(1, n)) + line(...r.ints(n, 1, n));
    },
    tests: (r) => {
      const n = 30_000;
      /** A route through all houses in random order whose last house sends the letter to the one at position `back`. */
      const rho = (back: number) => {
        const id = labels(r, n);
        const f = Array<number>(n).fill(1);
        id.forEach((x, i) => (f[x - 1] = i + 1 < n ? id[i + 1]! : id[back]!));
        return line(n, id[0]!) + line(...f);
      };
      return ['1 1\n1\n', '2 1\n2 1\n', '6 6\n1 1 2 3 4 5\n', '7 3\n2 3 1 4 4 4 4\n', rho(0), rho(n - 1), rho(20_000), line(n, 1) + line(...r.ints(n, 1, n))];
    },
    ref: String.raw`int n, s;
cin >> n >> s;
vector<int> f(n + 1);
for (int i = 1; i <= n; i++) cin >> f[i];
int slow = f[s], fast = f[f[s]];
while (slow != fast) slow = f[slow], fast = f[f[fast]];
int tail = 0, loop = 1;
for (slow = s; slow != fast; slow = f[slow], fast = f[fast]) tail++;
for (int x = f[slow]; x != slow; x = f[x]) loop++;
cout << slow << ' ' << tail + loop << '\n';`,
  },
  {
    slug: 'two-ink-spills',
    title: 'Two ink spills',
    level: 'medium',
    tags: ['bfs', 'grid', 'graphs'],
    text: String.raw`A drop of red ink and a drop of blue ink fall on a tiled table at the same moment. Every minute each stained tile stains all **dry** tiles that share a side with it, passing on its own colour. A tile that is reached by different colours in the same minute turns purple, and purple tiles pass on purple. A stained tile never changes its colour again. Raised tiles stop the ink.

When nothing changes any more, how many tiles are red, blue and purple?`,
    input: String.raw`The first line contains $h$ and $w$. Each of the next $h$ lines contains $w$ characters: a dot for a dry tile, # for a raised one, and exactly one R and one B where the drops fall.`,
    output: 'Three integers: the numbers of red, blue and purple tiles. The two starting tiles count.',
    limits: String.raw`- $1 \le h, w \le 200$
- $h \cdot w \ge 2$`,
    editorial: String.raw`Let $r(v)$ and $b(v)$ be the shortest distances from the two drops to tile $v$, ignoring the other colour. The claim is that $v$ ends up red when $r(v) < b(v)$, blue when $r(v) > b(v)$ and purple when they are equal and finite.

Why does the other colour never get in the way? Take $v$ with $r(v) < b(v)$ and the previous tile $u$ on a shortest red route. Then $b(u) \ge b(v) - 1 > r(v) - 1 = r(u)$, so $u$ is red as well, and by induction the whole route is. The same argument with equal distances shows that a purple tile gets both colours, or purple, in the right minute.

So two breadth first searches and one comparison per tile are enough: $O(hw)$. A single search with both drops in the queue also works, but only if it finishes a whole minute before fixing colours. Colouring a tile as soon as the first neighbour leaves the queue loses the purple ones.`,
    solve: (s) => {
      const g = readGrid(s);
      const [h, w] = [g.length, g[0]!.length];
      const all = g.join('');
      const from = (c: string) => {
        const d = new Int32Array(h * w).fill(-1);
        const q = [all.indexOf(c)];
        d[q[0]!] = 0;
        for (const v of q) {
          const x = v % w;
          for (const u of [v - w, v + w, x ? v - 1 : -1, x < w - 1 ? v + 1 : -1]) {
            if (u >= 0 && u < h * w && d[u]! < 0 && all[u] !== '#') {
              d[u] = d[v]! + 1;
              q.push(u);
            }
          }
        }
        return d;
      };
      const [a, b] = [from('R'), from('B')];
      const count = [0, 0, 0];
      a.forEach((x, i) => {
        const y = b[i]!;
        if (x < 0 && y < 0) return;
        count[x === y ? 2 : y < 0 || (x >= 0 && x < y) ? 0 : 1]!++;
      });
      return count.join(' ');
    },
    brute: (s) => {
      let g = readGrid(s).map((x) => [...x]);
      for (let changed = true; changed; ) {
        changed = false;
        const next = g.map((x) => [...x]);
        g.forEach((row, i) =>
          row.forEach((c, j) => {
            if (c !== '.') return;
            const near = new Set([g[i - 1]?.[j], g[i + 1]?.[j], row[j - 1], row[j + 1]].filter((x) => x && 'RBP'.includes(x)));
            if (near.size === 0) return;
            next[i]![j] = near.size > 1 ? 'P' : [...near][0]!;
            changed = true;
          }),
        );
        g = next;
      }
      return ['R', 'B', 'P'].map((c) => g.flat().filter((x) => x === c).length).join(' ');
    },
    samples: [
      ['3 5\nR...B\n.....\n.....\n', 'The middle column is reached by both colours at the same time.'],
      ['3 4\nR.#.\n..#.\n##B.\n', 'The raised tiles keep the colours apart.'],
    ],
    small: (r) => {
      for (;;) {
        const [h, w] = [r.int(1, 5), r.int(1, 6)];
        if (h * w < 2) continue;
        const c = shuffle(r, ['R', 'B', ...r.string(h * w - 2, '....#')]).join('');
        return show(Array.from({ length: h }, (_, i) => c.slice(i * w, i * w + w)));
      }
    },
    tests: (r) => {
      const place = (g: string[], a: Edge, b: Edge) => {
        const c = g.map((x) => [...x]);
        c[a[0]]![a[1]] = 'R';
        c[b[0]]![b[1]] = 'B';
        return show(c.map((x) => x.join('')));
      };
      const snake = Array.from({ length: 199 }, (_, i) => (i % 2 === 0 ? '.'.repeat(199) : i % 4 === 1 ? `${'#'.repeat(198)}.` : `.${'#'.repeat(198)}`));
      return [
        '1 2\nRB\n', '1 5\nR#..B\n', '1 5\nR...B\n', '3 3\nR.B\n.#.\n...\n',
        place(grid(r, 200, 200, '.'), [0, 0], [199, 199]), place(snake, [0, 0], [198, 198]), place(grid(r, 200, 200, '...#'), [100, 40], [100, 160]), place(grid(r, 199, 200, '....#'), [3, 3], [190, 100]), place(grid(r, 200, 200, '.##'), [10, 10], [150, 10]),
      ];
    },
    ref: String.raw`int h, w;
cin >> h >> w;
vector<string> g(h);
for (auto &x : g) cin >> x;
vector<vector<int>> col(h, vector<int>(w)), got = col;
vector<pair<int, int>> now, next;
for (int i = 0; i < h; i++) for (int j = 0; j < w; j++)
    if (g[i][j] == 'R' || g[i][j] == 'B') col[i][j] = g[i][j] == 'R' ? 1 : 2, now.push_back({i, j});
int cnt[4] = {0, 1, 1, 0};
while (!now.empty()) {
    next.clear();
    for (auto [i, j] : now) for (auto [a, b] : {pair{i - 1, j}, {i + 1, j}, {i, j - 1}, {i, j + 1}}) {
        if (a < 0 || b < 0 || a >= h || b >= w || g[a][b] == '#' || col[a][b]) continue;
        if (!got[a][b]) next.push_back({a, b});
        got[a][b] |= col[i][j];
    }
    for (auto [a, b] : next) col[a][b] = got[a][b], cnt[col[a][b]]++;
    swap(now, next);
}
cout << cnt[1] << ' ' << cnt[2] << ' ' << cnt[3] << '\n';`,
  },
  {
    slug: 'second-night-of-thaw',
    title: 'Second night of thaw',
    level: 'easy',
    tags: ['trees', 'graphs'],
    text: String.raw`An ice sculpture consists of $n$ glass-clear balls joined by $n - 1$ thin rods, all in one piece. When the thaw comes, warmth attacks the ends: during each night, all balls that had **at most one** rod in the evening melt, together with their rods.

How many balls melt during the second night?`,
    input: String.raw`The first line contains $n$. Each of the next $n - 1$ lines contains two integers, the balls joined by a rod.`,
    output: 'The number of balls that melt during the second night.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$`,
    editorial: String.raw`The first night takes exactly the balls with degree 0 or 1. For every other ball, count how many of its neighbours survive that night: this is the number of rods it has on the second evening. The answer is the number of surviving balls for which this count is 0 or 1. Everything is one pass over the rods to get the degrees and a second pass to count the surviving neighbours, so $O(n)$.

Two traps. The balls of one night melt at the same time, so removing them one after the other and updating degrees on the way is wrong: in a chain of three balls the middle one would seem to be an end already during the first night. And a ball may be left with no rod at all, as the centre of a star is. It melts too, which is why the rule says at most one and not exactly one. With one or two balls nothing is left for the second night and the answer is 0.`,
    solve: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const g = adjacency(n, pairs(v, n - 1));
      return String(g.filter((x) => x.length > 1 && x.filter((u) => g[u]!.length > 1).length <= 1).length);
    },
    samples: [
      ['7\n1 2\n2 3\n3 4\n4 5\n3 6\n6 7\n', 'Balls 1, 5 and 7 melt first. After that 2, 4 and 6 are ends.'],
      ['4\n1 2\n1 3\n1 4\n', 'Ball 1 is left alone and melts during the second night.'],
    ],
    small: (r) => {
      const n = r.int(1, 10);
      return line(n) + lines(tree(r, n, r.pick([1, 2, 3, 10])));
    },
    tests: (r) => {
      const make = (n: number, span: number) => line(n) + lines(tree(r, n, span));
      const n = 20_000;
      const star = Array.from({ length: n - 1 }, (_, i): Edge => [i + 2, 1]);
      const spider = Array.from({ length: n - 1 }, (_, i): Edge => (i < 9999 ? [1, i + 2] : [i + 2, i - 9997]));
      return ['1\n', '2\n1 2\n', '3\n1 2\n2 3\n', '4\n1 2\n2 3\n3 4\n', make(12, 3), make(500, 4), line(n) + lines(star), line(n) + lines(spider), make(n, n), make(n, 3)];
    },
    ref: String.raw`int n;
cin >> n;
vector<vector<int>> g(n + 1);
for (int i = 1; i < n; i++) {
    int a, b;
    cin >> a >> b;
    g[a].push_back(b), g[b].push_back(a);
}
vector<int> deg(n + 1), now;
vector<bool> gone(n + 1);
for (int v = 1; v <= n; v++) if ((deg[v] = g[v].size()) <= 1) now.push_back(v);
for (int v : now) gone[v] = true;
set<int> next;
for (int v : now) for (int u : g[v]) if (!gone[u] && --deg[u] <= 1) next.insert(u);
cout << next.size() << '\n';`,
  },
  {
    slug: 'the-worst-landslide',
    title: 'The worst landslide',
    level: 'hard',
    tags: ['graphs', 'dfs', 'trees'],
    text: String.raw`The villages of a mountain valley are joined by roads, and at the moment every village can be reached from every other one. Two villages may be joined by more than one road.

Next winter a landslide will block exactly one road. The council wants to know how bad it can get: what is the largest number of pairs of villages that can no longer reach each other after a single road is blocked?`,
    input: String.raw`The first line contains the number of villages $n$ and the number of roads $m$. Each of the next $m$ lines contains two different villages joined by a road.`,
    output: 'The largest number of unordered pairs of villages that one landslide can separate, or 0 if none can.',
    limits: String.raw`- $2 \le n \le 2 \cdot 10^4$
- $n - 1 \le m \le 3 \cdot 10^4$
- All villages are connected`,
    editorial: String.raw`Only a bridge, a road that lies on no cycle, separates anything. A bridge splits the valley into parts of $s$ and $n - s$ villages and separates $s (n - s)$ pairs, so we need all bridges together with the sizes of their sides.

Run a depth first search. Every road outside the search tree joins a village to one of its ancestors, so a tree road from $p$ down to $v$ is a bridge exactly when no other road leaves the subtree of $v$ upwards. Track this with $low(v)$, the earliest visiting time reachable from the subtree of $v$ with one extra road: the road is a bridge when $low(v) > time(p)$. One side is the subtree of $v$, whose size the same search counts. This is $O(n + m)$.

The classic slip is with double roads: skip only the **road** you came by, not every road that leads to the parent. Removing each road and searching again is $O(m^2)$ and too slow. In a language with a small call stack, use an explicit stack.`,
    solve: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const e = pairs(v, m);
      const g = Array.from({ length: n + 1 }, (): number[] => []);
      e.forEach(([a, b], i) => (g[a]!.push(i), g[b]!.push(i)));
      const other = (i: number, x: number) => (e[i]![0] === x ? e[i]![1] : e[i]![0]);
      const time = new Int32Array(n + 1);
      const up = new Int32Array(n + 1).fill(-1);
      const next = new Int32Array(n + 1);
      const order = [1];
      time[1] = 1;
      const stack = [1];
      while (stack.length) {
        const x = stack[stack.length - 1]!;
        const i = g[x]![next[x]!++];
        if (i === undefined) stack.pop();
        else {
          const y = other(i, x);
          if (time[y]) continue;
          up[y] = i;
          time[y] = order.push(y);
          stack.push(y);
        }
      }
      // Chains: each road outside the tree covers the tree roads from its lower end to its upper end.
      const covered = Array<boolean>(m).fill(false);
      const seen = Array<boolean>(n + 1).fill(false);
      for (const x of order) {
        for (const i of g[x]!) {
          let y = other(i, x);
          if (up[y] === i || up[x] === i || time[y]! < time[x]!) continue;
          seen[x] = true;
          while (!seen[y]) {
            seen[y] = true;
            covered[up[y]!] = true;
            y = other(up[y]!, y);
          }
        }
      }
      const size = new Int32Array(n + 1).fill(1);
      let best = 0;
      for (const x of order.reverse()) {
        if (x === 1) continue;
        size[other(up[x]!, x)]! += size[x]!;
        if (!covered[up[x]!]) best = Math.max(best, size[x]! * (n - size[x]!));
      }
      return String(best);
    },
    brute: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const e = pairs(v, m);
      return String(
        Math.max(
          ...e.map((_, i) => {
            const g = adjacency(n, e.filter((_, j) => j !== i));
            const seen = new Set([1]);
            for (const x of seen) for (const y of g[x]!) seen.add(y);
            return seen.size * (n - seen.size);
          }),
        ),
      );
    },
    samples: [
      ['6 6\n1 2\n2 3\n3 1\n3 4\n4 5\n4 6\n', 'Blocking the road between 3 and 4 separates $3 \\cdot 3 = 9$ pairs.'],
      ['3 4\n1 2\n2 1\n2 3\n3 2\n', 'Every road has a twin.'],
    ],
    small: (r) => {
      const n = r.int(2, 8);
      const e = shuffle(r, [...tree(r, n, r.pick([1, 2, 8])), ...randomEdges(r, n, r.int(0, 4))]);
      return line(n, e.length) + lines(e);
    },
    tests: (r) => {
      const make = (n: number, span: number, extra: Edge[]) => {
        const e = shuffle(r, [...tree(r, n, span), ...extra]);
        return line(n, e.length) + lines(e);
      };
      const n = 20_000;
      // Two dense halves, one bridge off the centre, and a long whisker.
      const halves: Edge[] = [];
      for (let i = 2; i <= 7000; i++) halves.push([i, r.int(Math.max(1, i - 50), i - 1)], [i, r.int(1, i - 1)]);
      halves.push([7001, 3500]);
      for (let i = 7002; i <= 14_000; i++) halves.push([i, r.int(Math.max(7001, i - 50), i - 1)]);
      halves.push([14_000, 7001]);
      return [
        '2 1\n1 2\n', '2 2\n1 2\n2 1\n', '5 5\n1 2\n2 3\n3 4\n4 5\n5 1\n', make(30, 3, randomEdges(r, 30, 5)), make(n, 1, []), make(n, 3, randomEdges(r, n, 40)),
        line(14_000, halves.length) + lines(shuffle(r, halves)), make(5000, 5000, randomEdges(r, 5000, 6000)),
      ];
    },
    helpers: String.raw`int n, m, timer_ = 0;
ll best = 0;
vector<pair<int, int>> g[20005];
int tin[20005], low[20005];

int dfs(int v, int came) {
    tin[v] = low[v] = ++timer_;
    int size = 1;
    for (auto [u, id] : g[v]) {
        if (id == came) continue;
        if (tin[u]) {
            low[v] = min(low[v], tin[u]);
            continue;
        }
        int s = dfs(u, id);
        size += s;
        low[v] = min(low[v], low[u]);
        if (low[u] > tin[v]) best = max(best, (ll)s * (n - s));
    }
    return size;
}`,
    ref: String.raw`cin >> n >> m;
for (int i = 0; i < m; i++) {
    int a, b;
    cin >> a >> b;
    g[a].push_back({b, i}), g[b].push_back({a, i});
}
dfs(1, -1);
cout << best << '\n';`,
  },
  {
    slug: 'two-rehearsal-rooms',
    title: 'Two rehearsal rooms',
    level: 'medium',
    tags: ['graphs', 'bfs', 'union find'],
    text: String.raw`An orchestra of $n$ musicians rehearses in two rooms, a hall and a small chamber. Some pairs of musicians cannot stand each other and must not be in the same room. The harps do not fit through the door of the chamber, so every harpist has to be in the hall.

The chamber is stuffy. What is the smallest number of musicians that have to rehearse there?`,
    input: String.raw`The first line contains $n$ and the number of feuds $m$. The second line contains $n$ characters: the $i$-th is H if musician $i$ plays the harp and V otherwise. Each of the next $m$ lines contains two different musicians who cannot stand each other.`,
    output: String.raw`The smallest number of musicians in the chamber, or $-1$ if no split is possible.`,
    limits: String.raw`- $1 \le n \le 10^4$
- $0 \le m \le 2 \cdot 10^4$
- The same feud may be listed twice`,
    editorial: String.raw`Feuds are the edges of a graph. Inside one connected component, putting a single musician in a room decides everybody else: their enemies go to the other room, the enemies of those come back, and so on. So each component has at most two arrangements, and they are mirror images. Colour the component with a breadth first search; if two enemies get the same colour, print $-1$.

Now the components are independent, which is the point of the problem. For each one, one colour class goes to the chamber. A class with a harpist is not allowed there, so take the smaller of the allowed classes, and print $-1$ when both contain a harpist. Add up the choices: $O(n + m)$.

A common mistake is to colour the whole orchestra first and compare the two totals at the end. Every component may be flipped on its own. Musicians without feuds form components of one, whose empty class is the smaller one, so they stay in the hall.`,
    solve: (s) => {
      const [head, harps, ...rest] = s.trim().split('\n') as [string, string, ...string[]];
      const [n, m] = nums(head) as [number, number];
      const g = adjacency(n, pairs(nums(rest.join(' ')), m));
      const color = new Int8Array(n + 1).fill(-1);
      let total = 0;
      for (let i = 1; i <= n; i++) {
        if (color[i]! >= 0) continue;
        color[i] = 0;
        const q = [i];
        const size = [0, 0];
        const harp = [false, false];
        for (const v of q) {
          const c = color[v]!;
          size[c]!++;
          if (harps[v - 1] === 'H') harp[c] = true;
          for (const u of g[v]!) {
            if (color[u] === c) return '-1';
            if (color[u]! < 0) {
              color[u] = 1 - c;
              q.push(u);
            }
          }
        }
        if (harp[0] && harp[1]) return '-1';
        total += harp[0] ? size[1]! : harp[1] ? size[0]! : Math.min(size[0]!, size[1]!);
      }
      return String(total);
    },
    brute: (s) => {
      const [head, harps, ...rest] = s.trim().split('\n') as [string, string, ...string[]];
      const [n, m] = nums(head) as [number, number];
      const e = pairs(nums(rest.join(' ')), m);
      let best = -1;
      for (let mask = 0; mask < 1 << n; mask++) {
        const inside = (v: number) => (mask >> (v - 1)) & 1;
        const people = Array.from({ length: n }, (_, i) => i + 1).filter(inside);
        if (e.some(([a, b]) => inside(a) === inside(b)) || people.some((v) => harps[v - 1] === 'H')) continue;
        if (best < 0 || people.length < best) best = people.length;
      }
      return String(best);
    },
    samples: [
      ['6 4\nVVVVHV\n1 2\n1 3\n1 4\n5 6\n', 'Musicians 1 and 6 go to the chamber.'],
      ['4 2\nHVVH\n1 2\n2 4\n', 'Musician 2 goes to the chamber and musician 3 can stay in the hall.'],
      ['3 2\nHVH\n1 3\n3 2\n', 'The two harpists must be in the hall but not together.'],
    ],
    small: (r) => {
      const n = r.int(1, 8);
      return line(n, n > 1 ? r.int(0, n) : 0).replace(/ (\d+)\n/, (_, m: string) => ` ${m}\n${r.string(n, 'VVVVH')}\n${lines(+m ? randomEdges(r, n, +m) : [])}`);
    },
    tests: (r) => {
      const n = 10_000;
      /** Enemies always have different parity after relabelling, so a split exists; harpists have parity 0 in each block. */
      const make = (m: number, block: number, harps: number, spoil: Edge[] = []) => {
        const id = labels(r, n);
        const h = Array<string>(n).fill('V');
        const e = Array.from({ length: m }, (): Edge => {
          const b = r.int(0, Math.floor(n / block) - 1) * block;
          const [x, y] = [b + r.int(0, Math.ceil(block / 4) - 1) * 4, b + r.int(0, block / 2 - 1) * 2 + 1];
          return r.int(0, 1) ? [id[x]!, id[y]!] : [id[y]!, id[x]!];
        });
        for (let i = 0; i < harps; i++) h[id[r.int(0, n / 2 - 1) * 2]! - 1] = 'H';
        const all = [...e, ...spoil.map(([a, b]): Edge => [id[a]!, id[b]!])];
        return line(n, all.length) + `${h.join('')}\n` + lines(all);
      };
      const path = tree(r, n, 1);
      return [
        '1 0\nH\n', '3 3\nVVV\n1 2\n2 3\n3 1\n', '2 2\nVH\n1 2\n2 1\n', '5 4\nHVHVH\n1 2\n2 3\n3 4\n4 5\n', make(12_000, 10, 0), make(12_000, 8, 800), make(19_990, n, 1),
        line(n, n - 1) + `${'V'.repeat(n)}\n` + lines(path), make(15_000, 20, 10, [[0, 1], [1, 4], [4, 0]]),
      ];
    },
    helpers: String.raw`int up[20005];

int find_(int x) {
    while (up[x] != x) x = up[x] = up[up[x]];
    return x;
}`,
    ref: String.raw`int n, m;
string harp;
cin >> n >> m >> harp;
// Node i: musician i is in the chamber. Node i + n: in the hall. Joined nodes imply each other.
iota(up, up + 2 * n, 0);
while (m--) {
    int a, b;
    cin >> a >> b;
    a--, b--;
    up[find_(a)] = find_(b + n);
    up[find_(b)] = find_(a + n);
}
vector<int> cost(2 * n), done(2 * n);
for (int i = 0; i < n; i++) cost[find_(i)] += harp[i] == 'H' ? 1000000 : 1;
int total = 0;
for (int i = 0; i < n; i++) {
    int a = find_(i), b = find_(i + n);
    int c = min(cost[a], cost[b]);
    if (a == b || c >= 1000000) {
        cout << -1 << '\n';
        return 0;
    }
    if (done[a]) continue;
    done[a] = done[b] = 1;
    total += c;
}
cout << total << '\n';`,
  },
  {
    slug: 'the-most-broken-colour',
    title: 'The most broken colour',
    level: 'easy',
    tags: ['grid', 'dfs', 'union find'],
    text: String.raw`A window is planned on squared paper; every square gets a letter for its colour. Squares of the same colour that share a side are cut as one piece of glass, and so are squares connected through a chain of such neighbours. Squares that touch only at a corner are not connected.

Each colour is ordered from its own workshop, and the workshops charge by the number of pieces, not by size. Which colour is broken into the most pieces?`,
    input: String.raw`The first line contains $h$ and $w$. Each of the next $h$ lines contains $w$ lowercase letters.`,
    output: 'The colour with the most pieces and the number of its pieces. If several colours tie, choose the one that comes first in the alphabet.',
    limits: String.raw`- $1 \le h, w \le 200$`,
    editorial: String.raw`Pieces are the connected components of the grid when only equal neighbours are joined. Go through the squares; whenever one has not been visited yet, it starts a new piece of its colour: add one to that colour's counter and flood fill the whole piece, so that none of its squares is counted again. In the end, scan the 26 counters from a to z and move on only for a strictly larger count, which settles ties the right way.

Each square is visited once and looks at four neighbours, so the cost is $O(hw)$.

Things that go wrong: counting squares instead of pieces, joining squares diagonally, and recursion. A window of one colour is a single piece of 40000 squares, and a recursive flood fill can then be 40000 calls deep, more than many languages allow by default. Use a list as a stack instead.`,
    solve: (s) => {
      const g = readGrid(s).map((x) => [...x]);
      const count = new Map<string, number>();
      g.forEach((row, i) =>
        row.forEach((c, j) => {
          if (c === '') return;
          count.set(c, (count.get(c) ?? 0) + 1);
          const stack: Edge[] = [[i, j]];
          row[j] = '';
          while (stack.length) {
            const [y, x] = stack.pop()!;
            for (const [a, b] of [[y - 1, x], [y + 1, x], [y, x - 1], [y, x + 1]] as Edge[]) {
              if (g[a]?.[b] !== c) continue;
              g[a]![b] = '';
              stack.push([a, b]);
            }
          }
        }),
      );
      const [c, k] = [...count].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]!;
      return `${c} ${k}`;
    },
    samples: [
      ['3 5\nrrgrr\nrgrbr\nrrrrr\n', 'All red squares form one piece. The two green ones touch only at a corner.'],
      ['2 4\nyyaa\naayy\n', 'Both colours have two pieces.'],
    ],
    small: (r) => show(grid(r, r.int(1, 5), r.int(1, 5), r.pick(['ab', 'abc', 'zzy', 'mnopq']))),
    tests: (r) => {
      const board = Array.from({ length: 200 }, (_, i) => (i % 2 ? 'xy' : 'yx').repeat(100));
      const comb = Array.from({ length: 200 }, (_, i) => (i === 0 ? 'q'.repeat(200) : 'qb'.repeat(100)));
      return ['1 1\nz\n', '1 7\nabababa\n', '3 3\nccc\ncdc\nccc\n', show(grid(r, 200, 200, 'k')), show(board), show(comb), show(grid(r, 200, 200, 'aaab')), show(grid(r, 200, 200, 'abcdefghijklmnopqrstuvwxyz')), show(grid(r, 1, 200, 'fg'))];
    },
    helpers: String.raw`int up[40005];

int find_(int x) {
    while (up[x] != x) x = up[x] = up[up[x]];
    return x;
}`,
    ref: String.raw`int h, w;
cin >> h >> w;
vector<string> g(h);
for (auto &x : g) cin >> x;
iota(up, up + h * w, 0);
int cnt[26] = {};
for (int i = 0; i < h; i++) for (int j = 0; j < w; j++) {
    int &c = cnt[g[i][j] - 'a'];
    c++;
    for (auto [a, b] : {pair{i - 1, j}, {i, j - 1}}) {
        if (a < 0 || b < 0 || g[a][b] != g[i][j]) continue;
        int x = find_(a * w + b), y = find_(i * w + j);
        if (x != y) up[x] = y, c--;
    }
}
int k = max_element(cnt, cnt + 26) - cnt;
cout << char('a' + k) << ' ' << cnt[k] << '\n';`,
  },
  {
    slug: 'island-ferries',
    title: 'Island ferries',
    level: 'medium',
    tags: ['graphs', 'shortest path', 'heap'],
    text: String.raw`Ferry lines connect the $n$ islands of an archipelago. On a line with period $p$, one boat leaves **each** of its two islands at minutes $0, p, 2p, 3p, \dots$ and reaches the other island $t$ minutes later. You can board a boat in the very minute in which you arrive, and you may wait on an island as long as you like.

You are on island 1 at minute 0. What is the earliest minute at which you can be on island $n$?`,
    input: String.raw`The first line contains $n$ and the number of lines $m$. Each of the next $m$ lines contains $a$, $b$, $p$ and $t$: a line between the islands $a$ and $b$ with period $p$ and travel time $t$.`,
    output: String.raw`The earliest minute, or $-1$ if island $n$ cannot be reached.`,
    limits: String.raw`- $2 \le n \le 5000$
- $1 \le m \le 10^4$
- $1 \le a, b \le n$, $a \ne b$
- $1 \le p, t \le 10^5$`,
    editorial: String.raw`If you are on an island at minute $x$, the next boat of a line leaves at $\lceil x / p \rceil \cdot p$ and arrives $t$ minutes after that. So the price of an edge depends on when you get to it, which seems to break shortest path algorithms.

It does not, because of one property: coming earlier never makes you arrive later. The arrival time $\lceil x/p \rceil \cdot p + t$ never decreases as $x$ grows, and it is always larger than $x$. Hence only the earliest arrival at each island matters, and Dijkstra's argument works unchanged: the unfinished island with the smallest time can never be improved by a detour. Use the formula as the relaxation step. The cost is $O(m \log m)$.

Adding up average waiting times, or using $t + p$ as the edge weight, gives wrong results. Another slip is the rounding: if $x$ is a multiple of $p$, the boat leaves right now, so the waiting time is $(p - x \bmod p) \bmod p$ and not $p - x \bmod p$. Times can pass $10^9$, so take 64-bit integers.`,
    solve: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const g = Array.from({ length: n + 1 }, (): [number, number, number][] => []);
      for (let i = 0; i < m; i++) {
        const [a, b, p, t] = v.slice(4 * i, 4 * i + 4) as [number, number, number, number];
        g[a]!.push([b, p, t]);
        g[b]!.push([a, p, t]);
      }
      // Label correcting: an island is looked at again whenever its time improves.
      const best = Array<number>(n + 1).fill(Infinity);
      best[1] = 0;
      let now = new Set([1]);
      while (now.size) {
        const next = new Set<number>();
        for (const x of now) {
          for (const [y, p, t] of g[x]!) {
            const at = Math.ceil(best[x]! / p) * p + t;
            if (at < best[y]!) {
              best[y] = at;
              next.add(y);
            }
          }
        }
        now = next;
      }
      return String(best[n] === Infinity ? -1 : best[n]);
    },
    brute: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const here = new Set([1]);
      const arrivals = new Map<number, number[]>();
      for (let now = 0; now <= 400; now++) {
        for (const x of arrivals.get(now) ?? []) here.add(x);
        if (here.has(n)) return String(now);
        for (let i = 0; i < m; i++) {
          const [a, b, p, t] = v.slice(4 * i, 4 * i + 4) as [number, number, number, number];
          if (now % p) continue;
          for (const [x, y] of [[a, b], [b, a]] as Edge[]) if (here.has(x)) arrivals.set(now + t, [...(arrivals.get(now + t) ?? []), y]);
        }
      }
      return '-1';
    },
    samples: [
      ['3 3\n1 2 10 4\n2 3 6 5\n1 3 20 12\n', 'Arrive on island 2 at minute 4, wait until minute 6 and arrive at 11. The direct boat takes 12.'],
      ['4 2\n1 2 3 3\n3 4 1 1\n'],
      ['3 2\n1 2 5 5\n2 3 5 1\n', 'The second boat leaves in the minute in which the first one arrives.'],
    ],
    small: (r) => {
      const [n, m] = [r.int(2, 6), r.int(1, 9)];
      return line(n, m) + lines(randomEdges(r, n, m).map((e) => [...e, r.int(1, 12), r.int(1, 12)]));
    },
    tests: (r) => {
      const make = (n: number, e: Edge[], p: number, t: number) => line(n, e.length) + lines(shuffle(r, e).map((x) => [...x, r.int(Math.ceil(p / 3), p), r.int(1, t)]));
      const chain = (n: number): Edge[] => Array.from({ length: n - 1 }, (_, i) => [i + 1, i + 2]);
      const near = (n: number, m: number, d: number) => Array.from({ length: m }, (): Edge => {
        const a = r.int(1, n - d);
        return [a, a + r.int(1, d)];
      });
      return [
        '2 1\n2 1 7 100000\n', '2 2\n1 2 1 9\n1 2 100000 8\n', '3 1\n1 2 1 1\n', make(6, chain(6), 9, 9),
        make(5000, chain(5000), 1e5, 1e5), make(5000, [...chain(5000), ...near(5000, 5000, 20)], 1e5, 1e3), make(2000, randomEdges(r, 2000, 10_000), 1e5, 1e5), make(5000, randomEdges(r, 5000, 4000), 1000, 1000),
      ];
    },
    ref: String.raw`int n, m;
cin >> n >> m;
struct Line { int to; ll p, t; };
vector<vector<Line>> g(n + 1);
while (m--) {
    int a, b, p, t;
    cin >> a >> b >> p >> t;
    g[a].push_back({b, p, t}), g[b].push_back({a, p, t});
}
vector<ll> d(n + 1, LLONG_MAX);
priority_queue<pair<ll, int>, vector<pair<ll, int>>, greater<>> q;
q.push({d[1] = 0, 1});
while (!q.empty()) {
    auto [x, v] = q.top();
    q.pop();
    if (x > d[v]) continue;
    for (auto &l : g[v]) {
        ll at = (x + l.p - 1) / l.p * l.p + l.t;
        if (at < d[l.to]) q.push({d[l.to] = at, l.to});
    }
}
cout << (d[n] == LLONG_MAX ? -1 : d[n]) << '\n';`,
  },
  {
    slug: 'everybody-passes',
    title: 'Everybody passes',
    level: 'medium',
    tags: ['graphs', 'topological sort'],
    text: String.raw`In a schoolyard game each of the $n$ children starts with one ball. Child $i$ always throws to the same child $f_i$; some children just throw their balls up and catch them again, so $f_i = i$ is possible. Whenever the whistle blows, all children throw **all** the balls they hold at the same time, and nobody ever drops one.

How many children hold at least one ball after $k$ whistles?`,
    input: String.raw`The first line contains $n$ and $k$. The second line contains $f_1, \dots, f_n$.`,
    output: String.raw`The number of children holding a ball after $k$ whistles.`,
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $0 \le k \le 10^{18}$
- $1 \le f_i \le n$`,
    editorial: String.raw`Turn the question round: child $v$ holds a ball after $k$ whistles exactly when some ball needs $k$ throws to get to $v$, that is, when a chain of $k$ throws ends at $v$.

If $v$ lies on a cycle, chains of any length end there, since one can go round backwards for ever. Otherwise the children behind $v$ form a tree, and the longest chain that ends at $v$ has some finite length $h(v)$; every shorter length also occurs, as the end of that chain. So the answer is the number of cycle children plus the number of others with $h(v) \ge k$.

Compute $h$ by peeling: children nobody throws to have $h = 0$. Remove them one after the other, updating $h(f_v) = \max(h(f_v), h(v) + 1)$, and put $f_v$ in the queue when all its throwers are gone. Whoever is never removed is on a cycle. This is $O(n)$ for any $k$.

Simulating whistle by whistle needs up to $n$ rounds before the picture settles, too slow for one long chain. Jumping with doubled tables works in $O(n \log k)$.`,
    solve: (s) => {
      const [head, row] = s.trim().split('\n') as [string, string];
      const [n, big] = head.split(' ') as [string, string];
      const k = Number(BigInt(big) > BigInt(n) ? n : big);
      const f = [0, ...nums(row)];
      const indeg = new Int32Array(f.length);
      for (const x of f.slice(1)) indeg[x]!++;
      const h = new Int32Array(f.length);
      const q: number[] = [];
      for (let i = 1; i < f.length; i++) if (!indeg[i]) q.push(i);
      for (const v of q) {
        const u = f[v]!;
        h[u] = Math.max(h[u]!, h[v]! + 1);
        if (--indeg[u]! === 0) q.push(u);
      }
      return String(+n - q.length + q.filter((v) => h[v]! >= k).length);
    },
    brute: (s) => {
      const [head, row] = s.trim().split('\n') as [string, string];
      const k = BigInt(head.split(' ')[1]!);
      const f = [0, ...nums(row)];
      let now = new Set(f.keys());
      now.delete(0);
      for (let i = 0n; i < k; i++) {
        const next = new Set([...now].map((v) => f[v]!));
        // The holders after a whistle are always among the earlier ones, so an equal size means nothing changes any more.
        if (next.size === now.size && i > 20n) break;
        now = next;
      }
      return String(now.size);
    },
    samples: [
      ['6 2\n2 3 4 3 2 5\n', 'After one whistle children 2, 3, 4 and 5 hold balls, after two only 2, 3 and 4.'],
      ['4 1000000000000000000\n2 3 4 1\n', 'The balls run round in a circle.'],
    ],
    small: (r) => {
      const n = r.int(1, 9);
      return line(n, r.pick([0, 1, 1, 2, 2, 3, 4, 5, 8, '999999999999999999'])) + line(...Array.from({ length: n }, (_, i) => (r.int(0, 2) ? Math.max(1, i + r.int(-1, 1)) : r.int(1, n))));
    },
    tests: (r) => {
      const n = 30_000;
      /** Relabelled at random; `to` gives the target of position i, all positions counted from 0. */
      const make = (k: number | string, to: (i: number) => number) => {
        const id = labels(r, n);
        const f = Array<number>(n);
        id.forEach((x, i) => (f[x - 1] = id[to(i)]!));
        return line(n, k) + line(...f);
      };
      return [
        '1 0\n1\n', '5 0\n1 1 1 1 1\n', '5 1\n1 1 1 1 1\n', '5 3\n1 1 2 3 4\n', make(15_000, (i) => Math.max(0, i - 1)), make('1000000000000000000', (i) => (i + 1) % n),
        make(12, (i) => (i < 5 ? (i + 1) % 5 : r.int(Math.max(0, i - 3000), i - 1))), make(200, (i) => (i < 100 ? (i + 1) % 100 : i - r.int(1, 50))), make(150, () => r.int(0, n - 1)),
      ];
    },
    ref: String.raw`int n;
ll k;
cin >> n >> k;
vector<int> f(n), at(n);
for (int &x : f) cin >> x, x--;
iota(at.begin(), at.end(), 0);
for (; k; k >>= 1) {
    if (k & 1) for (int &x : at) x = f[x];
    vector<int> g(n);
    for (int i = 0; i < n; i++) g[i] = f[f[i]];
    f = g;
}
sort(at.begin(), at.end());
cout << unique(at.begin(), at.end()) - at.begin() << '\n';`,
  },
  {
    slug: 'without-lifting-the-chalk',
    title: 'Without lifting the chalk',
    level: 'medium',
    tags: ['graphs', 'dfs', 'math'],
    text: String.raw`A pavement artist has sketched a figure: $n$ dots, some of them joined by lines. Now every line has to be drawn over with chalk **exactly once**. One stroke starts at any dot, follows lines without lifting the chalk, and may pass through the same dot many times. Dots do not have to be drawn.

What is the smallest number of strokes for the whole figure?`,
    input: String.raw`The first line contains $n$ and the number of lines $m$. Each of the next $m$ lines contains two different dots joined by a line. Two dots may be joined by several lines.`,
    output: 'The smallest number of strokes.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$
- $0 \le m \le 2 \cdot 10^4$`,
    editorial: String.raw`Look at a dot with an odd number of lines. Strokes that pass through use its lines in pairs, so at least one stroke has to start or end there. A stroke has two ends, hence a connected part of the figure with $o$ odd dots needs at least $o / 2$ strokes, and at least one if it contains any line.

That is also enough. Pair up the odd dots of the part and join each pair with an imaginary line. Now all degrees are even, so an Euler circuit draws everything in one closed stroke. Removing the $o / 2$ imaginary lines cuts it into $o / 2$ strokes. With $o = 0$ the circuit itself is the one stroke.

So the answer is the sum of $\max(1, o / 2)$ over all connected parts that contain a line. Find the parts with a search or with union find: $O(n + m)$.

Two frequent mistakes: taking half of all odd dots in the whole figure, which forgets the closed parts, and counting a stroke for each lonely dot.`,
    solve: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const g = adjacency(n, pairs(v, m));
      const seen = Array<boolean>(n + 1).fill(false);
      let strokes = 0;
      for (let i = 1; i <= n; i++) {
        if (seen[i] || g[i]!.length === 0) continue;
        seen[i] = true;
        const q = [i];
        for (const x of q) {
          for (const y of g[x]!) {
            if (seen[y]) continue;
            seen[y] = true;
            q.push(y);
          }
        }
        strokes += Math.max(1, q.filter((x) => g[x]!.length % 2).length / 2);
      }
      return String(strokes);
    },
    brute: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const e = pairs(v, m);
      // best[drawn lines][dot under the chalk]
      const best = Array.from({ length: 1 << m }, () => Array<number>(n + 1).fill(Infinity));
      best[0]![0] = 0;
      best.forEach((row, mask) => {
        const lifted = Math.min(...row) + 1;
        e.forEach(([a, b], i) => {
          if ((mask >> i) & 1) return;
          const next = best[mask | (1 << i)]!;
          next[b] = Math.min(next[b]!, lifted, row[a]!);
          next[a] = Math.min(next[a]!, lifted, row[b]!);
        });
      });
      return String(Math.min(...best[(1 << m) - 1]!));
    },
    samples: [
      ['8 7\n1 2\n2 3\n3 1\n4 5\n4 6\n4 7\n1 2\n', 'The part with dots 1, 2 and 3 takes one stroke, the star around dot 4 takes two. Dot 8 needs nothing.'],
      ['3 0\n'],
    ],
    small: (r) => {
      const [n, m] = [r.int(2, 7), r.int(0, 7)];
      return line(n, m) + lines(randomEdges(r, n, m));
    },
    tests: (r) => {
      const n = 20_000;
      const triangles = Array.from({ length: 6000 }, (_, i): Edge[] => [[3 * i + 1, 3 * i + 2], [3 * i + 2, 3 * i + 3], [3 * i + 3, 3 * i + 1]]).flat();
      const star = Array.from({ length: 9999 }, (_, i): Edge => [1, i + 2]);
      return [
        '1 0\n', '2 1\n2 1\n', '2 3\n1 2\n1 2\n2 1\n', '4 6\n1 2\n1 3\n1 4\n2 3\n2 4\n3 4\n', line(n, triangles.length) + lines(shuffle(r, triangles)), line(10_000, 9999) + lines(star),
        line(n, n - 1) + lines(tree(r, n, 2)), line(n, 14_000) + lines(randomEdges(r, n, 14_000)), line(300, 5000) + lines(randomEdges(r, 300, 5000)),
      ];
    },
    helpers: String.raw`int up[20005];

int find_(int x) {
    while (up[x] != x) x = up[x] = up[up[x]];
    return x;
}`,
    ref: String.raw`int n, m;
cin >> n >> m;
vector<int> deg(n + 1), odd(n + 1);
iota(up, up + n + 1, 0);
while (m--) {
    int a, b;
    cin >> a >> b;
    deg[a]++, deg[b]++;
    up[find_(a)] = find_(b);
}
for (int v = 1; v <= n; v++) odd[find_(v)] += deg[v] % 2;
int total = 0;
for (int v = 1; v <= n; v++) if (find_(v) == v && deg[v]) total += max(1, odd[v] / 2);
cout << total << '\n';`,
  },
  {
    slug: 'archers-in-the-ruins',
    title: 'Archers in the ruins',
    level: 'hard',
    tags: ['flows', 'grid', 'graphs'],
    text: String.raw`Archers are to be posted in a ruined castle, drawn as a grid. An archer controls the squares to the left, right, up and down of their own as far as the next wall. Two archers must never control each other's square, or they will end up shooting at each other.

Archers stand on firm ground only. Puddles cannot be stood in, but arrows fly over them; walls stop arrows. How many archers can be posted at most?`,
    input: String.raw`The first line contains $h$ and $w$. Each of the next $h$ lines contains $w$ characters: a dot for firm ground, ~ for a puddle and # for a wall.`,
    output: 'The largest number of archers.',
    limits: String.raw`- $1 \le h, w \le 80$`,
    editorial: String.raw`Cut every row into maximal stretches without walls, and every column too. Two archers threaten each other exactly when they stand in the same horizontal or the same vertical stretch. So each stretch may hold at most one archer.

A square of firm ground belongs to one horizontal and one vertical stretch. Posting an archer there uses up both. Now draw a graph with the horizontal stretches on one side, the vertical ones on the other, and an edge for each square of firm ground. A valid posting is a set of edges that share no end, and we want the largest: maximum bipartite matching. Puddles matter only because they do not cut a stretch while giving no edge.

There are at most about 3200 stretches on each side and 6400 edges, so augmenting paths found by depth first search are fast enough, $O(VE)$ in the worst case and far less in practice.

Greedy posting, square by square or most restricted square first, gets stuck in positions where an earlier archer has to move sideways to make room for two others. That move is precisely an augmenting path.`,
    solve: (s) => {
      const g = readGrid(s);
      const rows: number[][] = [];
      const col = new Map<number, number>();
      let columns = 0;
      g.forEach((row, i) =>
        [...row].forEach((c, j) => {
          if (c === '#') return;
          if (j === 0 || row[j - 1] === '#') rows.push([]);
          const id = i > 0 && g[i - 1]![j] !== '#' ? col.get((i - 1) * 100 + j)! : columns++;
          col.set(i * 100 + j, id);
          if (c === '.') rows[rows.length - 1]!.push(id);
        }),
      );
      const owner = new Int32Array(columns).fill(-1);
      const seen = new Int32Array(columns).fill(-1);
      const place = (r: number, round: number): boolean => {
        for (const c of rows[r]!) {
          if (seen[c] === round) continue;
          seen[c] = round;
          if (owner[c]! < 0 || place(owner[c]!, round)) {
            owner[c] = r;
            return true;
          }
        }
        return false;
      };
      return String(rows.filter((_, r) => place(r, r)).length);
    },
    brute: (s) => {
      const g = readGrid(s);
      const w = g[0]!.length;
      const go = (at: number, posted: Set<number>): number => {
        if (at === g.length * w) return posted.size;
        const [y, x] = [Math.floor(at / w), at % w];
        let best = go(at + 1, posted);
        if (g[y]![x] !== '.') return best;
        for (let j = x - 1; j >= 0 && g[y]![j] !== '#'; j--) if (posted.has(y * w + j)) return best;
        for (let i = y - 1; i >= 0 && g[i]![x] !== '#'; i--) if (posted.has(i * w + x)) return best;
        best = Math.max(best, go(at + 1, new Set([...posted, at])));
        return best;
      };
      return String(go(0, new Set()));
    },
    samples: [
      ['3 4\n..#.\n.~..\n#..~\n', 'For example the second square of row 1, the last of row 1, the first of row 2 and the third of row 3.'],
      ['2 3\n.~.\n~~.\n', 'Arrows cross puddles, so the first row holds only one archer. Post it on the left, and another one at the right end of row 2.'],
    ],
    small: (r) => show(grid(r, r.int(1, 4), r.int(1, 4), r.pick(['..#', '.~#', '..~#', '..~~#']))),
    tests: (r) => {
      const stairs = Array.from({ length: 80 }, (_, i) => Array.from({ length: 80 }, (_, j) => (j === i || j === i + 1 ? '.' : '~')).join(''));
      const triangle = Array.from({ length: 80 }, (_, i) => '.'.repeat(80 - i) + '~'.repeat(i));
      return [
        '1 1\n#\n', '1 1\n.\n', '1 5\n.~#~.\n', '2 2\n~~\n~~\n', '3 3\n...\n.~~\n.~~\n', show(grid(r, 80, 80, '.')), show(stairs), show(triangle.reverse()), show(grid(r, 80, 80, '..#')), show(grid(r, 80, 80, '.~~~~#')), show(grid(r, 80, 80, '.~~~~~~~~~~~~~~~~~~#')), show(grid(r, 80, 79, '.~#######')),
      ];
    },
    helpers: String.raw`struct Edge { int to, cap; };
vector<Edge> es;
vector<int> g[13000];
int level[13000], it[13000];

void add(int a, int b) {
    g[a].push_back(es.size()), es.push_back({b, 1});
    g[b].push_back(es.size()), es.push_back({a, 0});
}

bool push(int v, int t) {
    if (v == t) return true;
    for (int &i = it[v]; i < (int)g[v].size(); i++) {
        int e = g[v][i];
        if (es[e].cap && level[es[e].to] == level[v] + 1 && push(es[e].to, t)) {
            es[e].cap--, es[e ^ 1].cap++;
            return true;
        }
    }
    return false;
}`,
    ref: String.raw`int h, w;
cin >> h >> w;
vector<string> a(h);
for (auto &x : a) cin >> x;
// Nodes are named after the first square of each stretch.
int s = 2 * h * w, t = s + 1, flow = 0;
vector<int> top(w);
for (int i = 0; i < h; i++) for (int j = 0, left = 0; j < w; j++) {
    if (a[i][j] == '#') continue;
    if (j == 0 || a[i][j - 1] == '#') add(s, left = i * w + j);
    if (i == 0 || a[i - 1][j] == '#') add(top[j] = h * w + i * w + j, t);
    if (a[i][j] == '.') add(left, top[j]);
}
while (true) {
    fill(level, level + t + 1, -1);
    fill(it, it + t + 1, 0);
    queue<int> q;
    q.push(s), level[s] = 0;
    while (!q.empty()) {
        int v = q.front();
        q.pop();
        for (int e : g[v]) if (es[e].cap && level[es[e].to] < 0) level[es[e].to] = level[v] + 1, q.push(es[e].to);
    }
    if (level[t] < 0) break;
    while (push(s, t)) flow++;
}
cout << flow << '\n';`,
  },
];
