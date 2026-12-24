import { join, nums } from '../kit';
import { line, type LibraryProblem } from './define';

const row = (xs: readonly (number | string)[]) => `${join(xs)}\n`;
const P = 1_000_000_007;

export const dp1: LibraryProblem[] = [
  {
    slug: 'two-parcels-in-one-film',
    title: 'Two parcels in one film',
    level: 'easy',
    tags: ['dynamic programming'],
    text: String.raw`Parcels arrive on a belt in a fixed order, and a machine wraps them in plastic film. It either wraps the next parcel alone, which takes as many metres of film as the parcel's size, or it wraps the next **two** parcels together, which takes the larger of the two sizes plus $J$ metres for the joint.

The order on the belt cannot be changed and no parcel may be left out. How little film is enough for all of them?`,
    input: String.raw`The first line contains $n$ and $J$. The second line contains the sizes $a_1, \dots, a_n$ in belt order.`,
    output: 'Print the smallest total length of film in metres.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $0 \le J \le 10^9$
- $1 \le a_i \le 10^9$`,
    editorial: String.raw`Look at the last parcel that has been wrapped so far. Either it went alone or it shared its film with the one before it; nothing else about the past matters. With $f(i)$ as the least film for the first $i$ parcels,

$$f(i) = \min\bigl(f(i-1) + a_i,\; f(i-2) + \max(a_{i-1}, a_i) + J\bigr), \quad f(0) = 0.$$

Every plan ends in one of these two ways, and what comes before must itself be a cheapest plan for a shorter belt, otherwise it could be replaced. One pass takes $O(n)$ time.

The tempting shortcut is to walk along the belt and wrap two parcels together whenever that is cheaper than wrapping them apart. With $J = 0$ and sizes 2, 9, 9 this pairs the 2 with the first 9 and needs 18 metres, while leaving the 2 alone needs only 11. A pair that saves a little can stand in the way of one that saves a lot. The total can reach $3 \cdot 10^{13}$, so use 64-bit integers.`,
    solve: (s) => {
      const [n, J, ...a] = nums(s) as [number, number, ...number[]];
      // Maximise the savings of disjoint neighbouring pairs instead.
      let total = a[0]!;
      let [free, used] = [0, -Infinity];
      for (let i = 1; i < n; i++) {
        total += a[i]!;
        const save = Math.min(a[i - 1]!, a[i]!) - J;
        [free, used] = [Math.max(free, used), free + save];
      }
      return String(total - Math.max(free, used));
    },
    brute: (s) => {
      const [n, J, ...a] = nums(s) as [number, number, ...number[]];
      const go = (i: number): number => (i >= n ? 0 : Math.min(a[i]! + go(i + 1), i + 1 < n ? Math.max(a[i]!, a[i + 1]!) + J + go(i + 2) : Infinity));
      return String(go(0));
    },
    samples: [
      ['3 0\n2 9 9\n', 'Wrap the 2 alone and the two 9s together: $2 + 9 = 11$.'],
      ['4 3\n5 4 1 8\n', 'The first two together take $5 + 3 = 8$ metres instead of 9. The others go alone.'],
    ],
    small: (r) => {
      const n = r.int(1, 8);
      return line(n, r.int(0, 4)) + row(r.ints(n, 1, 9));
    },
    tests: (r) => {
      const n = 30_000;
      return [
        '1 0\n7\n',
        '2 5\n5 5\n',
        '5 1000000000\n1 2 3 4 5\n',
        '6 0\n1 5 5 5 5 1\n',
        '7 2\n3 9 9 4 9 9 3\n',
        line(n, 0) + row(Array.from({ length: n }, (_, i) => (i % 3 ? 900_000_000 + i : 1))),
        line(n, 300_000_000) + row(r.ints(n, 1, 1e9)),
        line(n, 40) + row(r.ints(n, 1, 100)),
        line(n - 1, 0) + row(Array.from({ length: n - 1 }, () => 1e9)),
      ];
    },
    ref: String.raw`int n;
ll j;
cin >> n >> j;
vector<ll> a(n + 1), f(n + 1, 0);
for (int i = 1; i <= n; i++) {
    cin >> a[i];
    f[i] = f[i - 1] + a[i];
    if (i > 1) f[i] = min(f[i], f[i - 2] + max(a[i - 1], a[i]) + j);
}
cout << f[n] << '\n';`,
  },
  {
    slug: 'the-double-shift',
    title: 'The double shift',
    level: 'easy',
    tags: ['dynamic programming', 'greedy'],
    text: String.raw`A bicycle courier knows what each of the next $n$ days pays: day $i$ brings $a_i$ coins for a normal shift. On any working day the courier may ride a double shift instead, which brings $2a_i$ coins, but then has to stay at home for the whole **next** day and earns nothing on it.

A double shift on day $n$ is allowed: the rest day falls outside the plan. How many coins can the courier earn at most?`,
    input: String.raw`The first line contains $n$. The second line contains $a_1, \dots, a_n$.`,
    output: 'Print the largest possible total.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $1 \le a_i \le 10^9$`,
    editorial: String.raw`Let $f(i)$ be the most that can be earned on the days from $i$ to $n$ when the courier is rested on day $i$. A normal shift leads to day $i+1$, a double shift to day $i+2$:

$$f(i) = \max\bigl(a_i + f(i+1),\; 2a_i + f(i+2)\bigr), \quad f(n+1) = f(n+2) = 0.$$

A day off without need never helps, because every shift pays at least 1 and a normal shift has no consequences. Fill the table from the last day to the first in $O(n)$.

The natural mistake is a rule that looks one day ahead: ride double whenever $a_i > a_{i+1}$. For 10, 9, 1 that rule doubles day 1, loses day 2 and doubles day 3, for 22 coins. A normal first day followed by a double shift for 9 brings $10 + 18 = 28$, and only the 1 is lost. What a double shift costs is not just tomorrow's pay but also the chance to double tomorrow. Use 64-bit integers: the total can reach $3 \cdot 10^{13}$.`,
    solve: (s) => {
      const [, ...a] = nums(s) as [number, ...number[]];
      // Best total by what happened on the latest day: normal, double or at home.
      let [normal, double, home] = [0, -Infinity, -Infinity];
      for (const x of a) {
        const fresh = Math.max(normal, home);
        [normal, double, home] = [fresh + x, fresh + 2 * x, double];
      }
      return String(Math.max(normal, double, home));
    },
    brute: (s) => {
      const [n, ...a] = nums(s) as [number, ...number[]];
      let best = 0;
      for (let m = 0; m < 1 << n; m++) {
        if (m & (m >> 1)) continue;
        let sum = 0;
        for (let i = 0; i < n; i++) if (!((m << 1) & (1 << i))) sum += a[i]! * ((m >> i) & 1 ? 2 : 1);
        best = Math.max(best, sum);
      }
      return String(best);
    },
    samples: [
      ['3\n10 9 1\n', 'A normal shift on day 1 and a double shift on day 2: $10 + 18 = 28$ coins.'],
      ['4\n1 2 3 4\n', 'Only the last day is worth doubling: $1 + 2 + 3 + 8 = 14$.'],
    ],
    small: (r) => {
      const n = r.int(1, 9);
      return line(n) + row(r.ints(n, 1, 10));
    },
    tests: (r) => {
      const n = 30_000;
      return [
        '1\n5\n',
        '2\n4 4\n',
        '2\n9 1\n',
        '6\n9 8 7 6 5 4\n',
        '7\n5 1 5 1 5 1 5\n',
        line(n) + row(Array.from({ length: n }, (_, i) => 1e9 - i * 30_000 - (i % 7))),
        line(n) + row(r.ints(n, 1, 1e9)),
        line(n) + row(Array.from({ length: n }, (_, i) => [100, 90, 1][i % 3]! + r.int(0, 5))),
        line(n - 1) + row(Array.from({ length: n - 1 }, () => 1e9)),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<ll> a(n), f(n + 2, 0);
for (auto &x : a) cin >> x;
for (int i = n - 1; i >= 0; i--) f[i] = max(a[i] + f[i + 1], 2 * a[i] + f[i + 2]);
cout << f[0] << '\n';`,
  },
  {
    slug: 'dry-feet',
    title: 'Dry feet',
    level: 'easy',
    tags: ['dynamic programming', 'probability'],
    text: String.raw`After the rain a child hops along a pavement of $n$ tiles in a row. The child starts just before tile 1, and every hop goes 1, 2 or 3 tiles forward, each with probability $\frac13$, whatever happened before. Some tiles hold a puddle.

The walk is over as soon as a hop lands beyond tile $n$. What is the probability that the child never lands on a puddle?`,
    input: String.raw`The first line contains $n$. The second line is a string of $n$ characters: character $i$ describes tile $i$, a dot for a dry tile and the letter o for a puddle.`,
    output: String.raw`Print the probability as a decimal number. An absolute error of at most $10^{-6}$ is accepted.`,
    limits: String.raw`- $1 \le n \le 10^5$`,
    checker: { type: 'float', tolerance: 1e-6 },
    editorial: String.raw`Let $p_i$ be the probability that the child lands on tile $i$ with dry feet up to and including that moment. For a puddle $p_i = 0$. For a dry tile the last hop came from one of the three places before it, and these cases exclude each other:

$$p_i = \tfrac13 (p_{i-1} + p_{i-2} + p_{i-3}), \quad p_0 = 1 \text{ for the start.}$$

The answer collects the final hops: tile $n$ always leaves the pavement with its next hop, tile $n-1$ with probability $\frac23$, tile $n-2$ with probability $\frac13$. If the pavement is shorter than that, the start takes the place of the missing tiles.

It is simpler to go backwards. Let $q_i$ be the chance of a dry finish from place $i$, with $q_i = 1$ beyond the pavement and $q_i = 0$ on puddles; then $q_i$ is the average of the next three values and $q_0$ is the answer. Both take $O(n)$.

Multiplying "the chance to miss each puddle" is wrong, because missing one puddle and missing the next one are not independent.`,
    solve: (s) => {
      const [first, t] = s.trim().split(/\s+/) as [string, string];
      const n = +first;
      // Forwards: where is the child, given dry feet so far?
      let [a, b, c] = [0, 0, 1];
      for (let i = 1; i <= n; i++) [a, b, c] = [b, c, t[i - 1] === 'o' ? 0 : (a + b + c) / 3];
      return (c + (2 * b + a) / 3).toFixed(12);
    },
    brute: (s) => {
      const [first, t] = s.trim().split(/\s+/) as [string, string];
      const go = (i: number): number => (i > +first ? 1 : i > 0 && t[i - 1] === 'o' ? 0 : (go(i + 1) + go(i + 2) + go(i + 3)) / 3);
      return go(0).toFixed(12);
    },
    samples: [
      ['1\no\n', 'The first hop lands on the puddle with probability $\\frac13$ and beyond the pavement otherwise.'],
      ['4\n.oo.\n'],
      ['5\n.ooo.\n', 'Three puddles in a row cannot be crossed.'],
    ],
    small: (r) => {
      const n = r.int(1, 9);
      return line(n) + `${r.string(n, '...o')}\n`;
    },
    tests: (r) => {
      const n = 100_000;
      const few = Array.from({ length: n }, () => '.');
      for (const i of [5, 40_000, 40_002, 99_998]) few[i] = 'o';
      return ['1\n.\n', '2\noo\n', '3\nooo\n', '3\n.o.\n', '20\n.o..o.o..oo.o..o.o..\n', '30\n..o...o....o......o..o......o.\n', line(n) + `${few.join('')}\n`, line(n) + `${'.'.repeat(n - 1)}o\n`, line(n) + `${'.'.repeat(n)}\n`, line(n) + `${r.string(40, '..o')}${'.'.repeat(n - 40)}\n`];
    },
    ref: String.raw`int n;
string t;
cin >> n >> t;
vector<double> q(n + 4, 1.0);
for (int i = n; i >= 0; i--) q[i] = i && t[i - 1] == 'o' ? 0 : (q[i + 1] + q[i + 2] + q[i + 3]) / 3;
printf("%.12f\n", q[0]);`,
  },
  {
    slug: 'the-crowded-kiln',
    title: 'The crowded kiln',
    level: 'medium',
    tags: ['dynamic programming', 'arrays'],
    text: String.raw`A pottery has $n$ pots waiting on a shelf, and they go into the kiln in shelf order. One firing takes the next few pots, at least one and at most $K$. Pot $i$ wants the temperature $t_i$, and holding very different pots at once is expensive: a firing costs $F$ plus the difference between the highest and the lowest temperature wanted in it.

What is the smallest total cost of firing all pots?`,
    input: String.raw`The first line contains $n$, $K$ and $F$. The second line contains $t_1, \dots, t_n$ in shelf order.`,
    output: 'Print the smallest total cost.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$
- $1 \le K \le \min(n, 1000)$
- $0 \le F \le 10^9$
- $1 \le t_i \le 10^9$`,
    editorial: String.raw`Let $f(i)$ be the least cost of firing the first $i$ pots. The last firing holds the pots $j+1, \dots, i$ for some $j$ with $i - K \le j < i$, so

$$f(i) = \min_j \bigl( f(j) + F + \max(t_{j+1..i}) - \min(t_{j+1..i}) \bigr).$$

The point is how to get the maximum and minimum. Computing them anew for every pair costs another factor $K$, about $10^{10}$ steps here. Instead let $j$ run **downwards** from $i-1$: each step adds one pot to the front of the firing, so the two extremes are updated with one comparison each. That gives $O(nK)$, about $2 \cdot 10^7$ steps.

Greedy rules fail. Filling the kiln as far as possible ignores a jump in temperature in the middle of the load, and starting a new firing at every jump larger than $F$ ignores that the first firing has to end somewhere anyway because of $K$. The answer can reach $2 \cdot 10^{13}$, more than 32 bits hold.`,
    solve: (s) => {
      const [n, K, F, ...t] = nums(s) as [number, number, number, ...number[]];
      // Push forwards: extend the firing that starts at i.
      const f = Array<number>(n + 1).fill(Infinity);
      f[0] = 0;
      for (let i = 0; i < n; i++) {
        let [lo, hi] = [Infinity, 0];
        for (let j = i; j < Math.min(n, i + K); j++) {
          const x = t[j]!;
          if (x < lo) lo = x;
          if (x > hi) hi = x;
          const c = f[i]! + F + hi - lo;
          if (c < f[j + 1]!) f[j + 1] = c;
        }
      }
      return String(f[n]);
    },
    brute: (s) => {
      const [n, K, F, ...t] = nums(s) as [number, number, number, ...number[]];
      let best = Infinity;
      for (let m = 0; m < 1 << (n - 1); m++) {
        const loads: number[][] = [[t[0]!]];
        for (let i = 1; i < n; i++) {
          if ((m >> (i - 1)) & 1) loads.push([t[i]!]);
          else loads.at(-1)!.push(t[i]!);
        }
        if (loads.every((l) => l.length <= K)) best = Math.min(best, loads.reduce((c, l) => c + F + Math.max(...l) - Math.min(...l), 0));
      }
      return String(best);
    },
    samples: [
      ['5 3 4\n10 11 30 31 29\n', 'Two firings, 10 11 and 30 31 29, cost $(4 + 1) + (4 + 2) = 11$.'],
      ['4 2 5\n1 8 9 20\n', 'For example 1, then 8 9, then 20: $5 + 6 + 5 = 16$.'],
    ],
    small: (r) => {
      const n = r.int(1, 8);
      return line(n, r.int(1, n), r.int(0, 6)) + row(r.ints(n, 1, 12));
    },
    tests: (r) => {
      const n = 20_000;
      let x = 5e8;
      const walk = Array.from({ length: n }, () => (x += r.int(-1000, 1000)));
      return [
        '1 1 0\n5\n',
        '6 6 0\n3 3 3 3 3 3\n',
        '6 2 7\n1 9 1 9 1 9\n',
        '8 3 10\n1 2 3 50 51 52 53 54\n',
        line(n, 1000, 1e9) + row(r.ints(n, 1, 1e9)),
        line(n, 1000, 20_000) + row(walk),
        line(n, 1000, 0) + row(Array.from({ length: n }, (_, i) => 1 + (i % 2))),
        line(n, 1, 1e9) + row(r.ints(n, 1, 9)),
        line(n, 997, 900) + row(Array.from({ length: n }, (_, i) => 1 + i)),
      ];
    },
    ref: String.raw`int n, k;
ll F;
cin >> n >> k >> F;
vector<ll> t(n + 1), f(n + 1, LLONG_MAX);
for (int i = 1; i <= n; i++) cin >> t[i];
f[0] = 0;
for (int i = 1; i <= n; i++) {
    ll lo = t[i], hi = t[i];
    for (int j = i - 1; j >= 0 && j >= i - k; j--) {
        lo = min(lo, t[j + 1]), hi = max(hi, t[j + 1]);
        f[i] = min(f[i], f[j] + F + hi - lo);
    }
}
cout << f[n] << '\n';`,
  },
  {
    slug: 'one-tallest-digit',
    title: 'One tallest digit',
    level: 'medium',
    tags: ['digit dp', 'combinatorics', 'math'],
    text: String.raw`The owner of a raffle calls a ticket number **proud** when its largest digit appears in it exactly once. So 1734 and 80 are proud, while 5225 and 77 are not. Numbers are written without leading zeros.

For several ranges of tickets, count the proud numbers in them.`,
    input: String.raw`The first line contains $t$, the number of ranges. Each of the next $t$ lines contains two integers $l$ and $r$.`,
    output: String.raw`For each range print one line with the number of proud integers $x$ with $l \le x \le r$.`,
    limits: String.raw`- $1 \le t \le 1000$
- $1 \le l \le r \le 10^{18}$`,
    editorial: String.raw`Count the proud numbers up to $x$ and subtract: the answer is $C(r) - C(l-1)$.

For $C(x)$ build the number digit by digit from the left. While building, only two facts about the digits written so far matter: the largest digit $m$, and whether it was written once or more often. Which digits came where is irrelevant. With $k$ digits still free, let $g(k, m, u)$ be the number of ways to finish as a proud number. The next digit $d$ keeps the state when $d < m$, spoils it when $d = m$, and starts a fresh single maximum when $d > m$. That is a table of $19 \cdot 10 \cdot 2$ values, computed once.

Then walk along the digits of $x$: at each position try every smaller digit and add $g$ for the rest, and finally check $x$ itself. Leading zeros do no harm if you treat "only zeros so far" as maximum 0 written more than once: any later digit above 0 replaces it.

One query takes about $19 \cdot 10$ steps. Trying all numbers in a range is hopeless at $10^{18}$, and $r$ needs 64-bit integers.`,
    solve: (s) => {
      const [, ...v] = s.trim().split(/\s+/).map(BigInt);
      const pow = Array.from({ length: 10 }, (_, b) => Array.from({ length: 20 }, (_, e) => BigInt(b) ** BigInt(e)));
      // k free digits after a prefix with maximum m: either m stays single, or a larger d appears once.
      const finish = (k: number, m: number, once: boolean) => {
        let c = once ? pow[m]![k]! : 0n;
        if (k > 0) for (let d = m + 1; d < 10; d++) c += BigInt(k) * pow[d]![k - 1]!;
        return c;
      };
      const upTo = (x: bigint) => {
        // Counts numbers below x + 1.
        const t = String(x + 1n);
        let [m, once, sum] = [0, false, 0n];
        const add = (d: number): [number, boolean] => (d > m ? [d, true] : d === m ? [m, false] : [m, once]);
        for (let i = 0; i < t.length; i++) {
          for (let d = 0; d < +t[i]!; d++) sum += finish(t.length - 1 - i, ...add(d));
          [m, once] = add(+t[i]!);
        }
        return sum;
      };
      const out: string[] = [];
      for (let i = 0; i + 1 < v.length; i += 2) out.push(String(upTo(v[i + 1]!) - upTo(v[i]! - 1n)));
      return out.join('\n');
    },
    brute: (s) => {
      const [, ...v] = nums(s);
      const out: number[] = [];
      for (let i = 0; i + 1 < v.length; i += 2) {
        let c = 0;
        for (let x = v[i]!; x <= v[i + 1]!; x++) {
          const d = [...String(x)].sort();
          if (d.at(-1) !== d.at(-2)) c++;
        }
        out.push(c);
      }
      return out.join('\n');
    },
    samples: [['3\n1 9\n10 22\n95 101\n', 'Between 10 and 22 only 11 and 22 are not proud. Between 95 and 101 the numbers 99 and 101 are not.'], ['2\n77 77\n1 1000000000000000000\n']],
    small: (r) => {
      const t = r.int(1, 3);
      let s = line(t);
      for (let i = 0; i < t; i++) {
        const a = r.int(1, r.pick([20, 300, 5000]));
        s += line(a, a + r.int(0, r.pick([3, 200, 2000])));
      }
      return s;
    },
    tests: (r) => {
      const big = () => BigInt(r.int(1, 999_999_999)) * 1_000_000_000n + BigInt(r.int(0, 999_999_999));
      const many = (make: () => [bigint, bigint]) =>
        line(1000) + Array.from({ length: 1000 }, () => {
          const [a, b] = make();
          return a < b ? line(a, b) : line(b, a);
        }).join('');
      return [
        '1\n1 1\n',
        '2\n1000000000000000000 1000000000000000000\n999999999999999999 1000000000000000000\n',
        '4\n1 10\n1 100\n1 1000\n1 10000\n',
        '3\n111111111111111111 222222222222222222\n9 9\n900000000000000000 999999999999999999\n',
        many(() => [BigInt(r.int(1, 1e9)), BigInt(r.int(1, 1e9))]),
        many(() => [big(), big()]),
        many(() => {
          const a = big();
          return [a, a + BigInt(r.int(0, 1000))];
        }),
      ];
    },
    helpers: String.raw`ll g[20][10][2];
ll upTo(ll x) {
    if (x == 0) return 0;
    string t = to_string(x);
    int n = t.size(), m = 0, u = 0;
    ll sum = 0;
    for (int i = 0; i < n; i++) {
        int c = t[i] - '0';
        for (int d = 0; d < c; d++) sum += d > m ? g[n - 1 - i][d][1] : d == m ? g[n - 1 - i][m][0] : g[n - 1 - i][m][u];
        if (c > m) m = c, u = 1;
        else if (c == m) u = 0;
    }
    return sum + u;
}`,
    ref: String.raw`for (int m = 0; m < 10; m++) g[0][m][1] = 1;
for (int k = 1; k < 20; k++)
    for (int m = 0; m < 10; m++)
        for (int u = 0; u < 2; u++)
            for (int d = 0; d < 10; d++) g[k][m][u] += d > m ? g[k - 1][d][1] : d == m ? g[k - 1][m][0] : g[k - 1][m][u];
int t;
cin >> t;
while (t--) {
    ll l, r;
    cin >> l >> r;
    cout << upTo(r) - upTo(l - 1) << '\n';
}`,
  },
  {
    slug: 'two-hands-on-the-morse-key',
    title: 'Two hands on the Morse key',
    level: 'medium',
    tags: ['dynamic programming', 'strings'],
    text: String.raw`Two telegraph operators share one key. The first has to send the message $A$, the second the message $B$. They take turns as they please, each always continuing where they stopped, until both messages are sent completely. The receiving station writes down one long text $C$ without knowing who sent which letter.

Assume the operators changed places as rarely as possible. How many times did the key pass from one operator to the other?`,
    input: 'Three lines with the strings $A$, $B$ and $C$, made of lowercase letters.',
    output: String.raw`Print the smallest number of changes of operator, or -1 if $C$ cannot be the result of sending $A$ and $B$.`,
    limits: String.raw`- $1 \le |A|, |B| \le 1500$
- $|C| = |A| + |B|$`,
    editorial: String.raw`Suppose $i$ letters of $A$ and $j$ letters of $B$ have been sent. Then exactly $i + j$ letters of $C$ are explained, so the position in $C$ is not part of the state. What does matter is who sent the latest letter, because that decides whether the next letter costs a change.

Let $f_A(i,j)$ be the fewest changes when the latest letter came from $A$, and $f_B(i,j)$ likewise. If $A_i = C_{i+j}$, then

$$f_A(i,j) = \min\bigl(f_A(i-1,j),\; f_B(i-1,j) + 1\bigr),$$

otherwise it is infinite; $f_B$ is symmetric. Both start at 0 for the empty state, since the first letter is not a change. The answer is $\min(f_A, f_B)$ at the end. This takes $O(|A| \cdot |B|)$ time, and one row of memory is enough.

Greedy matching, "stay with the current operator while the letters agree", breaks when both messages offer the same letter: one of the choices can lead to a dead end much later, or to many more changes. Forgetting who sent last and storing only one number per $(i,j)$ is the other typical error.`,
    solve: (s) => {
      const [A, B, C] = s.trim().split('\n') as [string, string, string];
      const [n, m] = [A.length, B.length];
      // Breadth-first search by number of changes; staying with an operator is free.
      const w = m + 1;
      const seen = [new Uint8Array((n + 1) * w), new Uint8Array((n + 1) * w)] as const;
      let now: [number, number, number][] = [
        [0, 0, 0],
        [0, 0, 1],
      ];
      for (let changes = 0; now.length; changes++) {
        const next: [number, number, number][] = [];
        for (const [i0, j0, who] of now) {
          let [i, j] = [i0, j0];
          const mark = seen[who as 0 | 1];
          while (!mark[i * w + j]) {
            mark[i * w + j] = 1;
            if (i === n && j === m) return String(changes);
            if (i + j > 0) next.push([i, j, 1 - who]);
            if (who === 0 && i < n && A[i] === C[i + j]) i++;
            else if (who === 1 && j < m && B[j] === C[i + j]) j++;
            else break;
          }
        }
        now = next;
      }
      return '-1';
    },
    brute: (s) => {
      const [A, B, C] = s.trim().split('\n') as [string, string, string];
      const go = (i: number, j: number, last: string): number => {
        if (i + j === C.length) return 0;
        let best = Infinity;
        if (A[i] === C[i + j]) best = go(i + 1, j, 'A') + +(last === 'B');
        if (B[j] === C[i + j]) best = Math.min(best, go(i, j + 1, 'B') + +(last === 'A'));
        return best;
      };
      const x = go(0, 0, '');
      return String(x === Infinity ? -1 : x);
    },
    samples: [
      ['aab\nac\naacab\n', 'The first operator sends "a", the second "ac", the first "ab": 2 changes.'],
      ['no\non\nnnoo\n'],
      ['sos\nabc\nsosacb\n', 'The letters of the second message would be out of order.'],
    ],
    small: (r) => {
      const [a, b] = [r.string(r.int(1, 6), 'ab'), r.string(r.int(1, 6), r.pick(['ab', 'abc']))];
      let [i, j, c] = [0, 0, ''];
      while (i + j < a.length + b.length) c += j === b.length || (i < a.length && r.next() < 0.5) ? a[i++] : b[j++];
      if (r.next() < 0.15) c = [...c].reverse().join('');
      return `${a}\n${b}\n${c}\n`;
    },
    tests: (r) => {
      const mix = (a: string, b: string, stay: number) => {
        let [i, j, c, who] = [0, 0, '', 0];
        while (i + j < a.length + b.length) {
          if (r.next() > stay) who = 1 - who;
          c += j === b.length || (i < a.length && who === 0) ? a[i++] : b[j++];
        }
        return `${a}\n${b}\n${c}\n`;
      };
      const n = 1500;
      const spoiled = mix(r.string(n, 'ab'), r.string(n, 'ab'), 0.9).trimEnd();
      return [
        'a\nb\nba\n',
        'a\na\nbb\n',
        'abc\nabc\naabbcc\n',
        `${'a'.repeat(n)}\n${'a'.repeat(n - 1)}b\n${'a'.repeat(2 * n - 1)}b\n`,
        `${'a'.repeat(n)}\n${'a'.repeat(n)}\n${'a'.repeat(2 * n - 1)}b\n`,
        mix(r.string(n, 'ab'), r.string(n, 'ab'), 0.95),
        mix('ab'.repeat(n / 2), 'ab'.repeat(n / 2), 0.7),
        mix(r.string(n, 'abcdefgh'), r.string(n - 7, 'abcdefgh'), 0.5),
        `${spoiled.slice(0, -1)}z\n`,
        mix(`${'a'.repeat(700)}b${'a'.repeat(799)}`, 'a'.repeat(n), 0.99),
      ];
    },
    ref: String.raw`string a, b, c;
cin >> a >> b >> c;
int n = a.size(), m = b.size();
const int INF = 1e9;
vector<int> fa(m + 1, INF), fb(m + 1, INF);
for (int i = 0; i <= n; i++)
    for (int j = 0; j <= m; j++) {
        if (i + j == 0) { fa[0] = fb[0] = 0; continue; }
        int x = INF, y = INF;
        if (i && a[i - 1] == c[i + j - 1]) x = min(fa[j], i + j == 1 ? 0 : fb[j] + 1);
        if (j && b[j - 1] == c[i + j - 1]) y = min(fb[j - 1], i + j == 1 ? 0 : fa[j - 1] + 1);
        fa[j] = min(x, INF), fb[j] = min(y, INF);
    }
int r = min(fa[m], fb[m]);
cout << (r >= INF ? -1 : r) << '\n';`,
  },
  {
    slug: 'one-half-price-voucher',
    title: 'One half-price voucher',
    level: 'medium',
    tags: ['knapsack', 'dynamic programming'],
    text: String.raw`You are furnishing a flat at a flea market with $W$ coins in your pocket. There are $n$ items; item $i$ costs $p_i$ coins, exists once and brings $v_i$ points of comfort.

You also hold one voucher. It lets you buy **a single** item for half its price, rounded up to a whole coin. You may also leave it unused. How much comfort can you take home?`,
    input: String.raw`The first line contains $n$ and $W$. Each of the next $n$ lines contains $p_i$ and $v_i$.`,
    output: 'Print the largest possible sum of comfort points.',
    limits: String.raw`- $1 \le n \le 500$
- $0 \le W \le 10^4$
- $1 \le p_i \le 10^4$
- $1 \le v_i \le 10^6$`,
    editorial: String.raw`Whether the voucher is still in your pocket is the only extra thing to remember. Keep two knapsack tables: $a[w]$ is the best comfort for at most $w$ coins with the voucher unused, $b[w]$ the best with the voucher spent. For an item with price $p$, value $v$ and half price $h = \lceil p/2 \rceil$, go through $w$ from high to low and set

- $b[w] = \max(b[w],\; b[w-p] + v,\; a[w-h] + v)$,
- $a[w] = \max(a[w],\; a[w-p] + v)$.

Going downwards makes sure that the values on the right still belong to the items before this one, so nothing is bought twice. Update $b$ before $a$ for the same reason. The answer is $\max(a[W], b[W])$, after $O(nW)$ steps.

Two shortcuts fail. Solving the plain knapsack first and then using the voucher on the dearest chosen item misses items that only fit because of the voucher. And the voucher need not go to the dearest or the most valuable item: what counts is what can be done with the coins it frees.`,
    solve: (s) => {
      const [n, W, ...v] = nums(s) as [number, number, ...number[]];
      const w1 = W + 1;
      // Best comfort from the items before i and from the items after i, for every budget.
      const pre = new Int32Array((n + 1) * w1);
      const suf = new Int32Array((n + 1) * w1);
      for (let i = 0; i < n; i++) {
        const [p, x] = [v[2 * i]!, v[2 * i + 1]!];
        for (let w = 0; w <= W; w++) {
          const old = pre[i * w1 + w]!;
          pre[(i + 1) * w1 + w] = w >= p ? Math.max(old, pre[i * w1 + w - p]! + x) : old;
        }
      }
      for (let i = n - 1; i >= 0; i--) {
        const [p, x] = [v[2 * i]!, v[2 * i + 1]!];
        for (let w = 0; w <= W; w++) {
          const old = suf[(i + 1) * w1 + w]!;
          suf[i * w1 + w] = w >= p ? Math.max(old, suf[(i + 1) * w1 + w - p]! + x) : old;
        }
      }
      let best = pre[n * w1 + W]!;
      for (let i = 0; i < n; i++) {
        const left = W - Math.ceil(v[2 * i]! / 2);
        for (let w = 0; w <= left; w++) {
          const c = pre[i * w1 + w]! + suf[(i + 1) * w1 + left - w]! + v[2 * i + 1]!;
          if (c > best) best = c;
        }
      }
      return String(best);
    },
    brute: (s) => {
      const [n, W, ...v] = nums(s) as [number, number, ...number[]];
      const go = (i: number, w: number, voucher: boolean): number => {
        if (w < 0) return -Infinity;
        if (i === n) return 0;
        const [p, x] = [v[2 * i]!, v[2 * i + 1]!];
        return Math.max(go(i + 1, w, voucher), x + go(i + 1, w - p, voucher), voucher ? x + go(i + 1, w - Math.ceil(p / 2), false) : 0);
      };
      return String(go(0, W, true));
    },
    samples: [
      ['3 11\n14 9\n4 3\n6 5\n', 'With the voucher the first item costs 7 coins, and the other 4 coins buy the second one: $9 + 3 = 12$ points.'],
      ['2 0\n1 5\n2 7\n', 'Half of 1 is rounded up to 1, so nothing is free.'],
    ],
    small: (r) => {
      const n = r.int(1, 6);
      return line(n, r.int(0, 20)) + Array.from({ length: n }, () => line(r.int(1, 14), r.int(1, 12))).join('');
    },
    tests: (r) => {
      const make = (n: number, W: number, item: (i: number) => [number, number]) => line(n, W) + Array.from({ length: n }, (_, i) => line(...item(i))).join('');
      return [
        '1 0\n1 1\n',
        '1 5\n9 4\n',
        '1 4\n9 4\n',
        '3 9\n9 10\n10 11\n4 9\n',
        make(500, 10_000, () => [r.int(1, 10_000), r.int(1, 1e6)]),
        make(500, 10_000, () => [r.int(1, 100), r.int(1, 1e6)]),
        make(500, 9_999, () => {
          const p = r.int(500, 6000);
          return [p, p * 100 + r.int(0, 50)];
        }),
        make(500, 10_000, (i) => (i === 250 ? [10_000, 1e6] : [2 * r.int(5, 60) + 1, r.int(900, 1000)])),
        make(40, 10_000, () => [10_000, r.int(1, 1e6)]),
      ];
    },
    ref: String.raw`int n, W;
cin >> n >> W;
vector<ll> a(W + 1, 0), b(W + 1, 0);
while (n--) {
    int p, v;
    cin >> p >> v;
    int h = (p + 1) / 2;
    for (int w = W; w >= h; w--) {
        b[w] = max(b[w], a[w - h] + v);
        if (w >= p) b[w] = max(b[w], b[w - p] + v), a[w] = max(a[w], a[w - p] + v);
    }
}
cout << max(a[W], b[W]) << '\n';`,
  },
  {
    slug: 'the-patched-corridor',
    title: 'The patched corridor',
    level: 'medium',
    tags: ['dynamic programming', 'grid', 'combinatorics'],
    text: String.raw`A corridor is two cells wide and $n$ cells long. Some cells are already filled with cement; every other cell has to be covered by exactly one tile. There are two kinds of tile, each in unlimited number: a straight one covering two cells that share a side, and an L-shaped one covering three of the four cells of a $2 \times 2$ block. Tiles can be turned, but must not overlap, cover cement or stick out.

In how many ways can the corridor be tiled? Two ways differ if some pair of cells lies under one tile in one of them but not in the other.`,
    input: String.raw`The first line contains $n$. The next two lines contain $n$ characters each: a dot for an empty cell and # for cement.`,
    output: String.raw`Print the number of ways modulo $1\,000\,000\,007$. If all cells are cement, there is one way.`,
    limits: String.raw`- $1 \le n \le 10^5$`,
    editorial: String.raw`Go through the columns from left to right and decide the tiles whose leftmost cell is in the current column. Tiles are at most two columns wide, so all that the next column has to know is which of its cells are already covered: four states.

In column $i$ let the free cells be those that are neither cement nor covered.

- No free cell: nothing to place.
- One free cell: a straight tile into the same row of the next column, or an L that also takes both cells of the next column.
- Two free cells: one upright tile; two straight tiles side by side; or an L that takes both cells and one of the two cells of the next column.

Each option is allowed only if the cells it takes in the next column are not cement, and they become its covered cells. After the last column nothing may stick out. Every tiling is produced exactly once because each tile is placed at its leftmost column. The time is $O(n)$ with a small constant.

A closed recurrence in $n$, as for an empty corridor, breaks at the first patch of cement. An easy slip is to count "one free cell plus an L" when the other cell of the next column is cement.`,
    solve: (s) => {
      const [first, ...g] = s.trim().split('\n') as [string, string, string];
      const n = +first;
      const open = (r: 0 | 1, c: number) => c < n && g[r]![c] === '.';
      // State: the top row is done up to column a, the bottom row up to column b, |a - b| <= 2.
      const ways = Array.from({ length: 2 * n + 6 }, () => [0, 0, 0, 0, 0]);
      ways[0]![2] = 1;
      const add = (a: number, b: number, x: number) => {
        const cell = ways[a + b]!;
        cell[a - b + 2] = (cell[a - b + 2]! + x) % P;
      };
      for (let sum = 0; sum < 2 * n; sum++)
        for (let d = -2; d <= 2; d++) {
          const x = ways[sum]![d + 2]!;
          if (!x || (sum + d) % 2) continue;
          const [a, b] = [(sum + d) / 2, (sum - d) / 2];
          if (a <= b && !open(0, a)) add(a + 1, b, x);
          else if (b <= a && !open(1, b)) add(a, b + 1, x);
          else if (a === b) {
            add(a + 1, b + 1, x);
            if (open(0, a + 1)) add(a + 2, b, x);
            if (open(0, a + 1)) add(a + 2, b + 1, x);
            if (open(1, b + 1)) add(a + 1, b + 2, x);
          } else {
            const [r, c, other] = a < b ? ([0, a, b] as const) : ([1, b, a] as const);
            const both = (k: number, o: number) => (r === 0 ? add(k, o, x) : add(o, k, x));
            if (open(r, c + 1)) {
              both(c + 2, other);
              if (other === c + 1 && open(r === 0 ? 1 : 0, c + 1)) both(c + 2, c + 2);
            }
          }
        }
      return String(ways[2 * n]![2]);
    },
    brute: (s) => {
      const [first, ...g] = s.trim().split('\n') as [string, string, string];
      const n = +first;
      const full = Array.from({ length: 2 * n }, (_, i) => g[i % 2]![i >> 1] === '#');
      const shapes: number[][] = [];
      for (let c = 0; c < n; c++) {
        shapes.push([2 * c, 2 * c + 1]);
        if (c + 1 < n) {
          const block = [2 * c, 2 * c + 1, 2 * c + 2, 2 * c + 3];
          shapes.push([2 * c, 2 * c + 2], [2 * c + 1, 2 * c + 3], ...block.map((x) => block.filter((y) => y !== x)));
        }
      }
      const go = (): number => {
        const at = full.indexOf(false);
        if (at < 0) return 1;
        let c = 0;
        for (const t of shapes) {
          if (!t.includes(at) || t.some((x) => full[x])) continue;
          for (const x of t) full[x] = true;
          c += go();
          for (const x of t) full[x] = false;
        }
        return c;
      };
      return String(go());
    },
    samples: [
      ['3\n...\n...\n', 'Three ways with straight tiles only, and two ways with two L-shaped tiles.'],
      ['4\n..#.\n....\n', 'The cement leaves seven cells, so an odd number of L-shaped tiles is needed.'],
      ['2\n.#\n#.\n', 'The two empty cells do not share a side.'],
    ],
    small: (r) => {
      const n = r.int(1, 6);
      const cells = r.pick(['....#', '........#', '.']);
      return line(n) + `${r.string(n, cells)}\n${r.string(n, cells)}\n`;
    },
    tests: (r) => {
      const n = 100_000;
      const sparse = (k: number, every: number) => {
        const g = [Array<string>(k).fill('.'), Array<string>(k).fill('.')];
        for (let c = every; c < k; c += every + r.int(0, 3)) g[r.int(0, 1)]![c] = '#';
        return line(k) + `${g[0]!.join('')}\n${g[1]!.join('')}\n`;
      };
      return [
        '1\n#\n#\n',
        '1\n.\n#\n',
        '1\n.\n.\n',
        '5\n.....\n##.##\n',
        '6\n......\n......\n',
        '8\n.#...#..\n....#...\n',
        line(n) + `${'.'.repeat(n)}\n${'.'.repeat(n)}\n`,
        line(n) + `${'.'.repeat(n)}\n${'#'.repeat(n)}\n`,
        sparse(50_000, 9),
        sparse(49_999, 40),
        sparse(3000, 300),
      ];
    },
    ref: String.raw`const ll M = 1000000007;
int n;
string g[2];
cin >> n >> g[0] >> g[1];
array<ll, 4> f = {1, 0, 0, 0};
for (int i = 0; i < n; i++) {
    int wall = (g[0][i] == '#') + 2 * (g[1][i] == '#');
    int next = i + 1 < n ? (g[0][i + 1] == '#') + 2 * (g[1][i + 1] == '#') : 3;
    array<ll, 4> h = {0, 0, 0, 0};
    for (int m = 0; m < 4; m++) {
        if (!f[m]) continue;
        int open = 3 & ~(wall | m);
        vector<int> take;
        if (open == 0) take = {0};
        else if (open == 3) take = {0, 1, 2, 3};
        else take = {open, 3};
        for (int t : take) if (!(t & next)) h[t] = (h[t] + f[m]) % M;
    }
    f = h;
}
cout << f[0] << '\n';`,
  },
  {
    slug: 'beacons-along-the-coast',
    title: 'Beacons along the coast',
    level: 'hard',
    tags: ['dynamic programming', 'math', 'data structures'],
    text: String.raw`Before the telephone, a kingdom sends news along the coast by fire. There are $n$ hills in a line, and the distance from hill $i$ to hill $i+1$ is $g_i$. Keeping a crew on hill $i$ costs $c_i$ coins. News jumps from each crewed hill to the next crewed one, and a jump over distance $d$ needs a fire that costs $d^2$ coins.

The first and the last hill must have a crew. Choose the other crews so that crews and fires together cost as little as possible.`,
    input: String.raw`The first line contains $n$. The second line contains $c_1, \dots, c_n$. The third line contains $g_1, \dots, g_{n-1}$.`,
    output: 'Print the smallest total cost.',
    limits: String.raw`- $2 \le n \le 10^5$
- $1 \le c_i \le 10^6$
- $1 \le g_i \le 100$`,
    editorial: String.raw`Let $x_i$ be the position of hill $i$ and $f(i)$ the least cost up to hill $i$ if it has a crew:

$$f(i) = c_i + \min_{j<i} \bigl( f(j) + (x_i - x_j)^2 \bigr).$$

Computed directly this takes $5 \cdot 10^9$ steps. Expand the square: $f(j) + x_j^2 - 2 x_j x_i + x_i^2$. For fixed $j$ the part that depends on both is linear in $x_i$, so every $j$ is a **line** with slope $-2x_j$ and intercept $f(j) + x_j^2$, and we need the lowest line at the point $x_i$.

Slopes only decrease and the query points only increase. So keep the lower envelope in a queue: before adding a line, remove lines at the back that lie above the crossing of their neighbours; before a query, remove lines at the front while the next one is at least as low. Every line enters and leaves once, so the whole takes $O(n)$. A Li Chao tree also works, in $O(n \log n)$, without any thought about order.

Positions reach $10^7$, so values reach about $10^{14}$ and the cross products in the envelope test overflow 64 bits; compare with 128-bit integers or by division. Trying only the nearest few hills fails when crews are expensive.`,
    solve: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const x = new Float64Array(n);
      for (let i = 1; i < n; i++) x[i] = x[i - 1]! + v[n + i - 1]!;
      const f = new Float64Array(n);
      f[0] = v[0]!;
      // Li Chao tree over the hills; node k holds the index of a line.
      const at = (j: number, i: number) => f[j]! + (x[i]! - x[j]!) ** 2;
      const tree = new Int32Array(4 * n).fill(-1);
      const insert = (j: number) => {
        let [k, l, r] = [1, 0, n - 1];
        for (;;) {
          if (tree[k] === -1) {
            tree[k] = j;
            return;
          }
          const m = (l + r) >> 1;
          if (at(j, m) < at(tree[k]!, m)) [tree[k], j] = [j, tree[k]!];
          if (l === r) return;
          if (at(j, l) < at(tree[k]!, l)) [k, r] = [2 * k, m];
          else if (at(j, r) < at(tree[k]!, r)) [k, l] = [2 * k + 1, m + 1];
          else return;
        }
      };
      insert(0);
      for (let i = 1; i < n; i++) {
        let best = Infinity;
        for (let k = 1, l = 0, r = n - 1; k < 4 * n; ) {
          if (tree[k] !== -1) best = Math.min(best, at(tree[k]!, i));
          if (l === r) break;
          const m = (l + r) >> 1;
          if (i <= m) [k, r] = [2 * k, m];
          else [k, l] = [2 * k + 1, m + 1];
        }
        f[i] = best + v[i]!;
        insert(i);
      }
      return String(f[n - 1]);
    },
    brute: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      let best = Infinity;
      for (let m = 0; m < 1 << (n - 2); m++) {
        let [cost, d] = [v[0]!, 0];
        for (let i = 1; i < n; i++) {
          d += v[n + i - 1]!;
          if (i === n - 1 || (m >> (i - 1)) & 1) {
            cost += v[i]! + d * d;
            d = 0;
          }
        }
        best = Math.min(best, cost);
      }
      return String(best);
    },
    samples: [
      ['4\n5 30 2 5\n2 1 3\n', 'Crews on hills 1, 3 and 4 cost $5 + 2 + 5$, the fires $3^2 + 3^2$: 30 coins.'],
      ['3\n1 100 1\n4 4\n', 'The middle hill is too dear, one long jump costs 64.'],
    ],
    small: (r) => {
      const n = r.int(2, 9);
      return line(n) + row(r.ints(n, 1, r.pick([5, 60]))) + row(r.ints(n - 1, 1, 6));
    },
    tests: (r) => {
      const n = 100_000;
      const k = 15_000;
      return [
        '2\n1 1\n100\n',
        '5\n1 1 1 1 1\n1 1 1 1\n',
        '6\n1 1000000 1000000 1000000 1000000 1\n100 100 100 100 100\n',
        line(n) + row(r.ints(n, 1, 999)) + row(r.ints(n - 1, 1, 9)),
        line(k) + row(r.ints(k, 900_000, 1e6)) + row(r.ints(k - 1, 1, 3)),
        line(k) + row(r.ints(k, 1, 1e6)) + row(r.ints(k - 1, 1, 100)),
        line(k) + row(Array.from({ length: k }, (_, i) => (i % 700 === 0 ? 1 : 1e6))) + row(Array.from({ length: k - 1 }, () => 1)),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<ll> c(n), x(n, 0), K, B;
for (auto &v : c) cin >> v;
for (int i = 1; i < n; i++) cin >> x[i], x[i] += x[i - 1];
size_t head = 0;
auto add = [&](ll k, ll b) {
    while (K.size() >= head + 2) {
        size_t e = K.size() - 1;
        if ((__int128)(b - B[e - 1]) * (K[e - 1] - K[e]) <= (__int128)(B[e] - B[e - 1]) * (K[e - 1] - k)) K.pop_back(), B.pop_back();
        else break;
    }
    K.push_back(k), B.push_back(b);
};
ll f = c[0];
add(0, f);
for (int i = 1; i < n; i++) {
    while (head + 1 < K.size() && K[head + 1] * x[i] + B[head + 1] <= K[head] * x[i] + B[head]) head++;
    f = c[i] + K[head] * x[i] + B[head] + x[i] * x[i];
    add(-2 * x[i], f + x[i] * x[i]);
}
cout << f << '\n';`,
  },
  {
    slug: 'keep-some-roll-the-rest',
    title: 'Keep some, roll the rest',
    level: 'hard',
    tags: ['dynamic programming', 'probability', 'combinatorics'],
    text: String.raw`In a tavern game you throw $n$ fair six-sided dice. Then, up to $r$ times, you may pick any of the dice, throw exactly those again and leave the others as they are; you see the result before you decide on the next throw. You may stop early.

At the end every die showing $f$ is worth $w_f$ points. In addition, if the most frequent face appears exactly $k$ times, you get a bonus of $b_k$ points. What is the expected score if you play as well as possible?`,
    input: String.raw`The first line contains $n$ and $r$. The second line contains $w_1, \dots, w_6$. The third line contains $b_1, \dots, b_n$.`,
    output: String.raw`Print the expected score as a decimal number. An absolute or relative error of at most $10^{-6}$ is accepted.`,
    limits: String.raw`- $1 \le n \le 10$
- $0 \le r \le 20$
- $0 \le w_f \le 1000$
- $0 \le b_k \le 10^4$`,
    checker: { type: 'float', tolerance: 1e-6 },
    editorial: String.raw`The dice are interchangeable, so a situation is a **multiset** of faces: six counts. There are only $\binom{15}{5} = 3003$ full multisets of 10 dice, and 8008 multisets of at most 10 dice, compared with $6^{10}$ ordered throws.

Let $V_t(F)$ be the best expected score with the full multiset $F$ on the table and $t$ throws left; $V_0$ is the score itself. For a turn, let $E(K)$ be the expected value of $V_{t-1}$ if you keep the multiset $K$ and throw the rest. Throwing several dice at once is the same as throwing them one after the other without looking in between, so

$$E(K) = \tfrac16 \sum_{f=1}^{6} E(K + f), \qquad E(F) = V_{t-1}(F) \text{ for full } F.$$

This replaces the sum over all outcomes by six terms. Then $V_t(F)$ is the maximum of $E(K)$ over all $K \subseteq F$. That maximum has the same shape: $M(K) = \max(E(K), \max_f M(K - f))$. Keeping everything is included, so stopping early needs no special case. The answer is $E(\emptyset)$ computed from $V_r$.

The work is about $12 \cdot 8008 \cdot r$ steps. Deciding die by die, or always keeping the most frequent face, is wrong: with a big bonus $b_1$ you may even want to break up a pair.`,
    solve: (s) => {
      const [n, r, ...v] = nums(s) as [number, number, ...number[]];
      const [w, b] = [v.slice(0, 6), v.slice(6)];
      const code = (c: readonly number[]) => c.reduce((a, x) => a * (n + 1) + x, 0);
      const sets: number[][][] = Array.from({ length: n + 1 }, () => []);
      const build = (c: number[], used: number) => {
        if (c.length === 6) sets[used]!.push(c);
        else for (let x = 0; used + x <= n; x++) build([...c, x], used + x);
      };
      build([], 0);
      const id = new Map<number, number>();
      const full = sets[n]!;
      full.forEach((c, i) => id.set(code(c), i));
      const fact = [1];
      for (let i = 1; i <= n; i++) fact.push(fact[i - 1]! * i);
      // For every kept multiset the explicit distribution of the full result (multinomial).
      const keeps = sets.flatMap((list, size) =>
        list.map((keep) => ({
          to: sets[n - size]!.map((roll) => id.get(code(keep.map((x, f) => x + roll[f]!)))!),
          keep,
          size,
        })),
      );
      const chance = sets.map((list, size) => list.map((roll) => roll.reduce((a, x) => a / fact[x]!, fact[size]!) / 6 ** size));
      let value = full.map((c) => c.reduce((a, x, f) => a + x * w[f]!, 0) + b[Math.max(...c) - 1]!);
      const expected = (k: (typeof keeps)[number]) => {
        const p = chance[n - k.size]!;
        let e = 0;
        for (let i = 0; i < p.length; i++) e += p[i]! * value[k.to[i]!]!;
        return e;
      };
      for (let t = 0; t < r; t++) {
        const next = [...value];
        // A kept multiset helps exactly the full multisets that contain it, which are its possible results.
        for (const k of keeps) {
          const e = expected(k);
          for (const i of k.to) if (e > next[i]!) next[i] = e;
        }
        value = next;
      }
      return expected(keeps[0]!).toFixed(9);
    },
    brute: (s) => {
      const [n, r, ...v] = nums(s) as [number, number, ...number[]];
      const [w, b] = [v.slice(0, 6), v.slice(6)];
      const memo = new Map<string, number>();
      const value = (dice: number[], left: number): number => {
        const key = `${dice.join('')}/${left}`;
        const known = memo.get(key);
        if (known !== undefined) return known;
        let best = dice.reduce((a, f) => a + w[f]!, 0) + b[Math.max(...dice.map((f) => dice.filter((g) => g === f).length)) - 1]!;
        if (left) for (let m = 1; m < 1 << n; m++) best = Math.max(best, roll(dice, m, 0, left - 1));
        memo.set(key, best);
        return best;
      };
      const roll = (dice: number[], m: number, i: number, left: number): number => {
        if (i === n) return value(dice, left);
        if (!((m >> i) & 1)) return roll(dice, m, i + 1, left);
        let e = 0;
        for (let f = 0; f < 6; f++) e += roll(dice.with(i, f), m, i + 1, left);
        return e / 6;
      };
      return roll(Array<number>(n).fill(0), (1 << n) - 1, 0, r).toFixed(9);
    },
    samples: [
      ['1 1\n1 2 3 4 5 6\n0\n', 'Throw again after 1, 2 or 3: $\\frac12 \\cdot 5 + \\frac12 \\cdot 3.5 = 4.25$.'],
      ['2 1\n0 0 0 0 0 0\n0 36\n', 'Only a pair counts. If the first throw is not a pair, throw one of the dice again.'],
    ],
    small: (r) => {
      const n = r.int(1, 3);
      return line(n, r.int(0, n === 3 ? 1 : 3)) + row(r.ints(6, 0, r.pick([0, 6, 20]))) + row(r.ints(n, 0, r.pick([10, 60])));
    },
    tests: () => [
      '1 0\n0 0 0 0 0 1000\n10000\n',
      '1 20\n1 2 3 4 5 6\n0\n',
      '5 2\n1 2 3 4 5 6\n0 0 25 40 50\n',
      '6 3\n0 0 0 0 0 0\n10000 0 0 0 0 0\n',
      '10 20\n0 0 0 0 0 0\n0 0 0 0 0 0 0 0 0 10000\n',
      '10 20\n1 20 300 40 5 600\n10 9000 100 1000 200 5000 0 7000 0 10000\n',
      '10 3\n1000 999 0 0 999 1000\n0 0 5000 0 0 5000 0 0 0 10000\n',
      '9 0\n10 20 30 40 50 60\n1 2 3 4 5 6 7 8 9\n',
      '8 7\n0 100 0 100 0 100\n0 800 0 0 1500 0 0 10000\n',
    ],
    ref: String.raw`int n, r;
cin >> n >> r;
vector<double> w(6), b(n + 1);
for (auto &x : w) cin >> x;
for (int i = 1; i <= n; i++) cin >> b[i];
// All multisets with at most n dice, ordered by size.
vector<array<int, 6>> all;
vector<int> size;
map<array<int, 6>, int> id;
all.push_back({}), size.push_back(0), id[all[0]] = 0;
for (size_t i = 0; i < all.size(); i++) {
    if (size[i] == n) continue;
    for (int f = 0; f < 6; f++) {
        auto c = all[i];
        c[f]++;
        if (id.emplace(c, all.size()).second) all.push_back(c), size.push_back(size[i] + 1);
    }
}
int m = all.size();
vector<array<int, 6>> up(m), down(m);
for (int i = 0; i < m; i++)
    for (int f = 0; f < 6; f++) {
        auto c = all[i];
        up[i][f] = down[i][f] = -1;
        if (size[i] < n) c[f]++, up[i][f] = id[c], c[f]--;
        if (c[f]) c[f]--, down[i][f] = id[c];
    }
vector<double> E(m, 0), B(m, 0);
for (int i = 0; i < m; i++)
    if (size[i] == n) {
        for (int f = 0; f < 6; f++) E[i] += w[f] * all[i][f];
        E[i] += b[*max_element(all[i].begin(), all[i].end())];
    }
for (int t = 0;; t++) {
    for (int i = m - 1; i >= 0; i--)
        if (size[i] < n) {
            E[i] = 0;
            for (int f = 0; f < 6; f++) E[i] += E[up[i][f]] / 6;
        }
    if (t == r) break;
    for (int i = 0; i < m; i++) {
        B[i] = E[i];
        for (int f = 0; f < 6; f++) if (down[i][f] >= 0) B[i] = max(B[i], B[down[i][f]]);
    }
    for (int i = 0; i < m; i++) if (size[i] == n) E[i] = B[i];
}
printf("%.9f\n", E[0]);`,
  },
];
