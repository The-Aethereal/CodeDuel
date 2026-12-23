import { cpp, join, nums, type SeedProblem } from './kit';

export const hard: SeedProblem[] = [
  {
    slug: 'courier-between-salles',
    title: 'Courier between salles',
    difficulty: 'hard',
    tags: ['graphs', 'shortest path', 'heap'],
    description:
      'Fencing clubs are connected by $m$ two-way roads. A courier carries a mask from club $1$ to club $n$. Travelling along road $i$ takes $t_i$ minutes.\n\nExactly once during the trip the courier may call a taxi, which covers one road of their choice in half the time, rounded down. Using the taxi is optional.\n\nFind the fastest possible delivery.',
    input_format: 'The first line contains $n$ and $m$. Each of the next $m$ lines contains $u_i$, $v_i$ and $t_i$.',
    output_format: 'The minimum number of minutes, or `-1` if club $n$ cannot be reached.',
    constraints: '- $1 \\le n \\le 10^5$\n- $0 \\le m \\le 2 \\cdot 10^5$\n- $1 \\le t_i \\le 10^9$\n- Several roads may join the same pair of clubs, and a road may lead back to its own club.',
    editorial:
      'Whether the taxi has been used is part of the state. Build two copies of the graph: in each, roads cost $t$; from the first copy to the second, roads cost $\\lfloor t/2 \\rfloor$. Run Dijkstra from $(1, \\text{unused})$ and take the better of $(n, \\text{unused})$ and $(n, \\text{used})$.\n\nFinding the plain shortest path and halving its longest road is wrong, because the best route *with* a taxi can be a different one.\n\nThe complexity is $O((n + m) \\log n)$. Distances reach $10^{14}$, so use 64-bit integers.',
    time_limit_ms: 2500,
    solve: (s) => {
      const v = nums(s);
      const n = v[0]!;
      const m = v[1]!;
      const head = new Int32Array(n + 1).fill(-1);
      const nxt = new Int32Array(2 * m);
      const to = new Int32Array(2 * m);
      const w = new Float64Array(2 * m);
      for (let i = 0; i < m; i++) {
        const [a, b, t] = [v[2 + 3 * i]!, v[3 + 3 * i]!, v[4 + 3 * i]!];
        for (const [k, x, y] of [[2 * i, a, b], [2 * i + 1, b, a]] as const) {
          to[k] = y;
          w[k] = t;
          nxt[k] = head[x]!;
          head[x] = k;
        }
      }
      const dist = new Float64Array(2 * (n + 1)).fill(Infinity);
      const heap: [number, number][] = [];
      const push = (d: number, x: number) => {
        let i = heap.push([d, x]) - 1;
        while (i > 0 && heap[(i - 1) >> 1]![0] > heap[i]![0]) {
          const p = (i - 1) >> 1;
          [heap[p], heap[i]] = [heap[i]!, heap[p]!];
          i = p;
        }
      };
      const pop = () => {
        const top = heap[0]!;
        const last = heap.pop()!;
        if (heap.length) {
          heap[0] = last;
          for (let i = 0; ; ) {
            let c = 2 * i + 1;
            if (c >= heap.length) break;
            if (c + 1 < heap.length && heap[c + 1]![0] < heap[c]![0]) c++;
            if (heap[i]![0] <= heap[c]![0]) break;
            [heap[i], heap[c]] = [heap[c]!, heap[i]!];
            i = c;
          }
        }
        return top;
      };
      dist[2] = 0;
      push(0, 2);
      while (heap.length) {
        const [d, state] = pop();
        if (d > dist[state]!) continue;
        const used = state & 1;
        for (let e = head[state >> 1]!; e !== -1; e = nxt[e]!) {
          const relax = (nd: number, ns: number) => {
            if (nd < dist[ns]!) {
              dist[ns] = nd;
              push(nd, ns);
            }
          };
          relax(d + w[e]!, 2 * to[e]! + used);
          if (!used) relax(d + Math.floor(w[e]! / 2), 2 * to[e]! + 1);
        }
      }
      const best = Math.min(dist[2 * n]!, dist[2 * n + 1]!);
      return best === Infinity ? '-1' : String(best);
    },
    samples: [
      {
        input: '4 4\n1 2 3\n2 4 3\n1 3 1\n3 4 9\n',
        explanation: 'Walking costs $6$. With a taxi, $3 + \\lfloor 3/2 \\rfloor = 4$ through club 2 beats $1 + \\lfloor 9/2 \\rfloor = 5$ through club 3.',
      },
      { input: '2 0\n' },
    ],
    tests: (r) => {
      const gen = (n: number, m: number, max: number, chain: boolean) => {
        const e: string[] = [];
        if (chain) for (let i = 1; i < n && e.length < m; i++) e.push(`${i} ${i + 1} ${r.int(1, max)}`);
        while (e.length < m) e.push(`${r.int(1, n)} ${r.int(1, n)} ${r.int(1, max)}`);
        return `${n} ${m}\n${e.join('\n')}\n`;
      };
      return [
        '1 0\n',
        '1 1\n1 1 5\n',
        '2 2\n1 2 9\n1 2 7\n',
        '3 3\n1 2 10\n2 3 10\n1 3 30\n',
        gen(8, 14, 20, true),
        gen(1000, 3000, 1000, true),
        gen(100000, 99999, 1e9, true),
        gen(100000, 200000, 1e9, true),
        gen(100000, 200000, 1e9, false),
        gen(500, 200000, 1e9, false),
      ];
    },
    reference: cpp(`int n, m;
cin >> n >> m;
vector<vector<pair<int, ll>>> g(n);
while (m--) {
    int u, v;
    ll t;
    cin >> u >> v >> t;
    g[--u].push_back({--v, t});
    g[v].push_back({u, t});
}
vector<array<ll, 2>> d(n, {LLONG_MAX, LLONG_MAX});
priority_queue<tuple<ll, int, int>, vector<tuple<ll, int, int>>, greater<>> q;
auto relax = [&](ll c, int v, int used) {
    if (c < d[v][used]) d[v][used] = c, q.push({c, v, used});
};
relax(0, 0, 0);
while (!q.empty()) {
    auto [c, u, used] = q.top();
    q.pop();
    if (c > d[u][used]) continue;
    for (auto [v, t] : g[u]) {
        relax(c + t, v, used);
        if (!used) relax(c + t / 2, v, 1);
    }
}
ll best = min(d[n - 1][0], d[n - 1][1]);
cout << (best == LLONG_MAX ? -1 : best) << '\\n';`),
    generator: `import random
random.seed(int(input()))
n = random.randint(1, 5)
m = random.randint(0, 8)
print(n, m)
for _ in range(m):
    print(random.randint(1, n), random.randint(1, n), random.randint(1, 15))
`,
  },
  {
    slug: 'shifting-morale',
    title: 'Shifting morale',
    difficulty: 'hard',
    tags: ['segment tree', 'data structures'],
    description:
      '$n$ fencers sit on a bench, each with a morale value. Two kinds of events happen:\n\n- `1 l r x`: a speech changes the morale of everyone from seat $l$ to seat $r$ by $x$, which may be negative.\n- `2 l r`: the captain asks for the highest morale from seat $l$ to seat $r$.\n\nAnswer every question.',
    input_format: 'The first line contains $n$ and $q$. The second line contains the initial morale $a_1, \\dots, a_n$. Each of the next $q$ lines describes an event.',
    output_format: 'One line for each event of the second kind.',
    constraints: '- $1 \\le n, q \\le 2 \\cdot 10^5$\n- $1 \\le l \\le r \\le n$\n- $-10^9 \\le a_i, x \\le 10^9$\n- At least one event is a question.',
    editorial:
      'Use a segment tree that stores the maximum of each node plus a pending addition for its whole range. Adding to a fully covered node changes its maximum by $x$ and its pending value by $x$, without visiting the children.\n\nYou do not even have to push the pending values down: store in every node $\\text{max} = \\text{add} + \\max(\\text{left}, \\text{right})$ and, while answering a question, add the `add` of each node you pass on the way. Every operation is $O(\\log n)$, and values fit in 64 bits.',
    time_limit_ms: 2500,
    solve: (s) => {
      const v = nums(s);
      const n = v[0]!;
      const q = v[1]!;
      let size = 1;
      while (size < n) size *= 2;
      const mx = new Float64Array(2 * size).fill(-Infinity);
      const add = new Float64Array(2 * size);
      for (let i = 0; i < n; i++) mx[size + i] = v[2 + i]!;
      for (let i = size - 1; i > 0; i--) mx[i] = Math.max(mx[2 * i]!, mx[2 * i + 1]!);
      const update = (o: number, L: number, R: number, l: number, r: number, x: number) => {
        if (r < L || R < l) return;
        if (l <= L && R <= r) {
          mx[o]! += x;
          add[o]! += x;
          return;
        }
        const m = (L + R) >> 1;
        update(2 * o, L, m, l, r, x);
        update(2 * o + 1, m + 1, R, l, r, x);
        mx[o] = add[o]! + Math.max(mx[2 * o]!, mx[2 * o + 1]!);
      };
      const query = (o: number, L: number, R: number, l: number, r: number): number => {
        if (r < L || R < l) return -Infinity;
        if (l <= L && R <= r) return mx[o]!;
        const m = (L + R) >> 1;
        return add[o]! + Math.max(query(2 * o, L, m, l, r), query(2 * o + 1, m + 1, R, l, r));
      };
      const out: number[] = [];
      for (let p = 2 + n, i = 0; i < q; i++) {
        const [t, l, r] = [v[p]!, v[p + 1]! - 1, v[p + 2]! - 1];
        if (t === 1) {
          update(1, 0, size - 1, l, r, v[p + 3]!);
          p += 4;
        } else {
          out.push(query(1, 0, size - 1, l, r));
          p += 3;
        }
      }
      return out.join('\n');
    },
    samples: [{ input: '5 4\n1 2 3 4 5\n2 1 3\n1 1 2 5\n2 1 3\n2 4 5\n', explanation: 'After the speech the bench is $6, 7, 3, 4, 5$.' }],
    tests: (r) => {
      const gen = (n: number, q: number, max: number, wide: boolean) => {
        const ev = Array.from({ length: q }, (_, i) => {
          let l = r.int(1, n);
          let h = r.int(1, n);
          if (wide) [l, h] = [r.int(1, Math.min(n, 5)), r.int(Math.max(1, n - 5), n)];
          if (l > h) [l, h] = [h, l];
          return i < q - 1 && r.next() < 0.5 ? `1 ${l} ${h} ${r.int(-max, max)}` : `2 ${l} ${h}`;
        });
        return `${n} ${q}\n${join(r.ints(n, -max, max))}\n${ev.join('\n')}\n`;
      };
      return ['1 1\n-7\n2 1 1\n', gen(6, 12, 10, false), gen(1000, 1000, 1e6, false), gen(200000, 200000, 1e9, false), gen(200000, 200000, 1e9, true), gen(1, 200000, 1e9, false)];
    },
    reference: cpp(
      `int n, q;
cin >> n >> q;
sz = bit_ceil(unsigned(n));
mx.assign(2 * sz, LLONG_MIN / 4);
add.assign(2 * sz, 0);
for (int i = 0; i < n; i++) cin >> mx[sz + i];
for (int i = sz - 1; i; i--) mx[i] = max(mx[2 * i], mx[2 * i + 1]);
while (q--) {
    int t, l, r;
    cin >> t >> l >> r;
    if (t == 1) {
        ll x;
        cin >> x;
        update(1, 1, sz, l, r, x);
    } else cout << query(1, 1, sz, l, r) << '\\n';
}`,
      `int sz;
vector<ll> mx, add;

void update(int o, int L, int R, int l, int r, ll x) {
    if (r < L || R < l) return;
    if (l <= L && R <= r) { mx[o] += x, add[o] += x; return; }
    int m = (L + R) / 2;
    update(2 * o, L, m, l, r, x);
    update(2 * o + 1, m + 1, R, l, r, x);
    mx[o] = add[o] + max(mx[2 * o], mx[2 * o + 1]);
}

ll query(int o, int L, int R, int l, int r) {
    if (r < L || R < l) return LLONG_MIN / 4;
    if (l <= L && R <= r) return mx[o];
    int m = (L + R) / 2;
    return add[o] + max(query(2 * o, L, m, l, r), query(2 * o + 1, m + 1, R, l, r));
}`,
    ),
    generator: `import random
random.seed(int(input()))
n, q = random.randint(1, 5), random.randint(1, 6)
print(n, q)
print(*[random.randint(-9, 9) for _ in range(n)])
for i in range(q):
    l, r = sorted(random.randint(1, n) for _ in range(2))
    if i < q - 1 and random.random() < 0.5:
        print(1, l, r, random.randint(-9, 9))
    else:
        print(2, l, r)
`,
  },
  {
    slug: 'the-largest-banner',
    title: 'The largest banner',
    difficulty: 'hard',
    tags: ['stack', 'monotonic stack'],
    description:
      'The back wall of the hall is made of $n$ panels standing side by side, each one metre wide. Panel $i$ is $h_i$ metres tall. A sponsor wants to hang the largest possible rectangular banner that lies entirely on the panels, with its sides horizontal and vertical.\n\nFind its area.',
    input_format: 'The first line contains $n$. The second line contains $h_1, \\dots, h_n$.',
    output_format: 'One integer, the largest area.',
    constraints: '- $1 \\le n \\le 10^6$\n- $0 \\le h_i \\le 10^9$',
    editorial:
      'The best banner is as tall as its shortest panel. So for every panel find how far it extends left and right without meeting a shorter one, and take the best $h_i \\cdot \\text{width}$.\n\nA stack of panels with increasing height finds all these borders in one pass. When a panel $j$ is shorter than the top of the stack, the top can extend no further right than $j - 1$ and no further left than just after the element below it. Pop it and evaluate its area. A final panel of height $0$ empties the stack. Each index is pushed and popped once, so this is $O(n)$. Areas reach $10^{15}$.',
    solve: (s) => {
      const h = nums(s).slice(1);
      h.push(0);
      const st: number[] = [];
      let best = 0;
      h.forEach((x, j) => {
        while (st.length && h[st.at(-1)!]! >= x) {
          const height = h[st.pop()!]!;
          best = Math.max(best, height * (j - (st.length ? st.at(-1)! + 1 : 0)));
        }
        st.push(j);
      });
      return String(best);
    },
    samples: [
      { input: '6\n2 1 5 6 2 3\n', explanation: 'Panels 3 and 4 hold a banner $5$ tall and $2$ wide.' },
      { input: '1\n0\n' },
    ],
    tests: (r) => [
      '4\n4 4 4 4\n',
      '5\n5 4 3 2 1\n',
      `1000\n${join(r.ints(1000, 0, 100))}\n`,
      `1000000\n${join(Array(1_000_000).fill(1e9))}\n`,
      `1000000\n${join(Array.from({ length: 1_000_000 }, (_, i) => i))}\n`,
      `500000\n${join(r.ints(500_000, 0, 1e9))}\n`,
      `500000\n${join(Array.from({ length: 500_000 }, (_, i) => 1_000_000 - 2 * i))}\n`,
    ],
    reference: cpp(`int n;
cin >> n;
vector<ll> h(n + 1);
for (int i = 0; i < n; i++) cin >> h[i];
vector<int> st;
ll best = 0;
for (int j = 0; j <= n; j++) {
    while (!st.empty() && h[st.back()] >= h[j]) {
        ll height = h[st.back()];
        st.pop_back();
        best = max(best, height * (j - (st.empty() ? 0 : st.back() + 1)));
    }
    st.push_back(j);
}
cout << best << '\\n';`),
    generator: `import random
random.seed(int(input()))
n = random.randint(1, 7)
print(n)
print(*[random.randint(0, 8) for _ in range(n)])
`,
  },
  {
    slug: 'upsets-on-the-scoreboard',
    title: 'Upsets on the scoreboard',
    difficulty: 'hard',
    tags: ['divide and conquer', 'fenwick tree', 'sorting'],
    description:
      'Before the tournament $n$ fencers were seeded $1$ to $n$ by strength $p_i$; the final table lists them in finishing order. A pair is an *upset* if the fencer who finished earlier has the *strictly larger* number $p$.\n\nThe organisers may cancel one fencer\'s result, which removes them from the table. They want the number of upsets to be as small as possible.\n\nPrint the number of upsets that remain.',
    input_format: 'The first line contains $n$. The second line contains $p_1, \\dots, p_n$ in finishing order. Values may repeat.',
    output_format: 'The minimum number of upsets after removing exactly one fencer.',
    constraints: '- $1 \\le n \\le 2 \\cdot 10^5$\n- $1 \\le p_i \\le 10^9$',
    editorial:
      'Let $c_i$ be the number of upsets that involve fencer $i$: larger values before it plus smaller values after it. Removing $i$ removes exactly $c_i$ upsets, so the answer is $\\text{total} - \\max_i c_i$, where $\\text{total} = \\frac{1}{2} \\sum c_i$.\n\nCompress the values and sweep with a Fenwick tree: a left-to-right pass counts the larger values before each position, a right-to-left pass the smaller values after it. The total can approach $2 \\cdot 10^{10}$, which does not fit in 32 bits.',
    solve: (s) => {
      const a = nums(s).slice(1);
      const rank = new Map([...new Set(a)].sort((x, y) => x - y).map((x, i) => [x, i + 1]));
      const m = rank.size;
      const c = new Float64Array(a.length);
      const sweep = (order: number[], count: (tree: Int32Array, r: number, seen: number) => number) => {
        const tree = new Int32Array(m + 1);
        order.forEach((i, seen) => {
          const r = rank.get(a[i]!)!;
          c[i]! += count(tree, r, seen);
          for (let k = r; k <= m; k += k & -k) tree[k]!++;
        });
      };
      const prefix = (tree: Int32Array, k: number) => {
        let t = 0;
        for (; k > 0; k -= k & -k) t += tree[k]!;
        return t;
      };
      const idx = a.map((_, i) => i);
      sweep(idx, (t, r, seen) => seen - prefix(t, r));
      sweep([...idx].reverse(), (t, r) => prefix(t, r - 1));
      let sum = 0;
      let max = 0;
      for (const x of c) [sum, max] = [sum + x, Math.max(max, x)];
      return String(sum / 2 - max);
    },
    samples: [
      { input: '4\n3 1 2 4\n', explanation: 'Fencer 3 causes both upsets; without them the table is in order.' },
      { input: '5\n5 4 3 2 1\n' },
    ],
    tests: (r) => [
      '1\n9\n',
      '3\n2 2 2\n',
      `1000\n${join(r.ints(1000, 1, 100))}\n`,
      `200000\n${join(Array.from({ length: 200000 }, (_, i) => 200000 - i))}\n`,
      `200000\n${join(r.ints(200000, 1, 1e9))}\n`,
      `200000\n${join(r.ints(200000, 1, 3))}\n`,
    ],
    reference: cpp(`int n;
cin >> n;
vector<int> a(n);
for (int &x : a) cin >> x;
vector<int> v = a;
sort(v.begin(), v.end());
v.erase(unique(v.begin(), v.end()), v.end());
for (int &x : a) x = lower_bound(v.begin(), v.end(), x) - v.begin() + 1;
vector<ll> c(n);
int m = v.size();
vector<int> t;
auto add = [&](int k) { for (; k <= m; k += k & -k) t[k]++; };
auto sum = [&](int k) { int s = 0; for (; k; k -= k & -k) s += t[k]; return s; };
t.assign(m + 1, 0);
for (int i = 0; i < n; i++) c[i] += i - sum(a[i]), add(a[i]);
t.assign(m + 1, 0);
for (int i = n - 1; i >= 0; i--) c[i] += sum(a[i] - 1), add(a[i]);
cout << accumulate(c.begin(), c.end(), 0LL) / 2 - *max_element(c.begin(), c.end()) << '\\n';`),
    generator: `import random
random.seed(int(input()))
n = random.randint(1, 7)
print(n)
print(*[random.randint(1, 6) for _ in range(n)])
`,
  },
];
