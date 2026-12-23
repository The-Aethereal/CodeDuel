import { nums } from '../kit';
import { line, type LibraryProblem } from './define';

const row = (xs: readonly (number | string)[]) => `${xs.join(' ')}\n`;
const rows = (xs: readonly (readonly (number | string)[])[]) => xs.map(row).join('');
const make = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i));

export const sorted5: LibraryProblem[] = [
  {
    slug: 'the-round-dance',
    title: 'The round dance',
    level: 'easy',
    tags: ['sorting', 'greedy'],
    text: String.raw`For a folk dance, $n$ dancers form a circle and everybody holds hands with both neighbours. Holding hands is uncomfortable if two neighbours differ a lot in height, so the dance teacher looks for an arrangement in which the **largest** height difference between two neighbours is as small as possible.

How small can it be?`,
    input: String.raw`The first line contains $n$. The second line contains the heights $h_1, \dots, h_n$.`,
    output: 'The smallest possible value of the largest difference between neighbours in the circle.',
    limits: String.raw`- $3 \le n \le 3 \cdot 10^4$
- $1 \le h_i \le 10^9$`,
    editorial: String.raw`Sort the heights. In a row the sorted order would be ideal, but a circle must also come back from the tallest dancer to the shortest. So go up on one side and down on the other: put the dancers 1, 3, 5, ... of the sorted order on the way up and the others on the way down. Neighbours are then two places apart in the sorted order, except at the two ends, where they are one place apart. The largest difference is the maximum of $h_{i+2} - h_i$.

Nothing better exists. Take any $i$ and remove dancer $i + 1$ of the sorted order from the circle. What is left is still a connected chain, and it contains dancers with height at most $h_i$ and dancers with height at least $h_{i+2}$. Somewhere in the chain two neighbours come from different groups, and they differ by at least $h_{i+2} - h_i$.

So the answer is this maximum, in $O(n \log n)$. Closing the circle in plain sorted order gives $h_n - h_1$, which is the usual wrong answer.`,
    solve: (s) => {
      const [n, ...h] = nums(s) as [number, ...number[]];
      h.sort((a, b) => a - b);
      // Build the circle and measure it.
      const circle = [...h.filter((_, i) => i % 2 === 0), ...h.filter((_, i) => i % 2 === 1).reverse()];
      return String(circle.reduce((worst, x, i) => Math.max(worst, Math.abs(x - circle[(i + 1) % n]!)), 0));
    },
    brute: (s) => {
      const [n, ...h] = nums(s) as [number, ...number[]];
      const go = (at: number, used: number): number => {
        if (used === (1 << n) - 1) return Math.abs(h[at]! - h[0]!);
        let best = Infinity;
        for (let i = 0; i < n; i++) if (!((used >> i) & 1)) best = Math.min(best, Math.max(Math.abs(h[at]! - h[i]!), go(i, used | (1 << i))));
        return best;
      };
      return String(go(0, 1));
    },
    samples: [
      ['5\n150 180 160 172 165\n', 'In the circle 150, 160, 172, 180, 165 the differences are 10, 12, 8, 15 and 15.'],
      ['3\n1 1 1\n'],
    ],
    small: (r) => {
      const n = r.int(3, 7);
      return line(n) + row(r.ints(n, 1, 20));
    },
    tests: (r) => {
      const n = 30_000;
      return [
        '3\n1 1000000000 1\n',
        '4\n1 1 9 9\n',
        '4\n1 1 1 9\n',
        '6\n10 20 30 40 50 60\n',
        line(1001) + row(r.ints(1001, 1, 1e6)),
        line(n) + row(make(n, (i) => 5 * (n - i))),
        line(n) + row(make(n, (i) => (i % 2 ? 1e9 - i : i + 1))),
        line(n - 1) + row(r.ints(n - 1, 1, 1e9)),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<int> h(n);
for (auto &x : h) cin >> x;
sort(h.begin(), h.end());
int worst = 0;
for (int i = 0; i + 2 < n; i++) worst = max(worst, h[i + 2] - h[i]);
cout << worst << '\n';`,
  },
  {
    slug: 'a-suitcase-within-limits',
    title: 'A suitcase within limits',
    level: 'medium',
    tags: ['offline queries', 'fenwick tree', 'sorting'],
    text: String.raw`A shop sells $n$ suitcases. Suitcase $i$ weighs $w_i$ hectograms when empty and costs $p_i$ coins. Every customer has an airline with its own weight limit, and superstitious ideas about price: customer $j$ looks only at suitcases with a weight of **at most** $W_j$ and wants the $k_j$-th cheapest of them.

What does each customer pay? Suitcases with equal prices count separately, and nothing is ever sold out.`,
    input: String.raw`The first line contains $n$ and $q$. Each of the next $n$ lines contains $w_i$ and $p_i$. Each of the next $q$ lines contains $W_j$ and $k_j$.`,
    output: 'One line per customer: the price of the suitcase, or `-1` if there are fewer than $k_j$ suitcases within the limit.',
    limits: String.raw`- $1 \le n \le 5 \cdot 10^4$
- $1 \le q \le 4 \cdot 10^4$
- $1 \le w_i, W_j \le 1000$
- $1 \le p_i \le 10^5$
- $1 \le k_j \le n$`,
    editorial: String.raw`The answers do not depend on the order of the customers, so serve them in increasing order of their limit $W$. Then suitcases are only ever added, each one as soon as its weight is allowed, and none has to be taken away.

What is needed is a collection of prices that supports "insert" and "$k$-th smallest". Keep a Fenwick tree with the number of suitcases for every price. The $k$-th smallest price is the first position whose prefix sum reaches $k$. Find it by binary search, or by walking down the powers of two in a single $O(\log P)$ pass, where $P$ is the largest price. If fewer than $k$ suitcases have been inserted, the answer is $-1$. Finally print the answers in the original order.

The total is $O((n + q) \log P)$ plus sorting. Filtering and scanning the list for each customer takes $2 \cdot 10^9$ steps. Two heaps do not help, because $k$ jumps around. If the answers had to be given at once, a persistent segment tree or a wavelet tree would do the same job.`,
    solve: (s) => {
      const [n, q, ...v] = nums(s) as [number, number, ...number[]];
      const byPrice = make(n, (i) => i).sort((a, b) => v[2 * a + 1]! - v[2 * b + 1]!);
      // Blocks of suitcases in order of price; within a block, how many weigh at most W.
      const B = 512;
      const upTo = make(Math.ceil(n / B), (b) => {
        const c = new Int32Array(1001);
        for (const i of byPrice.slice(b * B, b * B + B)) c[v[2 * i]!]!++;
        for (let w = 1; w <= 1000; w++) c[w]! += c[w - 1]!;
        return c;
      });
      return make(q, (j) => {
        const W = v[2 * n + 2 * j]!;
        let k = v[2 * n + 2 * j + 1]!;
        let b = 0;
        while (b < upTo.length && upTo[b]![W]! < k) k -= upTo[b++]![W]!;
        if (b === upTo.length) return -1;
        let at = b * B;
        for (; ; at++) if (v[2 * byPrice[at]!]! <= W && --k === 0) return v[2 * byPrice[at]! + 1]!;
      }).join('\n');
    },
    brute: (s) => {
      const [n, q, ...v] = nums(s) as [number, number, ...number[]];
      return make(q, (j) => make(n, (i) => i).filter((i) => v[2 * i]! <= v[2 * n + 2 * j]!).map((i) => v[2 * i + 1]!).sort((a, b) => a - b)[v[2 * n + 2 * j + 1]! - 1] ?? -1).join('\n');
    },
    samples: [
      ['4 3\n30 80\n22 120\n45 50\n25 80\n30 2\n30 3\n24 2\n', 'Up to 30 hectograms there are the prices 80, 80 and 120. Up to 24 there is only one suitcase.'],
      ['1 1\n5 7\n4 1\n'],
    ],
    small: (r) => {
      const [n, q] = [r.int(1, 7), r.int(1, 6)];
      return line(n, q) + rows(make(n, () => [r.int(1, 9), r.int(1, 12)])) + rows(make(q, () => [r.int(1, 10), r.int(1, n)]));
    },
    tests: (r) => {
      const big = (n: number, q: number, w: number, p: number, k: number) => line(n, q) + rows(make(n, () => [r.int(1, w), r.int(1, p)])) + rows(make(q, () => [r.int(1, w), r.int(1, k)]));
      return [
        '1 2\n1000 100000\n1000 1\n999 1\n',
        '3 3\n5 9\n5 9\n5 9\n5 3\n5 1\n4 1\n',
        '3 3\n1 3\n2 2\n3 1\n1 1\n2 1\n3 1\n',
        big(100, 100, 50, 1000, 60),
        big(5000, 5000, 1000, 1e5, 2000),
        big(5000, 5000, 1000, 5, 5000),
        big(50_000, 40_000, 1000, 1e5, 50_000),
      ];
    },
    ref: String.raw`const int P = 1 << 17;
int n, q;
cin >> n >> q;
vector<pair<int, int>> a(n);
for (auto &[w, p] : a) cin >> w >> p;
sort(a.begin(), a.end());
vector<array<int, 3>> c(q);
for (int j = 0; j < q; j++) cin >> c[j][0] >> c[j][1], c[j][2] = j;
sort(c.begin(), c.end());
vector<int> t(P + 1), ans(q);
int in = 0;
for (auto [W, k, j] : c) {
    for (; in < n && a[in].first <= W; in++) for (int i = a[in].second; i <= P; i += i & -i) t[i]++;
    if (k > in) { ans[j] = -1; continue; }
    int at = 0;
    for (int b = P / 2; b; b >>= 1) if (t[at + b] < k) at += b, k -= t[at];
    ans[j] = at + 1;
}
for (int x : ans) cout << x << '\n';`,
  },
  {
    slug: 'the-djs-patchwork',
    title: "The DJ's patchwork",
    level: 'hard',
    tags: ['trie', 'greedy', 'hashing', 'string matching'],
    text: String.raw`A DJ wants to play an anthem, but does not own it. The anthem is a string $T$ of notes, written as lowercase letters. He does own $n$ records, each of which holds a string of notes. A record can be started only **at its beginning**, but it can be stopped after any note, and then the next record starts at once. The same record may be used again and again.

With how many starts of a record can he play exactly the anthem, at least?`,
    input: String.raw`The first line contains the anthem $T$. The second line contains $n$. Each of the next $n$ lines contains the notes of one record.`,
    output: 'The smallest number of starts, or `-1` if the anthem cannot be played with these records.',
    limits: String.raw`- $1 \le |T| \le 2 \cdot 10^5$
- $1 \le n \le 10^4$
- The records have at most $2 \cdot 10^5$ notes in total`,
    editorial: String.raw`Let $d_j$ be the smallest number of starts for the first $j$ notes. Since a record can be stopped earlier, dropping the last note never costs more, so $d$ **never decreases**. Hence the last piece should be as long as possible: with $\ell_j$ the length of the longest beginning of a record that ends exactly at note $j$ of the anthem, $d_j = d_{j - \ell_j} + 1$. If $\ell_j = 0$, note $j$ cannot be played at all and the answer is $-1$.

The Aho-Corasick automaton of the records delivers exactly these numbers: after reading $j$ letters it is in the trie node of the longest suffix that is a beginning of some record, and $\ell_j$ is the depth of this node. That gives $O(|T| + \text{total length})$.

A second way: from each position find the longest playable piece by binary search with hashes of all beginnings, then jump greedily, always choosing the start that reaches farthest.

Walking down the trie from each position is correct, but quadratic when both the anthem and a record are long runs of one note.`,
    solve: (s) => {
      const [t, , ...records] = s.trim().split('\n') as [string, string, ...string[]];
      const [P1, P2, B1, B2] = [94_906_249, 94_906_151, 1_000_003, 777_743];
      const hash = (w: string) => {
        const [a, b] = [new Float64Array(w.length + 1), new Float64Array(w.length + 1)];
        for (let i = 0; i < w.length; i++) {
          a[i + 1] = (a[i]! * B1 + w.charCodeAt(i)) % P1;
          b[i + 1] = (b[i]! * B2 + w.charCodeAt(i)) % P2;
        }
        return [a, b] as const;
      };
      const known = new Set<number>();
      let longest = 0;
      for (const w of records) {
        const [a, b] = hash(w);
        for (let i = 1; i <= w.length; i++) known.add(a[i]! * P2 + b[i]!);
        longest = Math.max(longest, w.length);
      }
      const n = t.length;
      const [a, b] = hash(t);
      const [pa, pb] = [new Float64Array(n + 1).fill(1), new Float64Array(n + 1).fill(1)];
      for (let i = 1; i <= n; i++) {
        pa[i] = (pa[i - 1]! * B1) % P1;
        pb[i] = (pb[i - 1]! * B2) % P2;
      }
      const piece = (i: number, len: number) => {
        const x = (a[i + len]! - ((a[i]! * pa[len]!) % P1) + P1) % P1;
        const y = (b[i + len]! - ((b[i]! * pb[len]!) % P2) + P2) % P2;
        return known.has(x * P2 + y);
      };
      // Jump game: farthest end reachable with one more start.
      let [starts, end, far] = [0, 0, 0];
      for (let i = 0; i < n; i++) {
        let [lo, hi] = [0, Math.min(longest, n - i)];
        while (lo < hi) {
          const m = (lo + hi + 1) >> 1;
          if (piece(i, m)) lo = m;
          else hi = m - 1;
        }
        far = Math.max(far, i + lo);
        if (i === end) {
          if (far === i) return '-1';
          starts++;
          end = far;
        }
      }
      return String(starts);
    },
    brute: (s) => {
      const [t, , ...records] = s.trim().split('\n') as [string, string, ...string[]];
      const d = [0];
      for (let j = 1; j <= t.length; j++) d.push(Math.min(...make(j, (i) => (records.some((w) => w.startsWith(t.slice(i, j))) ? d[i]! + 1 : Infinity))));
      return String(d[t.length] === Infinity ? -1 : d[t.length]);
    },
    samples: [
      ['abcabdab\n3\nabd\nbcab\ncc\n', 'Play `a` from the first record, `bcab` from the second, then `d` is needed, but no record begins with it. Better: `ab`, `c`, `abd`, `ab`, which are four starts.'],
      ['doremi\n2\ndore\nre\n', 'No record begins with m.'],
    ],
    small: (r) => {
      const n = r.int(1, 4);
      return `${r.string(r.int(1, 10), r.pick(['ab', 'aab']))}\n${n}\n${make(n, () => `${r.string(r.int(1, 5), 'ab')}\n`).join('')}`;
    },
    tests: (r) => {
      const n = 200_000;
      const list = (t: string, w: string[]) => `${t}\n${w.length}\n${w.map((x) => `${x}\n`).join('')}`;
      const song = r.string(60_000, 'abc');
      const cut = (count: number, len: number) => make(count, () => {
        const i = r.int(0, song.length - len);
        return song.slice(i, i + r.int(1, len));
      });
      return [
        'a\n1\na\n',
        'a\n1\nb\n',
        'aaaaa\n1\naa\n',
        'ab\n2\nabc\nb\n',
        list(r.string(300, 'ab'), ['ab', 'ba', 'aabb', 'bbb', 'abab']),
        list('a'.repeat(n), ['a'.repeat(70_000)]),
        list(`${'a'.repeat(99_990)}b${'a'.repeat(50_000)}`, [`${'a'.repeat(50_000)}c`, 'ba']),
        list(song, [...cut(2000, 60), 'a', 'b', 'c']),
        list(song.slice(0, 40_000), [...cut(10, 9000), 'ab', 'ca', 'bc']),
        list(`${song.slice(0, 30_000)}d`, ['abc', 'bca', 'cab', song.slice(0, 20_000)]),
      ];
    },
    ref: String.raw`string s;
int n;
cin >> s >> n;
vector<array<int, 26>> t(1);
vector<int> depth(1), link(1);
while (n--) {
    string w;
    cin >> w;
    int u = 0;
    for (char c : w) {
        if (!t[u][c - 'a']) {
            int id = t.size();
            t[u][c - 'a'] = id;
            depth.push_back(depth[u] + 1);
            t.push_back({});
        }
        u = t[u][c - 'a'];
    }
}
link.resize(t.size());
queue<int> q;
for (int v : t[0]) if (v) q.push(v);
while (!q.empty()) {
    int u = q.front();
    q.pop();
    for (int c = 0; c < 26; c++) {
        int &v = t[u][c], w = t[link[u]][c];
        if (v) link[v] = w, q.push(v);
        else v = w;
    }
}
vector<int> d(s.size() + 1);
for (int j = 1, u = 0; j <= (int)s.size(); j++) {
    u = t[u][s[j - 1] - 'a'];
    if (!u) {
        cout << "-1\n";
        return 0;
    }
    d[j] = d[j - depth[u]] + 1;
}
cout << d.back() << '\n';`,
  },
  {
    slug: 'one-extra-weight',
    title: 'One extra weight',
    level: 'easy',
    tags: ['greedy', 'sorting'],
    text: String.raw`A spice merchant weighs with a balance: the goods lie on one pan, and some of his weights go on the other. With his $n$ weights he wants to be able to weigh out **every** integer amount from $1$ up to $R$ grams, where $R$ should be as large as possible.

Before the market opens he may buy one additional weight of any integer number of grams. What is the largest $R$ he can reach?`,
    input: String.raw`The first line contains $n$. The second line contains the weights $w_1, \dots, w_n$ in grams.`,
    output: String.raw`The largest $R$ such that all amounts $1, 2, \dots, R$ can be weighed out after buying the best additional weight.`,
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $1 \le w_i \le 10^9$`,
    editorial: String.raw`First forget the purchase. Sort the weights and suppose that the ones used so far can form every amount from $0$ to $r$. If the next weight $w$ is at most $r + 1$, then all amounts up to $r + w$ are possible. If it is larger, the amount $r + 1$ is out of reach for good, because all remaining weights are too heavy.

This is where the purchase belongs. To get past $r + 1$ the new weight must be at most $r + 1$, and the heaviest of these helps the most: buying exactly $r + 1$ extends the range to $2r + 1$. A lighter one gives less, and a heavier one leaves the gap open. Then continue with the same weights, and stop at the **second** gap. If no gap appears at all, buy $r + 1$ at the end, which again gives $2r + 1$.

Sorting costs $O(n \log n)$ and the walk is linear. If the smallest weight is larger than 1, the first gap comes at once, with $r = 0$, and the purchase is a weight of 1.`,
    solve: (s) => {
      const [, ...w] = nums(s);
      const reach = (a: number[]) => {
        let r = 0;
        for (const x of [...a].sort((p, q) => p - q)) {
          if (x > r + 1) break;
          r += x;
        }
        return r;
      };
      return String(reach([...w, reach(w) + 1]));
    },
    brute: (s) => {
      const [, ...w] = nums(s);
      const total = w.reduce((a, b) => a + b, 0);
      let best = 0;
      for (let extra = 1; extra <= total + 1; extra++) {
        let sums = new Set([0]);
        for (const x of [...w, extra]) sums = new Set([...sums, ...[...sums].map((y) => y + x)]);
        let r = 0;
        while (sums.has(r + 1)) r++;
        best = Math.max(best, r);
      }
      return String(best);
    },
    samples: [
      ['4\n1 12 2 30\n', 'With 1 and 2 he gets up to 3. A new weight of 4 extends this to 7, but 8 is still impossible: the next weight is 12.'],
      ['3\n2 3 5\n', 'He buys a weight of 1 and can then weigh everything up to 11.'],
      ['2\n1 1\n', 'A weight of 3 gives everything up to 5.'],
    ],
    small: (r) => {
      const n = r.int(1, 5);
      return line(n) + row(r.ints(n, 1, r.pick([4, 9, 14])));
    },
    tests: (r) => {
      const n = 30_000;
      return [
        '1\n1\n',
        '1\n1000000000\n',
        '2\n1 3\n',
        '3\n1 4 8\n',
        '4\n1 2 9 17\n',
        line(30) + row(make(30, (i) => 2 ** i)),
        line(29) + row(make(30, (i) => 2 ** i).filter((x) => x !== 1024)),
        line(500) + row(r.ints(500, 1, 1000)),
        line(n) + row(make(n, () => 1e9)),
        line(n) + row([...make(40, (i) => 2 ** Math.min(29, i)), ...r.ints(n - 40, 1e8, 1e9)]),
        line(n) + row(make(n, (i) => (i < 60 ? 3 : r.int(200, 1e6)))),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<ll> w(n);
for (auto &x : w) cin >> x;
sort(w.begin(), w.end());
ll r = 0;
bool bought = false;
for (ll x : w) {
    if (x > r + 1 && !bought) r += r + 1, bought = true;
    if (x > r + 1) break;
    r += x;
}
if (!bought) r += r + 1;
cout << r << '\n';`,
  },
  {
    slug: 'the-waiters-average',
    title: "The waiter's average",
    level: 'medium',
    tags: ['prefix sums', 'fenwick tree', 'divide and conquer', 'sorting'],
    text: String.raw`A waiter has noted his tips for each of the last $n$ evenings. He likes to boast: "For a while I made at least $t$ coins an evening on average!" Any stretch of consecutive evenings may be the "while", even a single evening, and the boast is true if the average tip over that stretch is **at least** $t$.

For how many different stretches is his boast true?`,
    input: String.raw`The first line contains $n$ and $t$. The second line contains the tips $a_1, \dots, a_n$.`,
    output: 'The number of stretches with an average of at least $t$.',
    limits: String.raw`- $1 \le n \le 10^5$
- $0 \le t, a_i \le 10^6$`,
    editorial: String.raw`An average is awkward because the length changes. Subtract $t$ from every tip: the average is at least $t$ exactly when the sum of the values $a_i - t$ over the stretch is at least $0$.

With the prefix sums $P_0 = 0$ and $P_j = P_{j-1} + a_j - t$, the stretch from $i + 1$ to $j$ has the sum $P_j - P_i$. So we count pairs $i < j$ with $P_i \le P_j$. That is the opposite of counting inversions: go from left to right and ask a Fenwick tree over the ranks of the prefix sums how many earlier values are not larger. Merge sort counts the same during its merges. Either way it takes $O(n \log n)$.

Take care with equal prefix sums. They belong to stretches with an average of exactly $t$ and must be counted, so the comparison is "not larger". The empty prefix $P_0$ must not be forgotten either.

Two pointers do not work, because the sums do not grow steadily with the length. Checking every stretch means $5 \cdot 10^9$ steps. The answer can have the same size, so count in 64 bits.`,
    solve: (s) => {
      const [n, t, ...a] = nums(s) as [number, number, ...number[]];
      let p = new Float64Array(n + 1);
      for (let i = 0; i < n; i++) p[i + 1] = p[i]! + a[i]! - t;
      let total = 0;
      // Bottom-up merge sort.
      for (let w = 1; w <= n; w *= 2) {
        const out = new Float64Array(n + 1);
        for (let l = 0; l <= n; l += 2 * w) {
          const m = Math.min(l + w, n + 1);
          const r = Math.min(l + 2 * w, n + 1);
          let [i, k] = [l, l];
          for (let j = m; j < r; j++) {
            while (i < m && p[i]! <= p[j]!) out[k++] = p[i++]!;
            total += i - l;
            out[k++] = p[j]!;
          }
          while (i < m) out[k++] = p[i++]!;
        }
        p = out;
      }
      return String(total);
    },
    brute: (s) => {
      const [n, t, ...a] = nums(s) as [number, number, ...number[]];
      let c = 0;
      for (let i = 0; i < n; i++) for (let j = i + 1; j <= n; j++) if (a.slice(i, j).reduce((x, y) => x + y, 0) >= t * (j - i)) c++;
      return String(c);
    },
    samples: [
      ['4 5\n7 2 6 5\n', 'These are the evenings 1, 3, 4, 1 to 3, 1 to 4 and 3 to 4. The evenings 1 and 2 together give only 4.5.'],
      ['3 0\n0 0 0\n', 'Every stretch counts.'],
    ],
    small: (r) => {
      const n = r.int(1, 9);
      return line(n, r.int(0, 8)) + row(r.ints(n, 0, 8));
    },
    tests: (r) => {
      const n = 100_000;
      return [
        '1 1000000\n999999\n',
        '1 5\n5\n',
        '2 3\n0 6\n',
        '2 3\n6 0\n',
        line(1000, 50) + row(r.ints(1000, 0, 100)),
        line(5000, 1e6) + row(make(5000, () => 0)),
        line(20_000, 500_000) + row(r.ints(20_000, 0, 1e6)),
        line(n, 0) + row(make(n, (i) => i % 10)),
        line(n, 50) + row(make(n, (i) => (i < n / 2 ? r.int(40, 62) : r.int(38, 60)))),
      ];
    },
    ref: String.raw`int n;
ll t;
cin >> n >> t;
vector<ll> p(n + 1);
for (int i = 1; i <= n; i++) cin >> p[i], p[i] += p[i - 1] - t;
vector<ll> v = p;
sort(v.begin(), v.end());
v.erase(unique(v.begin(), v.end()), v.end());
vector<int> f(v.size() + 1);
ll total = 0;
for (ll x : p) {
    int k = lower_bound(v.begin(), v.end(), x) - v.begin() + 1;
    for (int i = k; i > 0; i -= i & -i) total += f[i];
    for (int i = k; i <= (int)v.size(); i += i & -i) f[i]++;
}
cout << total << '\n';`,
  },
  {
    slug: 'frost-blankets',
    title: 'Frost blankets',
    level: 'easy',
    tags: ['greedy', 'sorting', 'intervals'],
    text: String.raw`Tonight there will be frost, and $n$ young plants along a garden path need cover. Plant $i$ stands $x_i$ centimetres from the gate. The gardener has rolls of fleece, each $L$ centimetres long. A roll must be hooked to a peg, and pegs are found **only** at the distances $0, s, 2s, 3s, \dots$ from the gate. Hooked to the peg at $z$, it covers everything from $z$ to $z + L$, both ends included.

Rolls may overlap. How many rolls are needed at least to cover all plants?`,
    input: String.raw`The first line contains $n$, $L$ and $s$. The second line contains $x_1, \dots, x_n$ in no particular order.`,
    output: 'The smallest number of rolls.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $1 \le s \le L \le 10^9$
- $0 \le x_i \le 10^9$`,
    editorial: String.raw`Look at the uncovered plant that is closest to the gate, at $x$. Some roll has to cover it, and this roll must start at a peg not after $x$. All plants before $x$ are covered already, so the best choice is the **last** possible peg: it reaches the farthest. That peg is at $\lfloor x / s \rfloor \cdot s$, and since $s \le L$ the roll really covers $x$.

Sort the plants and go through them, keeping the end of the current roll. If a plant lies beyond the end, start a new roll for it: the new end is $\lfloor x / s \rfloor \cdot s + L$. The number of new rolls is the answer, in $O(n \log n)$ because of the sorting.

Without pegs, one would simply start each roll at the plant itself, and that is the typical wrong solution here: it claims that a roll reaches $x + L$, although the peg may be almost $s$ centimetres before the plant. A plant exactly at the end of a roll is still covered, so compare with "greater than".`,
    solve: (s) => {
      const [n, L, step, ...x] = nums(s) as [number, number, number, ...number[]];
      x.sort((a, b) => a - b);
      let rolls = 0;
      for (let i = 0; i < n; rolls++) {
        const end = x[i]! - (x[i]! % step) + L;
        let [lo, hi] = [i, n];
        while (lo < hi) {
          const m = (lo + hi) >> 1;
          if (x[m]! <= end) lo = m + 1;
          else hi = m;
        }
        i = lo;
      }
      return String(rolls);
    },
    brute: (s) => {
      const [, L, step, ...x] = nums(s) as [number, number, number, ...number[]];
      const pegs = make(Math.floor(Math.max(...x) / step) + 1, (i) => i * step);
      const go = (left: number[], from: number): number => {
        if (!left.length) return 0;
        if (from === pegs.length) return Infinity;
        const z = pegs[from]!;
        return Math.min(go(left, from + 1), 1 + go(left.filter((y) => y < z || y > z + L), from + 1));
      };
      return String(go(x, 0));
    },
    samples: [
      ['5 10 4\n6 15 14 3 24\n', 'The roll at peg 0 covers 3 and 6, the one at peg 12 covers 14 and 15, and the one at peg 16, 20 or 24 covers 24.'],
      ['3 5 5\n0 5 10\n', 'The roll at peg 0 covers 0 and 5.'],
    ],
    small: (r) => {
      const n = r.int(1, 7);
      const step = r.int(2, 6);
      return line(n, r.int(step, 12), step) + row(r.ints(n, 0, 24));
    },
    tests: (r) => {
      const n = 30_000;
      const big = (k: number, L: number, step: number, hi: number) => line(k, L, step) + row(r.ints(k, 0, hi));
      return [
        '1 1 1\n0\n',
        '1 1000000000 1000000000\n1000000000\n',
        '2 1000000000 1000000000\n0 1000000000\n',
        '4 3 2\n1 4 7 10\n',
        big(200, 30, 11, 5000),
        big(1000, 10, 1, 3000),
        big(n, 100_000, 99_999, 1e9),
        big(n, 40_000, 7, 1e9),
        big(n, 25, 20, 100_000),
      ];
    },
    ref: String.raw`int n;
ll L, s;
cin >> n >> L >> s;
vector<ll> x(n);
for (auto &v : x) cin >> v;
sort(x.begin(), x.end());
ll end = -1;
int rolls = 0;
for (ll v : x) if (v > end) rolls++, end = v / s * s + L;
cout << rolls << '\n';`,
  },
  {
    slug: 'the-highest-peak-at-the-edge',
    title: 'The highest peak at the edge',
    level: 'medium',
    tags: ['monotonic stack', 'stack', 'combinatorics'],
    text: String.raw`From a hut one sees a chain of $n$ peaks side by side, with the heights $h_1, \dots, h_n$. A photographer takes pictures that show two or more **neighbouring** peaks. She finds a picture well composed if a highest peak of the picture stands at its left or right edge, that is, if no peak in the picture is higher than the higher one of the two at the edges.

How many different well composed pictures of the chain are there?`,
    input: String.raw`The first line contains $n$. The second line contains $h_1, \dots, h_n$.`,
    output: 'The number of well composed pictures.',
    limits: String.raw`- $1 \le n \le 10^5$
- $1 \le h_i \le 9000$`,
    editorial: String.raw`Count the pictures whose left edge is a highest peak. For a fixed left edge $i$, the picture can be extended until the first peak that is strictly higher than $h_i$. If that is at position $u_i$ (or $n + 1$), there are $u_i - i - 1$ pictures. In the same way, count the pictures whose right edge is a highest peak. A stack finds all next higher peaks in linear time.

Pictures in which **both** edges are highest were counted twice. These are pairs of equal peaks with nothing higher in between. The same stack counts them: when peak $i$ arrives, pop everything lower. If the stack then holds peaks of height $h_i$, each of them forms such a pair with $i$. Store equal peaks as one entry with a counter, so that this stays $O(1)$ on average.

The answer is left plus right minus both, in $O(n)$. With all heights equal, every picture is well composed, and forgetting to subtract gives twice the right number. The answer can reach $5 \cdot 10^9$, and checking each picture is too slow.`,
    solve: (s) => {
      const [n, ...h] = nums(s) as [number, ...number[]];
      // Complement: pictures whose highest peak is higher than both edges, by the leftmost highest peak.
      const prev = new Int32Array(n).fill(-1);
      const next = new Int32Array(n).fill(n);
      let stack: number[] = [];
      for (let i = 0; i < n; i++) {
        while (stack.length && h[stack.at(-1)!]! < h[i]!) next[stack.pop()!] = i;
        prev[i] = stack.at(-1) ?? -1;
        stack.push(i);
      }
      stack = [];
      const places = new Map<number, number[]>();
      h.forEach((x, i) => {
        const list = places.get(x);
        if (list) list.push(i);
        else places.set(x, [i]);
      });
      const before = (list: number[], x: number) => {
        let [lo, hi] = [0, list.length];
        while (lo < hi) {
          const m = (lo + hi) >> 1;
          if (list[m]! < x) lo = m + 1;
          else hi = m;
        }
        return lo;
      };
      let good = (n * (n - 1)) / 2;
      for (let i = 0; i < n; i++) {
        const list = places.get(h[i]!)!;
        const equal = before(list, next[i]!) - before(list, i + 1);
        good -= (i - prev[i]! - 1) * (next[i]! - i - 1 - equal);
      }
      return String(good);
    },
    brute: (s) => {
      const [n, ...h] = nums(s) as [number, ...number[]];
      let c = 0;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (Math.max(...h.slice(i, j + 1)) === Math.max(h[i]!, h[j]!)) c++;
      return String(c);
    },
    samples: [
      ['4\n3 5 2 5\n', 'There are six pictures. Only 3 5 2 is not well composed, because its highest peak is in the middle.'],
      ['3\n1 2 1\n', 'The picture of all three peaks has the highest one in the middle.'],
      ['1\n8\n'],
    ],
    small: (r) => {
      const n = r.int(1, 9);
      return line(n) + row(r.ints(n, 1, r.pick([3, 5, 9])));
    },
    tests: (r) => {
      const n = 100_000;
      return [
        '1\n1\n',
        '2\n1 2\n',
        '4\n7 7 7 7\n',
        '5\n5 1 5 1 5\n',
        '5\n1 2 3 2 1\n',
        line(1000) + row(r.ints(1000, 1, 10)),
        line(5000) + row(r.ints(5000, 1, 9000)),
        line(n) + row(make(n, () => 7)),
        line(n) + row(make(n, (i) => 9000 - Math.floor(i / 12))),
        line(20_000) + row(make(20_000, (i) => Math.abs(10_000 - i) % 9000 + 1)),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<int> h(n);
for (auto &x : h) cin >> x;
ll total = 0;
for (int pass = 0; pass < 2; pass++) {
    // Right edge is a highest peak: everything back to the previous higher one.
    vector<int> st;
    for (int i = 0; i < n; i++) {
        while (!st.empty() && h[st.back()] <= h[i]) st.pop_back();
        total += i - (st.empty() ? -1 : st.back()) - 1;
        st.push_back(i);
    }
    reverse(h.begin(), h.end());
}
vector<pair<int, int>> st;
for (int x : h) {
    while (!st.empty() && st.back().first < x) st.pop_back();
    if (!st.empty() && st.back().first == x) total -= st.back().second++;
    else st.push_back({x, 1});
}
cout << total << '\n';`,
  },
  {
    slug: 'a-flattering-stretch',
    title: 'A flattering stretch',
    level: 'hard',
    tags: ['binary search', 'prefix sums', 'sliding window', 'queue'],
    text: String.raw`A restaurant received one rating on each of the last $n$ days. For its new sign, the owner may choose any stretch of consecutive days, as long as it has at least $A$ and at most $B$ days, and advertise the **median** of the ratings in it.

The median of $m$ ratings is the one in place $\lceil m / 2 \rceil$ after sorting them in increasing order. For an even $m$ this is the lower one of the two in the middle. What is the highest median the owner can advertise?`,
    input: String.raw`The first line contains $n$, $A$ and $B$. The second line contains the ratings $a_1, \dots, a_n$ in the order of the days.`,
    output: 'The highest possible median.',
    limits: String.raw`- $1 \le A \le B \le n \le 10^5$
- $1 \le a_i \le 10^9$`,
    editorial: String.raw`Sorting every stretch is out of the question, so guess the answer: can the median be at least $x$? With the definition above, this holds exactly when **more than half** of the ratings in the stretch are at least $x$. Replace each rating by $+1$ if it is at least $x$ and by $-1$ otherwise. Now we need a stretch with a positive sum, and the actual ratings no longer matter.

With prefix sums $P$, the stretch from $i + 1$ to $j$ is good if $P_j > P_i$, and its length requires $j - B \le i \le j - A$. So for each $j$ compare $P_j$ with the smallest prefix sum in a window that slides along with $j$. A monotonic queue gives this minimum in $O(1)$ on average.

If $x$ is possible, so is every smaller value. Binary search over the sorted ratings then needs about 17 tests of $O(n)$ each, so $O(n \log n)$ in total.

Without the upper limit $B$ a running minimum would be enough, and using it here is the common mistake. Accepting a sum of $0$ would describe the upper median instead of the lower one.`,
    solve: (s) => {
      const [n, A, B, ...a] = nums(s) as [number, number, number, ...number[]];
      const sorted = Float64Array.from(a).sort();
      const w = B - A + 1;
      const p = new Int32Array(n + 1);
      const fromLeft = new Int32Array(n + 1);
      const fromRight = new Int32Array(n + 1);
      // Window minima from blocks of the window's size: a suffix of one block and a prefix of the next.
      const possible = (x: number) => {
        for (let i = 0; i < n; i++) p[i + 1] = p[i]! + (a[i]! >= x ? 1 : -1);
        for (let i = 0; i <= n; i++) fromLeft[i] = i % w ? Math.min(fromLeft[i - 1]!, p[i]!) : p[i]!;
        for (let i = n; i >= 0; i--) fromRight[i] = i === n || i % w === w - 1 ? p[i]! : Math.min(fromRight[i + 1]!, p[i]!);
        for (let j = A; j <= n; j++) {
          const [l, r] = [j - B, j - A];
          const low = l <= 0 ? (r < w ? fromLeft[r]! : Infinity) : Math.min(fromRight[l]!, fromLeft[r]!);
          if (p[j]! > low) return true;
        }
        return false;
      };
      let [lo, hi] = [0, n - 1];
      while (lo < hi) {
        const m = (lo + hi + 1) >> 1;
        if (possible(sorted[m]!)) lo = m;
        else hi = m - 1;
      }
      return String(sorted[lo]!);
    },
    brute: (s) => {
      const [n, A, B, ...a] = nums(s) as [number, number, number, ...number[]];
      let best = 0;
      for (let i = 0; i < n; i++) for (let m = A; m <= B && i + m <= n; m++) best = Math.max(best, a.slice(i, i + m).sort((x, y) => x - y)[Math.ceil(m / 2) - 1]!);
      return String(best);
    },
    samples: [
      ['7 3 4\n2 9 4 8 1 7 3\n', 'The days 2 to 4 have the ratings 9, 4 and 8 with the median 8.'],
      ['4 2 2\n5 1 6 7\n', 'For two days the median is the lower rating. The last two days give 6.'],
    ],
    small: (r) => {
      const n = r.int(1, 9);
      const [a, b] = r.ints(2, 1, n).sort((x, y) => x - y) as [number, number];
      return line(n, a, b) + row(r.ints(n, 1, 12));
    },
    tests: (r) => {
      const n = 100_000;
      const big = (k: number, a: number, b: number, f: (i: number) => number) => line(k, a, b) + row(make(k, f));
      return [
        '1 1 1\n1000000000\n',
        '5 5 5\n5 4 3 2 1\n',
        '6 2 6\n1 9 1 9 1 9\n',
        '9 4 5\n9 9 1 1 1 1 1 9 9\n',
        big(300, 10, 20, () => r.int(1, 1000)),
        big(5000, 1, 5000, (i) => i + 1),
        big(20_000, 101, 150, () => r.int(1, 1e9)),
        big(20_000, 15_000, 20_000, () => r.int(1, 1e9)),
        big(n, 3000, 9000, (i) => (i % 20_000 < 1000 ? r.int(500, 999) : r.int(1, 700))),
      ];
    },
    ref: String.raw`int n, A, B;
cin >> n >> A >> B;
vector<int> a(n);
for (auto &x : a) cin >> x;
vector<int> v = a;
sort(v.begin(), v.end());
auto possible = [&](int x) {
    vector<int> p(n + 1);
    for (int i = 0; i < n; i++) p[i + 1] = p[i] + (a[i] >= x ? 1 : -1);
    deque<int> q;
    for (int j = A; j <= n; j++) {
        while (!q.empty() && p[q.back()] >= p[j - A]) q.pop_back();
        q.push_back(j - A);
        while (q.front() < j - B) q.pop_front();
        if (p[j] > p[q.front()]) return true;
    }
    return false;
};
int lo = 0, hi = n - 1;
while (lo < hi) {
    int m = (lo + hi + 1) / 2;
    if (possible(v[m])) lo = m;
    else hi = m - 1;
}
cout << v[lo] << '\n';`,
  },
  {
    slug: 'presses-that-overheat',
    title: 'Presses that overheat',
    level: 'medium',
    tags: ['binary search', 'math'],
    text: String.raw`A print shop has to deliver $N$ posters as early as possible. It owns $n$ old presses, and all of them start at minute $0$ and work at the same time. Press $i$ finishes one poster every $t_i$ minutes, but after every $r_i$ posters it is too hot and must cool down for $c_i$ minutes before it begins the next poster.

At which minute is the $N$-th poster finished, counting the posters of all presses together?`,
    input: String.raw`The first line contains $n$ and $N$. Each of the next $n$ lines contains $t_i$, $r_i$ and $c_i$.`,
    output: String.raw`The first minute at which at least $N$ posters are finished.`,
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$
- $1 \le N \le 10^9$
- $1 \le t_i, r_i, c_i \le 10^5$`,
    editorial: String.raw`Going forward in time is hard, but the opposite question is easy: how many posters are finished by minute $T$? Press $i$ repeats a cycle of $r_i t_i + c_i$ minutes that yields $r_i$ posters. So by minute $T$ it has finished

$$\left\lfloor \frac{T}{r_i t_i + c_i} \right\rfloor \cdot r_i + \min\left(r_i, \left\lfloor \frac{T \bmod (r_i t_i + c_i)}{t_i} \right\rfloor\right)$$

posters. The minimum is needed because the last part of a cycle is a pause in which nothing is produced.

The sum over all presses never decreases with $T$, so binary search the smallest $T$ with at least $N$ posters. One press needs at most $N (t + c) \le 2 \cdot 10^{14}$ minutes, so about 48 steps are enough, each linear in $n$.

Forgetting the minimum counts phantom posters during the pauses. Averaging the pause over the posters is not exact. The sum may become very large for a large $T$, so stop adding once it reaches $N$. A heap with the next finishing time of each press needs $N$ steps.`,
    solve: (s) => {
      const [n, N, ...v] = nums(s) as [number, number, ...number[]];
      const done = (T: number) => {
        let sum = 0;
        for (let i = 0; i < n && sum < N; i++) {
          const [t, r, c] = [v[3 * i]!, v[3 * i + 1]!, v[3 * i + 2]!];
          const rest = T % (r * t + c);
          sum += ((T - rest) / (r * t + c)) * r + Math.min(r, Math.floor(rest / t));
        }
        return sum >= N;
      };
      // Build the last minute that is still too early, from the highest binary digit down.
      let early = 0;
      for (let step = 2 ** 48; step >= 1; step /= 2) if (!done(early + step)) early += step;
      return String(early + 1);
    },
    brute: (s) => {
      const [n, N, ...v] = nums(s) as [number, number, ...number[]];
      const ends: number[] = [];
      for (let i = 0; i < n; i++)
        for (let k = 1, clock = 0; k <= N; k++) {
          clock += v[3 * i]!;
          ends.push(clock);
          if (k % v[3 * i + 1]! === 0) clock += v[3 * i + 2]!;
        }
      return String(ends.sort((a, b) => a - b)[N - 1]);
    },
    samples: [
      ['2 6\n3 2 5\n4 3 1\n', 'The first press finishes posters at the minutes 3, 6, 14 and so on, the second one at 4, 8, 12 and 17. The sixth poster is ready at minute 14.'],
      ['1 1\n7 1 100\n', 'The pause comes after the poster.'],
    ],
    small: (r) => {
      const n = r.int(1, 4);
      return line(n, r.int(1, 15)) + rows(make(n, () => [r.int(1, 6), r.int(1, 4), r.int(1, 9)]));
    },
    tests: (r) => {
      const big = (n: number, N: number, t: number, k: number, c: number) => line(n, N) + rows(make(n, () => [r.int(1, t), r.int(1, k), r.int(1, c)]));
      return [
        '1 1\n1 1 1\n',
        '1 1000000000\n100000 1 100000\n',
        '1 1000000000\n1 100000 100000\n',
        '1 100000\n100000 100000 100000\n',
        '2 3\n1 1 100000\n50000 1 1\n',
        big(100, 1000, 20, 10, 100),
        big(3000, 1e9, 1e5, 3, 1e5),
        big(20_000, 1e9, 1e5, 1e5, 1e5),
        big(20_000, 1e9, 5, 2, 1e5),
        big(20_000, 777, 1e5, 10, 1e5),
      ];
    },
    ref: String.raw`int n;
ll N;
cin >> n >> N;
vector<array<ll, 3>> a(n);
ll hi = LLONG_MAX;
for (auto &[t, r, c] : a) cin >> t >> r >> c, hi = min(hi, N * t + (N - 1) / r * c);
ll lo = 1;
while (lo < hi) {
    ll T = (lo + hi) / 2, sum = 0;
    for (auto [t, r, c] : a) {
        ll cycle = r * t + c;
        sum += T / cycle * r + min(r, T % cycle / t);
        if (sum >= N) break;
    }
    if (sum >= N) hi = T;
    else lo = T + 1;
}
cout << lo << '\n';`,
  },
  {
    slug: 'the-stargazers-frame',
    title: "The stargazer's frame",
    level: 'hard',
    tags: ['segment tree', 'intervals', 'data structures'],
    text: String.raw`An astronomer photographs the night sky. On her star map, object $i$ lies at the point $(x_i, y_i)$ and changes the beauty of a picture by $b_i$: stars have positive values, while satellites and street lamps have negative ones.

The camera shows a rectangle that is $W$ wide and $H$ high and cannot be rotated. Its lower left corner may be put on **any point with integer coordinates**, also negative ones. Objects on the border are in the picture. What is the greatest total beauty of a picture? An empty picture has beauty $0$.`,
    input: String.raw`The first line contains $n$, $W$ and $H$. Each of the next $n$ lines contains $x_i$, $y_i$ and $b_i$.`,
    output: 'The greatest total beauty of a picture.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$
- $1 \le W, H \le 10^9$
- $0 \le x_i, y_i \le 10^9$
- $-1000 \le b_i \le 1000$
- Several objects may lie at the same point`,
    editorial: String.raw`Turn the view around: instead of asking which objects a frame contains, ask which frames contain an object. Object $i$ is in the picture exactly when the lower left corner $(X, Y)$ satisfies $x_i - W \le X \le x_i$ and $y_i - H \le Y \le y_i$. So every object adds $b_i$ to a rectangle of corners, and we look for the corner with the greatest sum.

Sweep $X$ from left to right. At $X = x_i - W$ add $b_i$ to all $Y$ in $[y_i - H, y_i]$, and at $X = x_i + 1$ take it away again. After **all** changes for one $X$ are done, the maximum over all $Y$ is a candidate. A segment tree with "add to a range" and "maximum of everything" does this in $O(\log n)$ per change, after compressing the coordinates $y_i - H$ and $y_i + 1$. The total is $O(n \log n)$.

Because of the negative values, some shortcuts fail. It is not enough to try frames with an object at the corner or on the edge, and reading the maximum between two changes at the same $X$ reports frames that do not exist.`,
    solve: (s) => {
      const [n, W, H, ...v] = nums(s) as [number, number, number, ...number[]];
      const ys = [...new Set(make(2 * n, (i) => (i % 2 ? v[3 * (i >> 1) + 1]! + 1 : v[3 * (i >> 1) + 1]! - H)))].sort((a, b) => a - b);
      const rank = new Map(ys.map((y, i) => [y, i]));
      const B = 200;
      const value = new Int32Array(ys.length);
      const added = new Int32Array(Math.ceil(ys.length / B));
      const top = new Int32Array(added.length);
      const add = (l: number, r: number, d: number) => {
        for (let i = l; i < r; ) {
          const b = Math.floor(i / B);
          if (i === b * B && i + B <= r) {
            added[b]! += d;
            i += B;
          } else {
            const end = Math.min(r, b * B + B);
            for (; i < end; i++) value[i]! += d;
            let m = -1e9;
            for (let k = b * B; k < Math.min(ys.length, b * B + B); k++) if (value[k]! > m) m = value[k]!;
            top[b] = m;
          }
        }
      };
      const events = make(2 * n, (e) => [e % 2 ? v[3 * (e >> 1)]! + 1 : v[3 * (e >> 1)]! - W, e] as const).sort((a, b) => a[0] - b[0]);
      let best = 0;
      events.forEach(([x, e], i) => {
        const [y, b] = [v[3 * (e >> 1) + 1]!, v[3 * (e >> 1) + 2]!];
        add(rank.get(y - H)!, rank.get(y + 1)!, e % 2 ? -b : b);
        if (events[i + 1]?.[0] !== x) for (let k = 0; k < top.length; k++) best = Math.max(best, top[k]! + added[k]!);
      });
      return String(best);
    },
    brute: (s) => {
      const [n, W, H, ...v] = nums(s) as [number, number, number, ...number[]];
      let best = 0;
      for (let X = -W - 1; X <= 10; X++)
        for (let Y = -H - 1; Y <= 10; Y++) {
          let sum = 0;
          for (let i = 0; i < n; i++) if (v[3 * i]! >= X && v[3 * i]! <= X + W && v[3 * i + 1]! >= Y && v[3 * i + 1]! <= Y + H) sum += v[3 * i + 2]!;
          best = Math.max(best, sum);
        }
      return String(best);
    },
    samples: [
      ['4 4 3\n1 1 5\n5 4 6\n3 2 -4\n6 3 2\n', 'With the corner at (4, 1) the picture shows the objects at (5, 4) and (6, 3). Showing both of the brightest stars would include the lamp and give only 7.'],
      ['1 2 2\n0 0 -3\n', 'An empty picture is best.'],
    ],
    small: (r) => {
      const n = r.int(1, 7);
      return line(n, r.int(1, 5), r.int(1, 5)) + rows(make(n, () => [r.int(0, 9), r.int(0, 9), r.int(-6, 9)]));
    },
    tests: (r) => {
      const big = (n: number, W: number, H: number, hi: number, low: number) => line(n, W, H) + rows(make(n, () => [r.int(0, hi), r.int(0, hi), r.int(low, 1000)]));
      return [
        '1 1000000000 1000000000\n1000000000 0 1000\n',
        '2 1 1\n0 0 1\n1 1 1\n',
        '2 1 1\n0 0 1\n2 0 1\n',
        '3 2 1\n5 5 9\n5 5 -10\n7 5 4\n',
        big(100, 10, 15, 50, -1000),
        big(3000, 20, 300, 1000, -1000),
        big(3000, 1e9, 1e9, 1e9, 1),
        big(20_000, 3e8, 2e8, 1e9, -900),
        line(5000, 10, 1e9) + rows(make(5000, (i) => [i * 11, i, 1000 - (i % 2000)])),
      ];
    },
    helpers: String.raw`int mx[1 << 17], plus_[1 << 17];
void add(int v, int l, int r, int a, int b, int d) {
    if (b <= l || r <= a) return;
    if (a <= l && r <= b) {
        mx[v] += d, plus_[v] += d;
        return;
    }
    int m = (l + r) / 2;
    add(2 * v, l, m, a, b, d), add(2 * v + 1, m, r, a, b, d);
    mx[v] = max(mx[2 * v], mx[2 * v + 1]) + plus_[v];
}`,
    ref: String.raw`int n;
ll W, H;
cin >> n >> W >> H;
vector<array<ll, 4>> ev;
vector<ll> ys;
for (int i = 0; i < n; i++) {
    ll x, y, b;
    cin >> x >> y >> b;
    ev.push_back({x - W, y - H, y + 1, b});
    ev.push_back({x + 1, y - H, y + 1, -b});
    ys.push_back(y - H);
    ys.push_back(y + 1);
}
sort(ev.begin(), ev.end());
sort(ys.begin(), ys.end());
ys.erase(unique(ys.begin(), ys.end()), ys.end());
auto id = [&](ll y) { return int(lower_bound(ys.begin(), ys.end(), y) - ys.begin()); };
int best = 0;
for (int i = 0; i < (int)ev.size(); i++) {
    auto [x, a, b, d] = ev[i];
    add(1, 0, ys.size(), id(a), id(b), d);
    if (i + 1 == (int)ev.size() || ev[i + 1][0] != x) best = max(best, mx[1]);
}
cout << best << '\n';`,
  },
];
