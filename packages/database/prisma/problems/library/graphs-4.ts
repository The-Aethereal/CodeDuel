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
/** Breadth first order from vertex 1 and the parent of each vertex of a tree. */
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
/** Strongly connected components of the vertices 0..n-1, numbered so that edges never go to a smaller number. */
const components = (out: number[][]) => {
  const n = out.length;
  const back = Array.from({ length: n }, (): number[] => []);
  out.forEach((list, a) => list.forEach((b) => back[b]!.push(a)));
  const seen = new Uint8Array(n);
  const finished: number[] = [];
  for (let i = 0; i < n; i++) {
    if (seen[i]) continue;
    seen[i] = 1;
    const stack: Edge[] = [[i, 0]];
    while (stack.length) {
      const top = stack[stack.length - 1]!;
      const u = out[top[0]]![top[1]++];
      if (u === undefined) {
        finished.push(top[0]);
        stack.pop();
      } else if (!seen[u]) {
        seen[u] = 1;
        stack.push([u, 0]);
      }
    }
  }
  const id = new Int32Array(n).fill(-1);
  let count = 0;
  for (const x of finished.reverse()) {
    if (id[x]! >= 0) continue;
    id[x] = count;
    const q = [x];
    for (const y of q) {
      for (const z of back[y]!) {
        if (id[z]! >= 0) continue;
        id[z] = count;
        q.push(z);
      }
    }
    count++;
  }
  return { id, count };
};

