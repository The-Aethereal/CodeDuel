import { cpp, join, nums, type SeedProblem } from './kit';

export const medium: SeedProblem[] = [
  {
    slug: 'fresh-moves',
    title: 'Fresh moves',
    difficulty: 'medium',
    tags: ['sliding window', 'strings', 'hash table'],
    description:
      'A routine is a string where every character stands for a move. Judges reward a stretch of consecutive moves in which nothing is repeated.\n\nFind the length of the longest such stretch.',
    input_format: 'One line with a string $s$ of printable non-space ASCII characters.',
    output_format: 'One integer, the length of the longest substring without repeated characters.',
    constraints: '- $1 \\le |s| \\le 10^6$',
    editorial:
      'Keep a window $[l, r]$ with no repeats and the last position of every character. When $s_r$ was last seen at position $p \\ge l$, move $l$ to $p + 1$. The check $p \\ge l$ matters: without it an old occurrence outside the window would move $l$ backwards. Each step is $O(1)$.',
    solve: (s) => {
      const t = s.trim();
      const last = new Map<string, number>();
      let l = 0;
      let best = 0;
      for (let r = 0; r < t.length; r++) {
        l = Math.max(l, (last.get(t[r]!) ?? -1) + 1);
        last.set(t[r]!, r);
        best = Math.max(best, r - l + 1);
      }
      return String(best);
    },
    samples: [
      { input: 'abcabcbb\n', explanation: '`abc` is the longest stretch.' },
      { input: 'abba\n', explanation: 'The second `a` repeats a move that already left the window.' },
    ],
    tests: (r) => {
      const ascii = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i)).join('');
      return ['z\n', 'zzzz\n', 'tmmzuxt\n', `${ascii}\n`, `${r.string(1000, 'abcdef')}\n`, `${r.string(1_000_000, ascii)}\n`, `${ascii.repeat(10638)}\n`, `${'a'.repeat(1_000_000)}\n`];
    },
    reference: cpp(`string s;
cin >> s;
array<int, 256> last;
last.fill(-1);
int l = 0, best = 0;
for (int r = 0; r < (int)s.size(); r++) {
    l = max(l, last[(unsigned char)s[r]] + 1);
    last[(unsigned char)s[r]] = r;
    best = max(best, r - l + 1);
}
cout << best << '\\n';`),
    generator: `import random
random.seed(int(input()))
print("".join(random.choice("abcd") for _ in range(random.randint(1, 9))))
`,
  },
  {
    slug: 'one-piste-many-bouts',
    title: 'One piste, many bouts',
    difficulty: 'medium',
    tags: ['greedy', 'sorting', 'intervals'],
    description:
      'A hall has a single piste and $n$ requested bouts. Bout $i$ needs the piste during $[s_i, e_i)$, so a bout may start at the very moment another one ends.\n\nHow many bouts can be held at most?',
    input_format: 'The first line contains $n$. Each of the next $n$ lines contains $s_i$ and $e_i$.',
    output_format: 'One integer, the maximum number of bouts that do not overlap.',
    constraints: '- $1 \\le n \\le 2 \\cdot 10^5$\n- $0 \\le s_i < e_i \\le 10^9$',
    editorial:
      'Sort by *end* time and take every bout that starts no earlier than the last chosen one ended. Exchange argument: in any optimal schedule the first bout can be replaced by the one that ends earliest without creating a conflict, and the same applies to the rest. Sorting by start time or by length fails: one long early bout, or a short bout that straddles two others, breaks them.',
    solve: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const iv = Array.from({ length: n }, (_, i) => [v[2 * i]!, v[2 * i + 1]!] as const).sort((a, b) => a[1] - b[1]);
      let end = 0;
      let count = 0;
      for (const [a, b] of iv) if (a >= end) [end, count] = [b, count + 1];
      return String(count);
    },
    samples: [
      { input: '4\n1 3\n2 5\n3 6\n6 8\n', explanation: 'Hold $[1,3)$, $[3,6)$ and $[6,8)$.' },
      { input: '3\n0 10\n1 2\n2 3\n' },
    ],
    tests: (r) => {
      const gen = (n: number, span: number, len: number) =>
        `${n}\n${Array.from({ length: n }, () => {
          const a = r.int(0, span - 1);
          return `${a} ${Math.min(1e9, a + r.int(1, len))}`;
        }).join('\n')}\n`;
      return ['1\n0 1000000000\n', '3\n0 5\n4 7\n6 11\n', gen(10, 20, 8), gen(1000, 5000, 60), gen(200000, 1e9 - 1, 20000), gen(200000, 1e9 - 1, 1e9), gen(200000, 1000, 5)];
    },
    reference: cpp(`int n;
cin >> n;
vector<pair<int, int>> v(n);
for (auto &[e, s] : v) cin >> s >> e;
sort(v.begin(), v.end());
int last = 0, count = 0;
for (auto [e, s] : v) if (s >= last) last = e, count++;
cout << count << '\\n';`),
    generator: `import random
random.seed(int(input()))
n = random.randint(1, 6)
print(n)
for _ in range(n):
    s = random.randint(0, 10)
    print(s, s + random.randint(1, 5))
`,
  },
  {
    slug: 'way-out-of-the-hall',
    title: 'Way out of the hall',
    difficulty: 'medium',
    tags: ['bfs', 'graphs', 'grid'],
    description:
      'The hall is a grid. `#` is a wall, `.` is free floor, `S` is where you stand and `E` is the exit. In one step you move to a free cell that shares a side with yours.\n\nFind the fewest steps to the exit.',
    input_format: 'The first line contains the height $h$ and width $w$. The next $h$ lines contain $w$ characters each, with exactly one `S` and one `E`.',
    output_format: 'The minimum number of steps, or `-1` if the exit cannot be reached.',
    constraints: '- $1 \\le h, w \\le 1000$ and $h \\cdot w \\ge 2$',
    editorial:
      'Every step costs the same, so breadth-first search from `S` reaches each cell by a shortest path. Mark cells when they are *pushed*, not when they are popped; otherwise a cell can enter the queue many times and the search blows up on open grids. Total work is $O(hw)$.\n\nA recursive depth-first search finds *a* path, not the shortest one.',
    solve: (s) => {
      const [head, ...g] = s.trim().split('\n') as [string, ...string[]];
      const [h, w] = nums(head) as [number, number];
      const flat = g.join('');
      const dist = new Int32Array(h * w).fill(-1);
      const start = flat.indexOf('S');
      const goal = flat.indexOf('E');
      const q = [start];
      dist[start] = 0;
      for (let i = 0; i < q.length; i++) {
        const c = q[i]!;
        const x = c % w;
        for (const d of [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, c - w, c + w]) {
          if (d >= 0 && d < h * w && dist[d] === -1 && flat[d] !== '#') {
            dist[d] = dist[c]! + 1;
            q.push(d);
          }
        }
      }
      return String(dist[goal]);
    },
    samples: [{ input: '3 4\nS.#E\n..#.\n....\n' }, { input: '1 3\nS#E\n' }],
    tests: (r) => {
      const gen = (h: number, w: number, wall: number) => {
        const c: string[] = Array.from({ length: h * w }, () => (r.next() < wall ? '#' : '.'));
        const a = r.int(0, h * w - 1);
        let b = r.int(0, h * w - 1);
        while (b === a) b = r.int(0, h * w - 1);
        c[a] = 'S';
        c[b] = 'E';
        return `${h} ${w}\n${Array.from({ length: h }, (_, i) => c.slice(i * w, i * w + w).join('')).join('\n')}\n`;
      };
      const snake = () => {
        const n = 999;
        const rows = Array.from({ length: n }, (_, i) =>
          i % 2 === 0 ? '.'.repeat(n) : i % 4 === 1 ? '#'.repeat(n - 1) + '.' : '.' + '#'.repeat(n - 1),
        );
        rows[0] = 'S' + rows[0]!.slice(1);
        rows[n - 1] = rows[n - 1]!.slice(0, -1) + 'E';
        return `${n} ${n}\n${rows.join('\n')}\n`;
      };
      return ['1 2\nSE\n', gen(5, 5, 0.3), gen(30, 40, 0.35), gen(1000, 1000, 0), gen(1000, 1000, 0.3), gen(1000, 1000, 0.55), snake()];
    },
    reference: cpp(`int h, w;
cin >> h >> w;
vector<string> g(h);
for (auto &row : g) cin >> row;
vector<int> dist(h * w, -1);
queue<int> q;
for (int i = 0; i < h * w; i++) if (g[i / w][i % w] == 'S') q.push(i), dist[i] = 0;
while (!q.empty()) {
    int c = q.front();
    q.pop();
    int y = c / w, x = c % w;
    if (g[y][x] == 'E') { cout << dist[c] << '\\n'; return 0; }
    for (auto [dy, dx] : {pair{0, 1}, {1, 0}, {0, -1}, {-1, 0}}) {
        int a = y + dy, b = x + dx;
        if (a < 0 || b < 0 || a >= h || b >= w || g[a][b] == '#' || dist[a * w + b] >= 0) continue;
        dist[a * w + b] = dist[c] + 1;
        q.push(a * w + b);
    }
}
cout << "-1\\n";`),
  },
  {
    slug: 'exact-change-at-the-armoury',
    title: 'Exact change at the armoury',
    difficulty: 'medium',
    tags: ['dynamic programming'],
    description:
      'The armoury sells a blade for exactly $x$ and never gives change. You have unlimited coins of $n$ denominations.\n\nWhat is the smallest number of coins that adds up to exactly $x$?',
    input_format: 'The first line contains $n$ and $x$. The second line contains the denominations $c_1, \\dots, c_n$.',
    output_format: 'The minimum number of coins, or `-1` if $x$ cannot be paid exactly.',
    constraints: '- $1 \\le n \\le 50$\n- $1 \\le x \\le 10^6$\n- $1 \\le c_i \\le 10^6$',
    editorial:
      'Let $d_v$ be the fewest coins that sum to $v$, with $d_0 = 0$. The last coin used is some $c_i$, so $d_v = 1 + \\min_i d_{v - c_i}$. That is $O(nx) = 5 \\cdot 10^7$ simple steps; iterate over coins in the outer loop so memory is scanned in order.\n\nTaking the largest coin first is wrong: for coins $1, 3, 4$ and $x = 6$ it uses $4 + 1 + 1$ instead of $3 + 3$.',
    time_limit_ms: 1500,
    solve: (s) => {
      const [, x, ...c] = nums(s) as [number, number, ...number[]];
      const d = new Int32Array(x + 1).fill(1e9);
      d[0] = 0;
      for (const k of c) for (let v = k; v <= x; v++) d[v] = Math.min(d[v]!, d[v - k]! + 1);
      return String(d[x]! >= 1e9 ? -1 : d[x]);
    },
    samples: [{ input: '3 6\n1 3 4\n', explanation: '$3 + 3$ beats $4 + 1 + 1$.' }, { input: '2 7\n2 4\n' }],
    tests: (r) => [
      '1 1\n1\n',
      '1 1\n2\n',
      '4 1000\n7 13 91 333\n',
      `50 1000000\n${join(r.ints(50, 1, 1e6))}\n`,
      `50 999983\n${join(r.ints(50, 2, 1000))}\n`,
      `50 999999\n${join(r.ints(50, 1, 500).map((v) => v * 2))}\n`,
      `50 1000000\n${join(Array.from({ length: 50 }, (_, i) => i + 1))}\n`,
    ],
    reference: cpp(`int n, x;
cin >> n >> x;
vector<int> d(x + 1, 1e9);
d[0] = 0;
while (n--) {
    int c;
    cin >> c;
    for (int v = c; v <= x; v++) d[v] = min(d[v], d[v - c] + 1);
}
cout << (d[x] >= 1e9 ? -1 : d[x]) << '\\n';`),
    generator: `import random
random.seed(int(input()))
n = random.randint(1, 4)
print(n, random.randint(1, 30))
print(*[random.randint(1, 12) for _ in range(n)])
`,
  },
  {
    slug: 'loading-the-crates',
    title: 'Loading the crates',
    difficulty: 'medium',
    tags: ['binary search', 'greedy'],
    description:
      '$n$ crates of equipment stand in a row and must be moved by $k$ vans. Each van takes a consecutive group of crates, and every crate must be moved. All vans have the same capacity.\n\nFind the smallest capacity that works.',
    input_format: 'The first line contains $n$ and $k$. The second line contains the weights $w_1, \\dots, w_n$.',
    output_format: 'One integer, the minimum capacity. Vans may stay empty.',
    constraints: '- $1 \\le k \\le n \\le 2 \\cdot 10^5$\n- $1 \\le w_i \\le 10^9$',
    editorial:
      'If a capacity works then every larger one does too, so binary search on the answer. To test a capacity, fill vans greedily: start a new van only when the next crate does not fit. Search between the heaviest crate (nothing smaller can carry it) and the total weight. That is about $47$ passes over the array.',
    solve: (s) => {
      const [, k, ...w] = nums(s) as [number, number, ...number[]];
      let lo = 0;
      let hi = 0;
      for (const x of w) [lo, hi] = [Math.max(lo, x), hi + x];
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        let vans = 1;
        let load = 0;
        for (const x of w) {
          if (load + x > mid) [vans, load] = [vans + 1, 0];
          load += x;
        }
        if (vans <= k) hi = mid;
        else lo = mid + 1;
      }
      return String(lo);
    },
    samples: [{ input: '5 2\n7 2 5 10 8\n', explanation: 'Split as $7+2+5$ and $10+8$.' }, { input: '3 3\n4 4 9\n' }],
    tests: (r) => [
      '1 1\n1000000000\n',
      `200000 1\n${join(Array(200000).fill(1e9))}\n`,
      `200000 200000\n${join(r.ints(200000, 1, 1e9))}\n`,
      `1000 17\n${join(r.ints(1000, 1, 1000))}\n`,
      `200000 333\n${join(r.ints(200000, 1, 1e9))}\n`,
      `200000 2\n${join(r.ints(200000, 1, 1e9))}\n`,
    ],
    reference: cpp(`int n, k;
cin >> n >> k;
vector<ll> w(n);
for (ll &x : w) cin >> x;
ll lo = *max_element(w.begin(), w.end()), hi = accumulate(w.begin(), w.end(), 0LL);
while (lo < hi) {
    ll mid = (lo + hi) / 2, load = 0;
    int vans = 1;
    for (ll x : w) {
        if (load + x > mid) vans++, load = 0;
        load += x;
    }
    if (vans <= k) hi = mid;
    else lo = mid + 1;
}
cout << lo << '\\n';`),
    generator: `import random
random.seed(int(input()))
n = random.randint(1, 7)
print(n, random.randint(1, n))
print(*[random.randint(1, 20) for _ in range(n)])
`,
  },
  {
    slug: 'climbing-the-ladder',
    title: 'Climbing the ladder',
    difficulty: 'medium',
    tags: ['binary search', 'dynamic programming'],
    description:
      'A fencer\'s rating was written down after every tournament. The federation wants to print an advert showing only improvement: delete any number of entries so that the remaining ones, in order, are strictly increasing.\n\nHow many entries can remain at most?',
    input_format: 'The first line contains $n$. The second line contains the ratings $a_1, \\dots, a_n$.',
    output_format: 'The length of the longest strictly increasing subsequence.',
    constraints: '- $1 \\le n \\le 2 \\cdot 10^5$\n- $1 \\le a_i \\le 10^9$',
    editorial:
      'The quadratic DP is too slow. Instead keep $t_\\ell$, the smallest possible last element of an increasing subsequence of length $\\ell$. The array $t$ is always sorted. For each $a_i$ find the first $t_\\ell \\ge a_i$ with binary search and overwrite it, or append if there is none. The answer is the length of $t$.\n\nUse lower bound, not upper bound: equal ratings are not an improvement.',
    solve: (s) => {
      const t: number[] = [];
      for (const x of nums(s).slice(1)) {
        let lo = 0;
        let hi = t.length;
        while (lo < hi) {
          const m = (lo + hi) >> 1;
          if (t[m]! < x) lo = m + 1;
          else hi = m;
        }
        t[lo] = x;
      }
      return String(t.length);
    },
    samples: [{ input: '8\n10 9 2 5 3 7 101 18\n', explanation: 'For example $2, 3, 7, 18$.' }, { input: '3\n7 7 7\n' }],
    tests: (r) => [
      '1\n5\n',
      `1000\n${join(r.ints(1000, 1, 50))}\n`,
      `200000\n${join(Array.from({ length: 200000 }, (_, i) => i + 1))}\n`,
      `200000\n${join(Array.from({ length: 200000 }, (_, i) => 200000 - i))}\n`,
      `200000\n${join(r.ints(200000, 1, 1e9))}\n`,
      `200000\n${join(Array.from({ length: 200000 }, (_, i) => i * 4000 + r.int(1, 2_000_000)))}\n`,
    ],
    reference: cpp(`int n;
cin >> n;
vector<int> t;
for (int x; n-- && cin >> x;) {
    auto it = lower_bound(t.begin(), t.end(), x);
    if (it == t.end()) t.push_back(x);
    else *it = x;
}
cout << t.size() << '\\n';`),
    generator: `import random
random.seed(int(input()))
n = random.randint(1, 9)
print(n)
print(*[random.randint(1, 9) for _ in range(n)])
`,
  },
];
