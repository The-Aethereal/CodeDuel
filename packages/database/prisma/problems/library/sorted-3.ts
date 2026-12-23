import { nums } from '../kit';
import { line, type LibraryProblem } from './define';

const row = (xs: readonly (number | string)[]) => `${xs.join(' ')}\n`;
const rows = (xs: readonly (readonly (number | string)[])[]) => xs.map(row).join('');
const make = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i));

export const sorted3: LibraryProblem[] = [
  {
    slug: 'nobody-at-the-lighthouse',
    title: 'Nobody at the lighthouse',
    level: 'easy',
    tags: ['intervals', 'sorting'],
    text: String.raw`Volunteers keep an old lighthouse company through a long winter that lasts from minute $0$ to minute $T$. Volunteer $i$ has signed up for the time from minute $s_i$ to minute $e_i$. The shifts may overlap in any way, one may lie inside another, and there may be gaps.

What is the length of the longest unbroken time during which nobody is at the lighthouse? The time before the first shift and the time after the last one count too.`,
    input: String.raw`The first line contains $n$ and $T$. Each of the next $n$ lines contains $s_i$ and $e_i$.`,
    output: 'The length of the longest empty period in minutes, `0` if somebody is always there.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$
- $0 \le s_i < e_i \le T \le 10^9$`,
    editorial: String.raw`Sort the shifts by their start and walk through them. The one number to remember is $c$, the time up to which everything has been looked at: the **latest end** of all shifts seen so far, and $0$ at the beginning. If the next shift starts after $c$, nobody is there from $c$ to $s_i$, because all the remaining shifts start even later. Compare that gap with the best one, then set $c = \max(c, e_i)$. After the last shift, the time from $c$ to $T$ is one more gap. The total cost is $O(n \log n)$ for the sorting.

The classic mistake is to compare each start with the end of the **previous** shift in the order. If a short shift lies inside a long one, its end is earlier, and a gap appears that does not exist. Marking every minute in an array is hopeless with $T$ up to $10^9$.`,
    solve: (s) => {
      const [n, T, ...v] = nums(s) as [number, number, ...number[]];
      // Count the volunteers present between consecutive events.
      const events = v.map((t, i) => [t, i % 2 ? -1 : 1] as const).slice(0, 2 * n).sort((a, b) => a[0] - b[0] || b[1] - a[1]);
      let [present, emptySince, best] = [0, 0, 0];
      for (const [t, d] of events) {
        if (present === 0) best = Math.max(best, t - emptySince);
        present += d;
        if (present === 0) emptySince = t;
      }
      return String(Math.max(best, T - emptySince));
    },
    brute: (s) => {
      const [n, T, ...v] = nums(s) as [number, number, ...number[]];
      const free = make(T, (m) => (make(n, (i) => i).some((i) => v[2 * i]! <= m && m < v[2 * i + 1]!) ? ' ' : 'x')).join('');
      return String(Math.max(...free.split(' ').map((x) => x.length)));
    },
    samples: [
      ['4 30\n12 14\n2 9\n3 5\n21 24\n', 'The lighthouse is empty from 0 to 2, from 9 to 12, from 14 to 21 and from 24 to 30.'],
      ['2 10\n0 5\n5 10\n', 'The second volunteer arrives as the first one leaves.'],
    ],
    small: (r) => {
      const [n, T] = [r.int(1, 5), r.int(1, 20)];
      return line(n, T) + rows(make(n, () => {
        const a = r.int(0, T - 1);
        return [a, Math.min(T, a + r.int(1, 8))];
      }));
    },
    tests: (r) => {
      const big = (n: number, T: number, len: number) =>
        line(n, T) + rows(make(n, () => {
          const a = r.int(0, T - 1);
          return [a, Math.min(T, a + r.int(1, len))];
        }));
      return [
        '1 1\n0 1\n',
        '1 1000000000\n0 1\n',
        '1 1000000000\n999999999 1000000000\n',
        '3 100\n0 90\n10 20\n60 70\n',
        '3 50\n10 20\n10 40\n10 30\n',
        big(100, 10_000, 100),
        big(3000, 1e9, 500_000),
        big(20_000, 1e9, 200_000),
        line(20_000, 1e9) + rows([[5, 999_999_000], ...make(19_999, (i) => [40_000 * i + 7, 40_000 * i + 9])]),
      ];
    },
    ref: String.raw`int n;
ll T;
cin >> n >> T;
vector<pair<ll, ll>> a(n);
for (auto &[s, e] : a) cin >> s >> e;
sort(a.begin(), a.end());
ll c = 0, best = 0;
for (auto [s, e] : a) best = max(best, s - c), c = max(c, e);
cout << max(best, T - c) << '\n';`,
  },
  {
    slug: 'downwind-gossip',
    title: 'Downwind gossip',
    level: 'medium',
    tags: ['stack', 'monotonic stack', 'binary search'],
    text: String.raw`Farmhouses stand along a straight road, and the wind always blows in the direction of growing positions. The house at position $x_i$ has a farmer whose shout carries $r_i$ metres **downwind only**: it is heard at every house with a position between $x_i$ and $x_i + r_i$, both included.

Every farmer who hears a piece of gossip shouts it on. For each house, find out how many houses know the gossip in the end if it starts there, including that house itself.`,
    input: String.raw`The first line contains $n$. Line $i$ of the next $n$ lines contains $x_i$ and $r_i$. The positions are all different, but not sorted.`,
    output: String.raw`One line with $n$ integers: the number of houses for a start at house $1, 2, \dots, n$, in the order of the input.`,
    limits: String.raw`- $1 \le n \le 10^5$
- $0 \le x_i, r_i \le 10^6$`,
    editorial: String.raw`Sort the houses by position. The houses that hear the gossip started at $i$ always form a block without holes: whoever hears a shout from the left is in the range of that shout, and so is everyone in between. So it is enough to find $f_i$, the first house to the right of $i$ that does **not** hear it. The answer is $f_i - i$.

Go from right to left. Start with $j = i + 1$. While house $j$ exists and $x_j \le x_i + r_i$, house $j$ hears the shout and passes it on to everything before $f_j$, so jump to $j = f_j$. In the end $f_i = j$.

The jumps look expensive, but each house is jumped over only once: afterwards it lies inside the block of $i$, and houses further left hop from $i$ directly to $f_i$. This is the argument for a stack, and the scan takes $O(n)$ after sorting.

Counting only the houses in the range of the first shout ignores the chain. Starting a fresh search from every house is quadratic.`,
    solve: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const order = make(n, (i) => i).sort((a, b) => v[2 * a]! - v[2 * b]!);
      const xs = order.map((i) => v[2 * i]!);
      // Segment tree over the first silent house of each start; query the maximum over the range of the shout.
      const tree = new Int32Array(2 * n);
      const out = Array<number>(n);
      for (let i = n - 1; i >= 0; i--) {
        const reach = xs[i]! + v[2 * order[i]! + 1]!;
        let [lo, hi] = [i + 1, n];
        while (lo < hi) {
          const m = (lo + hi) >> 1;
          if (xs[m]! <= reach) lo = m + 1;
          else hi = m;
        }
        let far = lo;
        for (let [a, b] = [i + 1 + n, lo + n]; a < b; a >>= 1, b >>= 1) {
          if (a & 1) far = Math.max(far, tree[a++]!);
          if (b & 1) far = Math.max(far, tree[--b]!);
        }
        out[order[i]!] = far - i;
        for (let k = i + n; k > 0; k >>= 1) tree[k] = Math.max(tree[k]!, far);
      }
      return out.join(' ');
    },
    brute: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      return make(n, (start) => {
        const knows = [start];
        for (const i of knows) for (let j = 0; j < n; j++) if (!knows.includes(j) && v[2 * j]! >= v[2 * i]! && v[2 * j]! <= v[2 * i]! + v[2 * i + 1]!) knows.push(j);
        return knows.length;
      }).join(' ');
    },
    samples: [
      ['5\n10 4\n1 3\n4 1\n13 6\n19 0\n', 'From position 10 the shout reaches 13, and from there it reaches 19. From position 1 it reaches 4, but the shout from 4 ends at 5.'],
      ['3\n0 0\n1 0\n2 0\n'],
    ],
    small: (r) => {
      const xs = [...new Set(r.ints(r.int(1, 8), 0, 20))];
      return line(xs.length) + rows(xs.map((x) => [x, r.int(0, 5)]));
    },
    tests: (r) => {
      const big = (n: number, hi: number, f: (x: number) => number) => {
        const xs = [...new Set(r.ints(n, 0, hi))];
        return line(xs.length) + rows(xs.map((x) => [x, f(x)]));
      };
      return [
        '1\n0 0\n',
        '2\n5 0\n4 1\n',
        '2\n0 1000000\n1000000 0\n',
        '4\n0 10\n2 1\n10 1\n11 50\n',
        big(200, 1000, () => r.int(0, 12)),
        big(5000, 1e6, () => r.int(0, 500)),
        big(5000, 1e6, (x) => (x % 50 === 0 ? 100_000 : r.int(0, 50))),
        line(100_000) + rows(make(100_000, (i) => [i, i % 1000 === 7 ? 2 : 1])),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<array<int, 3>> a(n);
for (int i = 0; i < n; i++) cin >> a[i][0] >> a[i][1], a[i][2] = i;
sort(a.begin(), a.end());
vector<int> f(n), ans(n);
for (int i = n - 1; i >= 0; i--) {
    int j = i + 1;
    while (j < n && a[j][0] <= a[i][0] + a[i][1]) j = f[j];
    f[i] = j;
    ans[a[i][2]] = j - i;
}
for (int i = 0; i < n; i++) cout << ans[i] << (i + 1 < n ? ' ' : '\n');`,
  },
  {
    slug: 'the-fair-inheritance',
    title: 'The fair inheritance',
    level: 'hard',
    tags: ['meet in the middle', 'hash table', 'sorting'],
    text: String.raw`Anna and Bruno inherit $n$ heirlooms with known values. They have agreed that both must receive **exactly the same total value**. Every heirloom goes to Anna, to Bruno, or to the local museum, and nothing can be sold or divided.

What is the largest total value that each of the two can receive?`,
    input: String.raw`The first line contains $n$. The second line contains the values $v_1, \dots, v_n$.`,
    output: 'The largest value that both receive. It is `0` if everything has to go to the museum.',
    limits: String.raw`- $1 \le n \le 22$
- $1 \le v_i \le 10^9$`,
    editorial: String.raw`Each heirloom has three possible destinations, so there are $3^{22} \approx 3 \cdot 10^{10}$ ways to share, far too many. A table over possible sums is no help either with values up to $10^9$.

Split the heirlooms into two halves of at most 11. Each half has only $3^{11} = 177\,147$ ways. For a way, two numbers matter: the difference $d$ (Anna's value minus Bruno's) and Anna's value $a$. A way $(d, a)$ of the first half fits a way $(d', a')$ of the second one exactly when $d + d' = 0$, and then each of them receives $a + a'$ in total.

So for the first half store, for every difference, only the **largest** $a$ in a hash map. Then go through the ways of the second half, look up $-d'$ and keep the best sum. The empty way has difference 0 in both halves, so the answer is at least $0$. The cost is $O(3^{n/2})$.

Storing just any $a$ for a difference loses the optimum. Choosing between two owners only, without the museum, solves another problem.`,
    solve: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const ways = (xs: number[], sign: number) => {
        let all: [number, number][] = [[0, 0]];
        for (const x of xs) all = all.flatMap(([d, a]) => [[d, a], [d + sign * x, a + x], [d - sign * x, a]] as [number, number][]);
        return all.sort((p, q) => p[0] - q[0] || q[1] - p[1]);
      };
      // Sorted lists; the second one with the differences negated, so equal numbers match.
      const h = n >> 1;
      const [p, q] = [ways(v.slice(0, h), 1), ways(v.slice(h, n), -1)];
      let best = 0;
      for (let i = 0, j = 0; i < p.length && j < q.length; ) {
        if (p[i]![0] < q[j]![0]) i++;
        else if (p[i]![0] > q[j]![0]) j++;
        else best = Math.max(best, p[i++]![1] + q[j]![1]);
      }
      return String(best);
    },
    brute: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const go = (i: number, a: number, b: number): number => (i === n ? (a === b ? a : 0) : Math.max(go(i + 1, a, b), go(i + 1, a + v[i]!, b), go(i + 1, a, b + v[i]!)));
      return String(go(0, 0, 0));
    },
    samples: [
      ['5\n7 3 5 20 9\n', 'One receives 7 and 5, the other 3 and 9. The museum gets the 20.'],
      ['3\n1 2 4\n', 'No two groups of heirlooms have the same value.'],
    ],
    small: (r) => {
      const n = r.int(1, 7);
      return line(n) + row(r.ints(n, 1, r.pick([6, 20, 60])));
    },
    tests: (r) => {
      const big = (n: number, lo: number, hi: number) => line(n) + row(r.ints(n, lo, hi));
      return [
        '1\n1000000000\n',
        '2\n8 8\n',
        '3\n8 8 8\n',
        line(22) + row(make(22, () => 1e9)),
        line(22) + row(make(22, (i) => 2 ** i)),
        line(22) + row(make(22, (i) => (i < 11 ? 3 ** i : 2 * 3 ** (i - 11)))),
        big(12, 1, 1000),
        big(21, 1, 100),
        big(22, 1, 1e6),
        big(22, 9e8, 1e9),
        big(22, 1, 1e9),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<ll> v(n);
for (auto &x : v) cin >> x;
auto ways = [&](int l, int r) {
    vector<pair<ll, ll>> all{{0, 0}};
    for (int i = l; i < r; i++) {
        int k = all.size();
        for (int j = 0; j < k; j++) {
            auto [d, a] = all[j];
            all.push_back({d + v[i], a + v[i]});
            all.push_back({d - v[i], a});
        }
    }
    return all;
};
unordered_map<ll, ll> best;
best.reserve(1 << 19);
for (auto [d, a] : ways(0, n / 2)) {
    auto [it, fresh] = best.try_emplace(d, a);
    if (!fresh) it->second = max(it->second, a);
}
ll ans = 0;
for (auto [d, a] : ways(n / 2, n)) {
    auto it = best.find(-d);
    if (it != best.end()) ans = max(ans, a + it->second);
}
cout << ans << '\n';`,
  },
  {
    slug: 'sharing-the-podium',
    title: 'Sharing the podium',
    level: 'easy',
    tags: ['sorting', 'implementation'],
    text: String.raw`A town run measures times in whole seconds, so ties are common. The place of a runner is $1$ plus the number of runners who were **strictly faster**. Everyone in place $1$ gets a gold medal, everyone in place $2$ a silver medal and everyone in place $3$ a bronze medal. Runners with equal times therefore always get the same medal, and some medals may not be given at all.

How many medals of each kind must the organisers engrave?`,
    input: String.raw`The first line contains $n$. The second line contains the times $t_1, \dots, t_n$ in seconds.`,
    output: 'Three integers: the numbers of gold, silver and bronze medals.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $1 \le t_i \le 10^5$`,
    editorial: String.raw`Let $g$ be the number of runners with the smallest time. They all win gold. The next group, with the second smallest time, has the place $g + 1$. So it wins silver if $g = 1$, bronze if $g = 2$, and nothing if $g \ge 3$. The third group matters only if both groups before it have one runner: then it is in place 3.

There is no need to write down these cases. Sort the times and go through the groups of equal times, keeping the number $k$ of runners in earlier groups. A group of size $c$ has the place $k + 1$. If that is at most 3, add $c$ to the medal of that place, then add $c$ to $k$. Stop as soon as $k \ge 3$. This takes $O(n \log n)$, or $O(n)$ by finding the three smallest different times directly.

The mistake to avoid is to give gold, silver and bronze to the three smallest **different** times. With the times 50, 50 and 60 there is no silver medal, and the runner with 60 gets bronze.`,
    solve: (s) => {
      const [, ...t] = nums(s);
      const count = new Map<number, number>();
      for (const x of t) count.set(x, (count.get(x) ?? 0) + 1);
      const medals = [0, 0, 0];
      let faster = 0;
      for (const x of [...count.keys()].sort((a, b) => a - b).slice(0, 3)) {
        if (faster < 3) medals[faster] = count.get(x)!;
        faster += count.get(x)!;
      }
      return medals.join(' ');
    },
    brute: (s) => {
      const [, ...t] = nums(s);
      const medals = [0, 0, 0, 0];
      for (const x of t) medals[Math.min(3, t.filter((y) => y < x).length)]!++;
      return medals.slice(0, 3).join(' ');
    },
    samples: [
      ['6\n61 58 70 58 61 90\n', 'Two runners share place 1. The two with 61 seconds are in place 3, so nobody gets silver.'],
      ['5\n40 30 20 40 40\n'],
      ['4\n9 9 9 10\n'],
    ],
    small: (r) => {
      const n = r.int(1, 7);
      return line(n) + row(r.ints(n, 1, r.pick([3, 5, 9])));
    },
    tests: (r) => {
      const n = 30_000;
      return [
        '1\n5\n',
        '2\n5 5\n',
        '2\n6 5\n',
        '4\n1 2 2 2\n',
        '4\n3 1 1 2\n',
        '5\n4 3 3 2 1\n',
        line(n) + row(r.ints(n, 1, 1e5)),
        line(n) + row(make(n, (i) => (i === 17 ? 1 : i === 29_000 ? 2 : r.int(3, 9)))),
        line(n) + row(make(n, (i) => (i === 5 ? 99 : 100))),
        line(n) + row(make(n, () => 100_000)),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<int> t(n);
for (auto &x : t) cin >> x;
sort(t.begin(), t.end());
int medal[3] = {};
for (int i = 0, place = 0; i < n; i++) {
    if (i == 0 || t[i] != t[i - 1]) place = i;
    if (place < 3) medal[place]++;
}
cout << medal[0] << ' ' << medal[1] << ' ' << medal[2] << '\n';`,
  },
  {
    slug: 'a-season-of-duets',
    title: 'A season of duets',
    level: 'medium',
    tags: ['binary search', 'two pointers', 'sorting', 'prefix sums'],
    text: String.raw`A concert hall can invite $n$ singers and $m$ pianists. A duet evening with singer $i$ and pianist $j$ earns $a_i + b_j$ coins from tickets, but every evening costs $c$ coins for heating and staff.

The season has room for **at most** $k$ evenings, and the audience never wants to hear the same pair of artists twice. Each artist may perform on any number of evenings with different partners. What is the largest total profit of a season?`,
    input: String.raw`The first line contains $n$, $m$, $k$ and $c$. The second line contains $a_1, \dots, a_n$ and the third line $b_1, \dots, b_m$.`,
    output: 'The largest profit, `0` if no evening is worth it.',
    limits: String.raw`- $1 \le n, m \le 2 \cdot 10^4$
- $1 \le k \le 10^9$
- $0 \le c \le 2 \cdot 10^6$
- $1 \le a_i, b_j \le 10^6$`,
    editorial: String.raw`We want the $k$ pairs with the largest sums, but only those with a sum above $c$. There can be $4 \cdot 10^8$ pairs, so they cannot be listed. They can be **counted**, though: with both lists sorted, the number of pairs with a sum of at least $x$ follows from two pointers in $O(n + m)$. When $a_i$ gets smaller, the partners that reach $x$ become fewer. Prefix sums of $b$ also give the total of all these pairs.

First take $x = c + 1$. If at most $k$ pairs reach it, hold them all. Otherwise binary search the largest $x$ that at least $k$ pairs reach. All pairs with a sum of at least $x + 1$ are taken, and there are fewer than $k$ of them. The rest of the $k$ evenings are filled with pairs of sum exactly $x$.

Handling the ties at $x$ is the delicate part: adding all of them gives too many evenings. The total time is $O(n \log n + (n + m) \log V)$. A heap that produces the pairs one by one is correct, but too slow for a large $k$.`,
    solve: (s) => {
      const [n, m, k, c, ...v] = nums(s) as [number, number, number, number, ...number[]];
      const a = Float64Array.from(v.slice(0, n)).sort();
      const b = Float64Array.from(v.slice(n, n + m)).sort();
      const suffix = new Float64Array(m + 1);
      for (let j = m - 1; j >= 0; j--) suffix[j] = suffix[j + 1]! + b[j]!;
      const reach = (x: number): [number, number] => {
        let [count, sum] = [0, 0];
        let j = m;
        for (const y of a) {
          while (j > 0 && y + b[j - 1]! >= x) j--;
          count += m - j;
          sum += (m - j) * y + suffix[j]!;
        }
        return [count, sum];
      };
      // Raise the bar bit by bit as long as k pairs still reach it.
      let x = c;
      for (let step = 2 ** 21; step >= 1; step /= 2) if (reach(x + step)[0] >= k) x += step;
      const [count, sum] = reach(x + 1);
      return String(sum - c * count + (k - count) * (x - c));
    },
    brute: (s) => {
      const [n, m, k, c, ...v] = nums(s) as [number, number, number, number, ...number[]];
      const all = v.slice(0, n).flatMap((x) => v.slice(n, n + m).map((y) => x + y - c));
      return String(all.filter((x) => x > 0).sort((x, y) => y - x).slice(0, k).reduce((x, y) => x + y, 0));
    },
    samples: [
      ['2 3 4 5\n6 2\n1 4 3\n', 'The pairs earn 7, 10, 9 and 3, 6, 5 coins. The best four profits are $5 + 4 + 2 + 1 = 12$.'],
      ['2 2 4 9\n3 4\n5 5\n', 'No pair earns more than the evening costs.'],
    ],
    small: (r) => {
      const [n, m] = [r.int(1, 4), r.int(1, 4)];
      return line(n, m, r.int(1, 18), r.int(0, 12)) + row(r.ints(n, 1, 9)) + row(r.ints(m, 1, 9));
    },
    tests: (r) => {
      const big = (n: number, m: number, k: number, c: number, lo: number, hi: number) => line(n, m, k, c) + row(r.ints(n, lo, hi)) + row(r.ints(m, lo, hi));
      return [
        '1 1 1 0\n1\n1\n',
        '1 1 1000000000 1\n1\n1\n',
        '1 1 1 2000000\n1000000\n1000000\n',
        '2 2 3 0\n5 5\n5 5\n',
        big(50, 80, 1000, 50, 1, 100),
        big(1, 20_000, 777, 10, 1, 1e6),
        big(20_000, 20_000, 1e9, 0, 999_000, 1e6),
        big(20_000, 20_000, 123_456_789, 600_000, 1, 1e6),
        big(20_000, 20_000, 1e8, 1_900_000, 1, 1e6),
      ];
    },
    ref: String.raw`ll n, m, k, c;
cin >> n >> m >> k >> c;
vector<ll> a(n), b(m), p(m + 1);
for (auto &x : a) cin >> x;
for (auto &x : b) cin >> x;
sort(b.rbegin(), b.rend());
for (int i = 0; i < m; i++) p[i + 1] = p[i] + b[i];
auto reach = [&](ll x) {
    ll count = 0, sum = 0;
    for (ll y : a) {
        ll j = partition_point(b.begin(), b.end(), [&](ll z) { return y + z >= x; }) - b.begin();
        count += j;
        sum += j * y + p[j];
    }
    return pair<ll, ll>(count, sum);
};
auto [all, total] = reach(c + 1);
if (all <= k) {
    cout << total - c * all << '\n';
    return 0;
}
ll lo = c + 1, hi = 2000001;
while (hi - lo > 1) {
    ll x = (lo + hi) / 2;
    if (reach(x).first >= k) lo = x;
    else hi = x;
}
auto [count, sum] = reach(lo + 1);
cout << sum + (k - count) * lo - c * k << '\n';`,
  },
  {
    slug: 'the-busiest-hydrant',
    title: 'The busiest hydrant',
    level: 'easy',
    tags: ['binary search', 'sorting', 'two pointers'],
    text: String.raw`Along a straight road stand $n$ houses and $m$ fire hydrants. In an emergency, every house uses the hydrant that is closest to it. If two hydrants are equally close, the house uses the one with the **smaller** position.

Which hydrant is responsible for the most houses? If several are tied, choose the one with the smallest position.`,
    input: String.raw`The first line contains $n$ and $m$. The second line contains the positions of the houses and the third line the positions of the hydrants, both in no particular order. Several houses may share a position, but all hydrants have different positions.`,
    output: 'Two integers: the position of the busiest hydrant and the number of houses that use it.',
    limits: String.raw`- $1 \le n, m \le 2 \cdot 10^4$
- All positions are between $0$ and $10^9$`,
    editorial: String.raw`Sort the hydrants. For a house at $x$ only two of them can be the closest: the first one at a position of at least $x$, found by binary search, and its left neighbour. Compare the distances. On a tie the left one wins, because it has the smaller position. At the ends of the road one of the two is missing.

Count the houses for each hydrant, then go through the counters from left to right and keep the first maximum. Using "strictly greater" in that comparison resolves ties in favour of the smaller position. The total is $O((n + m) \log m)$.

Alternatively sort the houses too and move one pointer: the hydrant responsible never moves to the left when the house moves to the right.

Comparing each house with all hydrants takes $4 \cdot 10^8$ steps, which is too slow in most languages. Other pitfalls are the two ends of the road, and reporting the index of the hydrant instead of its position.`,
    solve: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const houses = v.slice(0, n).sort((a, b) => a - b);
      const at = v.slice(n, n + m).sort((a, b) => a - b);
      const uses = Array<number>(m).fill(0);
      let j = 0;
      for (const x of houses) {
        while (j + 1 < m && Math.abs(at[j + 1]! - x) < Math.abs(at[j]! - x)) j++;
        uses[j]!++;
      }
      const best = uses.reduce((a, b) => Math.max(a, b), 0);
      return `${at[uses.indexOf(best)]!} ${best}`;
    },
    brute: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const at = v.slice(n, n + m);
      const uses = at.map((h) => v.slice(0, n).filter((x) => at.every((g) => g === h || Math.abs(g - x) > Math.abs(h - x) || (Math.abs(g - x) === Math.abs(h - x) && g > h))).length);
      const best = Math.max(...uses);
      return `${Math.min(...at.filter((_, i) => uses[i] === best))} ${best}`;
    },
    samples: [
      ['6 3\n1 5 7 7 12 6\n10 4 20\n', 'The houses at 1, 5, 6, 7 and 7 use the hydrant at 4: position 7 is equally far from 4 and 10. The house at 12 uses the one at 10.'],
      ['2 2\n9 1\n9 1\n', 'Both hydrants serve one house, so the smaller position wins.'],
    ],
    small: (r) => {
      const h = [...new Set(r.ints(r.int(1, 5), 0, 15))];
      const n = r.int(1, 8);
      return line(n, h.length) + row(r.ints(n, 0, 15)) + row(h);
    },
    tests: (r) => {
      const big = (n: number, m: number, hi: number) => {
        const h = [...new Set(r.ints(m, 0, hi))];
        return line(n, h.length) + row(r.ints(n, 0, hi)) + row(h);
      };
      return [
        '1 1\n0\n1000000000\n',
        '3 1\n1 2 3\n2\n',
        '3 2\n5 5 5\n10 0\n',
        '4 3\n0 0 100 100\n0 50 100\n',
        big(100, 10, 100),
        big(20_000, 5000, 6000),
        big(20_000, 3, 1e9),
        big(20_000, 20_000, 1e9),
        line(20_000, 20_000) + row(make(20_000, (i) => 2 * i + 1)) + row(make(20_000, (i) => 2 * i)),
      ];
    },
    ref: String.raw`int n, m;
cin >> n >> m;
vector<int> x(n), h(m), c(m);
for (auto &v : x) cin >> v;
for (auto &v : h) cin >> v;
sort(h.begin(), h.end());
for (int v : x) {
    int j = lower_bound(h.begin(), h.end(), v) - h.begin();
    if (j == m || (j > 0 && v - h[j - 1] <= h[j] - v)) j--;
    c[j]++;
}
int b = max_element(c.begin(), c.end()) - c.begin();
cout << h[b] << ' ' << c[b] << '\n';`,
  },
  {
    slug: 'while-the-quorum-lasts',
    title: 'While the quorum lasts',
    level: 'medium',
    tags: ['intervals', 'sorting', 'sliding window'],
    text: String.raw`The village council may take decisions only while at least $k$ members are in the room. Member $i$ is there from minute $s_i$ to minute $e_i$. If one member leaves at the very minute in which another one arrives, they meet at the door and the number of members **does not drop** in between.

How long is the longest unbroken time during which the council can take decisions?`,
    input: String.raw`The first line contains $n$ and $k$. Each of the next $n$ lines contains $s_i$ and $e_i$.`,
    output: 'The length of that time in minutes, `0` if the council never has a quorum for any length of time.',
    limits: String.raw`- $1 \le k \le n \le 2 \cdot 10^4$
- $0 \le s_i < e_i \le 10^9$`,
    editorial: String.raw`Turn every visit into two events, an arrival and a departure, and sweep over them in order of time while counting the members in the room. When the count goes from $k - 1$ to $k$, a quorum begins. When it falls from $k$ to $k - 1$, the quorum ends, and its length is a candidate for the answer.

Everything depends on the order of events at the same minute. If departures came first, the count could drop below $k$ for zero minutes, and one long session would be split in two. The rule in the statement says the opposite, so **arrivals come before departures**. This cannot do any harm: a quorum that exists only in one instant has length 0 and changes nothing.

Sorting the $2n$ events gives $O(n \log n)$. Merging overlapping visits, the usual tool for $k = 1$, does not extend to larger $k$, and looking only at pairs of an arrival and the next departure measures the time with the same people instead of the same quorum.`,
    solve: (s) => {
      const [n, k, ...v] = nums(s) as [number, number, ...number[]];
      const change = new Map<number, number>();
      for (let i = 0; i < 2 * n; i++) change.set(v[i]!, (change.get(v[i]!) ?? 0) + (i % 2 ? -1 : 1));
      // Net change per minute: between two such minutes the number of members is constant.
      const times = [...change.keys()].sort((a, b) => a - b);
      let [here, run, best] = [0, 0, 0];
      times.forEach((t, i) => {
        here += change.get(t)!;
        run = here >= k ? run + (times[i + 1] ?? t) - t : 0;
        best = Math.max(best, run);
      });
      return String(best);
    },
    brute: (s) => {
      const [n, k, ...v] = nums(s) as [number, number, ...number[]];
      const ok = make(40, (m) => (make(n, (i) => i).filter((i) => v[2 * i]! <= m && m < v[2 * i + 1]!).length >= k ? 'x' : ' ')).join('');
      return String(Math.max(...ok.split(' ').map((x) => x.length)));
    },
    samples: [
      ['4 2\n0 10\n4 8\n8 15\n12 20\n', 'From minute 4 to 8 the first two are there, and at minute 8 member 3 replaces member 2 until minute 10. That is 6 minutes. From 12 to 15 there is another quorum.'],
      ['3 2\n0 5\n5 9\n10 12\n', 'Members 1 and 2 only meet at the door.'],
    ],
    small: (r) => {
      const n = r.int(1, 7);
      return line(n, r.int(1, Math.min(n, 3))) + rows(make(n, () => {
        const a = r.int(0, 15);
        return [a, a + r.int(1, 8)];
      }));
    },
    tests: (r) => {
      const big = (n: number, k: number, hi: number, len: number) =>
        line(n, k) + rows(make(n, () => {
          const a = r.int(0, hi - 1);
          return [a, Math.min(hi, a + r.int(1, len))];
        }));
      return [
        '1 1\n0 1000000000\n',
        '2 2\n0 1\n1 2\n',
        '3 3\n0 10\n2 9\n3 12\n',
        '4 1\n0 1\n1 2\n2 3\n4 5\n',
        big(200, 3, 1000, 20),
        big(20_000, 10, 1e9, 1e6),
        big(20_000, 2000, 1e6, 200_000),
        line(20_000, 2) + rows(make(20_000, (i) => [Math.floor(i / 2) * 10 + (i % 2) * 5, Math.floor(i / 2) * 10 + (i % 2) * 5 + 10])),
      ];
    },
    ref: String.raw`int n, k;
cin >> n >> k;
vector<pair<int, int>> ev;
for (int i = 0; i < n; i++) {
    int s, e;
    cin >> s >> e;
    ev.push_back({s, 0});
    ev.push_back({e, 1});
}
sort(ev.begin(), ev.end());
int here = 0, since = 0, best = 0;
for (auto [t, leaves] : ev) {
    if (leaves) {
        if (here-- == k) best = max(best, t - since);
    } else if (++here == k) since = t;
}
cout << best << '\n';`,
  },
  {
    slug: 'two-strips-of-film',
    title: 'Two strips of film',
    level: 'medium',
    tags: ['string matching', 'strings', 'hashing'],
    text: String.raw`An archivist has found two strips of film. Each frame is described by a lowercase letter. She believes that both were cut from the same film and wants to lay them on top of each other: wherever the strips overlap, all frames must agree. One strip may also lie completely within the other, or they may not overlap at all and just follow one another.

Unfortunately she cannot tell which way round a strip belongs, so **each strip may be turned**, which reverses the order of its frames. What is the smallest possible length of a film that contains both strips?`,
    input: String.raw`Two lines, each with one string: the frames of the two strips.`,
    output: 'The smallest possible number of frames of the film.',
    limits: String.raw`- Both strips have between $1$ and $10^5$ frames`,
    editorial: String.raw`Turning both strips turns the whole film and does not change its length. So only the second strip has to be tried both ways. For each way there are two orders: the film starts with $A$ or it starts with $B$. That makes four cases, all of the same kind: if $T$ starts first, how far to the left can $P$ be laid?

If $P$ occurs in $T$, the film is just $T$. Otherwise $P$ sticks out on the right, and we need the longest prefix of $P$ that is also a suffix of $T$. If it has length $k$, the film has $|T| + |P| - k$ frames.

The prefix function of the string $P\#T$ answers both questions in linear time. If the value $|P|$ appears somewhere, $P$ occurs in $T$. Otherwise the last value is exactly $k$. A Z function or hashing works as well.

Testing every overlap letter by letter is quadratic for strips such as $aaa \dots ab$. Forgetting the case in which one strip lies inside the other is the most common wrong answer.`,
    solve: (s) => {
      const [a, b] = s.trim().split('\n') as [string, string];
      const back = [...b].reverse().join('');
      // Z function: the first position of t from which everything agrees with p.
      const film = (t: string, p: string) => {
        const u = `${p}#${t}`;
        const z = new Int32Array(u.length);
        for (let i = 1, l = 0, r = 0; i < u.length; i++) {
          let k = i < r ? Math.min(r - i, z[i - l]!) : 0;
          while (i + k < u.length && u[k] === u[i + k]) k++;
          z[i] = k;
          if (i + k > r) [l, r] = [i, i + k];
          if (i > p.length && (k === p.length || i + k === u.length)) return Math.max(t.length, i - p.length - 1 + p.length);
        }
        return t.length + p.length;
      };
      return String(Math.min(film(a, b), film(b, a), film(a, back), film(back, a)));
    },
    brute: (s) => {
      const [a, b] = s.trim().split('\n') as [string, string];
      let best = a.length + b.length;
      for (const c of [b, [...b].reverse().join('')])
        for (let shift = -c.length; shift <= a.length; shift++) {
          const ok = [...c].every((x, i) => a[i + shift] === undefined || a[i + shift] === x);
          if (ok) best = Math.min(best, Math.max(a.length, shift + c.length) - Math.min(0, shift));
        }
      return String(best);
    },
    samples: [
      ['abcde\nxedc\n', 'Turned around, the second strip is `cdex`. The film `abcdex` contains both.'],
      ['kayak\nya\n', 'The second strip lies inside the first, whichever way it is turned.'],
      ['ab\ncd\n'],
    ],
    small: (r) => `${r.string(r.int(1, 8), 'ab')}\n${r.string(r.int(1, 8), r.pick(['ab', 'abc']))}\n`,
    tests: (r) => {
      const n = 100_000;
      const a = 'a'.repeat(n);
      const x = r.string(n, 'abcdefghijklmnopqrstuvwxyz');
      const rev = (t: string) => [...t].reverse().join('');
      return [
        'a\na\n',
        'a\nb\n',
        'ab\nba\n',
        'aab\naba\n',
        `${a.slice(1)}b\n${a}\n`,
        `b${a.slice(2)}b\nc${a.slice(1)}\n`,
        `${x}\n${rev(x.slice(60_000)) + r.string(3, 'ab')}\n`,
        `${x.slice(0, 50_000)}\n${rev(x.slice(20_000, 49_990))}\n`,
        `${'ab'.repeat(25_000)}\n${'ba'.repeat(20_000)}c\n`,
        `${x.slice(0, 30_000)}\n${r.string(500, 'xyz')}${x.slice(0, 700)}\n`,
      ];
    },
    helpers: String.raw`int film(const string &t, const string &p) {
    string u = p + '#' + t;
    vector<int> f(u.size());
    for (int i = 1; i < (int)u.size(); i++) {
        int k = f[i - 1];
        while (k && u[i] != u[k]) k = f[k - 1];
        if (u[i] == u[k]) k++;
        f[i] = k;
        if (k == (int)p.size()) return t.size();
    }
    return t.size() + p.size() - f.back();
}`,
    ref: String.raw`string a, b;
cin >> a >> b;
string c(b.rbegin(), b.rend());
cout << min({film(a, b), film(b, a), film(a, c), film(c, a)}) << '\n';`,
  },
  {
    slug: 'one-of-a-kind-on-the-trail',
    title: 'One of a kind on the trail',
    level: 'hard',
    tags: ['offline queries', 'fenwick tree', 'sqrt decomposition'],
    text: String.raw`Botanists have planted one flower at every metre of a nature trail. The flower at metre $i$ belongs to species $a_i$. A visitor who walks from metre $l$ to metre $r$, both included, stops for a photograph at every flower that is one of a kind on this walk: its species appears **exactly once** between $l$ and $r$.

For each of $q$ planned walks, how many photographs will be taken?`,
    input: String.raw`The first line contains $n$ and $q$. The second line contains $a_1, \dots, a_n$. Each of the next $q$ lines contains $l$ and $r$.`,
    output: 'One line per walk with the number of photographs.',
    limits: String.raw`- $1 \le n \le 10^5$
- $1 \le q \le 4 \cdot 10^4$
- $1 \le a_i \le 5 \cdot 10^4$
- $1 \le l \le r \le n$`,
    editorial: String.raw`Answer the walks offline, sorted by their right end $r$. For a fixed $r$, let the last two flowers of some species up to $r$ be at the metres $p < i$ (with $p = 0$ if there is only one). A walk $[l, r]$ sees this species exactly once when $p < l \le i$. So every species adds 1 to one block of possible starts $l$, and the answer for $[l, r]$ is the sum of these blocks at the point $l$.

When $r$ grows by one, only the species $a_r$ changes. Its old block $(p, i]$ disappears and the new block $(i, r]$ appears. With a Fenwick tree over differences, each block change is two updates, and the value at $l$ is a prefix sum. The total is $O((n + q) \log n)$.

The known trick for counting different species, which marks only the last flower of each species, gives the wrong number here, since it also counts species seen twice or more. Moving two borders in the order of Mo's algorithm, with $O((n + q) \sqrt n)$ steps, is fast enough too. Counting anew for each walk is not.`,
    solve: (s) => {
      const [n, q, ...v] = nums(s) as [number, number, ...number[]];
      const B = 220;
      const L = (i: number) => v[n + 2 * i]! - 1;
      const R = (i: number) => v[n + 2 * i + 1]!;
      const order = make(q, (i) => i).sort((x, y) => {
        const [a, b] = [Math.floor(L(x) / B), Math.floor(L(y) / B)];
        return a - b || (a % 2 ? R(y) - R(x) : R(x) - R(y));
      });
      const count = new Int32Array(50_001);
      const out = Array<number>(q);
      let [l, r, single] = [0, 0, 0];
      const move = (i: number, d: number) => {
        const c = (count[v[i]!]! += d);
        if (c === 1) single++;
        else if (c === 1 + d) single--;
      };
      for (const i of order) {
        while (l > L(i)) move(--l, 1);
        while (r < R(i)) move(r++, 1);
        while (l < L(i)) move(l++, -1);
        while (r > R(i)) move(--r, -1);
        out[i] = single;
      }
      return out.join('\n');
    },
    brute: (s) => {
      const [n, q, ...v] = nums(s) as [number, number, ...number[]];
      return make(q, (i) => {
        const walk = v.slice(v[n + 2 * i]! - 1, v[n + 2 * i + 1]);
        return walk.filter((x) => walk.filter((y) => y === x).length === 1).length;
      }).join('\n');
    },
    samples: [
      ['6 4\n3 1 3 2 1 1\n1 3\n2 5\n4 6\n6 6\n', 'On the first walk only species 1 is one of a kind, since species 3 appears twice. On the second walk these are the species 3 and 2.'],
      ['3 1\n7 7 7\n1 3\n'],
    ],
    small: (r) => {
      const [n, q] = [r.int(1, 9), r.int(1, 6)];
      return line(n, q) + row(r.ints(n, 1, 4)) + rows(make(q, () => r.ints(2, 1, n).sort((a, b) => a - b)));
    },
    tests: (r) => {
      const big = (n: number, q: number, kinds: number) => line(n, q) + row(r.ints(n, 1, kinds)) + rows(make(q, () => r.ints(2, 1, n).sort((a, b) => a - b)));
      return [
        '1 1\n50000\n1 1\n',
        '4 3\n1 2 1 2\n1 4\n1 2\n2 3\n',
        big(100, 100, 30),
        big(2000, 2000, 1),
        big(3000, 3000, 3000),
        line(3000, 3000) + row(make(3000, (i) => 1 + (i % 1500))) + rows(make(3000, (i) => [1 + (i >> 1), 3000 - (i >> 2)])),
        line(100_000, 40_000) + row(make(100_000, () => (r.next() < 0.1 ? r.int(1000, 50_000) : r.int(1, 999)))) + rows(make(40_000, () => [r.int(1, 9999), r.int(90_000, 100_000)])),
      ];
    },
    ref: String.raw`int n, q;
cin >> n >> q;
vector<int> a(n + 1), last(50001), before(50001), ans(q), t(n + 2);
for (int i = 1; i <= n; i++) cin >> a[i];
vector<vector<pair<int, int>>> at(n + 1);
for (int i = 0; i < q; i++) {
    int l, r;
    cin >> l >> r;
    at[r].push_back({l, i});
}
auto add = [&](int i, int d) { for (; i <= n; i += i & -i) t[i] += d; };
for (int r = 1; r <= n; r++) {
    int &i = last[a[r]], &p = before[a[r]];
    if (i) add(p + 1, -1), add(i + 1, 1);
    add(i + 1, 1);
    if (r < n) add(r + 1, -1);
    p = i;
    i = r;
    for (auto [l, k] : at[r]) for (int j = l; j > 0; j -= j & -j) ans[k] += t[j];
}
for (int x : ans) cout << x << '\n';`,
  },
  {
    slug: 'the-organ-builders-row',
    title: "The organ builder's row",
    level: 'hard',
    tags: ['greedy', 'fenwick tree', 'sorting'],
    text: String.raw`An organ builder has set up $n$ pipes in a row. For the front of the organ, the heights must first rise (or stay equal) up to some point and from there on fall (or stay equal). The highest pipe may stand anywhere, so a row that only rises or only falls is fine too.

The pipes are heavy. All the builder can do is exchange two **neighbouring** pipes. How many exchanges are needed at least?`,
    input: String.raw`The first line contains $n$. The second line contains the heights $h_1, \dots, h_n$.`,
    output: 'The smallest number of exchanges.',
    limits: String.raw`- $1 \le n \le 10^5$
- $1 \le h_i \le 10^5$`,
    editorial: String.raw`Count the exchanges by pairs. Exchanging neighbours changes the order of one pair, and in the end each pipe stands on the left slope or on the right slope. A pipe $x$ on the left slope must have all higher pipes to its right, so it has to pass every strictly higher pipe that now stands to its left. On the right slope it has to pass every higher pipe that now stands to its right. Each pair of different heights is charged only to its lower pipe, so the choices of the pipes **do not influence each other**, and each takes the cheaper side:

$$\sum_i \min(\text{higher pipes to the left of } i,\ \text{higher pipes to the right of } i).$$

This bound is reached: move the lowest pipe to its cheaper end, which costs exactly that much, and continue with the rest.

A Fenwick tree over the heights counts the higher pipes on the left, and those on the right in a second pass: $O(n \log n)$. Trying each place for the highest pipe is quadratic.`,
    solve: (s) => {
      const [n, ...h] = nums(s) as [number, ...number[]];
      const sorted = Int32Array.from(h).sort();
      const higher = (x: number) => {
        let [lo, hi] = [0, n];
        while (lo < hi) {
          const m = (lo + hi) >> 1;
          if (sorted[m]! <= x) lo = m + 1;
          else hi = m;
        }
        return n - lo;
      };
      // Merge sort in decreasing order counts the higher pipes on the left.
      const left = new Int32Array(n);
      const go = (l: number, r: number): number[] => {
        if (r - l < 2) return l < r ? [l] : [];
        const m = (l + r) >> 1;
        const [a, b] = [go(l, m), go(m, r)];
        const out: number[] = [];
        let i = 0;
        for (const x of b) {
          while (i < a.length && h[a[i]!]! > h[x]!) out.push(a[i++]!);
          left[x]! += i;
          out.push(x);
        }
        while (i < a.length) out.push(a[i++]!);
        return out;
      };
      go(0, n);
      return String(h.reduce((t, x, i) => t + Math.min(left[i]!, higher(x) - left[i]!), 0));
    },
    brute: (s) => {
      const [n, ...h] = nums(s) as [number, ...number[]];
      const good = (a: number[]) => {
        let i = 0;
        while (i + 1 < n && a[i]! <= a[i + 1]!) i++;
        while (i + 1 < n && a[i]! >= a[i + 1]!) i++;
        return i === n - 1;
      };
      const seen = new Map([[h.join(), 0]]);
      const queue = [h];
      for (const a of queue) {
        const d = seen.get(a.join())!;
        if (good(a)) return String(d);
        for (let i = 0; i + 1 < n; i++) {
          const b = [...a];
          [b[i], b[i + 1]] = [b[i + 1]!, b[i]!];
          if (!seen.has(b.join())) {
            seen.set(b.join(), d + 1);
            queue.push(b);
          }
        }
      }
      return '?';
    },
    samples: [
      ['6\n5 2 6 1 4 3\n', 'Move the 1 two places to the right and the 2 one place to the left: 2 5 6 4 3 1.'],
      ['5\n1 3 3 2 2\n', 'The row is fine as it is.'],
    ],
    small: (r) => {
      const n = r.int(1, 6);
      return line(n) + row(r.ints(n, 1, r.pick([3, 6, 9])));
    },
    tests: (r) => {
      const n = 100_000;
      return [
        '1\n1\n',
        '2\n2 1\n',
        '3\n3 1 3\n',
        '5\n9 9 1 9 9\n',
        line(1000) + row(r.ints(1000, 1, 20)),
        line(3000) + row(make(3000, (i) => Math.abs(1500 - i) + 1)),
        line(n) + row(make(n, (i) => Math.floor(Math.abs(50_000 - i) / 60) + 1)),
        line(n) + row(r.ints(n, 1, 9999)),
        line(20_000) + row(make(20_000, (i) => (i % 2 ? i + 1 : 1e5 - i))),
      ];
    },
    ref: String.raw`const int M = 100000;
int n;
cin >> n;
vector<int> h(n), l(n);
for (auto &x : h) cin >> x;
ll total = 0;
for (int pass = 0; pass < 2; pass++) {
    vector<int> t(M + 2);
    for (int k = 0; k < n; k++) {
        int i = pass ? n - 1 - k : k, c = k;
        for (int j = h[i]; j > 0; j -= j & -j) c -= t[j];
        for (int j = h[i]; j <= M; j += j & -j) t[j]++;
        if (pass) total += min(l[i], c);
        else l[i] = c;
    }
}
cout << total << '\n';`,
  },
];