export const graphs4: LibraryProblem[] = [
  {
    slug: 'autumn-and-spring-courses',
    title: 'Autumn and spring courses',
    level: 'medium',
    tags: ['topological sort', 'graphs'],
    text: String.raw`A student wants to finish all $n$ courses of a programme. Terms are numbered from 1; odd terms are autumn terms and even terms are spring terms. Some courses are taught only in autumn, some only in spring, and the rest in every term. A course takes exactly one term, and any number of courses can be taken at once.

Certain courses require others, which must have been completed in an **earlier** term. In which term can the student finish the last course at the earliest?`,
    input: String.raw`The first line contains $n$ and the number of requirements $m$. The second line contains $n$ letters: the $i$-th is A if course $i$ is taught only in autumn, S if only in spring and B if in both. Each of the next $m$ lines contains $a$ and $b$: course $a$ must be completed before course $b$. The requirements contain no cycle.`,
    output: 'The number of the term in which the last course is finished.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$
- $0 \le m \le 3 \cdot 10^4$`,
    editorial: String.raw`Taking a course as early as possible never hurts: it only makes later courses available sooner. So every course has an earliest term $t(b)$, and we can compute it on its own. If the latest of its requirements is finished in term $x$ (0 if there are none), the course can start in term $x + 1$, or in term $x + 2$ if it is not taught in that season. So $t(b)$ is the smallest number above $x$ with the right parity.

For this, the values of all requirements must be known first, which is what a topological order provides. Repeatedly take a course whose requirements are all done, fix its term and pass it on to the courses that need it. The answer is the largest $t$, and the cost is $O(n + m)$.

The longest chain of requirements plus a correction at the end is not enough. A wait may occur at every step, as in a chain of autumn courses, which advances two terms each time, and a shorter chain with more waits can beat a longer one. A simulation term by term over all courses is correct, but takes $O(n^2)$ for long chains.`,
    solve: (s) => {
      const [head, season, ...rest] = s.trim().split('\n') as [string, string, ...string[]];
      const [n, m] = nums(head) as [number, number];
      const out = Array.from({ length: n + 1 }, (): number[] => []);
      const missing = new Int32Array(n + 1);
      for (const [a, b] of pairs(nums(rest.join(' ')), m)) {
        out[a]!.push(b);
        missing[b]!++;
      }
      const term = Array<number>(n + 1).fill(0);
      const q: number[] = [];
      for (let i = 1; i <= n; i++) if (!missing[i]) q.push(i);
      let last = 0;
      for (const a of q) {
        term[a]!++;
        if ((season[a - 1] === 'A' && term[a]! % 2 === 0) || (season[a - 1] === 'S' && term[a]! % 2 === 1)) term[a]!++;
        last = Math.max(last, term[a]!);
        for (const b of out[a]!) {
          term[b] = Math.max(term[b]!, term[a]!);
          if (--missing[b]! === 0) q.push(b);
        }
      }
      return String(last);
    },
    brute: (s) => {
      const [head, season, ...rest] = s.trim().split('\n') as [string, string, ...string[]];
      const [n, m] = nums(head) as [number, number];
      const e = pairs(nums(rest.join(' ')), m);
      const done = new Set<number>();
      for (let term = 1; ; term++) {
        const now = Array.from({ length: n }, (_, i) => i + 1).filter((x) => !done.has(x) && season[x - 1] !== (term % 2 ? 'S' : 'A') && e.every(([a, b]) => b !== x || done.has(a)));
        now.forEach((x) => done.add(x));
        if (done.size === n) return String(term);
      }
    },
    samples: [
      ['4 3\nAABS\n1 2\n2 3\n2 4\n', 'Course 1 in term 1, course 2 in term 3, and courses 3 and 4 in term 4.'],
      ['5 3\nBBBSS\n1 2\n2 3\n4 5\n', 'The chain of two spring courses takes longer than the chain of three others.'],
    ],
    small: (r) => {
      const n = r.int(1, 7);
      const id = labels(r, n);
      const e = n === 1 ? [] : randomEdges(r, n, r.int(0, 8)).map(([a, b]): Edge => [id[Math.min(a, b) - 1]!, id[Math.max(a, b) - 1]!]);
      return line(n, e.length) + `${r.string(n, r.pick(['AS', 'ABS', 'ASBBB']))}\n` + lines(e);
    },
    tests: (r) => {
      const make = (season: string, e: Edge[]) => {
        const n = season.length;
        const id = labels(r, n);
        const c = Array<string>(n);
        id.forEach((x, i) => (c[x - 1] = season[i]!));
        return line(n, e.length) + `${c.join('')}\n` + lines(shuffle(r, e.map(([a, b]): Edge => [id[a - 1]!, id[b - 1]!])));
      };
      const chain = (n: number) => Array.from({ length: n - 1 }, (_, i): Edge => [i + 1, i + 2]);
      const near = (n: number, m: number, far: number) => Array.from({ length: m }, (): Edge => {
        const a = r.int(1, n - far);
        return [a, a + r.int(1, far)];
      });
      const n = 20_000;
      // A long chain without waiting next to a shorter one that waits every time.
      const two = [...chain(9000), ...chain(6000).map(([a, b]): Edge => [a + 9000, b + 9000])];
      return [
        '1 0\nS\n', '1 0\nB\n', '3 0\nABA\n', '3 2\nSSS\n1 2\n2 3\n', make('A'.repeat(n), chain(n)), make('AS'.repeat(4500) + 'S'.repeat(6000), two), make(r.string(n, 'ABS'), near(n, 30_000, 5)), make(r.string(n, 'ABBS'), near(n, 25_000, 3000)),
      ];
    },
    helpers: String.raw`string season;
vector<int> need[20005];
int term[20005];

int finish(int b) {
    if (term[b]) return term[b];
    int t = 0;
    for (int a : need[b]) t = max(t, finish(a));
    t++;
    char c = season[b - 1];
    if (c != 'B' && (c == 'A') != (t % 2 == 1)) t++;
    return term[b] = t;
}`,
    ref: String.raw`int n, m;
cin >> n >> m >> season;
while (m--) {
    int a, b;
    cin >> a >> b;
    need[b].push_back(a);
}
int last = 0;
for (int i = 1; i <= n; i++) last = max(last, finish(i));
cout << last << '\n';`,
  },
  {
    slug: 'two-paper-boats',
    title: 'Two paper boats',
    level: 'easy',
    tags: ['trees', 'simulation'],
    text: String.raw`In a river system with $n$ junctions, the water from junction $i$ flows to junction $d_i$, or straight into the sea if $d_i = 0$. Every stretch from one junction to the next takes a paper boat exactly one minute.

Two children put their boats into the water at junctions $a$ and $b$ at the same moment. What is the first junction that lies on the way of **both** boats, and how many minutes pass there between the arrivals of the two boats?`,
    input: String.raw`The first line contains $n$, $a$ and $b$. The second line contains $d_1, \dots, d_n$. All water reaches the sea in the end.`,
    output: String.raw`The number of the junction and the minutes between the two arrivals. If the ways of the boats have no junction in common, print only $-1$. The junctions $a$ and $b$ belong to the ways.`,
    limits: String.raw`- $2 \le n \le 3 \cdot 10^4$
- $1 \le a, b \le n$, $a \ne b$`,
    editorial: String.raw`Follow the first boat to the sea and write down at each junction the minute of its arrival. Then follow the second boat and stop at the first junction that already has a time written on it. From there on both ways are identical, so this junction is also the first common one for the first boat. The answer is the difference of the two times. If the second boat reaches the sea without finding a mark, print $-1$. Both walks together visit at most $2n$ junctions, so this is $O(n)$.

Moving both boats together and waiting until they are at the same junction in the same minute is a tempting shortcut, but it solves another problem: with ways of different lengths the boats never are at the same place at the same time.

Comparing the list of junctions of one way with that of the other in two nested loops takes $O(n^2)$, which is too slow when both rivers are long. It is also easy to forget that one boat may start on the way of the other. In that case the answer is this starting junction.`,
    solve: (s) => {
      const [n, a, b, ...d] = nums(s) as [number, number, number, ...number[]];
      const time = new Int32Array(n + 1).fill(-1);
      for (let [x, t] = [a, 0]; x; x = d[x - 1]!) time[x] = t++;
      for (let [x, t] = [b, 0]; x; x = d[x - 1]!, t++) if (time[x]! >= 0) return `${x} ${Math.abs(time[x]! - t)}`;
      return '-1';
    },
    samples: [
      ['7 1 6\n2 4 4 5 0 3 5\n', 'The first boat passes 1, 2, 4, 5 and the second one 6, 3, 4, 5. Both arrive at junction 4 after two minutes.'],
      ['5 4 2\n0 1 2 3 1\n', 'Junction 2 is on the way of the boat from junction 4, which needs two minutes to get there.'],
      ['4 1 2\n3 0 0 1\n'],
    ],
    small: (r) => {
      const n = r.int(2, 10);
      const id = labels(r, n);
      const d = Array<number>(n);
      id.forEach((x, i) => (d[x - 1] = i && r.int(0, 6) ? id[r.int(Math.max(0, i - 3), i - 1)]! : 0));
      return line(n, id[r.int(0, n - 2)]!, id[n - 1]!) + line(...d);
    },
    tests: (r) => {
      const n = 30_000;
      const make = (a: number, b: number, next: (i: number) => number) => {
        const id = labels(r, n);
        const d = Array<number>(n);
        id.forEach((x, i) => (d[x - 1] = id[next(i)] ?? 0));
        return line(n, id[a]!, id[b]!) + line(...d);
      };
      return [
        '2 1 2\n0 0\n', '2 1 2\n2 0\n', '3 3 2\n0 1 1\n', make(n - 1, n - 2, (i) => i - 2), make(n - 1, n - 2, (i) => (i < 10 ? i - 1 : i - 2)), make(n - 1, 14_999, (i) => (i === 15_000 ? 100 : i - 1)), make(n - 1, 0, (i) => i - 1), make(n - 1, n - 5, (i) => Math.floor((i - 1) / 2) - (i ? 0 : 1)),
      ];
    },
    ref: String.raw`int n, a, b;
cin >> n >> a >> b;
vector<int> d(n + 1);
for (int i = 1; i <= n; i++) cin >> d[i];
auto length = [&](int x) {
    int k = 0;
    for (; x; x = d[x]) k++;
    return k;
};
int p = length(a), q = length(b);
for (int i = q; i < p; i++) a = d[a];
for (int i = p; i < q; i++) b = d[b];
while (a != b) a = d[a], b = d[b];
if (a) cout << a << ' ' << abs(p - q) << '\n';
else cout << "-1\n";`,
  },
  {
    slug: 'one-street-the-wrong-way',
    title: 'One street the wrong way',
    level: 'hard',
    tags: ['strongly connected components', 'graphs', 'topological sort'],
    text: String.raw`The old town has $n$ squares and $m$ one-way streets. An ice cream van leaves its garage at square 1, drives around, and must be back at square 1 in the evening. It may pass the same squares and streets as often as it likes.

The driver knows every police officer in town, so **once** during the whole trip the van may drive through one street against its direction. How many different squares can the van visit at most, square 1 included?`,
    input: String.raw`The first line contains $n$ and $m$. Each of the next $m$ lines contains $a$ and $b$: a one-way street from square $a$ to square $b$.`,
    output: 'The largest number of different squares on one trip.',
    limits: String.raw`- $1 \le n \le 10^4$
- $0 \le m \le 2 \cdot 10^4$
- $a \ne b$`,
    editorial: String.raw`Without the wrong turn, the van can visit exactly the strongly connected component of square 1. In general, squares of one component can always be visited together, so shrink each component to a point whose weight is its size. The result has no cycles.

A trip with one wrong turn goes from component $C$ of square 1 forward to some component $x$, takes a street from $y$ to $x$ backwards, and goes forward from $y$ to $C$. So compute two tables by dynamic programming in topological order: $from[x]$, the largest total weight on a way from $C$ to $x$, and $to[y]$, the largest weight on a way from $y$ to $C$. For each street from $y$ to $x$ with both values known, the trip visits $from[x] + to[y] - |C|$ squares, as $C$ is counted twice.

Is anything else counted twice? A component on both ways would be reachable from $C$ and lead back to $C$, so it would be $C$ itself. The answer is the maximum over all streets, or $|C|$ if no street helps. This is $O(n + m)$.

Reversing each street in turn and searching again takes $O(m(n + m))$.`,
    solve: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      // Two copies of the town: a wrong turn, or doing without it, leads from the first to the second.
      const out = Array.from({ length: 2 * n }, (): number[] => []);
      out[0]!.push(n);
      for (const [a, b] of pairs(v, m)) {
        out[a - 1]!.push(b - 1);
        out[a - 1 + n]!.push(b - 1 + n);
        out[b - 1]!.push(a - 1 + n);
      }
      const { id, count } = components(out);
      const members = Array.from({ length: count }, (): number[] => []);
      id.forEach((c, x) => members[c]!.push(x));
      const best = Array<number>(count).fill(-Infinity);
      best[id[0]!] = members[id[0]!]!.length;
      members.forEach((list, c) => {
        for (const x of list) for (const y of out[x]!) if (id[y] !== c) best[id[y]!] = Math.max(best[id[y]!]!, best[c]! + members[id[y]!]!.length);
      });
      return String(best[id[n]!]! - members[id[n]!]!.length);
    },
    brute: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const e = pairs(v, m);
      // States: square, squares visited so far, wrong turn used.
      const seen = new Set(['1 1 0']);
      let best = 1;
      for (const state of seen) {
        const [x, mask, used] = nums(state) as [number, number, number];
        if (x === 1) best = Math.max(best, mask.toString(2).replaceAll('0', '').length);
        for (const [a, b] of e) {
          if (a === x) seen.add(`${b} ${mask | (1 << (b - 1))} ${used}`);
          if (b === x && !used) seen.add(`${a} ${mask | (1 << (a - 1))} 1`);
        }
      }
      return best > n ? '' : String(best);
    },
    samples: [
      ['6 6\n1 2\n2 3\n4 3\n4 5\n5 1\n1 6\n', 'Drive 1, 2, 3, then the wrong way to 4, and 5, 1. Square 6 would need a second wrong turn.'],
      ['3 2\n1 2\n1 3\n', 'Drive to square 2 or 3 and back the wrong way.'],
    ],
    small: (r) => {
      const n = r.int(1, 6);
      const e = n === 1 ? [] : randomEdges(r, n, r.int(0, 9));
      return line(n, e.length) + lines(e);
    },
    tests: (r) => {
      const n = 10_000;
      const make = (size: number, e: Edge[], first = 1) => {
        const id = labels(r, size);
        const [i, j] = [id.indexOf(1), first - 1];
        [id[i], id[j]] = [id[j]!, id[i]!];
        return line(size, e.length) + lines(shuffle(r, e).map(([a, b]) => [id[a - 1]!, id[b - 1]!]));
      };
      const chain = Array.from({ length: n - 1 }, (_, i): Edge => [i + 1, i + 2]);
      const forward = (m: number, far: number) => Array.from({ length: m }, (): Edge => {
        const a = r.int(1, n - far);
        return [a, a + r.int(1, far)];
      });
      // Rings of five squares, joined by streets that only lead forward.
      const rings = [
        ...Array.from({ length: n }, (_, i): Edge => [i + 1, i % 5 === 4 ? i - 3 : i + 2]),
        ...Array.from({ length: n / 5 - 1 }, (_, i): Edge => [5 * i + r.int(1, 5), 5 * i + r.int(6, 10)]),
        ...Array.from({ length: 3000 }, (_, i): Edge => {
          const a = r.int(1, n - 60);
          return [a, i < 5 ? r.int(a + 5, n) : a + r.int(5, 60)];
        }),
      ];
      return [
        '1 0\n', '2 0\n', '2 1\n2 1\n', '4 4\n1 2\n2 1\n3 4\n4 3\n', '5 5\n1 2\n1 3\n4 2\n4 3\n4 1\n', make(n, chain, 5000), make(n, forward(20_000, 40), 5000), make(n, [...chain, ...forward(12, 5000), ...forward(500, 9)], 5000), make(n, rings, 4000), make(n, randomEdges(r, n, 13_000)), make(n, randomEdges(r, n, 20_000)),
      ];
    },
    helpers: String.raw`int n, m, tin[10005], low[10005], id[10005], timer_ = 0, groups = 0;
vector<int> g[10005], st;

void dfs(int v) {
    tin[v] = low[v] = ++timer_;
    st.push_back(v);
    for (int u : g[v]) {
        if (!tin[u]) dfs(u);
        if (!id[u]) low[v] = min(low[v], low[u]);
    }
    if (low[v] != tin[v]) return;
    groups++;
    while (!id[v]) id[st.back()] = groups, st.pop_back();
}`,
    ref: String.raw`cin >> n >> m;
vector<pair<int, int>> e(m);
for (auto &[a, b] : e) cin >> a >> b, g[a].push_back(b);
for (int i = 1; i <= n; i++) if (!tin[i]) dfs(i);
// Every street leads to an equal or a smaller group number.
vector<int> size(groups + 1), from(groups + 1, INT_MIN), to(groups + 1, INT_MIN);
for (int i = 1; i <= n; i++) size[id[i]]++;
for (auto &[a, b] : e) a = id[a], b = id[b];
sort(e.begin(), e.end());
int c = id[1], best = size[c];
from[c] = to[c] = size[c];
for (int i = m - 1; i >= 0; i--) {
    auto [a, b] = e[i];
    if (a != b && from[a] > 0) from[b] = max(from[b], from[a] + size[b]);
}
for (auto [a, b] : e) if (a != b && to[b] > 0) to[a] = max(to[a], to[b] + size[a]);
for (auto [a, b] : e) if (from[b] > 0 && to[a] > 0) best = max(best, from[b] + to[a] - size[c]);
cout << best << '\n';`,
  },
  {
    slug: 'a-narrow-band',
    title: 'A narrow band',
    level: 'medium',
    tags: ['graphs', 'union find', 'sorting', 'two pointers'],
    text: String.raw`Radio amateurs pass messages from station to station. Each link between two stations works on one fixed frequency. A message from station 1 to station $n$ can take any route, but the equipment must be able to handle every link on it: a device with the band from $x$ to $y$ handles exactly the frequencies between $x$ and $y$, both included, and costs more the larger its width $y - x$ is.

What is the smallest width of a band with which a message can get from station 1 to station $n$?`,
    input: String.raw`The first line contains the number of stations $n$ and the number of links $m$. Each of the next $m$ lines contains $a$, $b$ and $f$: a link between the stations $a$ and $b$ on frequency $f$, usable in both directions.`,
    output: String.raw`The smallest width, or $-1$ if no route exists.`,
    limits: String.raw`- $2 \le n \le 1000$
- $1 \le m \le 2000$
- $1 \le f \le 10^9$, $a \ne b$`,
    editorial: String.raw`Dijkstra does not help directly: a route with a good spread so far may be a bad start, because the next link lies far outside its band. Choosing the band first is easier. For a fixed band the question is only whether 1 and $n$ are connected by links inside it.

The best band starts exactly at the frequency of some link. So sort the links, try each one as the lowest, and add links in increasing order to a union find structure until 1 and $n$ are connected. The last link added gives the upper end. As soon as the width exceeds the best one so far, stop early. That is at most $m^2 / 2 = 2 \cdot 10^6$ unions, fine for the limits.

It can be done faster. The upper end never moves down when the lower end moves up, so two pointers with a connectivity search at each step work in $O(m(n + m))$ as well.

Taking the route that minimises the largest frequency, or the one that maximises the smallest, optimises only one end of the band. The two ends have to be chosen together.`,
    solve: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const e = Array.from({ length: m }, (_, i) => v.slice(3 * i, 3 * i + 3) as [number, number, number]).sort((x, y) => x[2] - y[2]);
      let best = Infinity;
      for (let i = 0; i < m; i++) {
        const up = Int32Array.from({ length: n + 1 }, (_, x) => x);
        const find = (x: number) => {
          while (up[x] !== x) x = up[x] = up[up[x]!]!;
          return x;
        };
        for (let j = i; j < m && e[j]![2] - e[i]![2] < best; j++) {
          up[find(e[j]![0])] = find(e[j]![1]);
          if (find(1) === find(n)) best = e[j]![2] - e[i]![2];
        }
      }
      return String(best === Infinity ? -1 : best);
    },
    brute: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const e = Array.from({ length: m }, (_, i) => v.slice(3 * i, 3 * i + 3) as [number, number, number]);
      const go = (x: number, seen: number[], lo: number, hi: number): number =>
        x === n
          ? hi - lo
          : Math.min(Infinity, ...e.map(([a, b, f]) => ((a === x || b === x) && !seen.includes(a + b - x) ? go(a + b - x, [...seen, a + b - x], Math.min(lo, f), Math.max(hi, f)) : Infinity)));
      const best = go(1, [1], Infinity, -Infinity);
      return String(best === Infinity ? -1 : best);
    },
    samples: [
      ['4 5\n1 2 10\n2 4 50\n1 3 31\n3 4 60\n2 3 33\n', 'The route 1, 3, 4 needs the band from 31 to 60, and 1, 3, 2, 4 the band from 31 to 50.'],
      ['2 2\n1 2 7\n1 2 9\n', 'One link is enough, so the band may consist of a single frequency.'],
      ['3 1\n2 3 5\n'],
    ],
    small: (r) => {
      const [n, m] = [r.int(2, 6), r.int(1, 9)];
      return line(n, m) + lines(randomEdges(r, n, m).map((e) => [...e, r.int(1, r.pick([5, 20]))]));
    },
    tests: (r) => {
      const make = (n: number, e: [number, number, number][]) => line(n, e.length) + lines(shuffle(r, e));
      const chain = (n: number, f: (i: number) => number) => Array.from({ length: n - 1 }, (_, i): [number, number, number] => [i + 1, i + 2, f(i)]);
      const noise = (n: number, m: number, lo: number, hi: number) => randomEdges(r, n, m).map(([a, b]): [number, number, number] => [a, b, r.int(lo, hi)]);
      return [
        '2 1\n1 2 1000000000\n', '3 2\n1 2 1\n2 3 1000000000\n', '3 4\n1 2 5\n2 3 9\n1 2 20\n2 3 21\n', make(1000, chain(1000, (i) => 1e6 + i * 5)), make(1000, [...chain(1000, () => r.int(4e8, 5e8)), ...noise(1000, 1001, 1, 1e9)]),
        make(1000, noise(1000, 2000, 1, 1e9)), make(50, noise(50, 2000, 1, 1e9)), make(1000, [...noise(500, 1999, 1, 1e9), [999, 1000, 4]]), make(1000, [...chain(1000, (i) => 5e8 + (i % 2 ? i : -i)), ...chain(1000, (i) => 1000 + i * 3)]),
      ];
    },
    ref: String.raw`int n, m;
cin >> n >> m;
vector<array<int, 3>> e(m);
for (auto &[f, a, b] : e) cin >> a >> b >> f;
sort(e.begin(), e.end());
// A spanning forest with links as high as possible, updated while the upper end of the band grows.
vector<map<int, multiset<int>>> g(n + 1);
int best = INT_MAX;
vector<int> from(n + 1), low(n + 1);
auto search = [&](int s, int t) {
    fill(from.begin(), from.end(), 0);
    vector<int> q = {s};
    from[s] = s, low[s] = INT_MAX;
    for (int i = 0; i < (int)q.size(); i++) for (auto &[u, fs] : g[q[i]]) if (!from[u]) from[u] = q[i], low[u] = min(low[q[i]], *fs.begin()), q.push_back(u);
    return from[t] != 0;
};
for (auto [f, a, b] : e) {
    if (search(a, b)) {
        int x = b;
        while (*g[x][from[x]].begin() != low[b]) x = from[x];
        int y = from[x];
        g[x].erase(y), g[y].erase(x);
    }
    g[a][b].insert(f), g[b][a].insert(f);
    if (search(1, n)) best = min(best, f - low[n]);
}
cout << (best == INT_MAX ? -1 : best) << '\n';`,
  },
  {
    slug: 'the-discreet-ones',
    title: 'The discreet ones',
    level: 'easy',
    tags: ['bfs', 'graphs', 'queue'],
    text: String.raw`Person 1 has a secret and tells it to all their friends. What happens next depends on the listeners. A **chatty** person who hears the secret tells it to all their own friends. A **discreet** person keeps it to themselves, but only as long as they have heard it from a single friend. Once a second friend tells them, they decide that it is no secret any more and also tell all their friends.

How many people know the secret when nobody tells anybody anything new?`,
    input: String.raw`The first line contains the number of people $n$ and the number of friendships $m$. The second line contains $n$ characters: the $i$-th is C if person $i$ is chatty and D if discreet. Each of the next $m$ lines contains two different people who are friends. No friendship appears twice.`,
    output: 'The number of people who know the secret in the end, person 1 included.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$
- $0 \le m \le 3 \cdot 10^4$
- Person 1 tells everybody, whatever their letter says`,
    editorial: String.raw`Simulate the telling itself. Keep a queue of people who have decided to talk, at first only person 1. Take someone from the queue and go through their friends: add one to the number of times each friend has heard the secret. A chatty friend joins the queue on the first time, a discreet friend on the second time. Everybody joins at most once, so each friendship is used at most twice and the whole process takes $O(n + m)$.

The order in which people talk does not matter, since hearing the secret earlier never stops anybody from talking later. In the end, count the people who have heard it at least once, plus person 1.

A plain search that marks people as visited when they first hear the secret goes wrong: a discreet person is then never looked at again, although a second friend may still come along. The opposite error is to put a person into the queue every time they hear the secret after the second time. Person 1 needs care too, since friends will tell them their own secret.`,
    solve: (s) => {
      const [head, kind, ...rest] = s.trim().split('\n') as [string, string, ...string[]];
      const [n, m] = nums(head) as [number, number];
      const g = adjacency(n, pairs(nums(rest.join(' ')), m));
      const heard = new Int32Array(n + 1);
      heard[1] = 9;
      const talkers = [1];
      for (const x of talkers) for (const y of g[x]!) if (++heard[y]! === (kind[y - 1] === 'C' ? 1 : 2)) talkers.push(y);
      return String(heard.slice(1).filter((x) => x > 0).length);
    },
    brute: (s) => {
      const [head, kind, ...rest] = s.trim().split('\n') as [string, string, ...string[]];
      const [n, m] = nums(head) as [number, number];
      const g = adjacency(n, pairs(nums(rest.join(' ')), m));
      let talks = g.map((_, i) => i === 1);
      for (;;) {
        const times = g.map((x) => x.filter((y) => talks[y]).length);
        const next = talks.map((t, i) => t || times[i]! >= (kind[i - 1] === 'C' ? 1 : 2));
        if (next.join() === talks.join()) return String(times.filter((x, i) => x > 0 || i === 1).length);
        talks = next;
      }
    },
    samples: [
      ['7 7\nCDCDCCC\n1 2\n1 3\n3 2\n2 5\n5 4\n4 6\n6 7\n', 'Person 2 hears it from 1 and from 3 and starts talking. Person 4 hears it only from 5, so 6 and 7 never learn it.'],
      ['3 1\nDCC\n1 2\n', 'Person 1 tells it although the letter is D. Person 3 has no friends.'],
    ],
    small: (r) => {
      const n = r.int(1, 8);
      const all = shuffle(r, Array.from({ length: n * n }, (_, i): Edge => [Math.floor(i / n) + 1, (i % n) + 1]).filter(([a, b]) => a < b)).slice(0, r.int(0, 11));
      return line(n, all.length) + `${r.string(n, r.pick(['CD', 'CDD', 'D']))}\n` + lines(all);
    },
    tests: (r) => {
      const make = (kind: string, e: Edge[]) => {
        const n = kind.length;
        const id = [1, ...shuffle(r, Array.from({ length: n - 1 }, (_, i) => i + 2))];
        const c = Array<string>(n);
        id.forEach((x, i) => (c[x - 1] = kind[i]!));
        const keys = [...new Set(e.map(([a, b]) => Math.min(a, b) * 100_000 + Math.max(a, b)))];
        return line(n, keys.length) + `${c.join('')}\n` + lines(shuffle(r, keys).map((k) => [id[Math.floor(k / 100_000) - 1]!, id[(k % 100_000) - 1]!]));
      };
      const n = 20_000;
      const strip = Array.from({ length: 7998 }, (_, i): Edge[] => [[i + 1, i + 2], [i + 1, i + 3]]).flat();
      /** Person 1 has many friends, so that the secret gets going. */
      const social = (size: number, m: number): Edge[] => [...Array.from({ length: 60 }, (): Edge => [1, r.int(2, size)]), ...randomEdges(r, size, m - 60)];
      return [
        '1 0\nD\n', '2 0\nCC\n', '4 4\nDDDD\n1 2\n1 3\n2 4\n3 4\n', '5 5\nCDCCC\n1 2\n2 3\n3 4\n4 5\n5 2\n', make(`CC${'D'.repeat(7998)}`, strip), make(r.string(n, 'CD'), social(n, 30_000)), make(r.string(8000, 'CDDDDDDD'), social(8000, 18_000)), make(r.string(12_000, 'C'), Array.from({ length: 9000 }, (_, i): Edge => [i + 1, i + 2])), make(r.string(5000, 'D'), social(5000, 14_000)),
      ];
    },
    helpers: String.raw`vector<int> g[20005];
string kind;
int heard[20005], people = 0;

void tell(int v) {
    for (int u : g[v]) {
        heard[u]++;
        if (u == 1) continue;
        if (heard[u] == 1) people++;
        if (heard[u] == (kind[u - 1] == 'C' ? 1 : 2)) tell(u);
    }
}`,
    ref: String.raw`int n, m;
cin >> n >> m >> kind;
while (m--) {
    int a, b;
    cin >> a >> b;
    g[a].push_back(b), g[b].push_back(a);
}
tell(1);
cout << people + 1 << '\n';`,
  },
  {
    slug: 'served-hot-or-cold',
    title: 'Served hot or cold',
    level: 'hard',
    tags: ['graphs', 'strongly connected components', 'dfs', 'greedy'],
    text: String.raw`A buffet has $n$ dishes, and each of them can be served either cold or hot. Every guest has sent in two wishes such as "dish 3 hot" and "dish 7 cold", and is content if **at least one** of the two comes true.

The cook wants all guests to be content. Heating is work, and the cook goes through the dishes in order, so among all solutions choose this one: dish 1 is served cold if possible; given that choice, dish 2 is served cold if possible; and so on.`,
    input: String.raw`The first line contains the number of dishes $n$ and the number of guests $m$. Each of the next $m$ lines describes one guest: $a$, a letter, $b$ and a letter. The guest wishes dish $a$ to be served as the first letter says and dish $b$ as the second one says, with C for cold and H for hot.`,
    output: String.raw`A string of $n$ letters C and H, one for each dish, or $-1$ if the guests cannot all be content.`,
    limits: String.raw`- $1 \le n \le 1000$
- $1 \le m \le 3000$
- $1 \le a, b \le n$; the two wishes of a guest may be about the same dish, or even equal`,
    editorial: String.raw`A guest with the wishes "$x$ or $y$" gives two implications: if $x$ does not come true, $y$ must, and the other way round. So every decision forces others, which force more. Build a graph with two nodes per dish, cold and hot, and an edge for each implication.

Go through the dishes in order. If a dish is still open, try cold: follow all implications and mark everything they force. If this never demands both states of a dish, keep all marks. Otherwise undo them and try hot in the same way. If hot fails as well, print $-1$.

Why is a choice that was kept never regretted? The marked set is closed: any guest with a wish against it has the other wish marked. So the guests that are not content yet involve only open dishes, and what remains is a part of the original problem. If the original could be solved, so can this part. Hence only one step has to be undone at a time.

Each attempt costs $O(n + m)$, in total about $10^7$ steps. Strong components alone decide **whether** a solution exists, but the assignment they produce is not the one the cook wants.`,
    solve: (s) => {
      const [head, ...rows] = s.trim().split('\n') as [string, ...string[]];
      const n = nums(head)[0]!;
      const out = Array.from({ length: 2 * n }, (): number[] => []);
      for (const row of rows) {
        const [a, p, b, q] = row.split(' ') as [string, string, string, string];
        const x = 2 * +a - 2 + (p === 'H' ? 1 : 0);
        const y = 2 * +b - 2 + (q === 'H' ? 1 : 0);
        out[x ^ 1]!.push(y);
        out[y ^ 1]!.push(x);
      }
      const on = new Uint8Array(2 * n);
      const attempt = (start: number) => {
        const marked = [start];
        on[start] = 1;
        for (const x of marked) {
          for (const y of out[x]!) {
            if (on[y]) continue;
            if (on[y ^ 1]) {
              for (const z of marked) on[z] = 0;
              return false;
            }
            on[y] = 1;
            marked.push(y);
          }
        }
        return true;
      };
      for (let i = 0; i < n; i++) if (!on[2 * i] && !on[2 * i + 1] && !attempt(2 * i) && !attempt(2 * i + 1)) return '-1';
      return Array.from({ length: n }, (_, i) => (on[2 * i] ? 'C' : 'H')).join('');
    },
    brute: (s) => {
      const [head, ...rows] = s.trim().split('\n') as [string, ...string[]];
      const n = nums(head)[0]!;
      const guests = rows.map((x) => x.split(' ') as [string, string, string, string]);
      for (let mask = 0; mask < 1 << n; mask++) {
        const menu = [...mask.toString(2).padStart(n, '0')].map((x) => (x === '1' ? 'H' : 'C'));
        if (guests.every(([a, p, b, q]) => menu[+a - 1] === p || menu[+b - 1] === q)) return menu.join('');
      }
      return '-1';
    },
    samples: [
      ['3 3\n1 H 2 H\n2 C 3 H\n1 C 3 C\n', 'With dish 1 cold, dish 2 has to be hot for the first guest, and then dish 3 has to be hot for the second.'],
      ['2 4\n1 C 2 C\n1 C 2 H\n1 H 2 C\n1 H 2 H\n'],
      ['2 1\n2 H 2 H\n', 'This guest simply insists on dish 2 being hot.'],
    ],
    small: (r) => {
      const [n, m] = [r.int(1, 6), r.int(1, 9)];
      return line(n, m) + lines(Array.from({ length: m }, () => [r.int(1, n), r.pick(['C', 'H', 'H']), r.int(1, n), r.pick(['C', 'H'])]));
    },
    tests: (r) => {
      /** Guests that are all content with a hidden menu. */
      const make = (n: number, m: number, hot: number, pick: () => Edge, spoil: string[] = []) => {
        const menu = Array.from({ length: n + 1 }, () => (r.next() < hot ? 'H' : 'C'));
        const flip = (c: string) => (c === 'H' ? 'C' : 'H');
        const rows = Array.from({ length: m }, () => {
          const [a, b] = pick();
          const kind = r.int(0, 2);
          return line(a, kind === 1 ? flip(menu[a]!) : menu[a]!, b, kind === 2 ? flip(menu[b]!) : menu[b]!);
        });
        return line(n, m + spoil.length) + shuffle(r, [...rows, ...spoil]).join('');
      };
      const any = (n: number) => (): Edge => [r.int(1, n), r.int(1, n)];
      // Dish i cold forces dish i + 1 cold and so on, and the last one must be hot: every attempt walks far and fails.
      const chain = Array.from({ length: 999 }, (_, i) => line(i + 1, 'H', i + 2, 'C'));
      const down = Array.from({ length: 999 }, (_, i) => line(i + 2, 'H', i + 1, 'C'));
      return [
        '1 1\n1 C 1 H\n', '1 2\n1 C 1 C\n1 H 1 H\n', '3 3\n1 H 2 H\n2 H 3 H\n1 H 3 H\n', line(1000, 1000) + shuffle(r, [...chain, line(1000, 'H', 1000, 'H')]).join(''), line(1000, 1000) + shuffle(r, [...down, line(1, 'H', 1, 'H')]).join(''),
        line(1000, 1999) + shuffle(r, [...chain, ...down, line(500, 'C', 500, 'C')]).join(''), make(1000, 3000, 0.5, any(1000)), make(1000, 1100, 0.9, any(1000)), make(1000, 3000, 0.2, any(1000)), make(1000, 2990, 0.5, any(1000), [line(7, 'C', 8, 'C'), line(7, 'C', 8, 'H'), line(7, 'H', 8, 'C'), line(7, 'H', 8, 'H')]),
        make(1000, 2500, 0.7, () => {
          const a = r.int(1, 997);
          return [a, a + r.int(1, 3)];
        }),
      ];
    },
    helpers: String.raw`bitset<2000> reach_[2000];`,
    ref: String.raw`int n, m;
cin >> n >> m;
while (m--) {
    int a, b;
    char p, q;
    cin >> a >> p >> b >> q;
    int x = 2 * a - 2 + (p == 'H'), y = 2 * b - 2 + (q == 'H');
    reach_[x ^ 1][y] = 1, reach_[y ^ 1][x] = 1;
}
// Everything that each decision forces.
for (int i = 0; i < 2 * n; i++) reach_[i][i] = 1;
for (int k = 0; k < 2 * n; k++) for (int i = 0; i < 2 * n; i++) if (reach_[i][k]) reach_[i] |= reach_[k];
for (int i = 0; i < n; i++) if (reach_[2 * i][2 * i + 1] && reach_[2 * i + 1][2 * i]) {
    cout << "-1\n";
    return 0;
}
bitset<2000> on;
for (int i = 0; i < n; i++) {
    if (on[2 * i] || on[2 * i + 1]) continue;
    on |= reach_[2 * i][2 * i + 1] ? reach_[2 * i + 1] : reach_[2 * i];
}
for (int i = 0; i < n; i++) cout << (on[2 * i] ? 'C' : 'H');
cout << '\n';`,
  },
  {
    slug: 'after-exactly-k-bells',
    title: 'After exactly k bells',
    level: 'medium',
    tags: ['bfs', 'graphs', 'math'],
    text: String.raw`A ghost haunts a castle with $n$ rooms. The bell in the tower has a strange power over it: at **every** stroke the ghost has to go through a door into a neighbouring room. It cannot stay where it is, but it may go back to a room it came from. If the room it is in has no doors at all, the ghost dissolves at the next stroke and is gone.

At midnight the ghost is in room 1, and then the bell strikes $k$ times. In how many different rooms could the ghost be now?`,
    input: String.raw`The first line contains the number of rooms $n$, the number of doors $m$ and $k$. Each of the next $m$ lines contains the two different rooms joined by a door.`,
    output: 'The number of rooms in which the ghost could be after exactly $k$ strokes.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$
- $0 \le m \le 3 \cdot 10^4$
- $0 \le k \le 10^{18}$`,
    editorial: String.raw`If the ghost can be in a room after $j$ strokes, it can be there after $j + 2$ strokes as well: it just goes through some door and back. So for each room only two numbers matter, the smallest **even** and the smallest **odd** number of strokes that lead there. The room counts if the one with the parity of $k$ is at most $k$.

Find these numbers with a breadth first search over pairs (room, parity). A door leads from $(x, p)$ to $(y, 1 - p)$. There are $2n$ states and $4m$ transitions, so the search takes $O(n + m)$ for any $k$.

Two simpler ideas fail. Comparing only the ordinary distance with $k$ ignores parity: in a castle without odd cycles, half of the rooms are impossible at any time. And taking the parity of the ordinary distance is wrong when there is an odd cycle, because going round it changes the parity at the price of a detour.

One case breaks the first argument. If room 1 has no door, the ghost cannot go anywhere and back, so the answer is 1 for $k = 0$ and 0 for every other $k$. And $k$ needs 64 bits.`,
    solve: (s) => {
      const [head, ...rest] = s.trim().split('\n') as [string, ...string[]];
      const [n, m] = nums(head) as [number, number];
      const k = BigInt(head.split(' ')[2]!);
      const g = adjacency(n, pairs(nums(rest.join(' ')), m));
      if (g[1]!.length === 0) return k ? '0' : '1';
      const d = new Int32Array(2 * n + 2).fill(-1);
      d[2] = 0;
      const q = [2];
      for (const x of q) {
        for (const y of g[x >> 1]!) {
          const to = 2 * y + 1 - (x % 2);
          if (d[to]! >= 0) continue;
          d[to] = d[x]! + 1;
          q.push(to);
        }
      }
      return String(q.filter((x) => BigInt(x % 2) === k % 2n && BigInt(d[x]!) <= k).length);
    },
    brute: (s) => {
      const [head, ...rest] = s.trim().split('\n') as [string, ...string[]];
      const [n, m] = nums(head) as [number, number];
      const k = BigInt(head.split(' ')[2]!);
      const g = adjacency(n, pairs(nums(rest.join(' ')), m));
      // After 100 strokes the possible rooms only alternate.
      const strokes = k > 100n ? 100 + Number(k % 2n) : Number(k);
      let now = new Set([1]);
      for (let i = 0; i < strokes; i++) now = new Set([...now].flatMap((x) => g[x]!));
      return String(now.size);
    },
    samples: [
      ['6 5 3\n1 2\n2 3\n3 4\n4 5\n4 6\n', 'After three strokes the ghost can be in room 2 or in room 4.'],
      ['5 5 1000000000000000000\n1 2\n2 3\n3 4\n4 5\n5 1\n', 'Going round the ring changes the parity, so every room is possible.'],
      ['2 0 1\n'],
    ],
    small: (r) => {
      const n = r.int(1, 8);
      const e = n === 1 ? [] : randomEdges(r, n, r.int(0, 9));
      return line(n, e.length, r.pick([0, 1, 2, 3, 4, 5, 6, 7, 11, '999999999999999999', '1000000000000000000'])) + lines(e);
    },
    tests: (r) => {
      const n = 20_000;
      const make = (size: number, k: number | string, e: Edge[], start = 1) => {
        const id = labels(r, size);
        const [i, j] = [id.indexOf(1), start - 1];
        [id[i], id[j]] = [id[j]!, id[i]!];
        return line(size, e.length, k) + lines(shuffle(r, e.map(([a, b]): Edge => [id[a - 1]!, id[b - 1]!])));
      };
      const chain = (size: number) => Array.from({ length: size - 1 }, (_, i): Edge => [i + 1, i + 2]);
      // A corridor with a triangle at its far end: the parity can change only there.
      const far = [...chain(n), [n, n - 2] as Edge];
      return [
        '1 0 0\n', '1 0 1000000000000000000\n', '3 1 4\n2 3\n', '2 1 999999999999999999\n1 2\n', make(n, 30_000, far), make(n, 30_001, far, 9000), make(12_000, '999999999999999999', chain(12_000), 5000), make(n, 9, randomEdges(r, n, 25_000)), make(5000, 60, tree(r, 5000, 40)),
      ];
    },
    ref: String.raw`int n, m;
ll k;
cin >> n >> m >> k;
vector<vector<int>> g(n + 1);
while (m--) {
    int a, b;
    cin >> a >> b;
    g[a].push_back(b), g[b].push_back(a);
}
// Go stroke by stroke, but remember only the rooms that are new for their parity.
vector<array<bool, 2>> seen(n + 1);
int cnt[2] = {1, 0};
vector<int> now = {1}, next;
seen[1][0] = true;
for (ll t = 1; t <= k && !now.empty(); t++) {
    next.clear();
    for (int x : now) for (int y : g[x]) if (!seen[y][t % 2]) seen[y][t % 2] = true, cnt[t % 2]++, next.push_back(y);
    swap(now, next);
}
if (k && g[1].empty()) cnt[0] = 0;
cout << cnt[k % 2] << '\n';`,
  },
  {
    slug: 'the-unfinished-league',
    title: 'The unfinished league',
    level: 'easy',
    tags: ['graphs', 'math', 'arrays'],
    text: String.raw`In a table tennis league every player meets every other player exactly once, and no match ends in a draw. The secretary has a shoebox with one slip of paper for each match, naming the winner and the loser. Unfortunately, one slip has gone missing.

Between which two players was the missing match? And how many wins does the best of all players have according to the slips that are left?`,
    input: String.raw`The first line contains the number of players $n$. Each of the other $n(n-1)/2 - 1$ lines contains the winner and the loser of one match, in no particular order.`,
    output: 'Three integers: the two players of the missing match, the smaller number first, and the largest number of wins on the remaining slips.',
    limits: String.raw`- $2 \le n \le 220$`,
    editorial: String.raw`Think of the players as points and the matches as lines between them. In the complete league every player has $n - 1$ matches. With one slip missing, exactly two players have only $n - 2$, and those are the ones we look for. So count for each player the slips on which they appear, as winner or as loser, and count the wins separately. Then print the two players with $n - 2$ slips in increasing order, and the largest number of wins. This is linear in the number of slips.

A table of all pairs works too: mark every match in an $n \times n$ grid in both directions and look for the pair without a mark. This is just as fast here, but it is easy to forget one direction.

For each player and each opponent, searching the whole list of slips takes about $n^4$ steps, which is far too slow. Another small trap is $n = 2$: there are no slips at all, both players have $n - 2 = 0$ matches, and the answer is \`1 2 0\`.`.replaceAll('\\`', '`'),
    solve: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const played = Array<number>(n + 1).fill(0);
      const wins = Array<number>(n + 1).fill(0);
      v.forEach((x, i) => {
        played[x]!++;
        if (i % 2 === 0) wins[x]!++;
      });
      const short = played.flatMap((k, i) => (i && k === n - 2 ? [i] : []));
      return `${short.join(' ')} ${Math.max(...wins)}`;
    },
    samples: [
      ['4\n1 2\n3 1\n4 1\n2 4\n3 4\n', 'Nobody has a slip for the match between 2 and 3. Player 3 has won twice.'],
      ['2\n', 'The only match is the missing one.'],
    ],
    small: (r) => {
      const n = r.int(2, 6);
      const all = shuffle(r, Array.from({ length: n * n }, (_, i): Edge => [Math.floor(i / n) + 1, (i % n) + 1]).filter(([a, b]) => a < b)).slice(1);
      return line(n) + lines(all.map(([a, b]) => (r.int(0, 1) ? [a, b] : [b, a])));
    },
    tests: (r) => {
      const make = (n: number, missing: Edge, better: number) => {
        const all = shuffle(r, Array.from({ length: n * n }, (_, i): Edge => [Math.floor(i / n) + 1, (i % n) + 1]).filter(([a, b]) => a < b && !(a === missing[0] && b === missing[1])));
        return line(n) + lines(all.map(([a, b]) => (r.next() < better ? [a, b] : [b, a])));
      };
      return ['3\n1 2\n3 2\n', '3\n3 1\n2 3\n', make(5, [4, 5], 1), make(10, [1, 10], 0), make(220, [1, 2], 0.5), make(220, [219, 220], 1), make(219, [100, 101], 0.2), make(220, [1, 220], 0), make(100, [37, 64], 0.5)];
    },
    ref: String.raw`int n;
cin >> n;
vector<vector<int>> met(n + 1, vector<int>(n + 1));
for (int i = 1; i < n * (n - 1) / 2; i++) {
    int a, b;
    cin >> a >> b;
    met[a][b] = 1, met[b][a] = -1;
}
int most = 0;
for (int a = 1; a <= n; a++) most = max(most, (int)count(met[a].begin(), met[a].end(), 1));
for (int a = 1; a <= n; a++) for (int b = a + 1; b <= n; b++) if (!met[a][b]) cout << a << ' ' << b << ' ' << most << '\n';`,
  },
  {
    slug: 'where-three-friends-meet',
    title: 'Where three friends meet',
    level: 'medium',
    tags: ['trees', 'graphs', 'data structures'],
    text: String.raw`The $n$ huts of a mountain region are joined by $n - 1$ trails of equal length, and there is exactly one way between any two huts that uses no trail twice.

On each of $q$ days, three friends wake up in the huts $a$, $b$ and $c$ and want to meet in one hut for lunch, so that the **total** length of their three walks is as small as possible. For each day, find this hut and the total length. One can show that the best hut is unique.`,
    input: String.raw`The first line contains $n$ and $q$. Each of the next $n - 1$ lines contains two huts joined by a trail. Each of the next $q$ lines contains $a$, $b$ and $c$, which need not be different.`,
    output: 'For each day one line with the best hut and the total number of trails the friends walk.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$
- $1 \le q \le 10^4$`,
    editorial: String.raw`Draw the ways between the three huts. They form a star with three arms, where one or more arms may have length zero, and the centre of the star is the hut that lies on all three ways. Meeting there, the friends walk each arm once. Moving one step away from the centre brings at most one friend closer and takes the other two farther, so the centre is the best hut and no other is as good.

The three ways together cover every arm twice, so the total is $(d(a,b) + d(b,c) + d(a,c)) / 2$.

To find the centre, root the tree and look at the lowest common ancestors of the pairs $(a, b)$, $(b, c)$ and $(a, c)$. Two of them are always equal, and the third one, which is at least as deep, is the centre. So take the deepest of the three. With binary lifting each day costs $O(\log n)$, and a distance is $depth(a) + depth(b) - 2 \, depth(lca)$.

Walking step by step is too slow in a long chain of huts: 10000 days with 20000 steps each. Meeting on the way between the two friends who are farthest apart is right, but the exact place still depends on the third.`,
    solve: (s) => {
      const [n, q, ...v] = nums(s) as [number, number, ...number[]];
      const { parent, order } = rooted(adjacency(n, pairs(v, n - 1)));
      const depth = new Int32Array(n + 1);
      // Skew-binary jump pointers: one extra pointer per hut and logarithmic walks.
      const jump = new Int32Array(n + 1);
      jump[1] = 1;
      for (const x of order.slice(1)) {
        const p = parent[x]!;
        depth[x] = depth[p]! + 1;
        const j = jump[p]!;
        jump[x] = depth[p]! - depth[j]! === depth[j]! - depth[jump[j]!]! ? jump[j]! : p;
      }
      const lca = (a: number, b: number) => {
        if (depth[a]! < depth[b]!) [a, b] = [b, a];
        while (depth[a]! > depth[b]!) a = depth[jump[a]!]! >= depth[b]! ? jump[a]! : parent[a]!;
        while (a !== b) [a, b] = jump[a] !== jump[b] ? [jump[a]!, jump[b]!] : [parent[a]!, parent[b]!];
        return a;
      };
      return Array.from({ length: q }, (_, i) => {
        const [a, b, c] = v.slice(2 * n - 2 + 3 * i, 2 * n + 1 + 3 * i) as [number, number, number];
        const tops = [lca(a, b), lca(b, c), lca(a, c)];
        const best = tops.reduce((x, y) => (depth[y]! > depth[x]! ? y : x));
        return `${best} ${depth[a]! + depth[b]! + depth[c]! - tops.reduce((sum, x) => sum + depth[x]!, 0)}`;
      }).join('\n');
    },
    brute: (s) => {
      const [n, q, ...v] = nums(s) as [number, number, ...number[]];
      const g = adjacency(n, pairs(v, n - 1));
      const from = (x: number) => {
        const d = new Map([[x, 0]]);
        for (const [y, k] of d) for (const z of g[y]!) if (!d.has(z)) d.set(z, k + 1);
        return d;
      };
      return Array.from({ length: q }, (_, i) => {
        const d = v.slice(2 * n - 2 + 3 * i, 2 * n + 1 + 3 * i).map(from);
        const total = Array.from({ length: n }, (_, x) => d.reduce((sum, t) => sum + t.get(x + 1)!, 0));
        const best = Math.min(...total);
        return `${total.indexOf(best) + 1} ${best}`;
      }).join('\n');
    },
    samples: [
      ['7 3\n1 2\n2 3\n3 4\n3 5\n5 6\n2 7\n1 4 6\n7 1 1\n4 5 2\n', 'On the first day they meet in hut 3 and walk 2, 1 and 2 trails. On the second day the friend in hut 7 joins the two others.'],
      ['1 1\n1 1 1\n'],
    ],
    small: (r) => {
      const [n, q] = [r.int(1, 9), r.int(1, 5)];
      return line(n, q) + lines(tree(r, n, r.pick([1, 2, 9]))) + lines(Array.from({ length: q }, () => r.ints(3, 1, n)));
    },
    tests: (r) => {
      const make = (n: number, q: number, span: number) => line(n, q) + lines(tree(r, n, span)) + lines(Array.from({ length: q }, () => r.ints(3, 1, n)));
      // Three long arms.
      const n = 15_000;
      const arms = Array.from({ length: n - 1 }, (_, i): Edge => [i < 3 ? 1 : i - 1, i + 2]);
      return ['2 2\n1 2\n1 2 2\n2 1 1\n', '3 1\n1 2\n1 3\n3 1 2\n', make(20, 30, 3), make(20_000, 10_000, 1), make(15_000, 5000, 4), make(8000, 8000, 8000), line(n, 6000) + lines(arms) + lines(Array.from({ length: 6000 }, () => r.ints(3, n - 3000, n)))];
    },
    helpers: String.raw`int up[15][20005], depth_[20005];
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
}`,
    ref: String.raw`int n, q;
