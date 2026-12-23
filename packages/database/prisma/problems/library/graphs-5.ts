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
type Road = [a: number, b: number, w: number];
const triples = (v: number[], m: number) => Array.from({ length: m }, (_, i) => v.slice(3 * i, 3 * i + 3) as Road);
/** Union find with path halving. */
const sets = (n: number) => {
  const up = Int32Array.from({ length: n }, (_, i) => i);
  const find = (x: number) => {
    while (up[x] !== x) x = up[x] = up[up[x]!]!;
    return x;
  };
  return { up, find };
};
/** Distances from one vertex in an unweighted graph, -1 where there is no way. */
const distances = (g: number[][], from: number) => {
  const d = new Int32Array(g.length).fill(-1);
  d[from] = 0;
  const q = [from];
  for (const x of q) {
    for (const y of g[x]!) {
      if (d[y]! >= 0) continue;
      d[y] = d[x]! + 1;
      q.push(y);
    }
  }
  return d;
};

export const graphs5: LibraryProblem[] = [
  {
    slug: 'the-same-shuffle-twice',
    title: 'The same shuffle twice',
    level: 'medium',
    tags: ['graphs', 'math', 'combinatorics'],
    text: String.raw`A card machine has a hidden setting. Whenever its button is pressed, it moves the card at place $i$ to place $s_i$, for all places at once, and as long as nobody touches the setting it does exactly the same at every press.

A magician claims to have pressed the button exactly **twice**, and shows where the cards are now: the card that was at place $i$ is at place $p_i$. For each of several decks, decide whether the claim can be true for some setting.`,
    input: String.raw`The first line contains the number of decks $t$. Each deck is described by two lines: the number of cards $n$, and $p_1, \dots, p_n$, a permutation of $1, \dots, n$.`,
    output: 'For each deck one line with `YES` or `NO`.',
    limits: String.raw`- $1 \le t \le 1000$
- $1 \le n \le 3 \cdot 10^4$, and all decks together have at most $3 \cdot 10^4$ cards`,
    editorial: String.raw`Follow a card through one press after the other: the places form cycles of $s$. What does pressing twice make of a cycle? On a cycle of odd length $L$, jumping two places at a time still visits all places, so it stays one cycle of length $L$. On a cycle of even length $L$, one visits only every second place, and it falls apart into two cycles of length $L/2$.

Now read this backwards. A cycle of odd length in $p$ can come from a cycle of the same length. A cycle of **even** length cannot come from a single cycle. It must be one half of a cycle twice as long, and the other half is another cycle of $p$ with the same length. Two cycles of equal length can always be woven together in this way.

So the claim is possible exactly when, for every even length, the number of cycles of this length in $p$ is even. Finding the cycles takes $O(n)$.

It is not enough that $p$ is an even permutation: cycles of lengths 2 and 4 together form one, but neither has a partner. Odd cycles need no partner at all, which is easy to overlook.`,
    solve: (s) =>
      s.trim().split('\n').slice(1).filter((_, i) => i % 2).map((row) => {
        const p = nums(row);
        const seen = Array<boolean>(p.length).fill(false);
        const alone = new Set<number>();
        for (let i = 0; i < p.length; i++) {
          let length = 0;
          for (let x = i; !seen[x]; x = p[x]! - 1) {
            seen[x] = true;
            length++;
          }
          if (length % 2 === 0 && length && !alone.delete(length)) alone.add(length);
        }
        return alone.size ? 'NO' : 'YES';
      }).join('\n'),
    brute: (s) =>
      s.trim().split('\n').slice(1).filter((_, i) => i % 2).map((row) => {
        const p = nums(row).map((x) => x - 1);
        const go = (f: number[]): boolean =>
          f.length === p.length ? f.every((x, i) => f[x] === p[i]) : p.some((_, x) => !f.includes(x) && go([...f, x]));
        return go([]) ? 'YES' : 'NO';
      }).join('\n'),
    samples: [
      ['3\n5\n2 3 4 5 1\n4\n2 1 4 3\n3\n2 1 3\n', 'Deck 1: move every card three places on, twice. Deck 2: the machine sends the cards round 1, 3, 2, 4 and back to 1. Deck 3: impossible.'],
      ['1\n6\n2 1 4 5 6 3\n', 'A circle of two and a circle of four cannot be halves of the same circle.'],
    ],
    small: (r) => {
      const t = r.int(1, 3);
      return line(t) + Array.from({ length: t }, () => {
        const n = r.int(1, 6);
        return line(n) + line(...labels(r, n));
      }).join('');
    },
    tests: (r) => {
      const deck = (cycles: number[]) => {
        const n = cycles.reduce((a, b) => a + b, 0);
        const id = labels(r, n);
        const p = Array<number>(n);
        let at = 0;
        for (const c of cycles) {
          for (let i = 0; i < c; i++) p[id[at + i]! - 1] = id[at + ((i + 1) % c)]!;
          at += c;
        }
        return line(n) + line(...p);
      };
      const all = (decks: number[][]) => line(decks.length) + decks.map(deck).join('');
      /** Short cycles in which even lengths come in pairs. */
      const paired = (k: number) => Array.from({ length: k }, () => {
        const c = r.int(1, 12);
        return c % 2 ? [c] : [c, c];
      }).flat();
      return [
        '2\n1\n1\n2\n2 1\n', '1\n4\n1 2 3 4\n', all([[2, 2, 2, 2], [2, 2, 2], [4, 2], [3, 3, 3], [6, 3], [6, 6, 1]]), all(Array.from({ length: 1000 }, () => r.ints(r.int(1, 6), 1, 6))),
        all([paired(2700)]), all([[...paired(2700), 8]]), all([[15_000, 15_000]]), all([[15_000, 14_998]]), all([[29_999]]), all(Array.from({ length: 40 }, () => [...paired(60), ...(r.int(0, 1) ? [r.int(1, 30)] : [])])),
      ];
    },
    ref: String.raw`int t;
cin >> t;
while (t--) {
    int n;
    cin >> n;
    vector<int> p(n), s(n, -1);
    for (int &x : p) cin >> x, x--;
    // Build a setting: odd cycles by going half way round, even ones by weaving two together.
    map<int, vector<int>> waiting;
    vector<bool> seen(n);
    for (int i = 0; i < n; i++) {
        if (seen[i]) continue;
        vector<int> c;
        for (int x = i; !seen[x]; x = p[x]) seen[x] = true, c.push_back(x);
        int k = c.size();
        if (k % 2) for (int j = 0; j < k; j++) s[c[j]] = c[(j + (k + 1) / 2) % k];
        else if (!waiting.count(k)) waiting[k] = c;
        else {
            auto &d = waiting[k];
            for (int j = 0; j < k; j++) s[c[j]] = d[j], s[d[j]] = c[(j + 1) % k];
            waiting.erase(k);
        }
    }
    bool ok = true;
    for (int i = 0; i < n; i++) ok = ok && s[i] >= 0 && s[s[i]] == p[i];
    cout << (ok ? "YES" : "NO") << '\n';
}`,
  },
  {
    slug: 'sourdough-generations',
    title: 'Sourdough generations',
    level: 'easy',
    tags: ['trees', 'bfs', 'graphs'],
    text: String.raw`Sourdough is never made from nothing: a baker takes a piece from somebody else's dough and feeds it. In a region with $n$ bakers, everybody remembers who gave them their first piece. A few old bakers did start their own; they are generation 1. Whoever got the dough from a baker of generation $g$ belongs to generation $g + 1$.

Which generation has the most bakers, and how many are they?`,
    input: String.raw`The first line contains $n$. The second line contains $n$ integers; the $i$-th is the number of the baker who gave baker $i$ the dough, or 0 if baker $i$ started their own. Nobody got the dough from themselves, directly or through others.`,
    output: 'The generation and its number of bakers. If several generations are equally large, choose the oldest of them, that is the smallest number.',
    limits: String.raw`- $1 \le n \le 5 \cdot 10^4$`,
    editorial: String.raw`Turn the list round: for each baker, collect those who got the dough from them. Then go generation by generation. The first consists of everybody with a 0, the next of everybody who got the dough from somebody in the current one, and so on. This is a breadth first search that starts from several points at once. Compare the size of each generation with the best so far and replace it only if it is strictly larger, which settles ties in favour of older generations. Each baker is handled once, so the cost is $O(n)$.

The obvious alternative is to climb from every baker up to the start and count the steps. If the dough was handed on in one long chain, this takes about $n^2 / 2$ steps, over $10^9$ here. It becomes fast if you store each generation once it is known and stop climbing at the first baker with a stored value.

Going through the bakers in the order of the input and adding one to the value of the giver is wrong, because the giver may come later in the list and still have no value.`,
    solve: (s) => {
      const [n, ...from] = nums(s) as [number, ...number[]];
      const given = Array.from({ length: n + 1 }, (): number[] => []);
      from.forEach((x, i) => given[x]!.push(i + 1));
      let [best, size] = [0, 0];
      for (let [now, g] = [given[0]!, 1]; now.length; now = now.flatMap((x) => given[x]!), g++) if (now.length > size) [best, size] = [g, now.length];
      return `${best} ${size}`;
    },
    samples: [
      ['8\n3 0 2 3 0 5 3 1\n', 'Bakers 2 and 5 are generation 1, bakers 3 and 6 generation 2, bakers 1, 4 and 7 generation 3, and baker 8 is generation 4.'],
      ['4\n2 0 0 3\n', 'Two generations of two bakers each.'],
    ],
    small: (r) => {
      const n = r.int(1, 10);
      const id = labels(r, n);
      const from = Array<number>(n);
      id.forEach((x, i) => (from[x - 1] = i && r.int(0, 5) ? id[r.int(Math.max(0, i - 4), i - 1)]! : 0));
      return line(n) + line(...from);
    },
    tests: (r) => {
      const n = 50_000;
      const make = (size: number, giver: (i: number) => number) => {
        const id = labels(r, size);
        const from = Array<number>(size);
        id.forEach((x, i) => (from[x - 1] = id[giver(i)] ?? 0));
        return line(size) + line(...from);
      };
      return ['1\n0\n', '3\n0 0 0\n', '3\n2 3 0\n', make(40_000, (i) => i - 1), make(n, (i) => (i < 100 ? -1 : r.int(0, i - 1))), make(30_000, (i) => i - r.int(1, 40)), make(20_000, (i) => (i < 9999 ? i - 1 : i < 15_000 ? 5000 : 9000))];
    },
    ref: String.raw`int n;
cin >> n;
vector<int> from(n + 1), gen(n + 1), cnt(n + 2);
for (int i = 1; i <= n; i++) cin >> from[i];
for (int i = 1; i <= n; i++) {
    vector<int> way;
    int x = i;
    while (x && !gen[x]) way.push_back(x), x = from[x];
    int g = gen[x];
    while (!way.empty()) cnt[gen[way.back()] = ++g]++, way.pop_back();
}
int best = max_element(cnt.begin(), cnt.end()) - cnt.begin();
cout << best << ' ' << cnt[best] << '\n';`,
  },
  {
    slug: 'the-morning-loop',
    title: 'The morning loop',
    level: 'hard',
    tags: ['shortest path', 'graphs', 'heap'],
    text: String.raw`A runner lives at junction 1 and goes for a run every morning. The run starts and ends at home and must be a real loop: **no path may be used twice**, not even in the other direction. Passing a junction several times would be allowed.

The runner is lazy. How long is the shortest possible run? It has to use at least one path.`,
    input: String.raw`The first line contains the number of junctions $n$ and the number of paths $m$. Each of the next $m$ lines contains $a$, $b$ and $w$: a path of length $w$ between the different junctions $a$ and $b$. Two junctions may be joined by several paths.`,
    output: String.raw`The length of the shortest run, or $-1$ if there is no loop through junction 1.`,
    limits: String.raw`- $2 \le n \le 10^4$
- $1 \le m \le 1.5 \cdot 10^4$
- $1 \le w \le 10^5$`,
    editorial: String.raw`Every loop leaves home by one path and comes back by **another**. So run Dijkstra from junction 1 and note for each junction not only its distance $d$ but also the label of the path by which its shortest route leaves home.

Now look at a path between $u$ and $v$, both different from 1, with different labels. The two shortest routes and this path form a loop of length $d(u) + w + d(v)$. Different labels mean different branches of the shortest path tree, so the routes share no path. Likewise, a path from home straight to $v$ that is not itself the label of $v$ gives $w + d(v)$. The answer is the minimum of all these.

Nothing is missed. Go along the best loop: its first and its last junction after home are either reached by different labels, and then the label changes somewhere on the way, at a path that gives a candidate no longer than the loop. Or the label does not fit at one of its ends, which is the second case.

This takes one Dijkstra, $O(m \log m)$. Removing each path at home in turn is too slow if there are thousands. Taking any path outside the tree is wrong, since a loop far away does not pass home.`,
    solve: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const e = triples(v, m);
      const g = Array.from({ length: n + 1 }, (): Road[] => []);
      e.forEach(([a, b, w], i) => {
        g[a]!.push([b, w, i]);
        g[b]!.push([a, w, i]);
      });
      const d = Array<number>(n + 1).fill(Infinity);
      const parent = Array<number>(n + 1).fill(-1);
      d[1] = 0;
      let now = new Set([1]);
      while (now.size) {
        const next = new Set<number>();
        for (const x of now) {
          for (const [y, w, i] of g[x]!) {
            if (d[x]! + w >= d[y]!) continue;
            d[y] = d[x]! + w;
            parent[y] = i;
            next.add(y);
          }
        }
        now = next;
      }
      const order = d.map((_, i) => i).filter((i) => i > 1 && d[i]! < Infinity).sort((x, y) => d[x]! - d[y]!);
      const label = Array<number>(n + 1).fill(-1);
      for (const x of order) {
        const [a, b] = e[parent[x]!]!;
        label[x] = a + b - x === 1 ? parent[x]! : label[a + b - x]!;
      }
      let best = Infinity;
      e.forEach(([a, b, w], i) => {
        if (d[a] === Infinity) return;
        const [x, y] = [a === 1 ? i : label[a], b === 1 ? i : label[b]];
        if (x !== y) best = Math.min(best, d[a]! + d[b]! + w);
      });
      return String(best === Infinity ? -1 : best);
    },
    brute: (s) => {
      const [, m, ...v] = nums(s) as [number, number, ...number[]];
      const e = triples(v, m);
      const go = (x: number, used: number): number => {
        let best = x === 1 && used ? 0 : Infinity;
        if (best) e.forEach(([a, b, w], i) => {
          if ((a === x || b === x) && !((used >> i) & 1)) best = Math.min(best, w + go(a + b - x, used | (1 << i)));
        });
        return best;
      };
      const best = go(1, 0);
      return String(best === Infinity ? -1 : best);
    },
    samples: [
      ['5 6\n1 2 4\n2 3 1\n3 4 1\n4 2 1\n1 4 9\n1 5 2\n', 'The short loop 2, 3, 4 does not pass home. The run 1, 2, 4, 1 has length $4 + 1 + 9 = 14$.'],
      ['2 2\n1 2 5\n2 1 6\n'],
      ['4 4\n1 2 1\n2 3 1\n3 4 1\n4 2 1\n', 'The path between 1 and 2 would be used twice.'],
    ],
    small: (r) => {
      const [n, m] = [r.int(2, 6), r.int(1, 9)];
      return line(n, m) + lines(randomEdges(r, n, m).map((e) => [...e, r.int(1, r.pick([2, 9]))]));
    },
    tests: (r) => {
      const make = (n: number, e: Road[]) => {
        const id = [1, ...shuffle(r, Array.from({ length: n - 1 }, (_, i) => i + 2))];
        return line(n, e.length) + lines(shuffle(r, e).map(([a, b, w]) => [id[a - 1]!, id[b - 1]!, w]));
      };
      const n = 10_000;
      const chain = (lo: number, hi: number) => Array.from({ length: n - 1 }, (_, i): Road => [i + 1, i + 2, r.int(lo, hi)]);
      // Many branches at home; paths inside a branch are short, paths between branches are long.
      const branches = Array.from({ length: n - 1 }, (_, i): Road => [i < 3000 ? 1 : i - 2998, i + 2, r.int(500, 1000)]);
      const inside = Array.from({ length: 4000 }, (): Road => {
        const a = r.int(2, 4000);
        return [a, a + 3000, r.int(1, 10)];
      });
      const between = Array.from({ length: 900 }, (): Road => [r.int(5000, n), r.int(2, 4999), r.int(5000, 9000)]);
      return [
        '2 1\n1 2 3\n', '3 3\n2 3 1\n3 2 1\n1 2 5\n', '4 5\n1 2 10\n1 3 10\n2 3 50\n2 4 1\n4 3 1\n', make(n, [...chain(1, 1e5), [n, 1, 77]]), make(n, [...branches, ...inside, ...between]), make(n, [...branches, ...inside]),
        make(4000, randomEdges(r, 4000, 15_000).map(([a, b]) => [a, b, r.int(1, 1e5)])), make(n, [...chain(1, 5), ...randomEdges(r, 5000, 20).map(([a, b]): Road => [a + 1, b + 1, 60_000]), [1, 2500, 1e5]]),
      ];
    },
    ref: String.raw`int n, m;
cin >> n >> m;
struct To { int v, w, id; };
vector<vector<To>> g(n + 1);
for (int i = 0; i < m; i++) {
    int a, b, w;
    cin >> a >> b >> w;
    g[a].push_back({b, w, i}), g[b].push_back({a, w, i});
}
// For every junction the two shortest routes that leave home by different paths.
vector<vector<pair<ll, int>>> d(n + 1);
priority_queue<tuple<ll, int, int>, vector<tuple<ll, int, int>>, greater<>> q;
for (auto &t : g[1]) q.push({t.w, t.v, t.id});
while (!q.empty()) {
    auto [x, v, first] = q.top();
    q.pop();
    if (d[v].size() == 2 || (d[v].size() == 1 && d[v][0].second == first)) continue;
    d[v].push_back({x, first});
    for (auto &t : g[v]) if (t.v != 1) q.push({x + t.w, t.v, first});
}
ll best = LLONG_MAX;
for (auto &t : g[1]) for (auto [x, first] : d[t.v]) if (first != t.id) best = min(best, x + t.w);
cout << (best == LLONG_MAX ? -1 : best) << '\n';`,
  },
  {
    slug: 'quiet-radio-towers',
    title: 'Quiet radio towers',
    level: 'medium',
    tags: ['tree dp', 'trees', 'dynamic programming'],
    text: String.raw`The $n$ villages of an island are joined by $n - 1$ roads, so that every village can be reached from every other one. A radio company may put up transmitters in villages of its choice; one in village $i$ reaches $p_i$ listeners.

Two transmitters disturb each other if their villages are joined by a road, or if both villages are joined by a road to the **same** third village. What is the largest total number of listeners without any disturbance?`,
    input: String.raw`The first line contains $n$. The second line contains $p_1, \dots, p_n$. Each of the next $n - 1$ lines contains two villages joined by a road.`,
    output: 'The largest total number of listeners.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$
- $1 \le p_i \le 10^5$`,
    editorial: String.raw`The rule says that chosen villages must be at least three roads apart. In other words, every village together with its neighbours contains at most one transmitter. Hang the tree up at village 1 and solve subtrees from the bottom up. For the part above $v$ it only matters how near to $v$ the closest transmitter is, so keep three values for each subtree:

- $A_v$: there is a transmitter in $v$. Then no child and no grandchild below $v$ has one: $A_v = p_v + \sum C_u$ over the children $u$.
- $C_v$: neither $v$ nor any child has one: $C_v = \sum \max(B_u, C_u)$.
- $B_v$: not $v$, but exactly one child $u$ has one. Start from $C_v$ and exchange the share of this child: $B_v = C_v + \max_u (A_u - \max(B_u, C_u))$.

In $B_v$ a second child with a transmitter would be two roads away from the first, so it must be exactly one. The answer is the largest of the three values at the root, in $O(n)$.

The well-known version, where only direct neighbours disturb each other, needs two states and gives too much here. Choosing the largest $p_i$ first fails already in a star with a rich centre.`,
    solve: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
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
      // best[k][x]: every transmitter in the subtree is at least k roads below x.
      const best = [0, 1, 2].map(() => Array<number>(n + 1).fill(0));
      const [near, below, deep] = best as [number[], number[], number[]];
      for (const x of order.reverse()) {
        const kids = g[x]!.filter((y) => y !== parent[x]);
        deep[x] = kids.reduce((sum, y) => sum + below[y]!, 0);
        below[x] = kids.reduce((most, y) => Math.max(most, deep[x]! - below[y]! + near[y]!), deep[x]!);
        near[x] = Math.max(below[x]!, kids.reduce((sum, y) => sum + deep[y]!, v[x - 1]!));
      }
      return String(near[1]);
    },
    brute: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const g = adjacency(n, pairs(v.slice(n), n - 1)).map((x, i) => [i, ...x].reduce((mask, y) => mask | (1 << y), 0));
      let best = 0;
      for (let mask = 0; mask < 2 << n; mask += 2) {
        if (g.some((x, i) => i && (x & mask) & ((x & mask) - 1))) continue;
        best = Math.max(best, v.slice(0, n).reduce((sum, p, i) => sum + ((mask >> (i + 1)) & 1 ? p : 0), 0));
      }
      return String(best);
    },
    samples: [
      ['6\n4 5 6 5 4 9\n1 2\n2 3\n3 4\n4 5\n3 6\n', 'Villages 1, 5 and 6 are far enough from each other: $4 + 4 + 9$. Village 3 alone would block everything but itself.'],
      ['4\n3 5 5 5\n1 2\n1 3\n1 4\n', 'All outer villages share the neighbour 1, so only one transmitter is possible.'],
    ],
    small: (r) => {
      const n = r.int(1, 10);
      return line(n) + line(...r.ints(n, 1, r.pick([1, 4, 20]))) + lines(tree(r, n, r.pick([1, 2, 3, 10])));
    },
    tests: (r) => {
      const make = (n: number, span: number, hi: number) => line(n) + line(...r.ints(n, 1, hi)) + lines(tree(r, n, span));
      const n = 20_000;
      const star = Array.from({ length: 4999 }, (_, i): Edge => [i + 2, 1]);
      return ['1\n9\n', '2\n3 8\n1 2\n', '4\n5 1 1 5\n1 2\n2 3\n3 4\n', '5\n1 9 9 9 1\n1 2\n2 3\n3 4\n4 5\n', make(30, 3, 50), make(n, 1, 1e5), make(n, 3, 1e5), make(15_000, 15_000, 10), line(5000) + line(...r.ints(5000, 1, 1e5)) + lines(star)];
    },
    helpers: String.raw`int p[20005];
vector<int> g[20005];

// {transmitter here, in exactly one child, in neither}
array<ll, 3> go(int v, int up) {
    ll a = p[v], c = 0, gain = LLONG_MIN;
    for (int u : g[v]) {
        if (u == up) continue;
        auto [x, y, z] = go(u, v);
        a += z;
        c += max(y, z);
        gain = max(gain, x - max(y, z));
    }
    return {a, gain == LLONG_MIN ? c : c + gain, c};
}`,
    ref: String.raw`int n;
cin >> n;
for (int i = 1; i <= n; i++) cin >> p[i];
for (int i = 1; i < n; i++) {
    int a, b;
    cin >> a >> b;
    g[a].push_back(b), g[b].push_back(a);
}
auto [a, b, c] = go(1, 0);
cout << max({a, b, c}) << '\n';`,
  },
  {
    slug: 'the-day-they-could-first-talk',
    title: 'The day they could first talk',
    level: 'medium',
    tags: ['union find', 'graphs', 'math'],
    text: String.raw`In the age of the telegraph, $m$ lines were built between $n$ towns, one line per day on days $1, 2, \dots, m$. Two towns could exchange messages as soon as a chain of finished lines joined them, and from then on for ever.

A historian wants to know, for every pair of towns, the first day on which the two could exchange messages. Print the **sum** of these days over all pairs that could do so in the end, and the number of pairs that never could.`,
    input: String.raw`The first line contains $n$ and $m$. The $i$-th of the next $m$ lines contains the two different towns joined by the line of day $i$.`,
    output: 'The sum of the days, and the number of unordered pairs that could never exchange messages.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $0 \le m \le 3 \cdot 10^4$`,
    editorial: String.raw`There are up to $4.5 \cdot 10^8$ pairs, too many to look at one by one. But they can be counted in bulk: which pairs get connected exactly on day $i$? If the new line joins two towns that could already exchange messages, none. If it joins two separate networks with $x$ and $y$ towns, then exactly the $x \cdot y$ pairs with one town in each. All of them have the first day $i$, so the day adds $i \cdot x \cdot y$ to the sum.

Union find keeps the networks and their sizes while the lines are built. The pairs that never meet are all $n(n-1)/2$ pairs minus those counted on some day. The total cost is almost linear in $n + m$.

Notice that the shape of a network does not matter, and neither does the distance between two towns. The sum can reach $m \cdot n^2 / 2$, about $10^{13}$, so 32-bit integers overflow; even the product $x \cdot y$ times the day must be computed with 64 bits.

Searching the graph again after each day takes $O(m(n + m))$ steps, about $10^9$, which is too slow.`,
    solve: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const { up, find } = sets(n + 1);
      const size = Array<number>(n + 1).fill(1);
      let [sum, never] = [0, (n * (n - 1)) / 2];
      pairs(v, m).forEach(([a, b], i) => {
        const [x, y] = [find(a), find(b)];
        if (x === y) return;
        const joined = size[x]! * size[y]!;
        sum += (i + 1) * joined;
        never -= joined;
        up[x] = y;
        size[y]! += size[x]!;
      });
      return `${sum} ${never}`;
    },
    brute: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const e = pairs(v, m);
      const day = new Map<string, number>();
      for (let i = 1; i <= m; i++) {
        const g = adjacency(n, e.slice(0, i));
        for (let a = 1; a <= n; a++) distances(g, a).forEach((d, b) => d > 0 && a < b && !day.has(`${a} ${b}`) && day.set(`${a} ${b}`, i));
      }
      return `${[...day.values()].reduce((x, y) => x + y, 0)} ${(n * (n - 1)) / 2 - day.size}`;
    },
    samples: [
      ['5 4\n1 2\n3 4\n2 1\n4 2\n', 'Towns 1 and 2 on day 1, towns 3 and 4 on day 2, and four more pairs on day 4: $1 + 2 + 16 = 19$. Town 5 never gets a line, which leaves four pairs.'],
      ['3 0\n'],
    ],
    small: (r) => {
      const [n, m] = [r.int(2, 7), r.int(0, 9)];
      return line(n, m) + lines(randomEdges(r, n, m));
    },
    tests: (r) => {
      const n = 30_000;
      const make = (size: number, e: Edge[]) => line(size, e.length) + lines(e);
      // Two halves grow first and are joined on the last day.
      const half = (from: number, size: number) => tree(r, size, 5).map(([a, b]): Edge => [a + from, b + from]);
      return ['1 0\n', '2 1\n2 1\n', '4 6\n1 2\n1 3\n1 4\n2 3\n2 4\n3 4\n', make(n, []), make(n, [...shuffle(r, [...half(0, 10_000), ...half(10_000, 10_000)]), [77, 19_000]]), make(n, randomEdges(r, n, n)), make(200, randomEdges(r, 200, n)), make(20_000, tree(r, 20_000, 20_000))];
    },
    ref: String.raw`int n, m;
cin >> n >> m;
// Networks as lists; the smaller list moves into the larger one.
vector<vector<int>> towns(n + 1);
vector<int> net(n + 1);
for (int i = 1; i <= n; i++) towns[i] = {i}, net[i] = i;
ll sum = 0, met = 0;
for (int day = 1; day <= m; day++) {
    int a, b;
    cin >> a >> b;
    a = net[a], b = net[b];
    if (a == b) continue;
    if (towns[a].size() < towns[b].size()) swap(a, b);
    ll k = (ll)towns[a].size() * towns[b].size();
    met += k, sum += k * day;
    for (int x : towns[b]) net[x] = a, towns[a].push_back(x);
    towns[b].clear();
}
cout << sum << ' ' << (ll)n * (n - 1) / 2 - met << '\n';`,
  },
  {
    slug: 'all-shops-before-closing',
    title: 'All shops before closing',
    level: 'hard',
    tags: ['shortest path', 'bitmask dp', 'graphs'],
    text: String.raw`It is minute 0, and you are at home at crossing 1 with a list of $k$ shops to visit. Shop $i$ is at crossing $s_i$ and closes at minute $c_i$: you must be there at minute $c_i$ **or earlier**. The shopping itself takes no time, and you may walk past a shop without going in.

When can you be back home with everything done at the earliest?`,
    input: String.raw`The first line contains the numbers of crossings $n$, streets $m$ and shops $k$. Each of the next $k$ lines contains $s_i$ and $c_i$. Each of the next $m$ lines contains $a$, $b$ and $w$: a street between the crossings $a$ and $b$ that takes $w$ minutes in either direction.`,
    output: String.raw`The earliest minute at which you can be home after visiting all shops, or $-1$ if it cannot be done.`,
    limits: String.raw`- $2 \le n \le 3000$
- $1 \le m \le 8000$
- $1 \le k \le 10$; several shops may be at the same crossing, also at crossing 1
- $1 \le w \le 10^4$, $1 \le c_i \le 10^8$, $a \ne b$`,
    editorial: String.raw`Between two shops one always takes a shortest way, so all that matters about the town are the distances between home and the shops. Run Dijkstra from each shop; streets go both ways, so this also gives the distance to home. What remains is a small complete graph with $k + 1$ points and the question in which order to visit the shops.

Trying all orders means $10!$, about 3.6 million, possible in a fast language but heavy in others. Better: for a set $S$ of visited shops with last shop $i$, only the **earliest** possible time matters, because being early never hurts. Let $f(S, i)$ be this time. From it, go to any shop $j$ outside $S$, arriving at $f(S, i) + dist(i, j)$, and drop the move if this is later than $c_j$. The answer is the smallest $f(\text{all}, i) + dist(i, 1)$. This takes $O(k \cdot m \log m + 2^k k^2)$ steps.

Visiting the shops in the order of closing time is the natural mistake. It is best if being on time is all that counts and the distances are equal, but here a detour to a shop that closes late may lie on the way. Going to the nearest shop first fails too.`,
    solve: (s) => {
      const [n, m, k, ...v] = nums(s) as [number, number, number, ...number[]];
      const shops = pairs(v, k);
      const g = Array.from({ length: n + 1 }, (): Edge[] => []);
      for (const [a, b, w] of triples(v.slice(2 * k), m)) {
        g[a]!.push([b, w]);
        g[b]!.push([a, w]);
      }
      const dist = shops.map(([from]) => {
        const d = Array<number>(n + 1).fill(Infinity);
        d[from] = 0;
        let now = new Set([from]);
        while (now.size) {
          const next = new Set<number>();
          for (const x of now) {
            for (const [y, w] of g[x]!) {
              if (d[x]! + w >= d[y]!) continue;
              d[y] = d[x]! + w;
              next.add(y);
            }
          }
          now = next;
        }
        return d;
      });
      const f = Array.from({ length: 1 << k }, () => Array<number>(k).fill(Infinity));
      shops.forEach(([, close], i) => {
        if (dist[i]![1]! <= close) f[1 << i]![i] = dist[i]![1]!;
      });
      f.forEach((row, set) =>
        row.forEach((time, i) => {
          if (time === Infinity) return;
          shops.forEach(([at, close], j) => {
            const arrive = time + dist[i]![at]!;
            if ((set >> j) & 1 || arrive > close) return;
            const next = f[set | (1 << j)]!;
            next[j] = Math.min(next[j]!, arrive);
          });
        }),
      );
      const best = Math.min(...f[(1 << k) - 1]!.map((time, i) => time + dist[i]![1]!));
      return String(best === Infinity ? -1 : best);
    },
    brute: (s) => {
      const [n, m, k, ...v] = nums(s) as [number, number, number, ...number[]];
      const shops = pairs(v, k);
      const roads = triples(v.slice(2 * k), m).flatMap(([a, b, w]): Road[] => [[a, b, w], [b, a, w]]);
      // Earliest time for every crossing and set of finished shops.
      const f = Array.from({ length: 1 << k }, () => Array<number>(n + 1).fill(Infinity));
      f[0]![1] = 0;
      f.forEach((d, set) => {
        for (let round = 0; round < n; round++) for (const [a, b, w] of roads) d[b] = Math.min(d[b]!, d[a]! + w);
        shops.forEach(([at, close], i) => {
          if ((set >> i) & 1 || d[at]! > close) return;
          const next = f[set | (1 << i)]!;
          next[at] = Math.min(next[at]!, d[at]!);
        });
      });
      const best = f[(1 << k) - 1]![1]!;
      return String(best === Infinity ? -1 : best);
    },
    samples: [
      ['4 4 2\n3 20\n4 9\n1 2 3\n2 3 2\n2 4 5\n1 4 9\n', 'Going to shop 1 first, you would reach shop 2 at minute 12, too late. Go to crossing 4 first (minute 8), then to crossing 3 (minute 15) and home (minute 20).'],
      ['3 2 2\n2 5\n3 11\n1 2 4\n1 3 4\n'],
      ['3 2 2\n2 5\n3 12\n1 2 4\n1 3 4\n', 'You reach the second shop in its last minute.'],
    ],
    small: (r) => {
      const [n, m, k] = [r.int(2, 6), r.int(3, 9), r.int(1, 4)];
      return line(n, m, k) + lines(Array.from({ length: k }, () => [r.int(1, n), r.int(3, 45)])) + lines(randomEdges(r, n, m).map((e) => [...e, r.int(1, 7)]));
    },
    tests: (r) => {
      const make = (n: number, shops: Edge[], e: Edge[], w: number) => line(n, e.length, shops.length) + lines(shops) + lines(shuffle(r, e).map((x) => [...x, r.int(Math.ceil(w / 4), w)]));
      const town = (n: number, m: number) => [...tree(r, n, 30), ...randomEdges(r, n, m - n + 1)];
      const shops = (n: number, k: number, lo: number, hi: number) => Array.from({ length: k }, (): Edge => [r.int(1, n), r.int(lo, hi)]);
      const lattice = Array.from({ length: 2500 }, (_, i): Edge[] => [...(i % 50 < 49 ? [[i + 1, i + 2] as Edge] : []), ...(i < 2450 ? [[i + 1, i + 51] as Edge] : [])]).flat();
      return [
        '2 1 1\n1 1\n1 2 5\n', '2 1 1\n2 4\n1 2 5\n', '3 1 1\n3 100\n1 2 5\n', '2 1 3\n2 5\n2 5\n1 9\n1 2 5\n', make(3000, shops(3000, 10, 1e7, 1e8), town(3000, 8000), 1e4), make(3000, shops(3000, 10, 60_000, 260_000), town(3000, 8000), 1e4), make(3000, shops(3000, 10, 40_000, 230_000), town(3000, 8000), 1e4),
        make(2500, shops(2500, 10, 400_000, 1_500_000), lattice, 1e4), make(2500, shops(2500, 10, 500_000, 2_200_000), lattice, 1e4), make(2500, shops(2500, 9, 200_000, 600_000), lattice, 1e4), make(1000, Array.from({ length: 10 }, (_, i) => [100 * i + 50, 1e8]), Array.from({ length: 999 }, (_, i) => [i + 1, i + 2]), 1e4),
      ];
    },
    helpers: String.raw`int k;
ll dist_[11][11], close_[11], best = LLONG_MAX;

void visit(int at, int set, ll time) {
    if (time >= best) return;
    if (set == (1 << k) - 1) best = min(best, time + dist_[at][k]);
    for (int j = 0; j < k; j++) if (!(set >> j & 1) && time + dist_[at][j] <= close_[j]) visit(j, set | 1 << j, time + dist_[at][j]);
}`,
    ref: String.raw`int n, m;
cin >> n >> m >> k;
vector<int> at(k + 1, 1);
for (int i = 0; i < k; i++) cin >> at[i] >> close_[i];
vector<vector<pair<int, int>>> g(n + 1);
while (m--) {
    int a, b, w;
    cin >> a >> b >> w;
    g[a].push_back({b, w}), g[b].push_back({a, w});
}
const ll INF = 1e15;
for (int i = 0; i <= k; i++) {
    vector<ll> d(n + 1, INF);
    priority_queue<pair<ll, int>, vector<pair<ll, int>>, greater<>> q;
    q.push({d[at[i]] = 0, at[i]});
    while (!q.empty()) {
        auto [x, v] = q.top();
        q.pop();
        if (x > d[v]) continue;
        for (auto [u, w] : g[v]) if (x + w < d[u]) q.push({d[u] = x + w, u});
    }
    for (int j = 0; j <= k; j++) dist_[i][j] = d[at[j]];
}
visit(k, 0, 0);
cout << (best == LLONG_MAX ? -1 : best) << '\n';`,
  },
  {
    slug: 'cords-that-need-light',
    title: 'Cords that need light',
    level: 'medium',
    tags: ['bfs', 'bit manipulation', 'graphs'],
    text: String.raw`An old theatre has $n$ lamps and $m$ cords. Pulling cord $i$ switches a certain set of lamps: those that are on go off, and those that are off go on. But the wiring is odd: cord $i$ does something only while its **master lamp** $c_i$ is on. The master lamp may itself be among the lamps the cord switches.

You know which lamps are on. How many times do you have to pull a cord, at least, until all lamps are off?`,
    input: String.raw`The first line contains $n$ and $m$. The second line contains $n$ digits: the $j$-th is 1 if lamp $j$ is on and 0 if it is off. Each of the next $m$ lines contains $c_i$ and then $n$ digits: the $j$-th is 1 if cord $i$ switches lamp $j$.`,
    output: String.raw`The smallest number of pulls, or $-1$ if the lamps cannot all be switched off.`,
    limits: String.raw`- $1 \le n \le 14$
- $1 \le m \le 40$`,
    editorial: String.raw`Without master lamps, the order of the pulls would not matter and pulling a cord twice would be useless, so one could simply try sets of cords. With them, order is everything: sometimes a lamp has to be switched on first, only to make a cord work, and a cord may be needed twice.

So think in states. The lamps can be in at most $2^{14} = 16384$ patterns. Write a pattern as a number with one bit per lamp. Cord $i$ leads from pattern $x$ to pattern $x \oplus s_i$, where $s_i$ is its set, provided that bit $c_i$ of $x$ is set. Every pull costs one, so a breadth first search from the starting pattern finds the smallest number of pulls to pattern 0. There are at most $40 \cdot 16384$ steps.

Greedy ideas, such as always pulling the cord that leaves the fewest lamps on, get stuck. A search that remembers the cords already used instead of the pattern explodes, since there are up to $2^{40}$ sets.

If the lamps are all off at the beginning, the answer is 0. Read the digits as text, not as one decimal number, because leading zeros count.`,
    solve: (s) => {
      const [head, lamps, ...rows] = s.trim().split('\n') as [string, string, ...string[]];
      const n = nums(head)[0]!;
      const cords = rows.map((x) => x.split(' ') as [string, string]).map(([c, set]) => [1 << (n - +c), parseInt(set, 2)] as const);
      const pulls = new Map([[parseInt(lamps, 2), 0]]);
      for (const [x, d] of pulls) for (const [master, set] of cords) if (x & master && !pulls.has(x ^ set)) pulls.set(x ^ set, d + 1);
      return String(pulls.get(0) ?? -1);
    },
    brute: (s) => {
      const [, lamps, ...rows] = s.trim().split('\n') as [string, string, ...string[]];
      const cords = rows.map((x) => x.split(' ') as [string, string]);
      let now = new Set([lamps]);
      for (let pulls = 0; pulls <= 2 ** lamps.length; pulls++) {
        if ([...now].some((x) => !x.includes('1'))) return String(pulls);
        now = new Set([...now].flatMap((x) => cords.filter(([c]) => x[+c - 1] === '1').map(([, set]) => [...x].map((y, i) => (y === set[i] ? '0' : '1')).join(''))));
      }
      return '-1';
    },
    samples: [
      ['3 3\n100\n1 010\n2 101\n3 011\n', 'Pull cord 1 to switch on lamp 2, then cord 2 to swap lamp 1 for lamp 3, then cord 3.'],
      ['2 2\n10\n1 11\n2 11\n', 'The two cords only swap the light between the lamps.'],
      ['2 1\n00\n1 01\n'],
    ],
    small: (r) => {
      const [n, m] = [r.int(1, 5), r.int(1, 5)];
      return line(n, m) + line(r.string(n, '01')) + lines(Array.from({ length: m }, () => [r.int(1, n), r.string(n, '01')]));
    },
    tests: (r) => {
      const unit = (...on: number[]) => Array.from({ length: 14 }, (_, i) => (on.includes(i + 1) ? '1' : '0')).join('');
      const random = (n: number, m: number, alphabet: string) => line(n, m) + line(r.string(n, '01')) + lines(Array.from({ length: m }, () => [r.int(1, n), r.string(n, alphabet)]));
      // Found by searching random settings: 25 pulls are needed.
      const far = '14 15\n10000010100100\n13 00100000110010\n11 00101000000000\n13 10000000010010\n5 00000000000100\n11 00000001010000\n1 10100000000001\n5 01000000100100\n6 00111000001000\n2 10100001000000\n11 00101010000000\n14 10100000000000\n11 00010100100101\n1 00010000010000\n8 11100000001100\n10 00001000000000\n';
      // Lamps 1 and 2 only ever switch each other on.
      const stuck = line(14, 14) + line(unit(1)) + lines(Array.from({ length: 14 }, (_, i) => [i === 13 ? 1 : i + 2, i === 13 ? unit(2) : unit(i + 1)]));
      const chain = line(14, 14) + line(unit(1)) + lines(shuffle(r, Array.from({ length: 14 }, (_, i) => [i + 1, i === 13 ? '1'.repeat(14) : unit(i + 2)])));
      const steps = line(14, 27) + line('1'.repeat(14)) + lines(shuffle(r, Array.from({ length: 27 }, (_, i) => (i < 14 ? [14, unit(i + 1)] : [i - 13, unit(i - 12)]))));
      return ['1 1\n1\n1 1\n', '1 1\n1\n1 0\n', '1 1\n0\n1 1\n', '3 2\n111\n3 110\n3 001\n', chain, stuck, steps, far, random(14, 40, '01'), random(14, 14, '01'), random(14, 13, '0001'), random(14, 17, '0001'), random(13, 40, '00001')];
    },
    ref: String.raw`int n, m;
string s;
cin >> n >> m >> s;
auto bits = [&](const string &t) {
    int x = 0;
    for (int i = 0; i < n; i++) x |= (t[i] - '0') << i;
    return x;
};
int start = bits(s);
vector<int> master(m), set_(m);
for (int i = 0; i < m; i++) cin >> master[i] >> s, master[i]--, set_[i] = bits(s);
// Backwards from darkness: the pattern before a pull must have the master lamp on.
vector<int> d(1 << n, -1), q = {0};
d[0] = 0;
for (int i = 0; i < (int)q.size(); i++) for (int j = 0; j < m; j++) {
    int before = q[i] ^ set_[j];
    if ((before >> master[j] & 1) && d[before] < 0) d[before] = d[q[i]] + 1, q.push_back(before);
}
cout << d[start] << '\n';`,
  },
  {
    slug: 'the-impatient-caretaker',
    title: 'The impatient caretaker',
    level: 'easy',
    tags: ['dfs', 'graphs', 'simulation'],
    text: String.raw`All $n$ rooms of a school are locked, and the keys are lying around inside. In each room there are keys to certain rooms, possibly none.

The caretaker has no key at all. He goes to the locked room with the smallest number and breaks the door open. Then he uses every key he finds, and every key he finds in the rooms opened that way, as long as it gets him into another locked room. When none of his keys helps any more, he again breaks open the locked room with the smallest number, and so on until all rooms are open. How many doors does he break?`,
    input: String.raw`The first line contains $n$. The $i$-th of the next $n$ lines describes room $i$: the number of keys $k_i$, followed by the numbers of the $k_i$ rooms these keys belong to.`,
    output: 'The number of doors broken.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$
- All $k_i$ together are at most $4 \cdot 10^4$
- A room may contain its own key, and there may be several keys to the same room`,
    editorial: String.raw`The text describes a graph search almost word for word. Rooms are points, and a key in room $x$ to room $y$ is an arrow from $x$ to $y$. Go through the rooms from 1 to $n$. If the room is still locked, count one broken door and open everything that can be reached from it: put the room on a list, and for each room taken from the list look at its keys and add the rooms that are still locked. Every room is opened once and every key is tried once, so the total is $O(n + \sum k_i)$.

Keys work in one direction only. Treating them as connections in both directions and counting connected groups gives too few doors: if room 2 holds the key to room 1, the caretaker has already broken door 1 before he gets to room 2.

The caretaker's rule is not the cleverest one either. With the keys above he could have broken door 2 alone. The question is what he does and not what would be best, so do not look for the minimum.

With a recursive search, a long chain of rooms can exceed the depth some languages allow.`,
    solve: (s) => {
      const keys = s.trim().split('\n').slice(1).map((x) => nums(x).slice(1));
      const open = Array<boolean>(keys.length).fill(false);
      let broken = 0;
      for (let i = 0; i < keys.length; i++) {
        if (open[i]) continue;
        broken++;
        open[i] = true;
        const todo = [i];
        while (todo.length) {
          for (const y of keys[todo.pop()!]!) {
            if (open[y - 1]) continue;
            open[y - 1] = true;
            todo.push(y - 1);
          }
        }
      }
      return String(broken);
    },
    samples: [
      ['5\n1 3\n2 1 4\n0\n1 4\n0\n', 'He breaks door 1 and gets into room 3. Then he breaks door 2, whose keys open room 4, and at last door 5.'],
      ['3\n0\n1 1\n1 2\n', 'Door 3 alone would have been enough, but he goes by number.'],
    ],
    small: (r) => {
      const n = r.int(1, 8);
      return line(n) + lines(Array.from({ length: n }, () => {
        const k = r.pick([0, 0, 1, 1, 2, 3]);
        return [k, ...r.ints(k, 1, n)];
      }));
    },
    tests: (r) => {
      const n = 20_000;
      const make = (size: number, keys: (i: number) => number[]) => line(size) + lines(Array.from({ length: size }, (_, i) => [keys(i + 1).length ? keys(i + 1) : []].map((x) => [x.length, ...x]).flat()));
      const id = labels(r, n);
      const chain = Array.from({ length: n + 1 }, (): number[] => []);
      id.forEach((x, i) => i + 1 < n && chain[x]!.push(id[i + 1]!));
      const random = (size: number, m: number) => {
        const keys = Array.from({ length: size + 1 }, (): number[] => []);
        for (let i = 0; i < m; i++) keys[r.int(1, size)]!.push(r.int(1, size));
        return keys;
      };
      const [few, many] = [random(n, 15_000), random(n, 40_000)];
      return [
        '1\n0\n', '1\n2 1 1\n', '4\n1 2\n1 3\n1 4\n1 1\n', '4\n0\n1 1\n1 2\n1 3\n', make(n, (i) => (i < n ? [i + 1] : [])), make(n, (i) => (i > 1 ? [i - 1] : [])), make(n, (i) => chain[i]!), make(n, (i) => few[i]!), make(n, (i) => many[i]!), make(15_000, (i) => (i === 1 ? Array.from({ length: 12_000 }, (_, j) => j + 2) : [])),
      ];
    },
    helpers: String.raw`vector<int> keys_[20005];
bool open_[20005];

void enter(int x) {
    if (open_[x]) return;
    open_[x] = true;
    for (int y : keys_[x]) enter(y);
}`,
    ref: String.raw`int n;
cin >> n;
for (int i = 1; i <= n; i++) {
    int k;
    cin >> k;
    keys_[i].resize(k);
    for (int &x : keys_[i]) cin >> x;
}
int broken = 0;
for (int i = 1; i <= n; i++) if (!open_[i]) broken++, enter(i);
cout << broken << '\n';`,
  },
  {
    slug: 'the-cable-nobody-can-spare',
    title: 'The cable nobody can spare',
    level: 'hard',
    tags: ['minimum spanning tree', 'graphs', 'union find', 'trees'],
    text: String.raw`A town rents cables to connect all its $n$ buildings, directly or through others. There are $m$ cables on offer, cable $i$ for $w_i$ coins a month, and the town always rents the cheapest selection that connects everything.

One day the owner of a single cable will withdraw it from the offer, and the town will have to change to the cheapest selection without it. By how much can the monthly price rise in the worst case?`,
    input: String.raw`The first line contains $n$ and $m$. Each of the next $m$ lines contains $a$, $b$ and $w$: a cable between the different buildings $a$ and $b$ for $w$ coins. The cables on offer connect all buildings. Two buildings may be joined by several cables.`,
    output: String.raw`The largest possible rise, or $-1$ if there is a cable without which the buildings cannot all be connected any more.`,
    limits: String.raw`- $2 \le n \le 2 \cdot 10^4$
- $n - 1 \le m \le 3 \cdot 10^4$
- $1 \le w \le 10^6$`,
    editorial: String.raw`Compute one minimum spanning tree $T$. Withdrawing a cable outside $T$ costs nothing. Withdrawing a tree cable $e$ splits the tree into two sides, and the cheapest repair is the cheapest other cable that joins the two sides. So the rise for $e$ is the price of this replacement minus the price of $e$.

A cable between $a$ and $b$ outside the tree can replace exactly the tree cables on the path from $a$ to $b$. Go through the outside cables from cheap to expensive. The first one whose path covers a tree cable is the best replacement for it, so each tree cable needs to be handled only once. To skip those already handled, contract them with union find, so that climbing jumps from one contracted group to the next. After sorting, this is almost linear. If a tree cable is never covered, the answer is $-1$.

Computing a new tree for each tree cable takes about $nm = 6 \cdot 10^8$ union find steps, too slow. With equal prices there may be several trees $T$, but the result is the same. The most expensive cable of the tree is not always the worst loss.`,
    solve: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const e = triples(v, m).sort((x, y) => x[2] - y[2]);
      const { up, find } = sets(n + 1);
      const g = Array.from({ length: n + 1 }, (): Edge[] => []);
      const rest = e.filter(([a, b, w]) => {
        if (find(a) === find(b)) return true;
        up[find(a)] = find(b);
        g[a]!.push([b, w]);
        g[b]!.push([a, w]);
        return false;
      });
      const [parent, price, depth] = [0, 1, 2].map(() => new Int32Array(n + 1)) as [Int32Array, Int32Array, Int32Array];
      const order = [1];
      for (const x of order) {
        for (const [y, w] of g[x]!) {
          if (y === parent[x]) continue;
          parent[y] = x;
          price[y] = w;
          depth[y] = depth[x]! + 1;
          order.push(y);
        }
      }
      const top = sets(n + 1);
      let [left, worst] = [n - 1, 0];
      for (const [a, b, w] of rest) {
        let [x, y] = [top.find(a), top.find(b)];
        while (x !== y) {
          if (depth[x]! < depth[y]!) [x, y] = [y, x];
          worst = Math.max(worst, w - price[x]!);
          left--;
          top.up[x] = parent[x]!;
          x = top.find(x);
        }
      }
      return String(left ? -1 : worst);
    },
    brute: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const e = triples(v, m).sort((x, y) => x[2] - y[2]);
      const cost = (cables: Road[]) => {
        const { up, find } = sets(n + 1);
        let [total, joined] = [0, 1];
        for (const [a, b, w] of cables) {
          if (find(a) === find(b)) continue;
          up[find(a)] = find(b);
          total += w;
          joined++;
        }
        return joined === n ? total : Infinity;
      };
      const worst = Math.max(...e.map((_, i) => cost(e.filter((_, j) => j !== i)))) - cost(e);
      return String(worst === Infinity ? -1 : worst);
    },
    samples: [
      ['4 5\n1 2 3\n2 3 4\n3 4 6\n4 1 8\n1 3 5\n', 'The town rents the cables for 3, 4 and 6. They would be replaced by those for 5, 5 and 8, so the price rises by 2, 1 or 2.'],
      ['3 3\n1 2 1\n1 2 7\n2 3 4\n', 'Building 3 has only one cable.'],
    ],
    small: (r) => {
      const n = r.int(2, 6);
      const e = shuffle(r, [...tree(r, n, r.pick([1, 6])), ...randomEdges(r, n, r.int(1, 7))]);
      return line(n, e.length) + lines(e.map((x) => [...x, r.int(1, r.pick([3, 20]))]));
    },
    tests: (r) => {
      const make = (n: number, e: Road[]) => {
        const id = labels(r, n);
        return line(n, e.length) + lines(shuffle(r, e).map(([a, b, w]) => [id[a - 1]!, id[b - 1]!, w]));
      };
      const ring = (n: number, lo: number, hi: number) => Array.from({ length: n }, (_, i): Road => [i + 1, ((i + 1) % n) + 1, r.int(lo, hi)]);
      const extra = (n: number, m: number, lo: number, hi: number) => randomEdges(r, n, m).map(([a, b]): Road => [a, b, r.int(lo, hi)]);
      const near = Array.from({ length: 6000 }, (): Road => {
        const a = r.int(1, 4970);
        return [a, a + r.int(2, 30), r.int(5e5, 1e6)];
      });
      return [
        '2 1\n1 2 5\n', '2 2\n1 2 5\n2 1 5\n', '3 3\n1 2 1000000\n2 3 1\n3 1 1\n', make(5000, [...ring(5000, 1, 1000).slice(0, -1), [1, 5000, 1e6]]), make(5000, [...ring(5000, 1, 5e5), ...near]), make(20_000, [...ring(20_000, 1, 1e6), ...extra(20_000, 10_000, 1, 1e6)]), make(2000, [...ring(2000, 1, 5), ...extra(2000, 1500, 1, 5)]),
        make(500, [...randomEdges(r, 500, 5000).map(([a, b]): Road => [a, b, r.int(1, 1e6)]), ...Array.from({ length: 500 }, (_, i): Road => [i + 1, ((i + 1) % 500) + 1, 1e6])]),
      ];
    },
    helpers: String.raw`int up[15][20005], low[15][20005], depth_[20005], price[20005], root_[20005];
vector<pair<int, int>> g[20005];

int find_(int x) {
    while (root_[x] != x) x = root_[x] = root_[root_[x]];
    return x;
}

void dfs(int v, int p) {
    up[0][v] = p;
    for (int k = 1; k < 15; k++) up[k][v] = up[k - 1][up[k - 1][v]];
    for (auto [u, w] : g[v]) if (u != p) depth_[u] = depth_[v] + 1, price[u] = w, dfs(u, v);
}

// low[k][v]: a replacement for all 2^k cables above v.
void cover(int k, int &v, int w) {
    low[k][v] = min(low[k][v], w);
    v = up[k][v];
}`,
    ref: String.raw`int n, m;
cin >> n >> m;
vector<array<int, 3>> e(m), rest;
for (auto &[w, a, b] : e) cin >> a >> b >> w;
sort(e.begin(), e.end());
iota(root_, root_ + n + 1, 0);
for (auto [w, a, b] : e) {
    if (find_(a) == find_(b)) {
        rest.push_back({w, a, b});
        continue;
    }
    root_[find_(a)] = find_(b);
    g[a].push_back({b, w}), g[b].push_back({a, w});
}
dfs(1, 0);
const int NONE = INT_MAX;
for (auto &x : low) fill(x, x + n + 1, NONE);
for (auto [w, a, b] : rest) {
    if (depth_[a] < depth_[b]) swap(a, b);
    for (int k = 14; k >= 0; k--) if (depth_[a] - (1 << k) >= depth_[b]) cover(k, a, w);
    if (a == b) continue;
    for (int k = 14; k >= 0; k--) if (up[k][a] != up[k][b]) cover(k, a, w), cover(k, b, w);
    cover(0, a, w), cover(0, b, w);
}
for (int k = 14; k > 0; k--) for (int v = 1; v <= n; v++) {
    if (low[k][v] == NONE) continue;
    int half = up[k - 1][v];
    low[k - 1][v] = min(low[k - 1][v], low[k][v]);
    low[k - 1][half] = min(low[k - 1][half], low[k][v]);
}
int worst = 0;
for (int v = 2; v <= n; v++) {
    if (low[0][v] == NONE) {
        cout << "-1\n";
        return 0;
    }
    worst = max(worst, low[0][v] - price[v]);
}
cout << worst << '\n';`,
  },
  {
    slug: 'an-inn-on-every-short-route',
    title: 'An inn on every short route',
    level: 'medium',
    tags: ['bfs', 'shortest path', 'graphs'],
    text: String.raw`Couriers ride from junction 1 to junction $n$ all day long, and every one of them takes some route with the smallest possible number of roads. A clever innkeeper wants to open an inn at a junction that **every** courier passes, no matter which of these shortest routes they choose.

Which junctions are suitable? Junctions 1 and $n$ themselves are already taken.`,
    input: String.raw`The first line contains the number of junctions $n$ and the number of roads $m$. Each of the next $m$ lines contains two different junctions joined by a road, which can be used in both directions. There is a route from 1 to $n$.`,
    output: 'The first line contains the number of suitable junctions. If it is not 0, the second line contains these junctions in increasing order.',
    limits: String.raw`- $2 \le n \le 2 \cdot 10^4$
- $1 \le m \le 3 \cdot 10^4$`,
    editorial: String.raw`Let $D$ be the distance from 1 to $n$. A junction $v$ lies on some shortest route exactly when $d_1(v) + d_n(v) = D$, where $d_1$ and $d_n$ are the distances from both ends. Two breadth first searches find all these junctions.

Now sort them into layers by $d_1(v)$. A shortest route takes one step from layer to layer and so visits **exactly one** junction of each layer. If a layer has a single junction, everybody passes it. If it has two or more, each of them lies on some shortest route, and that route avoids all the others in the layer, so none is suitable. So the answer consists of the junctions that are alone in their layer, without layers 0 and $D$. This is $O(n + m)$.

It is important to throw out the junctions that lie on no shortest route before counting. A dead end next to the only passage has the same distance from 1 but does not matter.

Closing each junction in turn and searching again takes $O(n(n + m))$. Looking for junctions whose removal cuts 1 off from $n$ is a different problem: a longer detour may exist, but no courier takes it.`,
    solve: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const g = adjacency(n, pairs(v, m));
      const [a, b] = [distances(g, 1), distances(g, n)];
      const layers = Array.from({ length: a[n]! + 1 }, (): number[] => []);
      for (let x = 1; x <= n; x++) if (a[x]! >= 0 && a[x]! + b[x]! === a[n]) layers[a[x]!]!.push(x);
      const alone = layers.slice(1, -1).filter((x) => x.length === 1).flat().sort((x, y) => x - y);
      return alone.length ? `${alone.length}\n${alone.join(' ')}` : '0';
    },
    brute: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const e = pairs(v, m);
      const far = distances(adjacency(n, e), 1)[n]!;
      const good: number[] = [];
      for (let x = 2; x < n; x++) if (distances(adjacency(n, e.filter((t) => !t.includes(x))), 1)[n] !== far) good.push(x);
      return good.length ? `${good.length}\n${good.join(' ')}` : '0';
    },
    samples: [
      ['8 9\n1 2\n1 3\n2 4\n3 4\n4 5\n5 8\n4 6\n6 7\n7 8\n', 'All shortest routes have four roads and pass 4 and 5. The way over 6 and 7 is longer.'],
      ['4 4\n1 2\n1 3\n2 4\n3 4\n'],
    ],
    small: (r) => {
      for (;;) {
        const n = r.int(2, 8);
        const e = randomEdges(r, n, r.int(1, 11));
        if (distances(adjacency(n, e), 1)[n]! >= 0) return line(n, e.length) + lines(e);
      }
    },
    tests: (r) => {
      const make = (n: number, e: Edge[]) => {
        const id = [1, ...shuffle(r, Array.from({ length: n - 2 }, (_, i) => i + 2)), n];
        return line(n, e.length) + lines(shuffle(r, e).map(([a, b]) => [id[a - 1]!, id[b - 1]!]));
      };
      const n = 20_000;
      const chain = Array.from({ length: n - 1 }, (_, i): Edge => [i + 1, i + 2]);
      // A long row of beads: single junctions, pairs and triples between them, and longer ways round.
      const beads: Edge[] = [];
      let at = 1;
      while (at < 11_980) {
        const k = r.pick([1, 1, 2, 3]);
        for (let i = 1; i <= k; i++) beads.push([at, at + i], [at + i, at + k + 1]);
        at += k + 1;
      }
      const hang = Array.from({ length: 4000 }, (_, i): Edge => [r.int(1, at), 12_001 + i]);
      return [
        '2 1\n2 1\n', '3 3\n1 2\n2 3\n1 3\n', '5 4\n1 2\n2 5\n2 3\n3 4\n', make(n, chain), make(n, [...chain, ...Array.from({ length: 200 }, (): Edge => {
          const a = r.int(1, n - 9);
          return [a, a + r.int(2, 9)];
        })]),
        make(16_100, [...beads, ...hang, [at, 16_100]]), make(5000, [...tree(r, 5000, 60), ...randomEdges(r, 5000, 1000)]), make(3000, [...tree(r, 3000, 3000), ...randomEdges(r, 3000, 12_000)]),
      ];
    },
    ref: String.raw`int n, m;
cin >> n >> m;
vector<vector<int>> g(n + 1);
while (m--) {
    int a, b;
    cin >> a >> b;
    g[a].push_back(b), g[b].push_back(a);
}
// Count shortest routes from both ends, modulo a large prime.
const ll P = (1LL << 61) - 1;
auto search = [&](int s) {
    vector<ll> d(n + 1, -1), ways(n + 1);
    vector<int> q = {s};
    d[s] = 0, ways[s] = 1;
    for (int i = 0; i < (int)q.size(); i++) for (int u : g[q[i]]) {
        if (d[u] < 0) d[u] = d[q[i]] + 1, q.push_back(u);
        if (d[u] == d[q[i]] + 1) ways[u] = (ways[u] + ways[q[i]]) % P;
    }
    return pair{d, ways};
};
auto [d, x] = search(1);
auto [e, y] = search(n);
vector<int> good;
for (int v = 2; v < n; v++) if (d[v] >= 0 && d[v] + e[v] == d[n] && (ll)((__int128)x[v] * y[v] % P) == x[n]) good.push_back(v);
cout << good.size() << '\n';
for (int i = 0; i < (int)good.size(); i++) cout << good[i] << " \n"[i + 1 == (int)good.size()];`,
  },
];
