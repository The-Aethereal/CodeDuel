import { nums } from '../kit';
import { line, type LibraryProblem } from './define';

const row = (xs: readonly (number | string)[]) => `${xs.join(' ')}\n`;
const rows = (xs: readonly (readonly (number | string)[])[]) => xs.map(row).join('');
const make = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i));

export const sorted1: LibraryProblem[] = [
  {
    slug: 'the-coupon-drawer',
    title: 'The coupon drawer',
    level: 'easy',
    tags: ['greedy', 'sorting', 'two pointers'],
    text: String.raw`Nadia found a drawer full of old coupons just before a big shopping trip. A coupon of value $c$ takes $c$ coins off the price of one item, but the shop accepts it only if that item costs **at least** $c$ coins.

Each coupon can be used once, and at most one coupon can be used per item. Nadia buys all the items on her list. How many coins can she save at most?`,
    input: String.raw`The first line contains $n$ and $m$, the number of items and of coupons. The second line contains the prices $p_1, \dots, p_n$. The third line contains the coupon values $c_1, \dots, c_m$.`,
    output: 'The largest total saving.',
    limits: String.raw`- $1 \le n, m \le 2 \cdot 10^4$
- $1 \le p_i, c_j \le 10^9$`,
    editorial: String.raw`Look at the most valuable coupon and the most expensive item. If the coupon does not even fit that item, it fits nothing, so throw it away. If it fits, use it there: some best plan does so. Indeed, if a plan uses the coupon on another item, swap the coupons of the two items. The dear item accepts anything, and the coupon that moves to the other item is not larger than the one that was there. If a plan does not use the coupon at all, putting it on the dear item can only increase the saving.

So sort both lists in decreasing order and walk through the coupons with one pointer into the items. This takes $O(n \log n + m \log m)$.

Going through the items from cheap to dear and giving each the **smallest** coupon that fits uses many coupons, but wastes the room for the large ones. The sum needs 64-bit integers.`,
    solve: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const p = v.slice(0, n).sort((a, b) => a - b);
      const c = v.slice(n, n + m).sort((a, b) => a - b);
      // From cheap to dear: every item takes the largest coupon that has become valid.
      const valid: number[] = [];
      let [j, total] = [0, 0];
      for (const x of p) {
        while (j < m && c[j]! <= x) valid.push(c[j++]!);
        total += valid.pop() ?? 0;
      }
      return String(total);
    },
    brute: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const go = (i: number, used: number): number => {
        if (i === n) return 0;
        let best = go(i + 1, used);
        for (let j = 0; j < m; j++) if (!((used >> j) & 1) && v[n + j]! <= v[i]!) best = Math.max(best, v[n + j]! + go(i + 1, used | (1 << j)));
        return best;
      };
      return String(go(0, 0));
    },
    samples: [
      ['3 4\n10 4 7\n8 3 6 12\n', 'The coupon of 12 fits nothing. Use 8 on the item for 10, 6 on the item for 7 and 3 on the item for 4.'],
      ['2 1\n5 5\n6\n', 'The only coupon is too large for both items.'],
    ],
    small: (r) => {
      const [n, m] = [r.int(1, 5), r.int(1, 5)];
      return line(n, m) + row(r.ints(n, 1, 9)) + row(r.ints(m, 1, 9));
    },
    tests: (r) => {
      const big = (n: number, m: number, p: number, c: number) => line(n, m) + row(r.ints(n, 1, p)) + row(r.ints(m, 1, c));
      return ['1 1\n1\n1\n', '1 1\n1\n2\n', '1 3\n10\n4 9 11\n', '4 2\n5 5 5 5\n5 5\n', '3 3\n2 9 9\n9 2 1\n', big(200, 100, 50, 60), big(100, 200, 1000, 700), big(20_000, 20_000, 1e9, 1e9), big(20_000, 10_000, 1e9, 1e9)];
    },
    ref: String.raw`int n, m;
cin >> n >> m;
vector<ll> p(n), c(m);
for (auto &x : p) cin >> x;
for (auto &x : c) cin >> x;
sort(p.rbegin(), p.rend());
sort(c.rbegin(), c.rend());
ll total = 0;
int i = 0;
for (ll x : c) if (i < n && p[i] >= x) total += x, i++;
cout << total << '\n';`,
  },
  {
    slug: 'bus-then-ferry',
    title: 'Bus, then ferry',
    level: 'easy',
    tags: ['binary search'],
    text: String.raw`The only way to Gull Island is a bus to the harbour and then a ferry. Every bus takes $x$ minutes and every ferry takes $y$ minutes. You can board a bus or a ferry that leaves at the very minute you arrive, and changing takes no time.

Several visitors tell you when they reach the bus stop. For each of them, find the earliest minute at which they can set foot on the island.`,
    input: String.raw`The first line contains $n$, $m$, $q$, $x$ and $y$. The second line contains the $n$ departure times of the buses and the third line the $m$ departure times of the ferries, both in increasing order. The fourth line contains the $q$ arrival times of the visitors at the bus stop, in any order.`,
    output: 'One line per visitor, in the order of the input: the earliest arrival on the island, or `-1` if it cannot be reached.',
    limits: String.raw`- $1 \le n, m, q \le 2 \cdot 10^4$
- $1 \le x, y \le 10^6$
- All times are between $0$ and $10^6$`,
    editorial: String.raw`Taking the first possible bus is never worse than waiting for a later one: all buses need the same time, so the first one reaches the harbour first, and any ferry you could catch from a later bus can be caught from it too. The same holds for the ferries.

So for a visitor at time $t$, binary search the first bus with departure at least $t$, call it $b$, then the first ferry with departure at least $b + x$, call it $f$. The answer is $f + y$. If either search runs past the end of its list, the answer is $-1$. This costs $O(\log n + \log m)$ per visitor.

Two details decide between right and wrong. The searches must accept an equal time (a lower bound, not an upper bound), and a visitor who catches a bus can still miss the last ferry. A linear scan per visitor needs up to $8 \cdot 10^8$ steps.`,
    solve: (s) => {
      const [n, m, q, x, y, ...v] = nums(s) as [number, number, number, number, number, ...number[]];
      const bus = v.slice(0, n);
      const ferry = v.slice(n, n + m);
      const who = v.slice(n + m, n + m + q);
      const ans = Array<number>(q).fill(-1);
      // Offline: visitors by time, with one pointer per timetable.
      let [i, j] = [0, 0];
      for (const k of make(q, (z) => z).sort((a, b) => who[a]! - who[b]!)) {
        while (i < n && bus[i]! < who[k]!) i++;
        if (i === n) break;
        while (j < m && ferry[j]! < bus[i]! + x) j++;
        if (j === m) break;
        ans[k] = ferry[j]! + y;
      }
      return ans.join('\n');
    },
    brute: (s) => {
      const [n, m, , x, y, ...v] = nums(s) as [number, number, number, number, number, ...number[]];
      return v
        .slice(n + m)
        .map((t) => {
          let best = Infinity;
          for (const b of v.slice(0, n)) for (const f of v.slice(n, n + m)) if (b >= t && f >= b + x) best = Math.min(best, f + y);
          return best === Infinity ? -1 : best;
        })
        .join('\n');
    },
    samples: [
      ['3 3 4 10 30\n5 20 40\n12 30 49\n5 6 0 21\n', 'The first visitor takes the bus at 5, is at the harbour at 15 and takes the ferry at 30. The last one takes the bus at 40, arrives at 50 and misses the last ferry.'],
      ['1 1 2 1 1\n7\n8\n7 8\n'],
    ],
    small: (r) => {
      const [n, m, q] = [r.int(1, 5), r.int(1, 5), r.int(1, 4)];
      const times = (k: number) => r.ints(k, 0, 20).sort((a, b) => a - b);
      const distinct = (k: number) => [...new Set(times(k))];
      const [a, b] = [distinct(n), distinct(m)];
      return line(a.length, b.length, q, r.int(1, 6), r.int(1, 6)) + row(a) + row(b) + row(r.ints(q, 0, 20));
    },
    tests: (r) => {
      const big = (n: number, m: number, q: number, hi: number, x: number, y: number) => {
        const times = (k: number) => [...new Set(r.ints(k, 0, hi))].sort((a, b) => a - b);
        const [a, b] = [times(n), times(m)];
        return line(a.length, b.length, q, x, y) + row(a) + row(b) + row(r.ints(q, 0, hi));
      };
      return [
        '1 1 1 1 1\n0\n0\n0\n',
        '2 2 3 5 5\n0 10\n5 15\n0 10 11\n',
        '2 2 2 5 5\n0 10\n4 14\n0 1\n',
        '1 1 1 1000000 1000000\n0\n1000000\n0\n',
        big(50, 50, 50, 300, 20, 7),
        big(20_000, 20_000, 20_000, 1e6, 1000, 1e6),
        big(20_000, 5, 5000, 1e6, 300_000, 1),
        line(5000, 5000, 5000, 1, 9) + row(make(5000, (i) => i)) + row(make(5000, (i) => 900_000 + i)) + row(make(5000, (i) => i + 1)),
      ];
    },
    ref: String.raw`int n, m, q, x, y;
cin >> n >> m >> q >> x >> y;
vector<int> a(n), b(m);
for (auto &t : a) cin >> t;
for (auto &t : b) cin >> t;
while (q--) {
    int t;
    cin >> t;
    auto i = lower_bound(a.begin(), a.end(), t);
    if (i == a.end()) { cout << "-1\n"; continue; }
    auto j = lower_bound(b.begin(), b.end(), *i + x);
    cout << (j == b.end() ? -1 : *j + y) << '\n';
}`,
  },
  {
    slug: 'closing-ranks',
    title: 'Closing ranks',
    level: 'medium',
    tags: ['sorting', 'greedy', 'math'],
    text: String.raw`The drummers of a marching band are scattered along a straight street; drummer $i$ stands at metre $x_i$, and several may stand at the same metre. For the photograph they must occupy **consecutive** metres, exactly one drummer on each. The row may start at any integer metre, also a negative one, and the order of the drummers does not matter.

What is the smallest total distance the drummers have to walk?`,
    input: String.raw`The first line contains $n$. The second line contains $x_1, \dots, x_n$.`,
    output: 'The smallest possible sum of the walking distances.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $0 \le x_i \le 10^9$`,
    editorial: String.raw`Nobody gains from overtaking: if two drummers cross, exchanging their targets does not make the total longer. So sort the positions, and let the $i$-th drummer (counting from 0) go to metre $s + i$, where $s$ is the unknown start of the row.

The total is $\sum |x_i - (s + i)| = \sum |(x_i - i) - s|$. With $b_i = x_i - i$ this is the sum of distances from $s$ to fixed points, and that is smallest at a median of the $b_i$. So sort $b$ (after sorting $x$ and subtracting the index), take the middle element and add up the distances. This takes $O(n \log n)$.

The tempting shortcut is to centre the row on the median of $x$ itself, or on the mean. Both fail when the crowd is lopsided, because a dense group pushes its own neighbours outwards. The total can reach about $3 \cdot 10^{13}$, so use 64-bit integers.`,
    solve: (s) => {
      const [, ...x] = nums(s);
      x.sort((a, b) => a - b);
      const cost = (start: number) => x.reduce((t, v, i) => t + Math.abs(v - start - i), 0);
      // The cost is convex in the start, so halve the range on its slope.
      let [lo, hi] = [-40_000, 1e9];
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        if (cost(mid + 1) >= cost(mid)) hi = mid;
        else lo = mid + 1;
      }
      return String(cost(lo));
    },
    brute: (s) => {
      const [n, ...x] = nums(s) as [number, ...number[]];
      const go = (i: number, used: number, start: number): number => {
        if (i === n) return 0;
        let best = Infinity;
        for (let j = 0; j < n; j++) if (!((used >> j) & 1)) best = Math.min(best, Math.abs(x[i]! - start - j) + go(i + 1, used | (1 << j), start));
        return best;
      };
      return String(Math.min(...make(30, (k) => go(0, 0, k - 10))));
    },
    samples: [
      ['4\n1 2 9 3\n', 'Only the drummer at metre 9 moves, to metre 4.'],
      ['3\n5 5 5\n', 'The row covers metres 4, 5 and 6.'],
    ],
    small: (r) => {
      const n = r.int(1, 5);
      return line(n) + row(r.ints(n, 0, 12));
    },
    tests: (r) => {
      const n = 30_000;
      return [
        '1\n1000000000\n',
        '2\n0 0\n',
        '2\n0 1000000000\n',
        '6\n0 0 0 0 0 100\n',
        line(1000) + row(r.ints(1000, 0, 2000)),
        line(n) + row(make(n, () => 0)),
        line(n) + row(make(n, (i) => (i % 3 ? r.int(0, 100) : r.int(0, 1e6)))),
        line(n) + row(make(n, (i) => (i < 18_000 ? i % 9 : 1e9 - r.int(0, 50_000)))),
        line(n) + row(r.ints(n, 0, 1e9)),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<ll> x(n);
for (auto &v : x) cin >> v;
sort(x.begin(), x.end());
for (int i = 0; i < n; i++) x[i] -= i;
sort(x.begin(), x.end());
ll total = 0;
for (ll v : x) total += llabs(v - x[n / 2]);
cout << total << '\n';`,
  },
  {
    slug: 'noticeably-warmer',
    title: 'Noticeably warmer',
    level: 'medium',
    tags: ['monotonic stack', 'binary search', 'arrays'],
    text: String.raw`Olga's old bones do not notice small changes in the weather. She wrote down the temperature of every day, and a later day feels warmer to her than day $i$ only if it is warmer by **at least** $d$ degrees.

For each day, how many days did Olga have to wait until a day that felt warmer than it?`,
    input: String.raw`The first line contains $n$ and $d$. The second line contains the temperatures $a_1, \dots, a_n$.`,
    output: String.raw`One line with $n$ integers: for day $i$ the smallest $k \ge 1$ with $a_{i+k} \ge a_i + d$, or $0$ if there is no such day.`,
    limits: String.raw`- $1 \le n \le 10^5$
- $1 \le d \le 999$
- $0 \le a_i \le 999$`,
    editorial: String.raw`With $d = 1$ this is the classic next greater element, solved by a stack from which every day is removed once. With larger $d$ that breaks: a slightly warmer day must be passed over, but it can still be the answer for others, so it may not be removed.

Go from the last day to the first and keep only days that can still matter. Day $j$ is useless once a nearer day $k$ has $a_k \ge a_j$, since $k$ is reached earlier and is at least as warm. After popping the useless days, the stack holds temperatures that strictly increase from the nearest day to the farthest one. So the nearest day with temperature at least $a_i + d$ can be found by **binary search in the stack**. Then pop everything that is not warmer than $a_i$ and push day $i$.

The total is $O(n \log n)$. Scanning ahead from each day takes $O(n^2)$ when the temperature slowly falls. A segment tree of maxima with a descent works as well.`,
    solve: (s) => {
      const [n, d, ...a] = nums(s) as [number, number, ...number[]];
      const B = 256;
      const top = make(Math.ceil(n / B), (b) => a.slice(b * B, b * B + B).reduce((x, y) => Math.max(x, y), 0));
      const out = make(n, (i) => {
        const need = a[i]! + d;
        let j = i + 1;
        while (j < n && a[j]! < need) {
          j++;
          while (j % B === 0 && j < n && top[j / B]! < need) j += B;
        }
        return j < n ? j - i : 0;
      });
      return out.join(' ');
    },
    brute: (s) => {
      const [, d, ...a] = nums(s) as [number, number, ...number[]];
      return a.map((x, i) => a.slice(i + 1).findIndex((y) => y >= x + d) + 1).join(' ');
    },
    samples: [
      ['7 3\n10 12 11 14 9 13 15\n', 'From day 1 (10 degrees) the first day with at least 13 is day 4. Day 2 needs 15 degrees and waits for day 7.'],
      ['4 5\n20 18 22 3\n'],
    ],
    small: (r) => {
      const n = r.int(1, 9);
      return line(n, r.int(1, 5)) + row(r.ints(n, 0, 12));
    },
    tests: (r) => {
      const n = 100_000;
      return [
        '1 1\n0\n',
        '2 999\n0 999\n',
        '5 2\n1 2 3 4 5\n',
        '6 1\n5 5 5 6 5 5\n',
        line(2000, 40) + row(r.ints(2000, 0, 999)),
        line(2000, 1) + row(r.ints(2000, 0, 3)),
        line(n, 7) + row(make(n, (i) => (i === n - 1 ? 400 : 999 - Math.floor(i / 101)))),
        line(n, 150) + row(make(n, (i) => Math.max(0, 900 - Math.floor(i / 110) - r.int(0, 60)))),
      ];
    },
    ref: String.raw`int n, d;
cin >> n >> d;
vector<int> a(n), ans(n), st;
for (auto &x : a) cin >> x;
for (int i = n - 1; i >= 0; i--) {
    // From bottom to top the stack holds nearer and strictly colder days.
    int lo = 0, hi = st.size();
    while (lo < hi) {
        int m = (lo + hi) / 2;
        if (a[st[m]] >= a[i] + d) lo = m + 1;
        else hi = m;
    }
    ans[i] = lo ? st[lo - 1] - i : 0;
    while (!st.empty() && a[st.back()] <= a[i]) st.pop_back();
    st.push_back(i);
}
for (int i = 0; i < n; i++) cout << ans[i] << (i + 1 < n ? ' ' : '\n');`,
  },
  {
    slug: 'the-inspectors-diary',
    title: "The inspector's diary",
    level: 'hard',
    tags: ['greedy', 'intervals', 'union find', 'fenwick tree'],
    text: String.raw`A museum shows $n$ delicate exhibits. Exhibit $i$ is on display from day $l_i$ to day $r_i$, both included, and the insurance demands that it be inspected on at least $c_i$ **different** days of that period.

When the inspector comes to the museum, she inspects everything on display that day. On how many days must she come at least?`,
    input: String.raw`The first line contains $n$. Each of the next $n$ lines contains $l_i$, $r_i$ and $c_i$.`,
    output: 'The smallest number of days on which the inspector has to come.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$
- $1 \le l_i \le r_i \le 10^6$
- $1 \le c_i \le r_i - l_i + 1$`,
    editorial: String.raw`Handle the exhibits in order of their last day $r_i$. When exhibit $i$ comes up, some of the days already chosen lie in $[l_i, r_i]$. If there are $k < c_i$ of them, she needs $c_i - k$ more. Which ones? Every exhibit still to come ends at $r_i$ or later, so among the free days of $[l_i, r_i]$ a **later** one lies in every remaining period in which an earlier one lies. Hence take the latest free days. An exchange argument turns this into a proof: any optimal plan can be shifted to these days without getting longer.

Two operations are needed. Counting the chosen days in a range is a Fenwick tree. Finding the latest free day not after $x$ is a union find structure in which every chosen day points to the day before it. At most $10^6$ days are ever added, so the total is $O((n + D) \log D)$, where $D$ is the last day.

Sorting by the first day instead does not work: a long period would then choose days that later, shorter ones cannot use. Recounting each range day by day costs up to $2 \cdot 10^{10}$ steps.`,
    solve: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const a = make(n, (i) => [v[3 * i]!, v[3 * i + 1]!, v[3 * i + 2]!] as const).sort((x, y) => x[1] - y[1]);
      // Chosen days as disjoint segments [from, to] with the number of days up to and including each.
      const seg: [number, number, number][] = [[-5, -5, 0]];
      for (const [l, r, c] of a) {
        let [lo, hi] = [0, seg.length];
        while (lo < hi) {
          const m = (lo + hi) >> 1;
          if (seg[m]![0] < l) lo = m + 1;
          else hi = m;
        }
        const [, to, upTo] = seg[lo - 1]!;
        let need = c - (seg.at(-1)![2] - upTo) - Math.max(0, to - l + 1);
        if (need <= 0) continue;
        while (r - seg.at(-1)![1] <= need) {
          const [f, t] = seg.pop()!;
          need += t - f + 1;
        }
        seg.push([r - need + 1, r, seg.at(-1)![2] + need]);
      }
      return String(seg.at(-1)![2]);
    },
    brute: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const bits = (m: number) => m.toString(2).replaceAll('0', '').length;
      let best = 99;
      for (let m = 0; m < 512; m++) {
        const ok = make(n, (i) => i).every((i) => {
          let k = 0;
          for (let d = v[3 * i]!; d <= v[3 * i + 1]!; d++) k += (m >> (d - 1)) & 1;
          return k >= v[3 * i + 2]!;
        });
        if (ok) best = Math.min(best, bits(m));
      }
      return String(best);
    },
    samples: [
      ['3\n1 5 2\n4 8 3\n7 9 1\n', 'Days 4, 5 and 8 are enough: two of them in the first period, three in the second and one in the third.'],
      ['2\n1 2 2\n4 4 1\n'],
    ],
    small: (r) => {
      const n = r.int(1, 5);
      return line(n) + rows(make(n, () => {
        const [a, b] = r.ints(2, 1, 9).sort((x, y) => x - y) as [number, number];
        return [a, b, r.int(1, b - a + 1)];
      }));
    },
    tests: (r) => {
      const D = 1_000_000;
      const big = (n: number, d: number, len: number, full: number) =>
        line(n) + rows(make(n, () => {
          const a = r.int(1, d);
          const b = Math.min(d, a + r.int(0, len));
          return [a, b, r.int(1, Math.max(1, Math.floor((b - a + 1) * full)))];
        }));
      return [
        '1\n1 1 1\n',
        '1\n1 1000000 1000000\n',
        '3\n1 9 3\n2 8 3\n3 7 3\n',
        '4\n1 10 5\n1 3 2\n2 6 3\n9 10 1\n',
        big(50, 100, 30, 0.6),
        big(3000, D, 500, 1),
        big(20_000, D, 700_000, 0.4),
        line(20_000) + rows(make(20_000, (i) => [1 + i, 900_000 + 5 * i, 200_000 + 9 * i])),
      ];
    },
    helpers: String.raw`int up[1000005], tree_[1000005];
int freeDay(int x) {
    while (up[x] != x) x = up[x] = up[up[x]];
    return x;
}`,
    ref: String.raw`const int D = 1000000;
int n;
cin >> n;
vector<array<int, 3>> a(n);
for (auto &[r, l, c] : a) cin >> l >> r >> c;
sort(a.begin(), a.end());
for (int i = 0; i <= D; i++) up[i] = i;
auto sum = [&](int i) { int s = 0; for (; i > 0; i -= i & -i) s += tree_[i]; return s; };
int total = 0;
for (auto [r, l, c] : a) {
    int need = c - (sum(r) - sum(l - 1));
    while (need-- > 0) {
        int day = freeDay(r);
        up[day] = day - 1;
        total++;
        for (int i = day; i <= D; i += i & -i) tree_[i]++;
    }
}
cout << total << '\n';`,
  },
  {
    slug: 'frames-from-offcuts',
    title: 'Frames from offcuts',
    level: 'easy',
    tags: ['greedy', 'sorting'],
    text: String.raw`A carpenter has $n$ wooden offcuts and wants to turn them into rectangular picture frames. Every frame has four sides, each made of one offcut. An offcut can be sawn down to any shorter integer length, but what is cut off is only good for the stove, and offcuts cannot be glued together.

The value of a frame is its area, width times height. What is the largest total value of all the frames the carpenter can make?`,
    input: String.raw`The first line contains $n$. The second line contains the lengths $a_1, \dots, a_n$.`,
    output: 'The largest possible sum of the areas, or `0` if not even one frame can be made.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$
- $1 \le a_i \le 10^6$`,
    editorial: String.raw`Two opposite sides must be equal, so two offcuts together give one side length, the shorter of the two. Sort the offcuts in decreasing order. The best pairs are neighbours: (1st, 2nd), (3rd, 4th) and so on. The $k$-th longest side can never exceed the $2k$-th longest offcut, because $k$ sides at least that long use up $2k$ offcuts, and pairing neighbours reaches this bound for all $k$ at once.

Now the side lengths are $s_1 \ge s_2 \ge \dots$ and have to be paired again, this time to maximise a sum of products. By the rearrangement idea, large goes with large: $s_1 s_2 + s_3 s_4 + \dots$, since for $a \ge b \ge c \ge d$ we have $ab + cd \ge ac + bd$.

So sort once and add $a_2 a_4 + a_6 a_8 + \dots$ over complete groups of four. Combining a long side with a short one to "balance" the frames is the typical wrong turn. The sum can reach $5 \cdot 10^{15}$, so use 64-bit integers.`,
    solve: (s) => {
      const [, ...a] = nums(s);
      const count = new Int32Array(1_000_001);
      for (const x of a) count[x]!++;
      // Collect pairs from long to short, carrying a lonely offcut down to the next length.
      let [spare, side, total] = [0, 0, 0];
      for (let x = 1_000_000; x > 0; x--) {
        let k = count[x]! + spare;
        for (; k >= 2; k -= 2) {
          if (side) {
            total += side * x;
            side = 0;
          } else side = x;
        }
        spare = k;
      }
      return String(total);
    },
    brute: (s) => {
      const [n, ...a] = nums(s) as [number, ...number[]];
      const go = (left: number[]): number => {
        if (left.length < 4) return 0;
        const [x, ...rest] = left as [number, ...number[]];
        let best = go(rest);
        for (let i = 0; i < rest.length; i++)
          for (let j = 0; j < rest.length; j++)
            for (let k = j + 1; k < rest.length; k++) {
              if (j === i || k === i) continue;
              const area = Math.min(x, rest[i]!) * Math.min(rest[j]!, rest[k]!);
              best = Math.max(best, area + go(rest.filter((_, t) => t !== i && t !== j && t !== k)));
            }
        return best;
      };
      return String(go(a.slice(0, n)));
    },
    samples: [
      ['5\n7 3 8 5 5\n', 'Saw the 8 down to 7. One frame of 7 by 5 has area 35, and the offcut of length 3 is left over.'],
      ['3\n9 9 9\n', 'Three offcuts are not enough for a frame.'],
    ],
    small: (r) => {
      const n = r.int(1, 8);
      return line(n) + row(r.ints(n, 1, 9));
    },
    tests: (r) => {
      const big = (n: number, hi: number) => line(n) + row(r.ints(n, 1, hi));
      return ['1\n1\n', '4\n1 1 1 1\n', '7\n1 2 3 4 5 6 7\n', '8\n9 9 9 1 1 1 1 1\n', big(10, 20), big(999, 100), line(20_000) + row(make(20_000, () => 1_000_000)), big(20_000, 1e6), big(19_999, 1e6), big(19_998, 1000)];
    },
    ref: String.raw`int n;
cin >> n;
vector<ll> a(n);
for (auto &x : a) cin >> x;
sort(a.rbegin(), a.rend());
ll total = 0;
for (int i = 0; i + 3 < n; i += 4) total += a[i + 1] * a[i + 3];
cout << total << '\n';`,
  },
  {
    slug: 'a-veteran-on-every-watch',
    title: 'A veteran on every watch',
    level: 'medium',
    tags: ['binary search', 'greedy', 'math'],
    text: String.raw`A mountain fort must be guarded every night by a watch of exactly $k$ different people, and **at least one of them must be a veteran**. Guard $i$ is willing to serve on at most $a_i$ nights before going home; veterans and recruits alike.

The nights are planned from tonight on, without a gap. For how many nights can the fort be guarded at most?`,
    input: String.raw`The first line contains $n$ and $k$. The second line contains $a_1, \dots, a_n$. The third line contains $n$ numbers $v_i$: $1$ if guard $i$ is a veteran and $0$ if not.`,
    output: 'The largest number of nights.',
    limits: String.raw`- $1 \le k \le n \le 3 \cdot 10^4$
- $1 \le a_i \le 10^9$`,
    editorial: String.raw`Ask the question backwards: can $T$ nights be covered? A guard cannot serve more than $\min(a_i, T)$ nights, so two conditions are necessary: $\sum \min(a_i, T) \ge kT$ over all guards, and $\sum \min(a_i, T) \ge T$ over the veterans.

They are also sufficient. Draw a table with $k$ rows and $T$ columns and fill it row by row with the guards, **veterans first**, each taking $\min(a_i, T)$ cells in a row and continuing on the next line. Nobody appears twice in a column, because a stretch of at most $T$ cells never comes back to the same column. The first row contains only veterans.

If $T$ nights work, fewer do as well, so binary search on $T$. An upper bound is the sum of all $a_i$, about $3 \cdot 10^{13}$, and $kT$ still fits into 64 bits. The cost is $O(n \log \sum a_i)$.

Dividing the total by $k$ is wrong, because one very willing guard cannot fill two places on the same night. Simulating the nights is far too slow.`,
    solve: (s) => {
      const [n, k0, ...v] = nums(s) as [number, number, ...number[]];
      const a = v.slice(0, n);
      const veterans = a.reduce((t, x, i) => t + (v[n + i] ? x : 0), 0);
      // A guard with more nights than the average place needs simply holds one place for good.
      const desc = [...a].sort((x, y) => y - x);
      let sum = desc.reduce((x, y) => x + y, 0);
      let k = k0;
      for (const x of desc) {
        if (x * k <= sum) break;
        sum -= x;
        k--;
      }
      return String(Math.min(veterans, Math.floor(sum / k)));
    },
    brute: (s) => {
      const [n, k, ...v] = nums(s) as [number, number, ...number[]];
      const memo = new Map<string, number>();
      const teams = make(1 << n, (m) => make(n, (i) => i).filter((i) => (m >> i) & 1)).filter((t) => t.length === k && t.some((i) => v[n + i]));
      const go = (left: number[]): number => {
        const key = left.join();
        const known = memo.get(key);
        if (known !== undefined) return known;
        let best = 0;
        for (const t of teams) if (t.every((i) => left[i]! > 0)) best = Math.max(best, 1 + go(left.map((x, i) => x - (t.includes(i) ? 1 : 0))));
        memo.set(key, best);
        return best;
      };
      return String(go(v.slice(0, n)));
    },
    samples: [
      ['4 2\n10 2 1 1\n0 1 1 0\n', 'There are three veteran nights in all. Guard 1 can take the other place every time, so three nights are possible.'],
      ['3 2\n9 2 1\n1 0 0\n', 'Guard 1 can be there every night, but needs company. After three nights the others are gone.'],
      ['2 1\n5 5\n0 0\n', 'There is no veteran at all.'],
    ],
    small: (r) => {
      const n = r.int(1, 4);
      return line(n, r.int(1, n)) + row(r.ints(n, 1, 4)) + row(make(n, () => (r.next() < 0.6 ? 1 : 0)));
    },
    tests: (r) => {
      const big = (n: number, k: number, f: (i: number) => number, p: number) => line(n, k) + row(make(n, f)) + row(make(n, () => (r.next() < p ? 1 : 0)));
      return [
        '1 1\n1000000000\n1\n',
        '1 1\n7\n0\n',
        '3 3\n5 6 7\n1 0 0\n',
        '5 3\n100 100 1 1 1\n0 1 0 0 0\n',
        '5 2\n1000000000 1 1 1 1\n1 1 1 1 1\n',
        big(100, 10, () => r.int(1, 30), 0.05),
        big(30_000, 1, () => 1e9, 1),
        big(20_000, 9000, (i) => (i % 3 ? r.int(1, 1000) : r.int(1, 1e9)), 0.5),
        big(20_000, 12_000, (i) => Math.max(1, Math.floor(1e9 / (i + 1))), 0.3),
        big(20_000, 700, () => r.int(1, 1e6), 0.001),
      ];
    },
    ref: String.raw`int n;
ll k;
cin >> n >> k;
vector<ll> a(n), v(n);
for (auto &x : a) cin >> x;
for (auto &x : v) cin >> x;
ll lo = 0, hi = accumulate(a.begin(), a.end(), 0LL);
while (lo < hi) {
    ll t = (lo + hi + 1) / 2, all = 0, vet = 0;
    for (int i = 0; i < n; i++) {
        ll x = min(a[i], t);
        all += x;
        if (v[i]) vet += x;
    }
    if (all >= k * t && vet >= t) lo = t;
    else hi = t - 1;
}
cout << lo << '\n';`,
  },
  {
    slug: 'flashes-from-the-lantern-room',
    title: 'Flashes from the lantern room',
    level: 'medium',
    tags: ['string matching', 'strings', 'hashing'],
    text: String.raw`The lantern room of a lighthouse is a ring of $n$ glass panes, and pane $i$ has the colour $s_i$. The lamp turns past the panes one by one, from pane $1$ to $2$ and so on, and from pane $n$ back to pane $1$, forever.

A sailor out at sea wrote down the colours of $m$ consecutive flashes. She may have watched for less than one turn or for many turns. How many of the $n$ panes could have produced the **first** flash she wrote down?`,
    input: String.raw`The first line contains the colours $s_1 \dots s_n$ of the panes as a string. The second line contains the colours of the $m$ flashes as a string. Every colour is a lowercase letter.`,
    output: 'The number of panes at which the record can start. Panes are counted separately even if they have the same colour.',
    limits: String.raw`- $1 \le n, m \le 10^5$`,
    editorial: String.raw`A record starting at pane $i$ reads the letters $s_i, s_{i+1}, \dots$ around the ring. All $n$ readings of length $m$ are substrings of one long text: the ring written out again and again until it has $n + m - 1$ letters. So the answer is the number of occurrences of the record in that text, and each occurrence starts at a different pane.

Counting occurrences in linear time is a job for the prefix function (KMP), the Z function or a rolling hash. With KMP the text does not even have to be stored: feed the letter $s_{i \bmod n}$ for $i = 0, \dots, n + m - 2$ and count how often the automaton reaches state $m$. The total is $O(n + m)$.

Writing the ring out only twice is the usual mistake: the record may go around many times. Going one letter too far counts pane 1 twice. Comparing letter by letter from each pane takes $n \cdot m = 10^{10}$ steps on a ring that is almost entirely of one colour.`,
    solve: (s) => {
      const [ring, seen] = s.trim().split('\n') as [string, string];
      const [n, m] = [ring.length, seen.length];
      const text = `${seen}#${ring.repeat(Math.ceil((n + m) / n)).slice(0, n + m - 1)}`;
      const z = new Int32Array(text.length);
      let [l, r, count] = [0, 0, 0];
      for (let i = 1; i < text.length; i++) {
        let k = i < r ? Math.min(r - i, z[i - l]!) : 0;
        while (i + k < text.length && text[k] === text[i + k]) k++;
        z[i] = k;
        if (i + k > r) [l, r] = [i, i + k];
        if (k === m) count++;
      }
      return String(count);
    },
    brute: (s) => {
      const [ring, seen] = s.trim().split('\n') as [string, string];
      return String([...ring].filter((_, i) => [...seen].every((c, j) => c === ring[(i + j) % ring.length])).length);
    },
    samples: [
      ['rgrgg\ngrg\n', 'Starting at pane 2 she sees g, r, g. Starting at pane 5 she sees g, then r and g from panes 1 and 2.'],
      ['ab\nbababab\n', 'The record covers more than three turns and can only start at pane 2.'],
      ['aaa\naa\n'],
    ],
    small: (r) => `${r.string(r.int(1, 6), 'ab')}\n${r.string(r.int(1, r.pick([3, 9])), r.pick(['ab', 'a', 'ab']))}\n`,
    tests: (r) => {
      const n = 100_000;
      const a = 'a'.repeat(n);
      const unit = r.string(500, 'ab');
      const around = unit.repeat(200);
      return [
        'z\nz\n',
        'z\nzzzzz\n',
        'z\nzzyzz\n',
        'abc\ncabcabcabcab\n',
        `${a}\n${a}\n`,
        `${a.slice(1)}b\n${a.slice(0, 50_000)}\n`,
        `${a}\n${a.slice(1)}b\n`,
        `${around}\n${(unit + unit).slice(77, 77 + 500).repeat(150)}\n`,
        `${r.string(50_000, 'ab')}\n${r.string(9, 'ab')}\n`,
        `${unit}\n${around.slice(123)}\n`,
      ];
    },
    ref: String.raw`string s, p;
cin >> s >> p;
int n = s.size(), m = p.size();
vector<int> f(m + 1);
for (int i = 1, k = 0; i < m; i++) {
    while (k && p[i] != p[k]) k = f[k];
    if (p[i] == p[k]) k++;
    f[i + 1] = k;
}
int count = 0;
for (int i = 0, k = 0; i < n + m - 1; i++) {
    char c = s[i % n];
    while (k && (k == m || p[k] != c)) k = f[k];
    if (p[k] == c) k++;
    if (k == m) count++;
}
cout << count << '\n';`,
  },
  {
    slug: 'the-restless-waiting-room',
    title: 'The restless waiting room',
    level: 'medium',
    tags: ['heap', 'simulation', 'sorting'],
    text: String.raw`A village has a single doctor. Patient $i$ arrives at minute $a_i$ with pain level $s_i$ and needs $t_i$ minutes of treatment. While a patient waits, the pain level **rises by 1 every minute**.

Whenever the doctor is free, she calls the waiting patient with the highest current pain level, or the one with the smallest number if several are equal. A patient who arrives at exactly that minute is already waiting. If nobody is there, she waits for the next arrival. A treatment is never interrupted.

In which order are the patients treated?`,
    input: String.raw`The first line contains $n$. Line $i$ of the next $n$ lines contains $a_i$, $s_i$ and $t_i$. The arrivals are not sorted.`,
    output: 'One line with the numbers of the patients in the order of treatment.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $0 \le a_i, s_i \le 10^6$
- $1 \le t_i \le 10^3$`,
    editorial: String.raw`The pain levels change all the time, which seems to rule out a heap. But everybody's level rises at the same speed. At minute $x$ patient $i$ is at $s_i + (x - a_i) = (s_i - a_i) + x$, so the comparison between two waiting patients never changes: the one with the larger $s_i - a_i$ is always ahead. That number is fixed on arrival and can be used as a key.

Sort the patients by arrival. Keep the clock and a heap of waiting patients ordered by $s_i - a_i$, then by smaller number. Whenever the doctor is free, first add everyone with $a_i$ not later than the clock. If the heap is empty, move the clock to the next arrival. Otherwise take the top patient and advance the clock by the treatment time. Each patient enters and leaves the heap once, so this is $O(n \log n)$.

Typical errors are using $s_i$ alone as the key, and calling the next patient before the arrivals of that very minute have been added.`,
    solve: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const key = (i: number) => v[3 * i + 1]! - v[3 * i]!;
      const byRank = make(n, (i) => i).sort((x, y) => key(y) - key(x) || x - y);
      const rank = Array<number>(n).fill(0);
      byRank.forEach((p, i) => (rank[p] = i));
      const arrivals = make(n, (i) => i).sort((x, y) => v[3 * x]! - v[3 * y]!);
      // Waiting patients as marks on their ranks, with a count per block of ranks.
      const B = 180;
      const here = new Uint8Array(n);
      const inBlock = new Int32Array(Math.ceil(n / B));
      let [clock, next, waiting] = [0, 0, 0];
      const out: number[] = [];
      while (out.length < n) {
        if (!waiting && v[3 * arrivals[next]!]! > clock) clock = v[3 * arrivals[next]!]!;
        for (; next < n && v[3 * arrivals[next]!]! <= clock; next++, waiting++) {
          const k = rank[arrivals[next]!]!;
          here[k] = 1;
          inBlock[Math.floor(k / B)]!++;
        }
        const b = inBlock.findIndex((c) => c > 0);
        const k = here.indexOf(1, b * B);
        here[k] = 0;
        inBlock[b]!--;
        waiting--;
        out.push(byRank[k]! + 1);
        clock += v[3 * byRank[k]! + 2]!;
      }
      return out.join(' ');
    },
    brute: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const pain = make(n, (i) => v[3 * i + 1]!);
      const out: number[] = [];
      for (let minute = 0, busy = 0; out.length < n; minute++) {
        const waiting = make(n, (i) => i).filter((i) => v[3 * i]! <= minute && !out.includes(i + 1));
        if (busy <= minute && waiting.length) {
          const worst = Math.max(...waiting.map((i) => pain[i]!));
          const who = waiting.find((i) => pain[i] === worst)!;
          out.push(who + 1);
          busy = minute + v[3 * who + 2]!;
        }
        for (const i of waiting) pain[i]!++;
      }
      return out.join(' ');
    },
    samples: [
      ['4\n0 5 10\n3 4 2\n1 3 5\n8 8 1\n', 'Patient 1 is alone at first. At minute 10 the pain levels are 11 for patient 2, 12 for patient 3 and 10 for patient 4, so patient 3 is next.'],
      ['3\n5 0 5\n10 6 1\n5 1 5\n', 'At minute 10 patient 1 has reached level 5, and patient 2 arrives with level 6.'],
    ],
    small: (r) => {
      const n = r.int(1, 7);
      return line(n) + rows(make(n, () => [r.int(0, 12), r.int(0, 8), r.int(1, 6)]));
    },
    tests: (r) => {
      const big = (n: number, a: number, s: number, t: number) => line(n) + rows(make(n, () => [r.int(0, a), r.int(0, s), r.int(1, t)]));
      return [
        '1\n1000000 0 1\n',
        '3\n4 4 1\n4 4 1\n4 4 1\n',
        '3\n0 0 1\n1 5 1\n1 6 1\n',
        '4\n0 9 100\n10 0 1\n0 0 1\n90 85 1\n',
        big(300, 500, 100, 4),
        big(5000, 1000, 5, 1000),
        big(8000, 1e6, 1e6, 200),
        big(8000, 1e6, 100, 100),
        big(30_000, 1e6, 1e6, 1000),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<array<ll, 4>> p(n);
for (int i = 0; i < n; i++) {
    ll a, s, t;
    cin >> a >> s >> t;
    p[i] = {a, a - s, i, t};
}
sort(p.begin(), p.end());
priority_queue<array<ll, 3>, vector<array<ll, 3>>, greater<>> q;
ll clock = 0;
for (int i = 0, done = 0; done < n; done++) {
    if (q.empty()) clock = max(clock, p[i][0]);
    while (i < n && p[i][0] <= clock) q.push({p[i][1], p[i][2], p[i][3]}), i++;
    auto [key, who, t] = q.top();
    q.pop();
    clock += t;
    cout << who + 1 << (done + 1 < n ? ' ' : '\n');
}`,
  },
  {
    slug: 'clean-sweeps',
    title: 'Clean sweeps',
    level: 'hard',
    tags: ['fenwick tree', 'combinatorics', 'divide and conquer'],
    text: String.raw`In a triathlon, $n$ athletes compete in swimming, cycling and running, and each discipline has its own ranking without ties. The athletes are numbered by their swimming rank: athlete $1$ was the fastest swimmer and athlete $n$ the slowest.

Athlete $A$ has a **clean sweep** over athlete $B$ if $A$ was ahead of $B$ in all three disciplines. How many pairs $(A, B)$ are clean sweeps?`,
    input: String.raw`The first line contains $n$. The second line contains $p_1, \dots, p_n$, where $p_i$ is the cycling rank of athlete $i$. The third line contains $q_1, \dots, q_n$, the running ranks. Both lines are permutations of $1, \dots, n$.`,
    output: 'The number of clean sweeps.',
    limits: String.raw`- $1 \le n \le 8 \cdot 10^4$`,
    editorial: String.raw`Counting points that are smaller in three coordinates usually needs a heavy tool such as divide and conquer over a Fenwick tree. That passes, but there is a much shorter way, because only the total is asked.

Take any two athletes and look at the three pairs of disciplines: swim and cycle, swim and run, cycle and run. If one athlete wins everything, all **three** pairs of disciplines agree about who is better. If not, one discipline disagrees with the other two, so exactly **one** pair agrees. Let $S$ be the number of agreements over all pairs of athletes and all pairs of disciplines, $C = n(n-1)/2$, and $x$ the answer. Then $S = 3x + (C - x)$, so $x = (S - C) / 2$.

The disagreements between two rankings are simply the inversions of one ranking listed in the order of the other. That is three inversion counts with a Fenwick tree or merge sort, $O(n \log n)$ in total. For cycle and run, list the running ranks in cycling order. Comparing all pairs takes $3.2 \cdot 10^9$ steps.`,
    solve: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const p = v.slice(0, n);
      const q = v.slice(n, 2 * n);
      const tree = new Int32Array(n + 1);
      let total = 0;
      // Divide by swimming rank, merge by cycling rank, count running ranks in the tree.
      const go = (l: number, r: number): number[] => {
        if (r - l === 1) return [l];
        const m = (l + r) >> 1;
        const [a, b] = [go(l, m), go(m, r)];
        const out: number[] = [];
        let i = 0;
        for (const x of b) {
          for (; i < a.length && p[a[i]!]! < p[x]!; i++) {
            out.push(a[i]!);
            for (let k = q[a[i]!]!; k <= n; k += k & -k) tree[k]!++;
          }
          out.push(x);
          for (let k = q[x]!; k > 0; k -= k & -k) total += tree[k]!;
        }
        for (let j = 0; j < i; j++) for (let k = q[a[j]!]!; k <= n; k += k & -k) tree[k]!--;
        for (; i < a.length; i++) out.push(a[i]!);
        return out;
      };
      go(0, n);
      return String(total);
    },
    brute: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      let c = 0;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (v[i]! < v[j]! && v[n + i]! < v[n + j]!) c++;
      return String(c);
    },
    samples: [
      ['4\n2 1 3 4\n1 3 2 4\n', 'Athlete 1 sweeps athletes 3 and 4, and athletes 2 and 3 both sweep athlete 4. Athlete 1 lost to athlete 2 on the bike, and 2 lost to 3 in the run.'],
      ['3\n3 2 1\n1 2 3\n'],
    ],
    small: (r) => {
      const n = r.int(1, 7);
      const perm = () => make(n, (i) => [r.next(), i + 1] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
      return line(n) + row(perm()) + row(perm());
    },
    tests: (r) => {
      const perm = (n: number) => make(n, (i) => [r.next(), i + 1] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
      const near = (n: number, w: number) => {
        const order = make(n, (i) => [i + r.int(0, w), i] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        const rank = Array<number>(n).fill(0);
        order.forEach((x, i) => (rank[x[1]] = i + 1));
        return rank;
      };
      const up = (n: number) => make(n, (i) => i + 1);
      return [
        '1\n1\n1\n',
        '2\n1 2\n1 2\n',
        '2\n1 2\n2 1\n',
        line(500) + row(up(500)) + row(up(500)),
        line(501) + row(up(501).reverse()) + row(up(501).reverse()),
        line(1000) + row(perm(1000)) + row(perm(1000)),
        line(3000) + row(near(3000, 100)) + row(perm(3000)),
        line(80_000) + row(near(80_000, 9000)) + row(near(80_000, 40_000)),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<int> p(n), q(n), r(n);
for (auto &x : p) cin >> x;
for (auto &x : q) cin >> x;
for (int i = 0; i < n; i++) r[p[i] - 1] = q[i];
ll pairs = (ll)n * (n - 1) / 2, agree = 0;
for (auto *v : {&p, &q, &r}) {
    vector<int> t(n + 1);
    for (int x : *v) {
        for (int i = x; i > 0; i -= i & -i) agree += t[i];
        for (int i = x; i <= n; i += i & -i) t[i]++;
    }
}
cout << (agree - pairs) / 2 << '\n';`,
  },
];