cin >> n >> q;
for (int i = 1; i < n; i++) {
    int a, b;
    cin >> a >> b;
    g[a].push_back(b), g[b].push_back(a);
}
dfs(1, 0);
auto far = [](int a, int b) { return depth_[a] + depth_[b] - 2 * depth_[lca(a, b)]; };
while (q--) {
    int a, b, c;
    cin >> a >> b >> c;
    // Two of the three ancestors are equal and cancel.
    int x = lca(a, b) ^ lca(b, c) ^ lca(a, c);
    cout << x << ' ' << far(a, x) + far(b, x) + far(c, x) << '\n';
}`,
  },
  {
    slug: 'a-duchy-of-k-villages',
    title: 'A duchy of k villages',
    level: 'hard',
    tags: ['tree dp', 'trees', 'knapsack', 'dynamic programming'],
    text: String.raw`The king rewards a loyal knight with a duchy of exactly $k$ villages. The $n$ villages of the kingdom are joined by $n - 1$ roads, so that there is exactly one way between any two. The duchy has to be in one piece: from each of its villages one can reach every other without leaving the duchy. And since the knight brews beer, at least one of its villages must have a **spring**.

Village $i$ brings a yearly income of $v_i$, which is negative if it costs more than it earns. What is the largest total income of such a duchy?`,
    input: String.raw`The first line contains $n$ and $k$. The second line contains $v_1, \dots, v_n$. The third line contains $n$ characters: the $i$-th is S if village $i$ has a spring and a dot otherwise. Each of the next $n - 1$ lines contains two villages joined by a road. At least one village has a spring.`,
    output: 'The largest possible total income. A suitable duchy always exists.',
    limits: String.raw`- $1 \le k \le n \le 2000$
