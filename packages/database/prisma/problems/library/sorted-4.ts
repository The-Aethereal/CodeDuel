import { nums } from '../kit';
import { line, type LibraryProblem } from './define';

const row = (xs: readonly (number | string)[]) => `${xs.join(' ')}\n`;
const rows = (xs: readonly (readonly (number | string)[])[]) => xs.map(row).join('');
const make = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i));

export const sorted4: LibraryProblem[] = [
  {
    slug: 'grades-of-beekeeping',
    title: 'Grades of beekeeping',
    level: 'easy',
    tags: ['sorting', 'binary search', 'greedy'],
    text: String.raw`The beekeepers' guild awards grades. A beekeeper reaches grade $k$ if at least $k$ of her hives gave at least $k^2$ jars of honey **each** this year. Everybody has grade $0$.

Given the harvest of every hive of one beekeeper, find the highest grade she has reached.`,
    input: String.raw`The first line contains $n$, the number of hives. The second line contains $a_1, \dots, a_n$, the jars from each hive.`,
    output: 'The highest grade.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $0 \le a_i \le 10^9$`,
    editorial: String.raw`For grade $k$ only the $k$ best hives matter: if any $k$ hives have at least $k^2$ jars, then the $k$ best ones have. Sort the harvests in decreasing order. Grade $k$ is reached exactly when the $k$-th value is at least $k^2$.

As $k$ grows, the $k$-th value can only fall while $k^2$ rises, so once the condition fails it fails forever. Walk along the sorted list and stop at the first failure, or binary search for it. The cost is $O(n \log n)$. Without sorting, one can binary search on $k$ and count the hives with at least $k^2$ jars in each step, because reaching grade $k$ also means reaching grade $k - 1$.

Testing each $k$ with a fresh count over all hives takes up to $n^2$ steps. Note also that $k^2$ can reach $9 \cdot 10^8$, which still fits into 32 bits here, but only just, and that the answer is $0$ if all hives are empty.`,
    solve: (s) => {
      const [n, ...a] = nums(s) as [number, ...number[]];
      // Bucket every hive by the highest grade it can support, then sum up from the top.
      const support = Array<number>(n + 1).fill(0);
      for (const x of a) support[Math.min(n, Math.floor(Math.sqrt(x)))]!++;
      let hives = 0;
      for (let k = n; k > 0; k--) if ((hives += support[k]!) >= k) return String(k);
      return '0';
    },
    brute: (s) => {
      const [n, ...a] = nums(s) as [number, ...number[]];
      return String(Math.max(...make(n + 1, (k) => (a.filter((x) => x >= k * k).length >= k ? k : 0))));
    },
    samples: [
      ['6\n3 10 25 9 0 8\n', 'Three hives gave at least 9 jars, so she has grade 3. Grade 4 needs four hives with at least 16.'],
      ['2\n0 0\n'],
      ['4\n16 20 16 99\n', 'All four hives gave at least 16 jars.'],
    ],
    small: (r) => {
      const n = r.int(1, 7);
      return line(n) + row(r.ints(n, 0, r.pick([5, 20, 60])));
    },
    tests: (r) => {
      const n = 30_000;
      return [
        '1\n0\n',
        '1\n1\n',
        '5\n15 15 15 15 15\n',
        '5\n25 25 25 25 24\n',
        line(1000) + row(r.ints(1000, 0, 100_000)),
        line(n) + row(make(n, () => 900_000_000)),
        line(n) + row(make(n, (i) => (i === 777 ? 899_999_999 : 900_000_000))),
        line(n) + row(r.ints(n, 0, 1e9)),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<ll> a(n);
for (auto &x : a) cin >> x;
sort(a.rbegin(), a.rend());
ll k = 0;
while (k < n && a[k] >= (k + 1) * (k + 1)) k++;
cout << k << '\n';`,
  },
  {
    slug: 'seats-in-the-reading-room',
    title: 'Seats in the reading room',
    level: 'medium',
    tags: ['binary search', 'greedy', 'sorting'],
    text: String.raw`Along the wall of a library runs one long desk. Seats are given by their distance in centimetres from the door. Strangers already sit on $m$ of them, and $n$ other seats are free.

A group of $k$ friends wants to sit down, but they chatter as soon as somebody is near. They choose $k$ of the free seats so that the smallest distance between a friend and **any other person**, friend or stranger, is as large as possible. What is this distance? The distances among the strangers do not matter.`,
    input: String.raw`The first line contains $n$, $m$ and $k$. The second line contains the positions of the free seats and the third line those of the strangers, both in no particular order.`,
    output: 'The largest possible smallest distance in centimetres.',
    limits: String.raw`- $1 \le k \le n \le 2 \cdot 10^4$
- $1 \le m \le 2 \cdot 10^4$
- All positions are different integers between $0$ and $10^9$`,
    editorial: String.raw`Suppose the friends insist on a distance of at least $D$. Then every free seat closer than $D$ to a stranger is useless, no matter what the others do. From the remaining seats take as many as possible with gaps of at least $D$: go from left to right and take a seat whenever it is at least $D$ away from the last one taken. Taking the first possible seat is optimal, because it leaves the most room for the rest.

If $k$ friends fit for $D$, they also fit for every smaller $D$, so binary search the largest $D$ that works. $D = 1$ always works since all positions differ.

The distance to the nearest stranger does not depend on $D$. Compute it once for each free seat with a binary search or a merge of the two sorted lists. Then each test is linear, and the total is $O(n \log n + m \log m + n \log 10^9)$.

A greedy choice of the seats farthest from the strangers fails, because these seats may all be next to each other.`,
    solve: (s) => {
      const [n, m, k, ...v] = nums(s) as [number, number, number, ...number[]];
      const free = v.slice(0, n).sort((a, b) => a - b);
      const taken = [-1e10, ...v.slice(n, n + m).sort((a, b) => a - b), 1e10];
      let t = 0;
      const room = free.map((x) => {
        while (taken[t + 1]! < x) t++;
        return Math.min(x - taken[t]!, taken[t + 1]! - x);
      });
      const fits = (d: number) => {
        let [count, last] = [0, Infinity];
        for (let i = n - 1; i >= 0; i--)
          if (room[i]! >= d && last - free[i]! >= d) {
            count++;
            last = free[i]!;
          }
        return count >= k;
      };
      let best = 0;
      for (let step = 2 ** 30; step >= 1; step /= 2) if (fits(best + step)) best += step;
      return String(best);
    },
    brute: (s) => {
      const [n, m, k, ...v] = nums(s) as [number, number, number, ...number[]];
      const others = v.slice(n, n + m);
      let best = 0;
      for (let mask = 0; mask < 1 << n; mask++) {
        const group = v.slice(0, n).filter((_, i) => (mask >> i) & 1);
        if (group.length !== k) continue;
        let near = Infinity;
        for (const x of group) for (const y of [...group, ...others]) if (x !== y) near = Math.min(near, Math.abs(x - y));
        best = Math.max(best, near);
      }
      return String(best);
    },
    samples: [
      ['6 2 2\n1 4 6 7 12 14\n0 10\n', 'The seats 6 and 14 are 8 apart, and both are 4 away from the stranger at 10.'],
      ['3 1 3\n1 2 3\n100\n'],
    ],
    small: (r) => {
      const all = [...new Set(r.ints(r.int(4, 11), 0, 25))];
      const m = r.int(1, Math.max(1, all.length - 1));
      const n = all.length - m;
      return n ? line(n, m, r.int(1, n)) + row(all.slice(m)) + row(all.slice(0, m)) : '1 1 1\n5\n9\n';
    },
    tests: (r) => {
      const big = (n: number, m: number, k: number, hi: number) => {
        const all = [...new Set(r.ints(n + m, 0, hi))];
        const strangers = all.slice(0, m);
        const free = all.slice(m);
        return line(free.length, m, Math.min(k, free.length)) + row(free) + row(strangers);
      };
      return [
        '1 1 1\n0\n1000000000\n',
        '2 1 2\n0 1000000000\n1\n',
        '2 1 2\n0 1000000000\n500000000\n',
        '5 2 2\n50 51 52 20 80\n0 100\n',
        big(100, 10, 20, 2000),
        big(20_000, 1, 2, 1e9),
        big(20_000, 20_000, 5000, 1e9),
        big(20_000, 50, 3000, 1e9),
        line(20_000, 2, 10_000) + row(make(20_000, (i) => i + 1)) + row([0, 1e9]),
      ];
    },
    ref: String.raw`int n, m, k;
cin >> n >> m >> k;
vector<ll> f(n), s(m), room(n);
for (auto &x : f) cin >> x;
for (auto &x : s) cin >> x;
sort(f.begin(), f.end());
sort(s.begin(), s.end());
for (int i = 0; i < n; i++) {
    auto it = lower_bound(s.begin(), s.end(), f[i]);
    room[i] = 4e18;
    if (it != s.end()) room[i] = *it - f[i];
    if (it != s.begin()) room[i] = min(room[i], f[i] - *prev(it));
}
ll lo = 1, hi = 1000000000;
while (lo < hi) {
    ll d = (lo + hi + 1) / 2, last = -4e18;
    int c = 0;
    for (int i = 0; i < n; i++) if (room[i] >= d && f[i] - d >= last) c++, last = f[i];
    if (c >= k) lo = d;
    else hi = d - 1;
}
cout << lo << '\n';`,
  },
  {
    slug: 'the-lamplighters',
    title: 'The lamplighters',
    level: 'hard',
    tags: ['binary search', 'greedy', 'two pointers'],
    text: String.raw`On a long straight avenue, $m$ street lamps have to be lit at dusk. There are $n$ lamplighters, each standing somewhere on the avenue. They all start walking at the same time with a speed of one metre per second. They may turn around as often as they like, and lighting a lamp takes no time when passing it.

After how many seconds can all lamps be lit at the earliest?`,
    input: String.raw`The first line contains $n$ and $m$. The second line contains the positions of the lamplighters and the third line the positions of the lamps, both in metres and in no particular order. Positions may repeat.`,
    output: 'The smallest number of seconds. It is always an integer.',
    limits: String.raw`- $1 \le n, m \le 2 \cdot 10^4$
- All positions are between $0$ and $10^9$`,
    editorial: String.raw`Ask whether $T$ seconds are enough, and binary search on $T$. Sort the lamplighters and the lamps. Lamplighters need not overtake each other, so each of them lights a block of consecutive lamps.

Take the leftmost lamplighter, at $p$, and the leftmost dark lamp, at $q$. If $q < p$, this lamp is his job, since everyone else is even farther away. With $x = p - q$ we need $x \le T$. He can go left first and then right, which ends at $p + (T - 2x)$, or go right first and turn back in time, which reaches $p + (T - x) / 2$. The better of the two, but at least $p$, is as far as he can help. If $q \ge p$, he simply reaches $p + T$. Skip all lamps up to that point and continue with the next lamplighter. $T$ is enough when no lamp is left.

One test is linear with two pointers, so the total is $O((n + m) \log V)$ after sorting, where $V$ is the largest possible time, at most $3 \cdot 10^9$. Considering only "left first" is a frequent mistake.`,
    solve: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const men = v.slice(0, n).sort((a, b) => b - a);
      const lamps = v.slice(n, n + m).sort((a, b) => b - a);
      // The same greedy from the right end; for each man, binary search the last lamp of his block.
      const enough = (T: number) => {
        let j = 0;
        for (const p of men) {
          if (j === m) return true;
          const right = Math.max(0, lamps[j]! - p);
          if (right > T) return false;
          const ok = (q: number) => {
            const left = Math.max(0, p - q);
            return left + right + Math.min(left, right) <= T;
          };
          let [lo, hi] = [j, m];
          while (lo < hi) {
            const mid = (lo + hi) >> 1;
            if (ok(lamps[mid]!)) lo = mid + 1;
            else hi = mid;
          }
          j = lo;
        }
        return j === m;
      };
      let [lo, hi] = [0, 3e9];
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        if (enough(mid)) hi = mid;
        else lo = mid + 1;
      }
      return String(lo);
    },
    brute: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const go = (j: number, reach: [number, number][]): number => {
        if (j === m) return Math.max(...reach.map(([l, r]) => l + r + Math.min(l, r)));
        const q = v[n + j]!;
        return Math.min(...reach.map((_, i) => go(j + 1, reach.map(([l, r], t) => (t === i ? [Math.max(l, v[i]! - q), Math.max(r, q - v[i]!)] : [l, r])))));
      };
      return String(go(0, make(n, () => [0, 0])));
    },
    samples: [
      ['2 4\n10 30\n8 15 26 40\n', 'The first goes back to 8 and then on to 15, which takes 9 seconds. The second goes to 26 and then to 40, which takes 18. If the first also took the lamp at 26, he would need 20 seconds.'],
      ['3 2\n5 5 9\n5 9\n', 'All lamps have somebody next to them.'],
    ],
    small: (r) => {
      const [n, m] = [r.int(1, 4), r.int(1, 5)];
      return line(n, m) + row(r.ints(n, 0, 30)) + row(r.ints(m, 0, 30));
    },
    tests: (r) => {
      const big = (n: number, m: number, a: number, b: number) => line(n, m) + row(r.ints(n, 0, a)) + row(r.ints(m, 0, b));
      return [
        '1 1\n0\n1000000000\n',
        '1 2\n500000000\n0 1000000000\n',
        '1 2\n1\n0 1000000000\n',
        '1 2\n999999999\n0 1000000000\n',
        '3 3\n0 0 0\n7 8 9\n',
        big(10, 60, 1000, 1000),
        big(1000, 3000, 1e6, 1e6),
        big(20_000, 20_000, 1e9, 1e9),
        big(500, 20_000, 1e9, 1e9),
        big(20_000, 2000, 5e8, 1e9),
      ];
    },
    ref: String.raw`int n, m;
cin >> n >> m;
vector<ll> p(n), q(m);
for (auto &x : p) cin >> x;
for (auto &x : q) cin >> x;
sort(p.begin(), p.end());
sort(q.begin(), q.end());
ll lo = 0, hi = 3000000000LL;
while (lo < hi) {
    ll T = (lo + hi) / 2;
    int j = 0;
    for (int i = 0; i < n && j < m; i++) {
        ll x = max(0LL, p[i] - q[j]);
        if (x > T) break;
        ll far = p[i] + max({0LL, T - 2 * x, (T - x) / 2});
        while (j < m && q[j] <= far) j++;
    }
    if (j == m) hi = T;
    else lo = T + 1;
}
cout << lo << '\n';`,
  },
  {
    slug: 'one-cook-many-ovens',
    title: 'One cook, many ovens',
    level: 'easy',
    tags: ['greedy', 'sorting'],
    text: String.raw`A cook has to bake $n$ pies for a wedding. Pie $i$ needs $p_i$ minutes of preparation and then $b_i$ minutes in an oven. The cook prepares one pie at a time and never interrupts a pie, but the kitchen has more than enough ovens: every pie goes into its own oven the moment it is prepared, while the cook goes on with the next one.

What is the earliest minute at which all pies can be done, if the cook starts at minute $0$ and chooses the order?`,
    input: String.raw`The first line contains $n$. Each of the next $n$ lines contains $p_i$ and $b_i$.`,
    output: 'The earliest possible minute at which the last pie comes out of its oven.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$
- $1 \le p_i, b_i \le 10^9$`,
    editorial: String.raw`The preparation takes the same total time in any order. What we can influence is how much baking is left after it. So pies with a **long baking time should come first**, whatever their preparation time is.

To prove it, take two pies that are prepared one after the other, first $x$ and then $y$, with $b_x < b_y$, and let the cook start on them at minute $t$. The later of the two is done at $t + p_x + p_y + b_y$ or later. After swapping them, $y$ is done at $t + p_y + b_y$ and $x$ at $t + p_x + p_y + b_x$. Both are not later than before, and no other pie is affected. So swaps lead to the order of decreasing $b$ without ever making things worse.

Sort by $b$ in decreasing order, keep the clock $t$, and take the maximum of $t + b_i$ after each preparation. This is $O(n \log n)$. Sorting by $p$, by $p + b$ or by the ratio of the two is tempting but wrong. The result can reach $2 \cdot 10^{13}$.`,
    solve: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      // Whatever the order, some pie with baking time >= x is prepared last among those pies.
      const work = new Map<number, number>();
      for (let i = 0; i < n; i++) work.set(v[2 * i + 1]!, (work.get(v[2 * i + 1]!) ?? 0) + v[2 * i]!);
      let left = [...work.values()].reduce((a, b) => a + b, 0);
      let best = 0;
      for (const x of [...work.keys()].sort((a, b) => a - b)) {
        best = Math.max(best, left + x);
        left -= work.get(x)!;
      }
      return String(best);
    },
    brute: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const go = (used: number, t: number): number => {
        if (used === (1 << n) - 1) return 0;
        return Math.min(...make(n, (i) => ((used >> i) & 1 ? Infinity : Math.max(t + v[2 * i]! + v[2 * i + 1]!, go(used | (1 << i), t + v[2 * i]!)))));
      };
      return String(go(0, 0));
    },
    samples: [
      ['3\n5 4\n1 6\n3 9\n', 'Start with pie 3, which is done at minute 12. Pie 2 is prepared at minute 4 and done at 10. Pie 1 is prepared at minute 9 and done at 13.'],
      ['1\n2 2\n'],
    ],
    small: (r) => {
      const n = r.int(1, 6);
      return line(n) + rows(make(n, () => [r.int(1, 8), r.int(1, 20)]));
    },
    tests: (r) => {
      const big = (n: number, p: number, b: number) => line(n) + rows(make(n, () => [r.int(1, p), r.int(1, b)]));
      const n = 20_000;
      return [
        '1\n1000000000 1000000000\n',
        '2\n1 10\n10 1\n',
        '2\n10 10\n1 9\n',
        '3\n4 7\n4 7\n4 7\n',
        big(50, 10, 300),
        big(3000, 1000, 1e6),
        line(n) + rows(make(n, () => [1e9, 1e9])),
        big(n, 40_000, 1e9),
        line(n) + rows(make(n, (i) => [i + 1, Math.floor((n - i) ** 2 / 2) + r.int(1, 1000)])),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<pair<ll, ll>> a(n);
for (auto &[b, p] : a) cin >> p >> b;
sort(a.rbegin(), a.rend());
ll t = 0, done = 0;
for (auto [b, p] : a) t += p, done = max(done, t + b);
cout << done << '\n';`,
  },
  {
    slug: 'one-bridge-reinforced',
    title: 'One bridge reinforced',
    level: 'medium',
    tags: ['sparse table', 'segment tree', 'data structures'],
    text: String.raw`A mountain road crosses $n$ bridges, numbered along the way, and bridge $i$ can carry $w_i$ tonnes. For a heavy transport, the army engineers can reinforce **one** bridge of the route so that it carries any weight for a few hours. Afterwards it is as weak as before.

For each planned transport over the bridges $l, l + 1, \dots, r$, what is the largest weight that can get through if the engineers choose the right bridge?`,
    input: String.raw`The first line contains $n$ and $q$. The second line contains $w_1, \dots, w_n$. Each of the next $q$ lines contains $l$ and $r$.`,
    output: 'One line per transport with the largest weight in tonnes.',
    limits: String.raw`- $2 \le n \le 10^5$
- $1 \le q \le 4 \cdot 10^4$
- $1 \le w_i \le 10^4$
- $1 \le l < r \le n$`,
    editorial: String.raw`Without the engineers the answer is the minimum of the range. The best bridge to reinforce is the weakest one, so the answer is the **second smallest** value of the range, where equal values count separately. If two bridges share the minimum, the engineers do not help.

A sparse table answers range minimum queries in constant time after $O(n \log n)$ preparation. Let it return the position $p$ of a minimum. Then the second smallest value is the smaller of the minima of $[l, p - 1]$ and $[p + 1, r]$, so three queries are enough. One of these parts may be empty, but not both, since $l < r$.

A segment tree whose nodes store the two smallest values works as well in $O(\log n)$ per query. With a sparse table that stores two smallest values directly, take care: the two blocks of a query overlap, and one bridge could be counted twice. Keeping positions avoids that. Scanning every range takes up to $4 \cdot 10^9$ steps.`,
    solve: (s) => {
      const [n, q, ...v] = nums(s) as [number, number, ...number[]];
      const INF = 1 << 30;
      const lo = new Int32Array(2 * n).fill(INF);
      const second = new Int32Array(2 * n).fill(INF);
      let [x, y] = [INF, INF];
      const take = (k: number) => {
        const [a, b] = [lo[k]!, second[k]!];
        if (a < x) {
          y = Math.min(x, b);
          x = a;
        } else y = Math.min(y, a);
      };
      for (let i = 0; i < n; i++) lo[n + i] = v[i]!;
      for (let k = n - 1; k > 0; k--) {
        x = y = INF;
        take(2 * k);
        take(2 * k + 1);
        lo[k] = x;
        second[k] = y;
      }
      return make(q, (i) => {
        x = y = INF;
        for (let [a, b] = [n + v[n + 2 * i]! - 1, n + v[n + 2 * i + 1]!]; a < b; a >>= 1, b >>= 1) {
          if (a & 1) take(a++);
          if (b & 1) take(--b);
        }
        return y;
      }).join('\n');
    },
    brute: (s) => {
      const [n, q, ...v] = nums(s) as [number, number, ...number[]];
      return make(q, (i) => v.slice(v[n + 2 * i]! - 1, v[n + 2 * i + 1]).sort((a, b) => a - b)[1]).join('\n');
    },
    samples: [
      ['6 3\n9 4 7 3 8 4\n1 5\n3 5\n2 6\n', 'On the first route the bridge with 3 tonnes is reinforced, and the one with 4 tonnes becomes the limit.'],
      ['3 1\n5 5 5\n1 2\n', 'One of the two bridges stays weak.'],
    ],
    small: (r) => {
      const [n, q] = [r.int(2, 9), r.int(1, 6)];
      return line(n, q) + row(r.ints(n, 1, 9)) + rows(make(q, () => {
        const a = r.int(1, n - 1);
        return [a, r.int(a + 1, n)];
      }));
    },
    tests: (r) => {
      const big = (n: number, q: number, f: (i: number) => number, wide: number) => line(n, q) + row(make(n, f)) + rows(make(q, () => {
        const a = r.int(1, Math.min(n - 1, Math.floor(n * wide)));
        return [a, r.int(Math.max(a + 1, Math.floor(n * (1 - wide))), n)];
      }));
      return [
        '2 1\n1 10000\n1 2\n',
        '2 1\n3 3\n1 2\n',
        '5 4\n1 2 3 4 5\n1 5\n4 5\n2 3\n1 2\n',
        big(100, 200, () => r.int(1, 100), 0.9),
        big(5000, 5000, () => r.int(1, 10_000), 1),
        big(5000, 3000, (i) => 10_000 - i, 0.5),
        big(100_000, 40_000, (i) => (i % 997 === 0 ? 1 + i / 997 : r.int(150, 999)), 0.05),
      ];
    },
    ref: String.raw`int n, q;
cin >> n >> q;
vector<int> w(n + 1, INT_MAX);
for (int i = 0; i < n; i++) cin >> w[i];
vector<vector<int>> t(17, vector<int>(n));
iota(t[0].begin(), t[0].end(), 0);
auto better = [&](int a, int b) { return w[b] < w[a] ? b : a; };
for (int j = 1; j < 17; j++) for (int i = 0; i + (1 << j) <= n; i++) t[j][i] = better(t[j - 1][i], t[j - 1][i + (1 << (j - 1))]);
auto at = [&](int l, int r) {
    if (l > r) return n;
    int j = __lg(r - l + 1);
    return better(t[j][l], t[j][r - (1 << j) + 1]);
};
while (q--) {
    int l, r;
    cin >> l >> r;
    l--, r--;
    int p = at(l, r);
    cout << min(w[at(l, p - 1)], w[at(p + 1, r)]) << '\n';
}`,
  },
  {
    slug: 'the-domineering-tenor',
    title: 'The domineering tenor',
    level: 'hard',
    tags: ['two pointers', 'divide and conquer', 'prefix sums', 'binary search'],
    text: String.raw`The singers of a choir stand in one row, and singer $i$ sings with loudness $a_i$. For a recording, the choirmaster picks a group of neighbouring singers. The group is **dominated** if its loudest singer is louder than all the others in the group together. A single singer always dominates the group that consists of nobody else.

How many of the $n(n+1)/2$ possible groups are dominated?`,
    input: String.raw`The first line contains $n$. The second line contains $a_1, \dots, a_n$.`,
    output: 'The number of dominated groups.',
    limits: String.raw`- $1 \le n \le 10^5$
- $1 \le a_i \le 10^9$`,
    editorial: String.raw`Count the groups by the singer $i$ who dominates; there is only one per group. Around $i$ we need the singers taken on the left and on the right to sum to less than $a_i$.

Go left from $i$ as long as the sum of the singers passed stays below $a_i$, and do the same to the right. For each number of singers on the left, the possible numbers on the right follow with a second pointer that only moves back. So singer $i$ costs as many steps as the two walks are long.

This is not quadratic. Suppose the walks to the left from $i_1 < i_2 < \dots$ all pass singer $j$. The walk from $i_2$ also passes $i_1$, so $a_{i_2} > a_{i_1} + a_j$, and in general each $a_{i_t}$ is larger than the **sum of all previous ones**. The values at least double, so at most about 31 walks pass $j$. The total is $O(n \log \max a)$.

Another way: for the maximum of each range, enumerate the shorter side and binary search the other in the prefix sums, in $O(n \log^2 n)$. Checking every group is quadratic.`,
    solve: (s) => {
      const [n, ...a] = nums(s) as [number, ...number[]];
      const sum = new Float64Array(n + 1);
      a.forEach((x, i) => (sum[i + 1] = sum[i]! + x));
      // Nearest singers at least as loud on both sides.
      const prev = new Int32Array(n).fill(-1);
      const next = new Int32Array(n).fill(n);
      const stack: number[] = [];
      for (let i = 0; i < n; i++) {
        while (stack.length && a[stack.at(-1)!]! <= a[i]!) next[stack.pop()!] = i;
        const top = stack.at(-1);
        prev[i] = top ?? -1;
        if (next[i] === n && i > 0 && a[i - 1] === a[i]) prev[i] = i - 1;
        stack.push(i);
      }
      let total = 0;
      for (let i = 0; i < n; i++) {
        const [from, to] = [prev[i]! + 1, next[i]! - 1];
        const need = 2 * a[i]!;
        // first(lo, hi, ok): smallest index in [lo, hi] with ok, or hi + 1.
        const first = (lo: number, hi: number, ok: (k: number) => boolean) => {
          let [l, r] = [lo, hi + 1];
          while (l < r) {
            const m = (l + r) >> 1;
            if (ok(m)) r = m;
            else l = m + 1;
          }
          return l;
        };
        if (i - from < to - i) for (let l = from; l <= i; l++) total += first(i, to, (r) => sum[r + 1]! - sum[l]! >= need) - i;
        else for (let r = i; r <= to; r++) total += i + 1 - first(from, i, (l) => sum[r + 1]! - sum[l]! < need);
      }
      return String(total);
    },
    brute: (s) => {
      const [n, ...a] = nums(s) as [number, ...number[]];
      let c = 0;
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j <= n; j++) {
          const g = a.slice(i, j);
          if (2 * Math.max(...g) > g.reduce((x, y) => x + y, 0)) c++;
        }
      return String(c);
    },
    samples: [
      ['4\n2 5 1 3\n', 'Besides the four single singers these are 2 5, 5 1, 1 3, 2 5 1 and 5 1 3. In the group of all four it is 5 against 6.'],
      ['3\n4 4 4\n', 'Two equally loud singers never dominate each other.'],
    ],
    small: (r) => {
      const n = r.int(1, 9);
      return line(n) + row(make(n, () => (r.next() < 0.3 ? r.int(5, 20) : r.int(1, 4))));
    },
    tests: (r) => {
      const n = 100_000;
      return [
        '1\n1\n',
        '2\n1000000000 1000000000\n',
        '3\n1 3 1\n',
        '3\n1 2 1\n',
        line(30) + row(make(30, (i) => Math.min(1e9, 2 ** i))),
        line(1000) + row(r.ints(1000, 1, 1e9)),
        line(3000) + row(make(3000, () => Math.floor(10 ** (r.next() * 9)))),
        line(n) + row(make(n, (i) => (i === 50_000 ? 1e9 : 1))),
        line(n) + row(make(n, (i) => (i % 1000 === 500 ? r.int(1000, 1e6) : r.int(1, 9)))),
        line(20_000) + row(make(20_000, (i) => 2 ** Math.min(29, Math.log2((i + 1) & -(i + 1)) * 2))),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<ll> a(n);
for (auto &x : a) cin >> x;
ll total = 0;
for (int i = 0; i < n; i++) {
    int r = i;
    ll sum = 0;
    while (r + 1 < n && sum + a[r + 1] < a[i]) sum += a[++r];
    for (int l = i; l >= 0; l--) {
        if (l < i) sum += a[l];
        while (r > i && sum >= a[i]) sum -= a[r--];
        if (sum >= a[i]) break;
        total += r - i + 1;
    }
}
cout << total << '\n';`,
  },
  {
    slug: 'the-hasty-radio-operator',
    title: 'The hasty radio operator',
    level: 'easy',
    tags: ['strings', 'sorting', 'hash table', 'trie'],
    text: String.raw`Every ship of a fleet has its own call sign, a word of lowercase letters. To reach a ship, one spells its call sign letter by letter to the radio operator at headquarters. But the operator is hasty: as soon as the letters heard so far form the **complete** call sign of some ship, he connects the caller with that ship and stops listening.

How many ships can never be reached?`,
    input: String.raw`The first line contains $n$. Each of the next $n$ lines contains one call sign. All call signs are different.`,
    output: 'The number of ships that cannot be reached.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- The call signs have at most $2 \cdot 10^5$ letters in total`,
    editorial: String.raw`A ship cannot be reached exactly when some other call sign is a proper prefix of its own: the operator connects the caller too early. So count the words that have another word as a prefix.

A direct way: put all call signs into a hash set and look up every proper prefix of every word. That is fine for short words, but building all prefixes of one word of length $L$ costs $L^2 / 2$ letters, which hurts if a few words are very long. A trie or a rolling hash avoids this.

Sorting is even simpler. In alphabetical order, a word $p$ is followed directly by all words that begin with $p$. So keep the last reachable word $p$. If the next word starts with $p$, it is unreachable. Otherwise it is reachable and becomes the new $p$. It must **not** replace $p$ when it is unreachable, or words such as $ab$, $abc$, $abd$ would be judged wrongly: $abd$ does not start with $abc$, but with $ab$. The cost is that of sorting the words.`,
    solve: (s) => {
      const words = s.trim().split('\n').slice(1);
      // Trie as a map from (node, letter) to node; a word is lost if it passes the end of another one.
      const next = new Map<number, number>();
      const end: boolean[] = [false];
      const walk = (w: string, visit: (node: number, last: boolean) => void) => {
        let node = 0;
        for (let i = 0; i < w.length; i++) {
          const key = node * 32 + w.charCodeAt(i) - 97;
          let to = next.get(key);
          if (to === undefined) {
            to = end.length;
            next.set(key, to);
            end.push(false);
          }
          node = to;
          visit(node, i === w.length - 1);
        }
      };
      for (const w of words) walk(w, (node, last) => (end[node] ||= last));
      let lost = 0;
      for (const w of words) {
        let early = false;
        walk(w, (node, last) => (early ||= !last && end[node]!));
        if (early) lost++;
      }
      return String(lost);
    },
    brute: (s) => {
      const words = s.trim().split('\n').slice(1);
      return String(words.filter((w) => words.some((p) => p !== w && w.startsWith(p))).length);
    },
    samples: [
      ['5\nabd\nkite\nab\nabc\nki\n', 'Whoever spells `abc` or `abd` ends up with `ab`, and `kite` is cut off after `ki`.'],
      ['3\na\nba\ncba\n', 'All ships can be reached. Only the beginning of a word matters.'],
    ],
    small: (r) => {
      const words = [...new Set(make(r.int(1, 7), () => r.string(r.int(1, 4), 'ab')))];
      return line(words.length) + words.map((w) => `${w}\n`).join('');
    },
    tests: (r) => {
      const list = (words: string[]) => {
        const all = [...new Set(words)];
        return line(all.length) + all.map((w) => `${w}\n`).join('');
      };
      const long = 'a'.repeat(60_000);
      return [
        '1\nz\n',
        '2\nzz\nz\n',
        '4\na\nab\nabc\nabcd\n',
        '4\nb\nab\naab\naaab\n',
        list(make(500, () => r.string(r.int(1, 6), 'abc'))),
        list(make(600, (i) => 'a'.repeat(600 - i))),
        list([long, `b${long}`, `${long}b`]),
        list(make(30_000, () => r.string(r.int(3, 6), 'abcdefghij'))),
        list(make(25_000, () => r.string(r.int(5, 8), 'abcdefghijklmnopqrstuvwxyz'))),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<string> w(n);
for (auto &x : w) cin >> x;
sort(w.begin(), w.end());
int lost = 0;
string p = "#";
for (auto &x : w) {
    if (x.compare(0, p.size(), p) == 0) lost++;
    else p = x;
}
cout << lost << '\n';`,
  },
  {
    slug: 'every-kth-letterbox',
    title: 'Every k-th letterbox',
    level: 'medium',
    tags: ['sqrt decomposition', 'offline queries', 'prefix sums'],
    text: String.raw`Letterboxes stand along a very long street, and box $i$ holds $a_i$ letters. To check the post, inspectors make sample rounds: an inspector starts at box $s$ and then opens every $k$-th box from there, so the boxes $s, s + k, s + 2k, \dots$ up to the end of the street, and counts all the letters in them.

The boxes are not emptied, so each round finds the same letters. How many letters does each inspector count?`,
    input: String.raw`The first line contains $n$ and $q$. The second line contains $a_1, \dots, a_n$. Each of the next $q$ lines describes a round by $s$ and $k$.`,
    output: 'One line per round with the number of letters.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^5$
- $1 \le q \le 4 \cdot 10^4$
- $0 \le a_i \le 1000$
- $1 \le s, k \le n$`,
    editorial: String.raw`There are two simple ways to answer, and both fail alone. Walking along the round takes $n / k$ steps, which is bad for small $k$. Preparing, for one $k$, the sums $f(i) = a_i + f(i + k)$ from the end of the street answers all rounds with this $k$ at once, but costs $n$ steps for every different $k$.

They complement each other. Walk when $k$ is large, say $k > \sqrt n$: that is at most $\sqrt n$ steps. For small $k$ use the prepared sums, and there are only $\sqrt n$ small values. The total is $O((n + q) \sqrt n)$.

Storing the tables for all small $k$ needs hundreds of megabytes. So read all rounds first, group them by $k$, and reuse a **single** array. For a group one can even choose the cheaper way directly: walk if (number of rounds) $\cdot\ n / k$ is less than $n$.

A plain simulation dies on many rounds with $k = 1$ or $2$, and remembering a table for each $k$ dies on rounds that all have different $k$.`,
    solve: (s) => {
      const [n, q, ...v] = nums(s) as [number, number, ...number[]];
      const a = Int32Array.from(v.slice(0, n));
      const tables = new Map<number, Int32Array>();
      return make(q, (i) => {
        const [from, k] = [v[n + 2 * i]! - 1, v[n + 2 * i + 1]!];
        if (k < 120) {
          let f = tables.get(k);
          if (!f) {
            f = a.slice();
            for (let j = n - 1 - k; j >= 0; j--) f[j]! += f[j + k]!;
            tables.set(k, f);
          }
          return f[from]!;
        }
        let total = 0;
        for (let j = from; j < n; j += k) total += a[j]!;
        return total;
      }).join('\n');
    },
    brute: (s) => {
      const [n, q, ...v] = nums(s) as [number, number, ...number[]];
      return make(q, (i) => v.slice(0, n).reduce((t, x, j) => t + (j + 1 >= v[n + 2 * i]! && (j + 1 - v[n + 2 * i]!) % v[n + 2 * i + 1]! === 0 ? x : 0), 0)).join('\n');
    },
    samples: [
      ['7 3\n3 1 4 1 5 9 2\n1 3\n2 2\n6 5\n', 'The first inspector opens the boxes 1, 4 and 7 and counts $3 + 1 + 2 = 6$ letters. The last one opens only box 6.'],
      ['1 1\n0\n1 1\n'],
    ],
    small: (r) => {
      const [n, q] = [r.int(1, 10), r.int(1, 6)];
      return line(n, q) + row(r.ints(n, 0, 9)) + rows(make(q, () => r.ints(2, 1, n)));
    },
    tests: (r) => {
      const big = (n: number, q: number, hi: number, f: (i: number) => [number, number]) => line(n, q) + row(r.ints(n, 0, hi)) + rows(make(q, f));
      return [
        '1 2\n1000\n1 1\n1 1\n',
        '5 3\n1 1 1 1 1\n5 1\n1 5\n1 4\n',
        line(5000, 3) + row(make(5000, () => 1000)) + '1 1\n5000 1\n2 2\n',
        big(100, 100, 100, () => [r.int(1, 100), r.int(1, 12)]),
        big(3000, 3000, 1000, () => [r.int(1, 3000), r.int(1, 3000)]),
        big(100_000, 15_000, 9, (i) => [r.int(1, 9), i + 1]),
        big(200_000, 40_000, 9, () => [r.int(1, 99), r.int(1, 3)]),
      ];
    },
    ref: String.raw`int n, q;
cin >> n >> q;
vector<int> a(n), f(n), ans(q);
for (auto &x : a) cin >> x;
map<int, vector<pair<int, int>>> rounds;
for (int i = 0; i < q; i++) {
    int s, k;
    cin >> s >> k;
    rounds[k].push_back({s - 1, i});
}
for (auto &[k, list] : rounds) {
    if ((int)list.size() < k) {
        for (auto [s, i] : list) for (int j = s; j < n; j += k) ans[i] += a[j];
    } else {
        for (int j = n - 1; j >= 0; j--) f[j] = a[j] + (j + k < n ? f[j + k] : 0);
        for (auto [s, i] : list) ans[i] = f[s];
    }
}
for (int x : ans) cout << x << '\n';`,
  },
  {
    slug: 'same-tune-another-key',
    title: 'Same tune, another key',
    level: 'hard',
    tags: ['hashing', 'binary search', 'string matching'],
    text: String.raw`A melody is a sequence of pitches, written as numbers. If every pitch is raised or lowered by the **same** amount, people still recognise the tune; it is just sung in another key.

A composer is accused of having copied. The court wants to know the length of the longest stretch of consecutive notes in the first melody that also appears as consecutive notes in the second melody, possibly in another key. The length is counted in notes.`,
    input: String.raw`The first line contains $n$ and $m$. The second line contains the $n$ pitches of the first melody and the third line the $m$ pitches of the second one.`,
    output: 'The largest number of notes in a common stretch.',
    limits: String.raw`- $1 \le n, m \le 10^5$
- All pitches are between $0$ and $127$`,
    editorial: String.raw`Changing the key does not change the steps between neighbouring notes. So replace each melody by its differences $a_{i+1} - a_i$. Two stretches of $L$ notes are the same tune exactly when their $L - 1$ differences are equal. What remains is the longest common substring of two sequences, plus one. A single note always matches, so the answer is at least 1.

If a common stretch of length $L$ exists, so does one of length $L - 1$. That allows a binary search on the length. To test a length, compute rolling hashes of all windows of that length in both sequences, sort those of the first and look up those of the second. This takes $O((n + m) \log^2 n)$. Use a modulus of about 61 bits: with $10^{10}$ pairs of windows, a 32-bit hash produces false matches almost surely. A suffix automaton or a suffix array solves the problem without hashes.

The usual table over all pairs of positions has $10^{10}$ entries. Forgetting the "plus one", or a melody with a single note and no differences at all, are the small traps.`,
    solve: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const steps = (a: number[]) => a.slice(1).map((x, i) => x - a[i]!);
      const [x, y] = [steps(v.slice(0, n)), steps(v.slice(n, n + m))];
      // Suffix automaton of the first list of steps.
      const next: Map<number, number>[] = [new Map()];
      const link = [-1];
      const len = [0];
      let last = 0;
      for (const c of x) {
        const cur = next.length;
        next.push(new Map());
        len.push(len[last]! + 1);
        link.push(0);
        let p = last;
        for (; p >= 0 && !next[p]!.has(c); p = link[p]!) next[p]!.set(c, cur);
        if (p >= 0) {
          const q = next[p]!.get(c)!;
          if (len[p]! + 1 === len[q]!) link[cur] = q;
          else {
            const copy = next.length;
            next.push(new Map(next[q]!));
            len.push(len[p]! + 1);
            link.push(link[q]!);
            for (; p >= 0 && next[p]!.get(c) === q; p = link[p]!) next[p]!.set(c, copy);
            link[q] = link[cur] = copy;
          }
        }
        last = cur;
      }
      let [state, size, best] = [0, 0, 0];
      for (const c of y) {
        while (state > 0 && !next[state]!.has(c)) {
          state = link[state]!;
          size = len[state]!;
        }
        const to = next[state]!.get(c);
        if (to !== undefined) {
          state = to;
          size++;
        }
        best = Math.max(best, size);
      }
      return String(best + 1);
    },
    brute: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      let best = 1;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < m; j++) {
          let k = 0;
          while (i + k < n && j + k < m && v[i + k]! - v[i]! === v[n + j + k]! - v[n + j]!) k++;
          best = Math.max(best, k);
        }
      return String(best);
    },
    samples: [
      ['7 6\n60 62 64 60 67 65 64\n50 55 57 59 55 70\n', 'The first four notes 60 62 64 60 appear as 55 57 59 55, five steps lower.'],
      ['1 3\n5\n90 80 100\n', 'A single note is always the same tune.'],
    ],
    small: (r) => {
      const [n, m] = [r.int(1, 9), r.int(1, 9)];
      const hi = r.pick([1, 2, 4]);
      return line(n, m) + row(r.ints(n, 0, hi)) + row(r.ints(m, 3, 3 + hi));
    },
    tests: (r) => {
      const n = 100_000;
      const put = (a: number[], b: number[]) => line(a.length, b.length) + row(a) + row(b);
      const base = r.ints(12_000, 10, 60);
      const theft = [...r.ints(3000, 0, 127), ...base.slice(2000, 9000).map((x) => x + 37), ...r.ints(2000, 0, 127)];
      const wave = make(n, (i) => (i % 7) + (i % 11 === 0 ? 1 : 0));
      const wave2 = make(n, (i) => (i % 7) + 2 + (i % 11 === 3 ? 1 : 0) + (i === 60_000 ? 5 : 0));
      return [
        '1 1\n0\n127\n',
        '2 2\n0 127\n127 0\n',
        '3 4\n1 1 1\n9 9 9 9\n',
        put(r.ints(500, 0, 3), r.ints(700, 0, 3)),
        put(base, theft),
        put(r.ints(20_000, 0, 9), r.ints(20_000, 100, 109)),
        put(make(5000, (i) => i % 128), make(5000, (i) => 127 - (i % 128))),
        put(wave, wave2),
      ];
    },
    helpers: String.raw`const ll P = (1LL << 61) - 1, BASE = 911382323405237LL;
ll mul(ll a, ll b) {
    __int128 x = (__int128)a * b;
    ll r = (ll)(x & P) + (ll)(x >> 61);
    return r >= P ? r - P : r;
}
vector<ll> windows(const vector<int> &d, int len) {
    vector<ll> out;
    ll h = 0, top = 1;
    for (int i = 0; i < len; i++) top = mul(top, BASE);
    for (int i = 0; i < (int)d.size(); i++) {
        h = (mul(h, BASE) + d[i] + 200) % P;
        if (i >= len) h = (h - mul(top, d[i - len] + 200) + P) % P;
        if (i >= len - 1) out.push_back(h);
    }
    return out;
}`,
    ref: String.raw`int n, m;
cin >> n >> m;
vector<int> a(n), b(m);
for (auto &x : a) cin >> x;
for (auto &x : b) cin >> x;
for (auto *v : {&a, &b}) {
    for (int i = 0; i + 1 < (int)v->size(); i++) (*v)[i] = (*v)[i + 1] - (*v)[i];
    v->pop_back();
}
int lo = 0, hi = min(n, m) - 1;
while (lo < hi) {
    int len = (lo + hi + 1) / 2;
    auto x = windows(a, len), y = windows(b, len);
    sort(x.begin(), x.end());
    bool found = false;
    for (ll h : y) if (binary_search(x.begin(), x.end(), h)) { found = true; break; }
    if (found) lo = len;
    else hi = len - 1;
}
cout << lo + 1 << '\n';`,
  },
  {
    slug: 'codes-for-the-keypad',
    title: 'Codes for the keypad',
    level: 'medium',
    tags: ['trie', 'sorting', 'stack', 'strings'],
    text: String.raw`The front door of a large house opens as soon as the digits typed so far form a valid code. Therefore no valid code may be the **beginning** of another valid code: the longer one could never be typed to the end.

The tenants have proposed $n$ different codes, and for each of them somebody is willing to pay some amount if it becomes valid. The landlord chooses which codes to accept. How much money can he collect at most?`,
    input: String.raw`The first line contains $n$. Each of the next $n$ lines contains a code, a string of digits, and the amount $v_i$ offered for it.`,
    output: 'The largest total amount.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$
- All codes together have at most $2 \cdot 10^5$ digits
- $1 \le v_i \le 10^9$`,
    editorial: String.raw`Put all codes into a trie. Two codes disturb each other exactly when one lies on the path from the root to the other. So each node offers a simple decision: accept the code that ends here and nothing below it, or skip it and take the best of every subtree. With $f(u)$ for the best amount in the subtree of $u$, this is $f(u) = \max(v_u, \sum f(\text{children}))$, where $v_u = 0$ if no code ends at $u$. The answer is $f$ of the root. It takes time linear in the number of digits.

Nodes are created after their parents, so going through the node numbers backwards replaces a recursion, which could be $10^5$ levels deep.

Without a trie: sort the codes. All codes that begin with $c$ follow directly after $c$, so a stack of currently open codes is enough. When a code is closed, it passes the larger of its own amount and the sum of its parts to the code below it.

Accepting codes greedily by amount fails: one code for 5 may block three codes for 4 each.`,
    solve: (s) => {
      const codes = s
        .trim()
        .split('\n')
        .slice(1)
        .map((l) => l.split(' ') as [string, string])
        .sort((a, b) => (a[0] < b[0] ? -1 : 1));
      const open: { code: string; own: number; parts: number }[] = [{ code: '', own: 0, parts: 0 }];
      const close = () => {
        const x = open.pop()!;
        open.at(-1)!.parts += Math.max(x.own, x.parts);
      };
      for (const [code, v] of codes) {
        while (!code.startsWith(open.at(-1)!.code)) close();
        open.push({ code, own: Number(v), parts: 0 });
      }
      while (open.length > 1) close();
      return String(open[0]!.parts);
    },
    brute: (s) => {
      const codes = s.trim().split('\n').slice(1).map((l) => l.split(' ') as [string, string]);
      let best = 0;
      for (let m = 0; m < 1 << codes.length; m++) {
        const set = codes.filter((_, i) => (m >> i) & 1);
        if (set.every(([a]) => set.every(([b]) => a === b || !b.startsWith(a)))) best = Math.max(best, set.reduce((t, x) => t + Number(x[1]), 0));
      }
      return String(best);
    },
    samples: [
      ['5\n12 5\n121 4\n127 2\n1275 3\n3 1\n', 'Accept 121 for 4, 1275 for 3 and 3 for 1. Accepting 12 for 5 would exclude the other three codes that begin with 12.'],
      ['2\n0 10\n00 10\n', 'Only one of the two can be valid.'],
    ],
    small: (r) => {
      const codes = [...new Set(make(r.int(1, 9), () => r.string(r.int(1, 4), '01')))];
      return line(codes.length) + rows(codes.map((c) => [c, r.int(1, 9)]));
    },
    tests: (r) => {
      const list = (codes: string[], f: (c: string) => number) => {
        const all = [...new Set(codes)];
        return line(all.length) + rows(all.map((c) => [c, f(c)]));
      };
      const digits = '0123456789';
      return [
        '1\n0 1000000000\n',
        '3\n1 3\n11 2\n12 2\n',
        '3\n1 4\n11 2\n12 2\n',
        '4\n5 1\n55 2\n555 3\n5555 4\n',
        list(make(300, () => r.string(r.int(1, 4), '012')), (c) => r.int(1, 1000 >> c.length)),
        list(make(600, (i) => '7'.repeat(i + 1)), () => r.int(1, 1e9)),
        list([`${'1'.repeat(99_990)}2`, '1'.repeat(99_000)], () => 5),
        list(make(20_000, () => r.string(r.int(1, 7), digits)), (c) => r.int(1, 10 ** (9 - c.length))),
        list(make(20_000, (i) => String(i + 1)), () => r.int(1e8, 1e9)),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<array<int, 10>> t(1);
vector<ll> own(1);
while (n--) {
    string c;
    ll v;
    cin >> c >> v;
    int u = 0;
    for (char d : c) {
        if (!t[u][d - '0']) {
            int id = t.size();
            t[u][d - '0'] = id;
            t.push_back({});
            own.push_back(0);
        }
        u = t[u][d - '0'];
    }
    own[u] = v;
}
for (int u = (int)t.size() - 1; u >= 0; u--) {
    ll sum = 0;
    for (int c : t[u]) if (c) sum += own[c];
    own[u] = max(own[u], sum);
}
cout << own[0] << '\n';`,
  },
];
