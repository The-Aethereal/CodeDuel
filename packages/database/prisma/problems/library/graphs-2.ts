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
/** Breadth first order from vertex 1 and the parent of each vertex. */
const rooted = (g: number[][]) => {
  const parent = new Int32Array(g.length);
  const order = [1];
  for (const v of order) {
    for (const u of g[v]!) {
      if (u === parent[v]) continue;
      parent[u] = v;
      order.push(u);
    }
  }
  return { parent, order };
};
/** Number of connected parts of the vertices 1..n. */
const parts = (n: number, edges: Edge[]) => {
  const g = adjacency(n, edges);
  const seen = Array<boolean>(n + 1).fill(false);
  let count = 0;
  for (let i = 1; i <= n; i++) {
    if (seen[i]) continue;
    count++;
    seen[i] = true;
    const stack = [i];
    while (stack.length) {
      for (const u of g[stack.pop()!]!) {
        if (seen[u]) continue;
        seen[u] = true;
        stack.push(u);
      }
    }
  }
  return count;
};

export const graphs2: LibraryProblem[] = [
  {
    slug: 'badges-at-court',
    title: 'Badges at court',
    level: 'medium',
    tags: ['graphs', 'shortest path', 'union find'],
    text: String.raw`Every corridor of the palace is guarded by one guild, and its guards let only people through who wear the badge of that guild. You can put on a badge in any room, but each time you do, the guild charges its fee. You wear one badge at a time: changing to another badge means handing in the old one, and wearing it again later costs the full fee again.

You stand in room 1 without a badge. How many coins do you need to reach room $n$?`,
    input: String.raw`The first line contains the numbers of rooms $n$, corridors $m$ and guilds $k$. The second line contains the fees $c_1, \dots, c_k$. Each of the next $m$ lines contains $a$, $b$ and $g$: a corridor between the rooms $a$ and $b$, usable in both directions, guarded by guild $g$.`,
    output: String.raw`The smallest number of coins, or $-1$ if room $n$ cannot be reached.`,
    limits: String.raw`- $2 \le n \le 5000$
- $1 \le m, k \le 10^4$
- $1 \le c_i \le 10^5$
- $1 \le a, b \le n$, $a \ne b$, $1 \le g \le k$`,
    editorial: String.raw`The cost of a corridor depends on the badge you are wearing, so the room alone does not describe the situation. The pair (room, badge) does, but a room may be paired with thousands of badges, and joining all pairs of badges in one room directly gives far too many edges.

Go through a middle state instead: "in this room without a badge". Taking a badge off is free, putting badge $g$ on costs $c_g$, walking through a corridor of the right guild is free. Only pairs where the room really has a corridor of that guild matter, so there are at most $2m + n$ states and $O(m)$ edges. Dijkstra gives $O(m \log m)$.

The same idea in other words: for each guild, the corridors form connected zones, and $c_g$ buys access to a whole zone. Rooms and zones form a graph with a price only for entering a zone.

Keeping just the cheapest cost per room, together with whichever badge was worn then, is wrong. Arriving a little more expensively with a useful badge can win.`,
    solve: (s) => {
      const [n, m, k, ...v] = nums(s) as [number, number, number, ...number[]];
      const fee = v.slice(0, k);
      const byGuild = Array.from({ length: k }, (): Edge[] => []);
      for (let i = 0; i < m; i++) byGuild[v[k + 3 * i + 2]! - 1]!.push([v[k + 3 * i]!, v[k + 3 * i + 1]!]);
      // Zones: the connected parts of each guild's corridors.
      const zones: { cost: number; rooms: number[] }[] = [];
      const inZones = Array.from({ length: n + 1 }, (): number[] => []);
      byGuild.forEach((edges, guild) => {
        const g = new Map<number, number[]>();
        for (const [a, b] of edges) {
          g.set(a, [...(g.get(a) ?? []), b]);
          g.set(b, [...(g.get(b) ?? []), a]);
        }
        const seen = new Set<number>();
        for (const start of g.keys()) {
          if (seen.has(start)) continue;
          const rooms = [start];
          seen.add(start);
          for (const x of rooms) {
            for (const y of g.get(x)!) {
              if (seen.has(y)) continue;
              seen.add(y);
              rooms.push(y);
            }
          }
          for (const x of rooms) inZones[x]!.push(zones.length);
          zones.push({ cost: fee[guild]!, rooms });
        }
      });
      const coins = Array<number>(n + 1).fill(Infinity);
      coins[1] = 0;
      let now = new Set([1]);
      while (now.size) {
        const next = new Set<number>();
        for (const x of now) {
          for (const z of inZones[x]!) {
            const c = coins[x]! + zones[z]!.cost;
            for (const y of zones[z]!.rooms) {
              if (c >= coins[y]!) continue;
              coins[y] = c;
              next.add(y);
            }
          }
        }
        now = next;
      }
      return String(coins[n] === Infinity ? -1 : coins[n]);
    },
    brute: (s) => {
      const [n, m, k, ...v] = nums(s) as [number, number, number, ...number[]];
      const d = Array.from({ length: n + 1 }, () => Array<number>(k + 1).fill(Infinity));
      d[1]![0] = 0;
      for (let round = 0; round < (n + 1) * (k + 1); round++) {
        for (const row of d) for (let g = 1; g <= k; g++) row[g] = Math.min(row[g]!, Math.min(...row) + v[g - 1]!);
        for (let i = 0; i < m; i++) {
          const [a, b, g] = v.slice(k + 3 * i, k + 3 * i + 3) as [number, number, number];
          d[a]![g] = d[b]![g] = Math.min(d[a]![g]!, d[b]![g]!);
        }
      }
      const best = Math.min(...d[n]!);
      return String(best === Infinity ? -1 : best);
    },
    samples: [
      ['4 4 2\n5 3\n1 2 1\n2 3 2\n3 4 1\n2 4 2\n', 'Wear badge 1 to room 2, then badge 2 to room 4: $5 + 3 = 8$.'],
      ['5 5 2\n4 7\n1 2 1\n2 3 2\n3 5 1\n1 4 2\n4 2 2\n', 'Reach room 3 with badge 2 alone, going through rooms 4 and 2, then change to badge 1.'],
      ['3 1 1\n9\n1 2 1\n'],
    ],
    small: (r) => {
      const [n, m, k] = [r.int(2, 6), r.int(1, 9), r.int(1, 4)];
      return line(n, m, k) + line(...r.ints(k, 1, 9)) + lines(randomEdges(r, n, m).map((e) => [...e, r.int(1, k)]));
    },
    tests: (r) => {
      const make = (n: number, k: number, fee: number, e: Edge[], guild: (i: number) => number) => {
        const all = shuffle(r, e.map((x, i) => [...x, guild(i)]));
        return line(n, all.length, k) + line(...r.ints(k, 1, fee)) + lines(all);
      };
      const chain = (n: number): Edge[] => Array.from({ length: n - 1 }, (_, i) => [i + 1, i + 2]);
      const hub = Array.from({ length: 4999 }, (_, i): Edge[] => [[1, (i % 2500) + 2], [(i % 2500) + 2, 2502 + (i % 2499)]]).flat();
      return [
        '2 1 1\n100000\n2 1 1\n', '2 2 2\n9 8\n1 2 1\n1 2 2\n', '4 3 3\n1 2 3\n1 2 1\n2 3 2\n1 3 3\n', make(8, 3, 20, randomEdges(r, 8, 12), () => r.int(1, 3)),
        make(5000, 2, 1e5, chain(5000), (i) => 1 + (i % 2)), make(5000, 100, 1e5, [...chain(5000), ...chain(5000)], (i) => 1 + (Math.floor(i / 7) % 100)), make(5000, 10_000, 1e5, [...hub, [2502, 5000]], (i) => i + 1),
        make(3000, 40, 1e5, randomEdges(r, 3000, 10_000), () => r.int(1, 40)), make(5000, 10_000, 1000, randomEdges(r, 5000, 10_000), () => r.int(1, 10_000)),
      ];
    },
    ref: String.raw`int n, m, k;
cin >> n >> m >> k;
vector<int> fee(k + 1);
for (int i = 1; i <= k; i++) cin >> fee[i];
map<pair<int, int>, int> id;
vector<vector<pair<int, int>>> g(n + 1);
auto state = [&](int room, int guild) {
    auto [it, fresh] = id.try_emplace({room, guild}, g.size());
    if (fresh) {
        g.emplace_back();
        g[room].push_back({it->second, fee[guild]});
        g[it->second].push_back({room, 0});
    }
    return it->second;
};
while (m--) {
    int a, b, c;
    cin >> a >> b >> c;
    int x = state(a, c), y = state(b, c);
    g[x].push_back({y, 0}), g[y].push_back({x, 0});
}
vector<ll> d(g.size(), LLONG_MAX);
priority_queue<pair<ll, int>, vector<pair<ll, int>>, greater<>> q;
q.push({d[1] = 0, 1});
while (!q.empty()) {
    auto [x, v] = q.top();
    q.pop();
    if (x > d[v]) continue;
    for (auto [u, w] : g[v]) if (x + w < d[u]) q.push({d[u] = x + w, u});
}
cout << (d[n] == LLONG_MAX ? -1 : d[n]) << '\n';`,
  },
  {
    slug: 'a-quiet-square',
    title: 'A quiet square',
    level: 'easy',
    tags: ['graphs', 'implementation'],
    text: String.raw`Someone wants to open a reading room on a square of the old town, and it should be quiet. The noise on a square is the number of street ends that meet there. A square is called quiet if at least one street leads to it and every square at the other end of these streets is **strictly noisier**.

How many quiet squares are there?`,
    input: String.raw`The first line contains the number of squares $n$ and the number of streets $m$. Each of the next $m$ lines contains the two different squares joined by a street. Two squares may be joined by several streets; each of them counts.`,
    output: 'The number of quiet squares.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$
- $0 \le m \le 3 \cdot 10^4$`,
    editorial: String.raw`The noise of a square is its degree. Compute all degrees in a first pass over the streets. Then make a second pass: a street between $a$ and $b$ spoils $a$ if $deg(a) \ge deg(b)$, and it spoils $b$ if $deg(b) \ge deg(a)$. With equal degrees it spoils both. What remains are the squares that have at least one street and were never spoiled, so count those. This is $O(n + m)$ and does not even need lists of neighbours.

It is important to finish all degrees first. Comparing while reading the input uses half-finished counts and gives wrong results that small examples may hide.

Two details decide the rest: squares without any street have no noisy neighbour to object, but they do not count by definition, and equal noise is not good enough. Also note that a loud square can be quiet in this sense, if everything around it is louder still. So looking only at the squares of the smallest degree is not enough.`,
    solve: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const g = adjacency(n, pairs(v, m));
      return String(g.filter((x) => x.length > 0 && x.every((u) => g[u]!.length > x.length)).length);
    },
    samples: [
      ['6 5\n1 2\n2 3\n3 4\n2 4\n2 5\n', 'Squares 1 and 5 have noise 1 next to noise 4. Squares 3 and 4 are equally loud, and no street leads to square 6.'],
      ['2 1\n1 2\n'],
    ],
    small: (r) => {
      const [n, m] = [r.int(2, 8), r.int(0, 9)];
      return line(n, m) + lines(randomEdges(r, n, m));
    },
    tests: (r) => {
      const n = 20_000;
      const make = (k: number, e: Edge[]) => line(k, e.length) + lines(shuffle(r, e));
      const wheel = Array.from({ length: 9999 }, (_, i): Edge[] => [[1, i + 2], [i + 2, ((i + 1) % 9999) + 2]]).flat();
      return ['1 0\n', '5 0\n', '3 3\n1 2\n2 1\n2 3\n', '4 4\n1 2\n2 3\n3 4\n4 1\n', '7 9\n1 2\n1 3\n2 4\n2 5\n2 6\n3 4\n3 5\n3 6\n7 1\n', make(10_000, wheel), make(n, tree(r, n)), make(n, randomEdges(r, n, 15_000)), make(500, randomEdges(r, 500, 30_000))];
    },
    ref: String.raw`int n, m;
cin >> n >> m;
vector<int> a(m), b(m), deg(n + 1);
for (int i = 0; i < m; i++) cin >> a[i] >> b[i], deg[a[i]]++, deg[b[i]]++;
vector<bool> spoiled(n + 1);
for (int i = 0; i < m; i++) {
    if (deg[a[i]] >= deg[b[i]]) spoiled[a[i]] = true;
    if (deg[b[i]] >= deg[a[i]]) spoiled[b[i]] = true;
}
int quiet = 0;
for (int v = 1; v <= n; v++) quiet += deg[v] && !spoiled[v];
cout << quiet << '\n';`,
  },
  {
    slug: 'copper-or-plastic',
    title: 'Copper or plastic',
    level: 'medium',
    tags: ['graphs', 'union find', 'minimum spanning tree'],
    text: String.raw`A plumber has to connect $n$ taps with pipes. The plan shows all places where a pipe is possible, and for each of them whether it would be copper or plastic. The plumber will build exactly $n - 1$ of these pipes, so that all taps are connected.

The price depends on the number of copper pipes. Over all the ways to do the job, how many different numbers of copper pipes are possible?`,
    input: String.raw`The first line contains $n$ and the number of possible pipes $m$. Each of the next $m$ lines contains $a$, $b$ and $c$: a possible pipe between the taps $a$ and $b$, of copper if $c = 1$ and of plastic if $c = 0$.`,
    output: 'How many different numbers of copper pipes occur. Print 0 if the taps cannot be connected at all.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$
- $0 \le m \le 3 \cdot 10^4$
- $a \ne b$; the same two taps can appear several times`,
    editorial: String.raw`A valid job is a spanning tree. Let $lo$ and $hi$ be the smallest and the largest possible number of copper pipes. The observation is that everything in between also occurs, so the answer is $hi - lo + 1$.

Why? Take a tree with $lo$ copper pipes and one with $hi$, and turn the first into the second step by step: add a pipe of the second tree and remove from the cycle that appears a pipe which the second tree does not have. Each step changes the copper count by at most one, so no value is skipped.

To get $lo$, use plastic greedily: join everything plastic can join, and count the copper pipes needed after that. If the plastic pipes alone leave $p$ connected groups, then $lo = p - 1$. In the same way, if the copper pipes alone leave $q$ groups, plastic has to do $q - 1$ joins and $hi = n - 1 - (q - 1) = n - q$. The answer is $n - q - p + 2$, found with three component counts in $O(n + m)$.

Trying every amount separately, or answering with the number of copper pipes in the plan, are the usual wrong turns.`,
    solve: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const e = Array.from({ length: m }, (_, i) => v.slice(3 * i, 3 * i + 3) as [number, number, number]);
      const count = (keep: (c: number) => boolean) => parts(n, e.filter((x) => keep(x[2])).map(([a, b]) => [a, b]));
      if (count(() => true) > 1) return '0';
      return String(n - count((c) => c === 1) - count((c) => c === 0) + 2);
    },
    brute: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const found = new Set<number>();
      for (let mask = 0; mask < 1 << m; mask++) {
        const chosen = Array.from({ length: m }, (_, i) => v.slice(3 * i, 3 * i + 3) as [number, number, number]).filter((_, i) => (mask >> i) & 1);
        if (chosen.length === n - 1 && parts(n, chosen.map(([a, b]) => [a, b])) === 1) found.add(chosen.filter((x) => x[2] === 1).length);
      }
      return String(found.size);
    },
    samples: [
      ['4 5\n1 2 1\n2 3 1\n3 4 0\n4 1 0\n1 3 1\n', 'Tap 4 has only plastic pipes, so at least one is needed, and at most two copper pipes fit. Jobs with one and with two copper pipes exist.'],
      ['3 1\n1 2 0\n'],
      ['1 0\n', 'Nothing has to be built: zero copper pipes is the only possibility.'],
    ],
    small: (r) => {
      const [n, m] = [r.int(2, 5), r.int(0, 8)];
      return line(n, m) + lines(randomEdges(r, n, m).map((e) => [...e, r.int(0, 1)]));
    },
    tests: (r) => {
      const n = 20_000;
      const make = (k: number, e: Edge[], copper: number) => line(k, e.length) + lines(shuffle(r, e).map((x) => [...x, r.next() < copper ? 1 : 0]));
      return [
        '2 0\n', '2 2\n1 2 0\n2 1 1\n', '3 3\n1 2 1\n2 3 1\n3 1 1\n', '4 4\n1 2 0\n2 1 1\n3 4 0\n4 3 1\n', make(n, tree(r, n), 0.5), make(n, [...tree(r, n), ...randomEdges(r, n, 10_000)], 0.3), make(5000, [...tree(r, 5000, 1), ...randomEdges(r, 5000, 25_000)], 0.8), make(300, randomEdges(r, 300, 10_000), 0.01),
      ];
    },
    helpers: String.raw`int up[20005];

int find_(int x) {
    while (up[x] != x) x = up[x] = up[up[x]];
    return x;
}`,
    ref: String.raw`int n, m;
cin >> n >> m;
vector<array<int, 3>> e(m);
for (auto &[a, b, c] : e) cin >> a >> b >> c;
int copper[2] = {}, used = 0;
for (int first : {0, 1}) {
    iota(up, up + n + 1, 0);
    used = 0;
    for (int kind : {first, 1 - first}) for (auto [a, b, c] : e) {
        if (c != kind || find_(a) == find_(b)) continue;
        up[find_(a)] = find_(b);
        used++, copper[first] += c;
    }
}
cout << (used < n - 1 ? 0 : copper[1] - copper[0] + 1) << '\n';`,
  },
  {
    slug: 'one-big-gift-circle',
    title: 'One big gift circle',
    level: 'easy',
    tags: ['graphs', 'math'],
    text: String.raw`For the winter party every one of $n$ friends has drawn the name of a person to give a present to. Everyone's name was drawn exactly once, but some may have drawn their own.

They would prefer one big circle: starting with anybody and always moving on to the person who receives the present, one should meet **all** friends before returning to the start. To repair the draw, two friends can swap the names they have drawn, and this can be repeated. What is the smallest number of swaps?`,
    input: String.raw`The first line contains $n$. The second line contains $p_1, \dots, p_n$, where $p_i$ is the person drawn by friend $i$.`,
    output: 'The smallest number of swaps.',
    limits: String.raw`- $1 \le n \le 5 \cdot 10^4$
- $p_1, \dots, p_n$ is a permutation of $1, \dots, n$`,
    editorial: String.raw`Following the presents from any friend leads back to that friend, because every name was drawn exactly once. So the draw consists of separate circles, and a friend who drew their own name is a circle of one.

What does a swap do? If the two friends are in different circles, the two circles become one. If they are in the same circle, it breaks into two. So a swap lowers the number of circles by at most one, and with $c$ circles at least $c - 1$ swaps are needed. Always choosing friends from two different circles reaches exactly that.

It remains to count circles: walk from each friend who has not been met yet and mark everybody on the way. Every friend is marked once, so this is $O(n)$.

Counting the friends who drew themselves is not enough, since circles of two or three have to be opened too. It is also not the well-known question of how many swaps restore the original order. That one needs $n - c$ swaps, while here a circle of $n$ is the goal and not the worst case.`,
    solve: (s) => {
      const [n, ...p] = nums(s) as [number, ...number[]];
      const met = Array<boolean>(n).fill(false);
      let circles = 0;
      for (let i = 0; i < n; i++) {
        if (met[i]) continue;
        circles++;
        for (let x = i; !met[x]; x = p[x]! - 1) met[x] = true;
      }
      return String(circles - 1);
    },
    brute: (s) => {
      const [n, ...p] = nums(s) as [number, ...number[]];
      const good = (q: number[]) => {
        let [x, steps] = [0, 0];
        do {
          x = q[x]! - 1;
          steps++;
        } while (x);
        return steps === n;
      };
      let now = new Map([[p.join(), p]]);
      for (let swaps = 0; ; swaps++) {
        if ([...now.values()].some(good)) return String(swaps);
        const next = new Map<string, number[]>();
        for (const q of now.values()) {
          for (let i = 0; i < n; i++) {
            for (let j = 0; j < i; j++) {
              const t = [...q];
              [t[i], t[j]] = [t[j]!, t[i]!];
              next.set(t.join(), t);
            }
          }
        }
        now = next;
      }
    },
    samples: [
      ['6\n2 1 3 5 6 4\n', 'There are three circles: 1 and 2, friend 3 alone, and 4, 5, 6.'],
      ['4\n3 1 4 2\n', 'The presents go from 1 to 3 to 4 to 2 and back to 1.'],
    ],
    small: (r) => {
      const n = r.int(1, 6);
      return line(n) + line(...labels(r, n));
    },
    tests: (r) => {
      const n = 50_000;
      const blocks = (size: number) => {
        const id = labels(r, n);
        const p = Array<number>(n);
        id.forEach((x, i) => (p[x - 1] = i % size === size - 1 || i === n - 1 ? id[i - (i % size)]! : id[i + 1]!));
        return line(n) + line(...p);
      };
      return ['1\n1\n', '2\n1 2\n', '5\n1 2 3 4 5\n', '5\n5 4 3 2 1\n', '7\n2 3 1 5 4 7 6\n', blocks(n), blocks(2), blocks(777)];
    },
    ref: String.raw`int n;
cin >> n;
vector<int> up(n + 1);
iota(up.begin(), up.end(), 0);
function<int(int)> find_ = [&](int x) {
    while (up[x] != x) x = up[x] = up[up[x]];
    return x;
};
int circles = n;
for (int i = 1; i <= n; i++) {
    int p;
    cin >> p;
    int a = find_(i), b = find_(p);
    if (a != b) up[a] = b, circles--;
}
cout << circles - 1 << '\n';`,
  },
  {
    slug: 'rent-or-buy-the-costumes',
    title: 'Rent or buy the costumes',
    level: 'hard',
    tags: ['flows', 'graphs'],
    text: String.raw`A small theatre can stage any selection of $n$ plays this season. Play $i$ earns $e_i$ coins from tickets and needs certain costumes. For each costume a staged play needs, the theatre has two options: **rent** it for this play only, at a price that depends on the play and the costume, or **buy** it once, after which every play can use it.

What is the largest profit the theatre can make?`,
    input: String.raw`The first line contains the number of plays $n$ and the number of costumes $m$. The second line contains $e_1, \dots, e_n$. The third line contains the prices for buying the costumes, $b_1, \dots, b_m$. The fourth line contains the number of needs $k$. Each of the next $k$ lines contains $i$, $j$ and $r$: play $i$ needs costume $j$, and renting it for this play costs $r$. No pair $(i, j)$ appears twice.`,
    output: 'The largest profit. Staging nothing is allowed, so it is never negative.',
    limits: String.raw`- $1 \le n, m \le 200$
- $0 \le k \le 3000$
- $1 \le e_i, b_j, r \le 10^6$`,
    editorial: String.raw`Start from the dream that every play is staged and everything is free, which gives $\sum e_i$, and look for the smallest loss. Each play is either dropped (loss $e_i$) or staged. Each costume is either bought (loss $b_j$) or not. And if play $i$ is staged while costume $j$ is not bought, the loss is $r_{ij}$.

These are yes or no decisions with a price that appears only for one combination of two of them: a minimum cut. Build a network with an edge from the source to play $i$ of capacity $e_i$, from play $i$ to costume $j$ of capacity $r_{ij}$ and from costume $j$ to the sink of capacity $b_j$. Plays on the source side are staged, costumes on the source side are bought. An edge from play to costume is cut exactly when the play is staged and the costume is missing, so it has to be rented.

The answer is $\sum e_i$ minus the maximum flow. With Dinic's algorithm on 402 nodes and 3400 edges this is quick.

Greedy choices fail here: a costume may be worth buying only for several plays together, and each of those plays only pays if the costume is bought.`,
    solve: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const size = n + m + 2;
      const cap = new Float64Array(size * size);
      let total = 0;
      for (let i = 0; i < n; i++) total += cap[i + 1] = v[i]!;
      for (let j = 0; j < m; j++) cap[(n + 1 + j) * size + size - 1] = v[n + j]!;
      const k = v[n + m]!;
      for (let i = 0; i < k; i++) {
        const [a, b, c] = v.slice(n + m + 1 + 3 * i, n + m + 4 + 3 * i) as [number, number, number];
        cap[a * size + n + b] = c;
      }
      // Capacity scaling on a matrix.
      for (let least = 2 ** 20; least >= 1; least /= 2) {
        for (;;) {
          const from = new Int32Array(size).fill(-1);
          from[0] = 0;
          const q = [0];
          for (const x of q) {
            for (let y = 0; y < size; y++) {
              if (from[y]! >= 0 || cap[x * size + y]! < least) continue;
              from[y] = x;
              q.push(y);
            }
          }
          if (from[size - 1]! < 0) break;
          let push = Infinity;
          for (let y = size - 1; y; y = from[y]!) push = Math.min(push, cap[from[y]! * size + y]!);
          for (let y = size - 1; y; y = from[y]!) {
            cap[from[y]! * size + y]! -= push;
            cap[y * size + from[y]!]! += push;
          }
          total -= push;
        }
      }
      return String(total);
    },
    brute: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      let best = 0;
      for (let bought = 0; bought < 1 << m; bought++) {
        const play = v.slice(0, n);
        let profit = 0;
        for (let j = 0; j < m; j++) if ((bought >> j) & 1) profit -= v[n + j]!;
        for (let i = 0; i < v[n + m]!; i++) {
          const [a, b, c] = v.slice(n + m + 1 + 3 * i, n + m + 4 + 3 * i) as [number, number, number];
          if (!((bought >> (b - 1)) & 1)) play[a - 1]! -= c;
        }
        for (const x of play) profit += Math.max(0, x);
        best = Math.max(best, profit);
      }
      return String(best);
    },
    samples: [
      ['3 2\n10 8 4\n9 5\n5\n1 1 6\n2 1 5\n1 2 2\n2 2 9\n3 2 5\n', 'Stage plays 1 and 2 and buy both costumes: $18 - 14 = 4$. Staging play 3 as well uses costume 2 for free, which gives 8.'],
      ['2 1\n3 4\n20\n2\n1 1 5\n2 1 1\n', 'Stage only play 2 and rent its costume.'],
    ],
    small: (r) => {
      const [n, m] = [r.int(1, 4), r.int(1, 4)];
      const needs = Array.from({ length: n * m }, (_, i) => [Math.floor(i / m) + 1, (i % m) + 1, r.int(1, 12)]).filter(() => r.int(0, 2));
      return line(n, m) + line(...r.ints(n, 1, 20)) + line(...r.ints(m, 1, 20)) + line(needs.length) + lines(needs);
    },
    tests: (r) => {
      const make = (n: number, m: number, k: number, e: number, b: number, rent: number) => {
        const all = shuffle(r, Array.from({ length: n * m }, (_, i) => i)).slice(0, k);
        return line(n, m) + line(...r.ints(n, Math.ceil(e / 2), e)) + line(...r.ints(m, Math.ceil(b / 2), b)) + line(k) + lines(all.map((i) => [Math.floor(i / m) + 1, (i % m) + 1, r.int(Math.ceil(rent / 3), rent)]));
      };
      return [
        '1 1\n5\n5\n0\n', '1 1\n5\n4\n1\n1 1 9\n', '1 1\n5\n6\n1\n1 1 5\n', make(6, 5, 18, 30, 40, 12), make(200, 200, 3000, 1e6, 1e6, 1e6), make(200, 200, 3000, 1e6, 1e6, 60_000), make(200, 200, 3000, 1e6, 700_000, 200_000), make(200, 30, 3000, 200_000, 1e6, 40_000), make(200, 200, 600, 1e6, 1e6, 1e6),
      ];
    },
    helpers: String.raw`struct Edge { int to; ll cap; };
vector<Edge> es;
vector<int> g[405];
int level[405], it[405];

void add(int a, int b, ll c) {
    g[a].push_back(es.size()), es.push_back({b, c});
    g[b].push_back(es.size()), es.push_back({a, 0});
}

ll push(int v, int t, ll most) {
    if (v == t) return most;
    ll sent = 0;
    for (int &i = it[v]; i < (int)g[v].size(); i++) {
        int e = g[v][i], u = es[e].to;
        if (level[u] != level[v] + 1 || !es[e].cap) continue;
        ll x = push(u, t, min(most - sent, es[e].cap));
        es[e].cap -= x, es[e ^ 1].cap += x, sent += x;
        if (sent == most) return sent;
    }
    return sent;
}`,
    ref: String.raw`int n, m, k;
cin >> n >> m;
int s = 0, t = n + m + 1;
ll total = 0;
for (int i = 1; i <= n; i++) {
    int e;
    cin >> e;
    total += e;
    add(s, i, e);
}
for (int j = 1; j <= m; j++) {
    int b;
    cin >> b;
    add(n + j, t, b);
}
cin >> k;
while (k--) {
    int i, j, r;
    cin >> i >> j >> r;
    add(i, n + j, r);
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
    total -= push(s, t, LLONG_MAX);
}
cout << total << '\n';`,
  },
  {
    slug: 'the-cave-survey',
    title: 'The cave survey',
    level: 'medium',
    tags: ['trees', 'dfs', 'graphs'],
    text: String.raw`A cave consists of $n$ chambers joined by $n - 1$ passages, and there is exactly one way through the cave between any two chambers. A survey team has to visit every chamber on foot.

A helicopter lowers the team by rope into any chamber they like, and at the end it pulls them out of any chamber, possibly a different one. What is the shortest total distance they have to walk?`,
    input: String.raw`The first line contains $n$. Each of the next $n - 1$ lines contains $a$, $b$ and $w$: a passage of length $w$ between the chambers $a$ and $b$.`,
    output: 'The shortest total walking distance.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$
- $1 \le w \le 10^6$`,
    editorial: String.raw`Suppose first that the team had to finish where it started. Then every passage is walked at least twice, once in and once out, and a depth first walk achieves exactly twice the total length $W$.

Now let them stop at chamber $t$ after starting at $s$. If they walked back from $t$ to $s$ at the end, they would have a round trip of length at least $2W$. So the walk itself is at least $2W - d(s, t)$, and a depth first walk that saves the branch towards $t$ for last achieves this. The team wants $d(s, t)$ as large as possible, which is the diameter of the tree. The answer is $2W - \text{diameter}$.

For the diameter, search from any chamber to the farthest chamber $x$, then from $x$ to its farthest chamber: that distance is the diameter. Or combine the two deepest branches at each chamber. Both are $O(n)$.

Starting at a fixed chamber such as 1 is the usual error: it subtracts only the distance from chamber 1 to the farthest one. The sum reaches $4 \cdot 10^{10}$ and needs 64 bits.`,
    solve: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const g = Array.from({ length: n + 1 }, (): Edge[] => []);
      let total = 0;
      for (let i = 0; i < n - 1; i++) {
        const [a, b, w] = v.slice(3 * i, 3 * i + 3) as [number, number, number];
        g[a]!.push([b, w]);
        g[b]!.push([a, w]);
        total += 2 * w;
      }
      const farthest = (from: number): Edge => {
        const d = Array<number>(n + 1).fill(-1);
        d[from] = 0;
        let best = from;
        const q = [from];
        for (const x of q) {
          if (d[x]! > d[best]!) best = x;
          for (const [y, w] of g[x]!) {
            if (d[y]! >= 0) continue;
            d[y] = d[x]! + w;
            q.push(y);
          }
        }
        return [best, d[best]!];
      };
      return String(total - farthest(farthest(1)[0])[1]);
    },
    brute: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      // Shortest walks over (visited chambers, current chamber).
      const best = new Map<number, number>();
      const at = (mask: number, x: number) => mask * 8 + x;
      let now: number[] = [];
      for (let x = 0; x < n; x++) {
        best.set(at(1 << x, x), 0);
        now.push(at(1 << x, x));
      }
      while (now.length) {
        const next: number[] = [];
        for (const state of now) {
          for (let i = 0; i < n - 1; i++) {
            const [a, b, w] = v.slice(3 * i, 3 * i + 3) as [number, number, number];
            for (const [x, y] of [[a - 1, b - 1], [b - 1, a - 1]] as Edge[]) {
              if (state % 8 !== x) continue;
              const to = at((state >> 3) | (1 << y), y);
              if (best.get(state)! + w >= (best.get(to) ?? Infinity)) continue;
              best.set(to, best.get(state)! + w);
              next.push(to);
            }
          }
        }
        now = next;
      }
      return String(Math.min(...Array.from({ length: n }, (_, x) => best.get(at((1 << n) - 1, x)) ?? Infinity)));
    },
    samples: [
      ['5\n1 2 4\n1 3 1\n1 4 6\n4 5 2\n', 'Start in chamber 2 and visit 1, 3, 1, 4, 5: $4 + 1 + 1 + 6 + 2 = 14$.'],
      ['1\n', 'The helicopter does all the work.'],
    ],
    small: (r) => {
      const n = r.int(1, 7);
      return line(n) + lines(tree(r, n, r.pick([1, 2, 7])).map((e) => [...e, r.int(1, 9)]));
    },
    tests: (r) => {
      const make = (n: number, e: Edge[], w: number) => line(n) + lines(e.map((x) => [...x, r.int(1, w)]));
      const n = 20_000;
      const star = Array.from({ length: 9999 }, (_, i): Edge => [i + 2, 1]);
      return ['2\n2 1 1000000\n', '3\n1 2 5\n3 1 5\n', '4\n1 2 3\n2 3 9\n2 4 8\n', make(20, tree(r, 20, 3), 50), make(n, tree(r, n, 1), 1e6), make(n, tree(r, n, 3), 1e6), make(15_000, tree(r, 15_000), 1e6), make(10_000, star, 1000)];
    },
    helpers: String.raw`vector<pair<int, int>> g[20005];
ll longest = 0;

ll depth(int v, int p) {
    ll a = 0, b = 0;
    for (auto [u, w] : g[v]) {
        if (u == p) continue;
        ll d = depth(u, v) + w;
        if (d > a) swap(a, d);
        b = max(b, d);
    }
    longest = max(longest, a + b);
    return a;
}`,
    ref: String.raw`int n;
ll total = 0;
cin >> n;
for (int i = 1; i < n; i++) {
    int a, b, w;
    cin >> a >> b >> w;
    g[a].push_back({b, w}), g[b].push_back({a, w});
    total += 2 * w;
}
depth(1, 0);
cout << total - longest << '\n';`,
  },
  {
    slug: 'only-the-sea-coast',
    title: 'Only the sea coast',
    level: 'easy',
    tags: ['grid', 'dfs', 'bfs'],
    text: String.raw`A mapmaker draws an archipelago on squared paper and wants to trace the sea coast in blue ink. Everything beyond the edge of the map is sea. Water squares belong to the sea if one can sail to them from outside the map, always moving between squares that share a side. All other water is a lake, and lake shores are drawn in green.

How long is the blue line, in square sides? It runs along every side that separates a land square from the sea, including land at the edge of the map.`,
    input: String.raw`The first line contains $h$ and $w$. Each of the next $h$ lines contains $w$ characters: # for land and a dot for water.`,
    output: 'The length of the blue line.',
    limits: String.raw`- $1 \le h, w \le 200$`,
    editorial: String.raw`Counting all sides between land and water is easy, but it would include the lakes. The question is which water is sea, and that is a flood fill.

The neat trick is to add a frame of water squares around the map. Now all sea squares, inside and outside, form one connected region that contains the corner of the frame. Start a flood there and step only onto water. Each time the flood looks from a sea square at a land square, it has found one side of the blue line, so add one. Every sea square is processed once and each of its four sides is looked at once, so nothing is counted twice, and land at the edge of the map needs no special case because of the frame.

This costs $O(hw)$. Watch out for water that touches the sea only at a corner: ships cannot pass there, so it is a lake. Starting the flood only from the water squares on the edge of the map also works, but then the sides at the edge have to be added by hand, and maps whose edge is all land are easy to get wrong.`,
    solve: (s) => {
      const g = readGrid(s);
      const w = g[0]!.length + 2;
      const a = [...'.'.repeat(w), ...g.flatMap((x) => [...`.${x}.`]), ...'.'.repeat(w)];
      const stack = [0];
      a[0] = 's';
      let blue = 0;
      while (stack.length) {
        const v = stack.pop()!;
        for (const u of [v - w, v + w, v % w ? v - 1 : -1, v % w < w - 1 ? v + 1 : -1]) {
          if (a[u] === '#') blue++;
          if (a[u] !== '.') continue;
          a[u] = 's';
          stack.push(u);
        }
      }
      return String(blue);
    },
    samples: [
      ['4 5\n.###.\n.#.#.\n.###.\n.....\n', 'The island is a ring around a lake. Its outer side has length 12.'],
      ['3 3\n##.\n#.#\n###\n', 'The square in the middle touches the sea only at a corner, so it is a lake.'],
    ],
    small: (r) => show(grid(r, r.int(1, 6), r.int(1, 6), r.pick(['#.', '##.', '#..']))),
    tests: (r) => {
      const rings = Array.from({ length: 200 }, (_, i) => Array.from({ length: 200 }, (_, j) => (Math.min(i, j, 199 - i, 199 - j) % 2 ? '.' : '#')).join(''));
      const open = rings.map((x, i) => (i === 100 ? `${'.'.repeat(100)}${x.slice(100)}` : x));
      const comb = Array.from({ length: 200 }, (_, i) => (i === 199 ? '#'.repeat(200) : '#.'.repeat(100)));
      return ['1 1\n.\n', '1 1\n#\n', '2 2\n#.\n.#\n', '3 4\n####\n#..#\n####\n', show(grid(r, 200, 200, '#')), show(rings), show(open), show(comb), show(grid(r, 200, 200, '#.')), show(grid(r, 200, 200, '###..'))];
    },
    helpers: String.raw`int h, w, touches;
bool sea;
vector<string> g;

void fill_(int i, int j) {
    if (i < 0 || j < 0 || i >= h || j >= w) {
        sea = true;
        return;
    }
    if (g[i][j] == '#') touches++;
    if (g[i][j] != '.') return;
    g[i][j] = ' ';
    fill_(i - 1, j), fill_(i + 1, j), fill_(i, j - 1), fill_(i, j + 1);
}`,
    ref: String.raw`cin >> h >> w;
g.resize(h);
for (auto &x : g) cin >> x;
int total = 0;
for (int i = 0; i < h; i++) for (int j = 0; j < w; j++) if (g[i][j] == '#')
    for (auto [a, b] : {pair{i - 1, j}, {i + 1, j}, {i, j - 1}, {i, j + 1}})
        total += a < 0 || b < 0 || a >= h || b >= w || g[a][b] == '.';
for (int i = 0; i < h; i++) for (int j = 0; j < w; j++) if (g[i][j] == '.') {
    touches = 0, sea = false;
    fill_(i, j);
    if (!sea) total -= touches;
}
cout << total << '\n';`,
  },
  {
    slug: 'the-beekeepers-notes',
    title: "The beekeeper's notes",
    level: 'medium',
    tags: ['union find', 'graphs'],
    text: String.raw`Each of a beekeeper's $n$ hives holds bees of one of two breeds, but nobody remembers which hive holds which. All that is left is a notebook with $m$ notes. Each note says of two hives that they hold the same breed, or that they hold different breeds.

Some notes are wrong. You read them in order and cross out a note as soon as it contradicts the notes before it that are not crossed out. How many notes get crossed out?`,
    input: String.raw`The first line contains $n$ and $m$. Each of the next $m$ lines contains two different hives $a$ and $b$ and a letter: S for the same breed, D for different breeds.`,
    output: 'The number of notes crossed out.',
    limits: String.raw`- $2 \le n \le 2 \cdot 10^4$
- $1 \le m \le 2.5 \cdot 10^4$`,
    editorial: String.raw`The notes that were kept divide the hives into groups. Inside a group, the breed of one hive determines all the others, and between groups nothing is known. A new note about hives of different groups can therefore never be a contradiction: it joins the groups. A note about two hives of one group is either already implied or wrong.

So use union find and store with each hive its relation to its parent: 0 for the same breed, 1 for different. The relation to the root is the sum modulo 2 along the path, and path compression can update it on the way. Two hives of one group agree when their sums are equal. When joining two roots, set the relation of the new child so that the note becomes true.

Another way needs no sums: keep $2n$ nodes, "hive $i$ is of breed A" and "hive $i$ is of breed B". S joins A with A and B with B, D joins them crosswise, and a note is wrong if its opposite is already joined.

Searching the graph of kept notes for every new one takes $O(nm)$, too slow for long chains. Ignoring order and colouring everything at the end cannot say which notes to blame.`,
    solve: (s) => {
      const [head, ...rows] = s.trim().split('\n') as [string, ...string[]];
      const n = nums(head)[0]!;
      const up = Int32Array.from({ length: 2 * n + 2 }, (_, i) => i);
      const find = (x: number) => {
        while (up[x] !== x) x = up[x] = up[up[x]!]!;
        return x;
      };
      let crossed = 0;
      for (const row of rows) {
        const [a, b, kind] = row.split(' ') as [string, string, string];
        const other = 2 * +b + (kind === 'S' ? 0 : 1);
        if (find(2 * +a) === find(other ^ 1)) crossed++;
        else {
          up[find(2 * +a)] = find(other);
          up[find(2 * +a + 1)] = find(other ^ 1);
        }
      }
      return String(crossed);
    },
    brute: (s) => {
      const [head, ...rows] = s.trim().split('\n') as [string, ...string[]];
      let possible = Array.from({ length: 1 << nums(head)[0]! }, (_, i) => i);
      let crossed = 0;
      for (const row of rows) {
        const [a, b, kind] = row.split(' ') as [string, string, string];
        const left = possible.filter((x) => (((x >> (+a - 1)) ^ (x >> (+b - 1))) & 1) === (kind === 'S' ? 0 : 1));
        if (left.length) possible = left;
        else crossed++;
      }
      return String(crossed);
    },
    samples: [
      ['4 5\n1 2 D\n2 3 D\n1 3 D\n3 4 S\n1 4 S\n', 'Hives 1 and 3 both differ from hive 2, so the third note is wrong. The others fit together.'],
      ['2 3\n1 2 S\n2 1 D\n1 2 D\n', 'The first note stays, so both others go.'],
    ],
    small: (r) => {
      const [n, m] = [r.int(2, 7), r.int(1, 12)];
      return line(n, m) + lines(randomEdges(r, n, m).map((e) => [...e, r.pick(['S', 'D'])]));
    },
    tests: (r) => {
      /** Notes that follow a hidden truth, except for a share of wrong ones. */
      const make = (n: number, e: Edge[], wrong: number) => {
        const breed = r.ints(n + 1, 0, 1);
        return line(n, e.length) + lines(e.map(([a, b]) => [a, b, (breed[a] === breed[b]) !== r.next() < wrong ? 'S' : 'D']));
      };
      const n = 20_000;
      const chain = Array.from({ length: n - 1 }, (_, i): Edge => [i + 1, i + 2]);
      const far = Array.from({ length: 5000 }, (): Edge => [r.int(1, 500), r.int(19_500, n)]);
      return ['2 1\n1 2 D\n', '3 3\n1 2 D\n2 3 D\n3 1 D\n', '4 4\n1 2 S\n3 4 D\n1 3 D\n2 4 D\n', make(n, [...chain, ...far], 0), make(n, [...chain, ...far], 0.3), make(n, randomEdges(r, n, 15_000), 0.1), make(200, randomEdges(r, 200, 20_000), 0.5)];
    },
    ref: String.raw`int n, m;
cin >> n >> m;
// Groups are kept as lists; the smaller one is recoloured when two are joined.
vector<int> id(n + 1), breed(n + 1);
vector<vector<int>> group(n + 1);
for (int i = 1; i <= n; i++) id[i] = i, group[i] = {i};
int crossed = 0;
while (m--) {
    int a, b;
    char c;
    cin >> a >> b >> c;
    int want = c == 'D';
    if (id[a] == id[b]) {
        crossed += (breed[a] ^ breed[b]) != want;
        continue;
    }
    if (group[id[a]].size() < group[id[b]].size()) swap(a, b);
    int flip = breed[a] ^ breed[b] ^ want, to = id[a], from = id[b];
    for (int x : group[from]) breed[x] ^= flip, id[x] = to, group[to].push_back(x);
    group[from].clear();
}
cout << crossed << '\n';`,
  },
  {
    slug: 'swapping-two-lions',
    title: 'Swapping two lions',
    level: 'medium',
    tags: ['bfs', 'graphs', 'shortest path'],
    text: String.raw`The lions Leo and Mira live in a building with $n$ cages; some pairs of cages are joined by a tunnel. Leo is in cage $a$ and Mira in cage $b$, and for the new season they have to change places.

The keeper can open a tunnel and let one lion walk through it to the next cage, one lion at a time. The lions must never be in the same cage, nor in two cages that are joined by a tunnel, not even for a moment between two moves. What is the smallest number of moves?`,
    input: String.raw`The first line contains $n$, the number of tunnels $m$, and the cages $a$ and $b$. Each of the next $m$ lines contains the two different cages joined by a tunnel.`,
    output: String.raw`The smallest number of moves after which Leo is in cage $b$ and Mira in cage $a$, or $-1$ if this is impossible.`,
    limits: String.raw`- $2 \le n \le 150$
- $0 \le m \le 600$
- $a \ne b$, and no tunnel joins $a$ and $b$`,
    editorial: String.raw`It is tempting to route each lion along its own shortest path, but the paths depend on each other: sometimes one lion has to step aside into a dead end and wait. The position of one lion says too little, and the position of **both** says everything. So search over pairs $(x, y)$, with Leo in $x$ and Mira in $y$.

There are at most $150^2 = 22500$ pairs. A pair is forbidden if $x = y$ or a tunnel joins $x$ and $y$; a table of adjacent cages answers this at once. From $(x, y)$ one move leads to $(x', y)$ with $x'$ next to $x$, or to $(x, y')$ with $y'$ next to $y$. All moves cost one, so a breadth first search from $(a, b)$ finds the smallest number of moves to $(b, a)$. Each pair has $deg(x) + deg(y)$ moves, and summing this over all pairs gives $4nm$ steps, at most 360000.

If the search ends without meeting $(b, a)$, print $-1$. This happens for instance in a plain corridor, where the lions can never pass each other, however long it is.`,
    solve: (s) => {
      const [n, m, a, b, ...v] = nums(s) as [number, number, number, number, ...number[]];
      const g = adjacency(n, pairs(v, m)).map((x) => new Set(x));
      const moves = new Map([[a * 1000 + b, 0]]);
      for (const [key, d] of moves) {
        const [x, y] = [Math.floor(key / 1000), key % 1000];
        if (x === b && y === a) return String(d);
        for (const u of g[x]!) if (u !== y && !g[u]!.has(y) && !moves.has(u * 1000 + y)) moves.set(u * 1000 + y, d + 1);
        for (const u of g[y]!) if (u !== x && !g[u]!.has(x) && !moves.has(x * 1000 + u)) moves.set(x * 1000 + u, d + 1);
      }
      return '-1';
    },
    brute: (s) => {
      const [n, m, a, b, ...v] = nums(s) as [number, number, number, number, ...number[]];
      const e = pairs(v, m).flatMap(([x, y]): Edge[] => [[x, y], [y, x]]);
      const d = Array.from({ length: n + 1 }, () => Array<number>(n + 1).fill(Infinity));
      d[a]![b] = 0;
      const bad = (x: number, y: number) => x === y || e.some((t) => t[0] === x && t[1] === y);
      for (let changed = true; changed; ) {
        changed = false;
        for (const [x, u] of e) {
          for (let y = 1; y <= n; y++) {
            if (bad(u, y)) continue;
            if (d[x]![y]! + 1 < d[u]![y]!) [d[u]![y], changed] = [d[x]![y]! + 1, true];
            if (d[y]![x]! + 1 < d[y]![u]!) [d[y]![u], changed] = [d[y]![x]! + 1, true];
          }
        }
      }
      return String(d[b]![a] === Infinity ? -1 : d[b]![a]);
    },
    samples: [
      ['6 6 1 4\n1 2\n2 3\n3 4\n4 5\n5 6\n6 1\n', 'The cages form a ring. The lions go round in the same direction, three moves each.'],
      ['5 4 1 5\n1 2\n2 3\n3 4\n4 5\n', 'They cannot pass each other in a corridor.'],
      ['10 9 1 7\n1 2\n2 3\n3 4\n4 5\n5 6\n6 7\n4 8\n8 9\n9 10\n', 'One of the lions has to wait at the end of the side arm.'],
    ],
    small: (r) => {
      for (;;) {
        const n = r.int(3, 8);
        const e = [...tree(r, n, r.pick([1, 2])), ...randomEdges(r, n, r.int(0, 2))];
        const [a, b] = [r.int(1, n), r.int(1, n)];
        if (a !== b && !e.some((x) => x.includes(a) && x.includes(b))) return line(n, e.length, a, b) + lines(e);
      }
    },
    tests: (r) => {
      const make = (n: number, e: Edge[], a: number, b: number) => {
        const id = labels(r, n);
        const keep = e.filter((x) => !(x.includes(a) && x.includes(b)));
        return line(n, keep.length, id[a - 1]!, id[b - 1]!) + lines(shuffle(r, keep).map(([x, y]) => [id[x - 1]!, id[y - 1]!]));
      };
      const chain = (n: number): Edge[] => Array.from({ length: n - 1 }, (_, i) => [i + 1, i + 2]);
      const lattice = Array.from({ length: 144 }, (_, i): Edge[] => [...(i % 12 < 11 ? [[i + 1, i + 2] as Edge] : []), ...(i < 132 ? [[i + 1, i + 13] as Edge] : [])]).flat();
      return [
        '2 0 1 2\n', '4 4 1 3\n1 2\n2 3\n3 4\n4 1\n', '5 5 1 3\n1 2\n2 3\n3 4\n4 5\n5 1\n', make(150, [...chain(150), [150, 1]], 1, 76), make(150, [...chain(147), [73, 148], [148, 149], [149, 150]], 1, 147), make(150, [...chain(147), [73, 148], [148, 149]], 1, 147),
        make(144, lattice, 1, 144), make(150, tree(r, 150, 4), 1, 150), make(150, randomEdges(r, 150, 600), 1, 2), make(150, randomEdges(r, 150, 220), 3, 4),
      ];
    },
    ref: String.raw`int n, m, a, b;
cin >> n >> m >> a >> b;
vector<vector<int>> g(n + 1), adj(n + 1, vector<int>(n + 1)), d(n + 1, vector<int>(n + 1, -1));
while (m--) {
    int x, y;
    cin >> x >> y;
    g[x].push_back(y), g[y].push_back(x);
    adj[x][y] = adj[y][x] = 1;
}
for (int i = 1; i <= n; i++) adj[i][i] = 1;
// Moves can be reversed, so searching back from the goal gives the same number.
queue<pair<int, int>> q;
q.push({b, a}), d[b][a] = 0;
while (!q.empty()) {
    auto [x, y] = q.front();
    q.pop();
    auto go = [&](int p, int r) {
        if (!adj[p][r] && d[p][r] < 0) d[p][r] = d[x][y] + 1, q.push({p, r});
    };
    for (int u : g[x]) go(u, y);
    for (int u : g[y]) go(x, u);
}
cout << d[a][b] << '\n';`,
  },
  {
    slug: 'the-least-annoying-meeting',
    title: 'The least annoying meeting',
    level: 'hard',
    tags: ['trees', 'tree dp', 'math'],
    text: String.raw`The $n$ hamlets of a valley are joined by $n - 1$ paths of length 1, so that every hamlet can be reached from every other one. Hamlet $i$ has $r_i$ residents.

The whole valley meets in one hamlet. A resident who has to walk a distance of $d$ is annoyed by $d^2$: a long walk is much worse than two short ones. In which hamlet is the total annoyance smallest, and how large is it there?`,
    input: String.raw`The first line contains $n$. The second line contains $r_1, \dots, r_n$. Each of the next $n - 1$ lines contains two hamlets joined by a path.`,
    output: 'The best hamlet and the total annoyance there. If several hamlets are equally good, print the one with the smallest number.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$
- $1 \le r_i \le 100$`,
    editorial: String.raw`Computing every total separately is $O(n^2)$. Instead, move the meeting along a path and update the total.

Let the meeting move from $v$ to its neighbour $u$. Residents on the side of $u$ get one step closer, all others one step farther. Since $(d-1)^2 = d^2 - 2d + 1$ and $(d+1)^2 = d^2 + 2d + 1$, the change depends only on the number of residents on each side and on the sums of their distances to $v$, not on the individual distances.

So root the tree and compute for every subtree the number of residents $c$ and the sum $s$ of distances to its top, from the leaves upwards. At the root this gives the sum $S$ and, with one direct computation, the total $Q$ of squares. Going down from $v$ to a child $u$, the near side has distance sum $A = s_u + c_u$ measured from $v$ and the far side $B = S_v - A$. Then $Q_u = Q_v - 2A + 2B + R$, where $R$ is the number of all residents, and $S_u = S_v - 2c_u + R$. Everything is $O(n)$.

The hamlet with the smallest sum of plain distances, the centroid, is in general a different one. Totals need 64 bits.`,
    solve: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const r = [0, ...v.slice(0, n)];
      const { parent, order } = rooted(adjacency(n, pairs(v.slice(n), n - 1)));
      const c = [...r];
      const sum = Array<number>(n + 1).fill(0);
      const depth = Array<number>(n + 1).fill(0);
      const q = Array<number>(n + 1).fill(0);
      for (const x of order.slice(1)) depth[x] = depth[parent[x]!]! + 1;
      for (const x of order) q[1]! += r[x]! * depth[x]! ** 2;
      for (const x of order.slice(1).reverse()) {
        const p = parent[x]!;
        c[p]! += c[x]!;
        sum[p]! += sum[x]! + c[x]!;
      }
      const all = c[1]!;
      const far = [...sum];
      for (const x of order.slice(1)) {
        const p = parent[x]!;
        const near = sum[x]! + c[x]!;
        q[x] = q[p]! + 2 * (far[p]! - 2 * near) + all;
        far[x] = far[p]! + all - 2 * c[x]!;
      }
      let best = 1;
      for (let i = 2; i <= n; i++) if (q[i]! < q[best]!) best = i;
      return `${best} ${q[best]}`;
    },
    brute: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const g = adjacency(n, pairs(v.slice(n), n - 1));
      const cost = g.slice(1).map((_, i) => {
        const d = new Map([[i + 1, 0]]);
        let total = 0;
        for (const [x, k] of d) {
          total += v[x - 1]! * k * k;
          for (const y of g[x]!) if (!d.has(y)) d.set(y, k + 1);
        }
        return total;
      });
      const best = Math.min(...cost);
      return `${cost.indexOf(best) + 1} ${best}`;
    },
    samples: [
      ['5\n5 1 1 1 1\n1 2\n2 3\n3 4\n4 5\n', 'More than half of the residents live in hamlet 1, but meeting there costs $1 + 4 + 9 + 16 = 30$. In hamlet 2 it is $5 + 1 + 4 + 9 = 19$.'],
      ['2\n3 3\n1 2\n', 'Both hamlets are equally good.'],
    ],
    small: (r) => {
      const n = r.int(1, 9);
      return line(n) + line(...r.ints(n, 1, r.pick([1, 5, 30]))) + lines(tree(r, n, r.pick([1, 2, 9])));
    },
    tests: (r) => {
      const n = 20_000;
      const make = (k: number, span: number, hi: number) => line(k) + line(...r.ints(k, 1, hi)) + lines(tree(r, k, span));
      const broom = Array.from({ length: n - 1 }, (_, i): Edge => (i < 12_000 ? [i + 1, i + 2] : [12_001, i + 2]));
      return ['1\n7\n', '4\n1 1 1 1\n1 2\n2 3\n3 4\n', '4\n9 1 1 1\n2 1\n2 3\n2 4\n', make(30, 3, 100), make(n, 1, 100), make(n, 3, 100), make(15_000, 15_000, 1), line(n) + line(...r.ints(n, 100, 100)) + lines(broom)];
    },
    helpers: String.raw`int n;
ll r[20005], cnt[20005], s1[20005], s2[20005], best = LLONG_MAX, where_;
vector<int> g[20005];

void down(int v, int p) {
    cnt[v] = r[v];
    for (int u : g[v]) {
        if (u == p) continue;
        down(u, v);
        cnt[v] += cnt[u];
        s1[v] += s1[u] + cnt[u];
        s2[v] += s2[u] + 2 * s1[u] + cnt[u];
    }
}

// a, b, c: residents outside the subtree of v, with the sums of their distances to v and of the squares.
void up(int v, int p, ll a, ll b, ll c) {
    if (s2[v] + c < best || (s2[v] + c == best && v < where_)) best = s2[v] + c, where_ = v;
    for (int u : g[v]) {
        if (u == p) continue;
        ll x = a + cnt[v] - cnt[u];
        ll y = b + s1[v] - s1[u] - cnt[u];
        ll z = c + s2[v] - (s2[u] + 2 * s1[u] + cnt[u]);
        up(u, v, x, y + x, z + 2 * y + x);
    }
}`,
    ref: String.raw`cin >> n;
for (int i = 1; i <= n; i++) cin >> r[i];
for (int i = 1; i < n; i++) {
    int a, b;
    cin >> a >> b;
    g[a].push_back(b), g[b].push_back(a);
}
down(1, 0);
up(1, 0, 0, 0, 0);
cout << where_ << ' ' << best << '\n';`,
  },
];