- $-10^5 \le v_i \le 10^5$`,
    editorial: String.raw`Root the tree at village 1. The duchy has a highest village $x$, and below it, the part inside the subtree of each child is either empty or again a connected piece with that child on top. So let $f_x(j, s)$ be the largest income of a connected piece with top $x$ and exactly $j$ villages, where $s$ tells whether it contains a spring.

Start with $x$ alone and merge the children one at a time: either skip the child $y$, or combine $j$ villages so far with $i$ villages from $f_y$, and the piece has a spring if either part has one. The answer is the best $f_x(k, \text{yes})$ over all $x$.

This looks like $O(nk^2)$, but it is not. If the merge loops run only up to the sizes of the parts, every pair of villages is combined exactly once, at their lowest common ancestor. So all merges together take $O(n^2)$, about four million steps.

Greedy growth, always adding the best neighbouring village, fails because a valuable village may hide behind a poor one. Since incomes can be negative, mark impossible states with a very small number and not with 0, and never treat skipping villages as filling up the count.`,
    solve: (s) => {
      const [head, income, springs, ...rest] = s.trim().split('\n') as [string, string, string, ...string[]];
      const [n, k] = nums(head) as [number, number];
      const v = nums(income);
      const { parent, order } = rooted(adjacency(n, pairs(nums(rest.join(' ')), n - 1)));
      // f[x][2 * j + s]
      const f = Array.from({ length: n + 1 }, (_, x) => {
        const a = [-Infinity, -Infinity, -Infinity, -Infinity];
        if (x) a[springs[x - 1] === 'S' ? 3 : 2] = v[x - 1]!;
        return a;
      });
      let best = -Infinity;
      for (const y of order.reverse()) {
        const b = f[y]!;
        best = Math.max(best, b[2 * k + 1] ?? -Infinity);
        if (y === 1) break;
        const a = f[parent[y]!]!;
        const c = [...a, ...Array<number>(b.length - 2).fill(-Infinity)];
        for (let i = 2; i < a.length; i++) {
          if (a[i] === -Infinity) continue;
          for (let j = 2; j < b.length; j++) {
            const to = 2 * ((i >> 1) + (j >> 1)) + ((i | j) & 1);
            if (a[i]! + b[j]! > c[to]!) c[to] = a[i]! + b[j]!;
          }
        }
        f[parent[y]!] = c;
        f[y] = [];
      }
      return String(best);
    },
    brute: (s) => {
      const [head, income, springs, ...rest] = s.trim().split('\n') as [string, string, string, ...string[]];
      const [n, k] = nums(head) as [number, number];
      const v = nums(income);
      const e = pairs(nums(rest.join(' ')), n - 1);
      let best = -Infinity;
      for (let mask = 1; mask < 1 << n; mask++) {
        const has = (x: number) => ((mask >> (x - 1)) & 1) === 1;
        const inside = Array.from({ length: n }, (_, i) => i + 1).filter(has);
        // A set of k villages is in one piece exactly when k - 1 roads lie inside.
        if (inside.length !== k || e.filter(([a, b]) => has(a) && has(b)).length !== k - 1 || !inside.some((x) => springs[x - 1] === 'S')) continue;
        best = Math.max(best, inside.reduce((sum, x) => sum + v[x - 1]!, 0));
      }
      return String(best);
    },
    samples: [
      ['6 3\n5 -2 9 4 8 1\nS....S\n1 2\n2 3\n3 4\n3 5\n5 6\n', 'Villages 3, 4 and 5 would bring 21 but have no spring. The best duchy is 3, 5 and 6 with 18.'],
      ['3 2\n-5 -7 -1\n.S.\n1 2\n1 3\n', 'The duchy has to have two villages even though both cost money.'],
    ],
    small: (r) => {
      const n = r.int(1, 9);
      const springs = shuffle(r, ['S', ...r.string(n - 1, '....S')]).join('');
      return line(n, r.int(1, n)) + line(...r.ints(n, -9, r.pick([9, 9, -1]))) + `${springs}\n` + lines(tree(r, n, r.pick([1, 2, 9])));
    },
    tests: (r) => {
      const n = 2000;
      const make = (k: number, span: number, springs: number, lo = -1e5, hi = 1e5) => {
        const c = shuffle(r, Array.from({ length: n }, (_, i) => (i < springs ? 'S' : '.'))).join('');
        return line(n, k) + line(...r.ints(n, lo, hi)) + `${c}\n` + lines(tree(r, n, span));
      };
      const star = Array.from({ length: n - 1 }, (_, i): Edge => [i + 2, 1]);
      return [
        '1 1\n-7\nS\n', '4 4\n1 2 3 4\n...S\n1 2\n2 3\n3 4\n', '5 1\n9 8 7 6 5\n...S.\n1 2\n2 3\n3 4\n4 5\n', make(1000, 1, 1), make(1000, 3, 2), make(700, n, 3), make(1900, 5, 1, -1e5, -1), make(40, 10, 5), make(n, n, 1), make(1000, 2, 1000),
        line(n, 1000) + line(...r.ints(n, -1e5, 1e5)) + `${'.'.repeat(n - 1)}S\n` + lines(star),
      ];
    },
    helpers: String.raw`const int NONE = -1000000000;
int n, k, best = NONE, v[2005], size_[2005], dp[2005][2005][2];
bool gone[2005];
string spring;
vector<int> g[2005], order_;

int measure(int x, int p) {
    size_[x] = 1;
    order_.push_back(x);
    for (int y : g[x]) if (y != p && !gone[y]) size_[x] += measure(y, x);
    return size_[x];
}

int centre(int x, int p, int all) {
    for (int y : g[x]) if (y != p && !gone[y] && size_[y] * 2 > all) return centre(y, x, all);
    return x;
}

// The best duchy that contains the centre: walk along the preorder, take a village or skip its whole subtree.
void divide(int x) {
    x = centre(x, 0, measure(x, 0));
    order_.clear();
    int m = measure(x, 0), top = min(m, k);
    for (int j = 0; j <= top; j++) dp[m][j][0] = dp[m][j][1] = NONE;
    dp[m][0][0] = 0;
    for (int i = m - 1; i >= 0; i--) {
        int y = order_[i];
        for (int j = 0; j <= top; j++) for (int s : {0, 1}) dp[i][j][s] = i ? dp[i + size_[y]][j][s] : NONE;
        for (int j = 1; j <= top; j++) for (int s : {0, 1}) {
            int &to = dp[i][j][s | (spring[y - 1] == 'S')];
            to = max(to, dp[i + 1][j - 1][s] + v[y]);
        }
    }
    if (m >= k) best = max(best, dp[0][k][1]);
    order_.clear();
    gone[x] = true;
    for (int y : g[x]) if (!gone[y]) divide(y);
}`,
    ref: String.raw`cin >> n >> k;
for (int i = 1; i <= n; i++) cin >> v[i];
cin >> spring;
for (int i = 1; i < n; i++) {
    int a, b;
    cin >> a >> b;
    g[a].push_back(b), g[b].push_back(a);
}
divide(1);
cout << best << '\n';`,
  },
];
