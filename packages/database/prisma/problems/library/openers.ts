import { join, nums } from '../kit';
import { line, type LibraryProblem } from './define';

/** A first mixed round: each problem has one idea to find. */
export const openers: LibraryProblem[] = [
  {
    slug: 'the-honest-thermometer',
    title: 'The honest thermometer',
    level: 'easy',
    tags: ['arrays', 'greedy'],
    text: String.raw`A thermometer logs one reading per hour. Exactly one of the readings may have been mistyped; all the others are right. On that day the temperature never went down.

Decide whether the log is possible: can you replace **at most one** reading by any integer so that the sequence never decreases?`,
    input: String.raw`The first line contains $n$. The second line contains the readings $a_1, \dots, a_n$.`,
    output: 'Print `YES` or `NO`.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $-10^9 \le a_i \le 10^9$`,
    editorial: String.raw`Look at the drops, positions with $a_i > a_{i+1}$. With no drop the answer is \`YES\`, and with two or more one change is not enough unless the drops touch the same reading, which the check below covers.

For a single drop at $i$ the culprit is $a_i$ or $a_{i+1}$. Changing $a_i$ works when $a_{i-1} \le a_{i+1}$, and changing $a_{i+1}$ works when $a_i \le a_{i+2}$ (a missing neighbour never objects). Two drops at $i$ and $i+1$ mean $a_i > a_{i+1} > a_{i+2}$: changing the middle one cannot help because $a_i > a_{i+2}$, and changing an end leaves the other drop. So two drops always mean \`NO\`. Counting drops alone is the classic mistake: \`3 4 2 3\` has one drop and still cannot be repaired.`.replaceAll('\\`', '`'),
    solve: (s) => {
      const [n, ...a] = nums(s) as [number, ...number[]];
      // Longest prefix and suffix that never decrease; the changed reading sits between them.
      const good = Array<boolean>(n + 1).fill(true);
      for (let i = n - 2; i >= 0; i--) good[i] = good[i + 1]! && a[i]! <= a[i + 1]!;
      let prefix = true;
      for (let i = 0; i < n; i++) {
        if (i >= 2) prefix &&= a[i - 2]! <= a[i - 1]!;
        if (prefix && good[i + 1] && (i === 0 || i === n - 1 || a[i - 1]! <= a[i + 1]!)) return 'YES';
      }
      return 'NO';
    },
    samples: [
      ['4\n12 15 9 16\n', 'Replace the 9 by 15 or 16.'],
      ['4\n3 4 2 3\n', 'There is a single drop, but no single change repairs it.'],
    ],
    small: (r) => {
      const n = r.int(1, 7);
      return line(n) + line(...r.ints(n, 1, 5));
    },
    tests: (r) => {
      const n = 30_000;
      const up = r.ints(n, -1e9, 1e9).sort((a, b) => a - b);
      const spoiled = [...up];
      spoiled[20_000] = -1e9;
      const twice = [...spoiled];
      twice[10] = 1e9;
      const last = [...up];
      last[n - 1] = -1e9;
      return ['1\n5\n', '2\n5 -5\n', '3\n3 2 1\n', '5\n1 2 9 3 4\n', '5\n5 6 1 7 8\n', '6\n1 5 3 4 2 6\n', line(n) + line(...spoiled), line(n) + line(...twice), line(n) + line(...last)];
    },
    ref: String.raw`int n;
cin >> n;
vector<int> a(n);
for (auto &x : a) cin >> x;
int drops = 0, at = -1;
for (int i = 0; i + 1 < n; i++) if (a[i] > a[i + 1]) drops++, at = i;
bool ok = drops == 0;
if (drops == 1) ok = at == 0 || a[at - 1] <= a[at + 1] || at + 2 >= n || a[at] <= a[at + 2];
cout << (ok ? "YES" : "NO") << '\n';`,
  },
  {
    slug: 'last-lantern-standing',
    title: 'Last lantern standing',
    level: 'easy',
    tags: ['bit manipulation', 'hash table'],
    text: String.raw`Lanterns are released in pairs of the same colour, and a colour can have many pairs. After the festival the river guards fished them out and found that exactly **two** colours have one lantern missing.

Print those two colours in increasing order. Memory on the guards' old computer is short, so try to do it without storing all the colours.`,
    input: String.raw`The first line contains $n$. The second line contains $n$ integers, the colours of the lanterns found. Exactly two values appear an odd number of times.`,
    output: 'Two integers in increasing order.',
    limits: String.raw`- $2 \le n \le 5 \cdot 10^4$, $n$ is even
- $0 \le c_i \le 2^{30}$`,
    editorial: String.raw`The XOR of everything is $x \oplus y$, where $x$ and $y$ are the two odd colours; every other colour cancels itself. Since $x \ne y$, that value has a bit set, and $x$ and $y$ differ in this bit. Take the lowest one, $b = v \mathbin{\&} (-v)$, and XOR only the colours that contain it. The pairs still cancel, since equal colours land in the same half, so what is left is one of the two answers. XOR it with the total to get the other. This needs $O(1)$ memory; a hash map also passes.`,
    solve: (s) => {
      const [, ...c] = nums(s);
      const odd = new Set<number>();
      for (const x of c) if (!odd.delete(x)) odd.add(x);
      return join([...odd].sort((a, b) => a - b));
    },
    samples: [['6\n4 7 4 9 9 1\n', 'The 4s and 9s are complete. 7 and 1 have lost their partner.'], ['4\n5 5 5 0\n', 'Colour 5 appears three times.']],
    small: (r) => {
      const [x, y] = [r.int(0, 4), r.int(5, 9)];
      const c = [x, y, ...r.ints(r.int(0, 4), 0, 9).flatMap((v) => [v, v])].sort(() => r.next() - 0.5);
      return line(c.length) + line(...c);
    },
    tests: (r) => {
      const make = (pairs: number, x: number, y: number, hi: number) => {
        const c = [x, y, ...r.ints(pairs, 0, hi).flatMap((v) => [v, v])];
        for (let i = c.length - 1; i > 0; i--) {
          const j = r.int(0, i);
          [c[i], c[j]] = [c[j]!, c[i]!];
        }
        return line(c.length) + line(...c);
      };
      return ['2\n1 0\n', '2\n1073741824 0\n', make(5, 6, 7, 10), make(500, 0, 1024, 50), make(24_999, 123_456, 654_321, 2 ** 30), make(24_999, 2 ** 30, 2 ** 30 - 1, 1000)];
    },
    ref: String.raw`int n;
cin >> n;
vector<unsigned> c(n);
unsigned all = 0;
for (auto &x : c) cin >> x, all ^= x;
unsigned bit = all & -all, x = 0;
for (unsigned v : c) if (v & bit) x ^= v;
unsigned y = all ^ x;
cout << min(x, y) << ' ' << max(x, y) << '\n';`,
  },
  {
    slug: 'the-toll-collectors-shortcut',
    title: "The toll collector's shortcut",
    level: 'medium',
    tags: ['number theory', 'math'],
    text: String.raw`Milestones along a road are numbered from 1. A toll is collected at milestone $m$ when $m$ is divisible by $a$ or by $b$, but **not** when it is divisible by both: the two collectors argue and wave everyone through.

At which milestone is the $k$-th toll collected?`,
    input: String.raw`One line with three integers $a$, $b$ and $k$.`,
    output: 'The number of the milestone.',
    limits: String.raw`- $1 \le a, b \le 10^6$, $a \ne b$
- $1 \le k \le 10^9$
- Neither number divides the other`,
    editorial: String.raw`Up to milestone $m$ there are $f(m) = \lfloor m/a \rfloor + \lfloor m/b \rfloor - 2 \lfloor m/L \rfloor$ tolls, where $L = \operatorname{lcm}(a, b)$. The multiples of $L$ are counted once in each of the first two terms and have to go from both, hence the factor 2.

$f$ never decreases, so binary search the smallest $m$ with $f(m) \ge k$. The answer is at most $2k \cdot \min(a, b)$: among the multiples of the smaller number, at most every second one is a multiple of $L$. That is $2 \cdot 10^{15}$, so use 64-bit integers.`,
    solve: (s) => {
      const [a, b, k] = s.trim().split(' ').map(BigInt) as [bigint, bigint, bigint];
      let [x, y] = [a, b];
      while (y) [x, y] = [y, x % y];
      const L = (a / x) * b;
      // The pattern repeats every L milestones, with this many tolls in each round.
      const per = L / a + L / b - 2n;
      const full = (k - 1n) / per;
      let rest = k - full * per;
      let [i, j] = [a, b];
      // Walking one period can be long, so jump close first.
      const guess = (rest * L) / (per + 2n) - a - b;
      if (guess > 0n) {
        rest -= guess / a + guess / b;
        i = (guess / a + 1n) * a;
        j = (guess / b + 1n) * b;
      }
      for (;;) {
        const m = i < j ? i : j;
        if (--rest === 0n) return String(full * L + m);
        if (m === i) i += a;
        else j += b;
      }
    },
    brute: (s) => {
      const [a, b, k] = nums(s) as [number, number, number];
      for (let m = 1, c = 0; ; m++) if ((m % a === 0) !== (m % b === 0) && ++c === k) return String(m);
    },
    samples: [['2 3 4\n', 'Tolls are collected at 2, 3, 4, 8, 9, 10 and so on. Milestone 6 is free.'], ['4 6 5\n']],
    small: (r) => {
      for (;;) {
        const [a, b] = [r.int(2, 12), r.int(2, 12)];
        if (a % b && b % a) return line(a, b, r.int(1, 60));
      }
    },
    tests: () => ['2 3 1\n', '999983 1000000 1000000000\n', '1000000 999999 1000000000\n', '2 999999 1000000000\n', '6 4 1000000000\n', '500000 750000 999999999\n', '720720 831600 123456789\n'],
    ref: String.raw`ll a, b, k;
cin >> a >> b >> k;
ll l = a / __gcd(a, b) * b;
ll lo = 1, hi = 2 * k * min(a, b);
while (lo < hi) {
    ll m = (lo + hi) / 2;
    if (m / a + m / b - 2 * (m / l) >= k) hi = m;
    else lo = m + 1;
}
cout << lo << '\n';`,
  },
  {
    slug: 'whispering-gallery',
    title: 'Whispering gallery',
    level: 'medium',
    tags: ['two pointers', 'greedy', 'arrays'],
    text: String.raw`Statues stand in a row at positions $1, \dots, n$; statue $i$ has loudness $a_i$. If you put one ear to statue $i$ and a friend stands at statue $j$ with $i < j$, the echo between you has strength $a_i + a_j - (j - i)$: the statues help, the distance hurts.

What is the strongest echo two people can hear?`,
    input: String.raw`The first line contains $n$. The second line contains $a_1, \dots, a_n$.`,
    output: 'The strength of the strongest echo.',
    limits: String.raw`- $2 \le n \le 3 \cdot 10^4$
- $1 \le a_i \le 10^9$`,
    editorial: String.raw`Split the formula: $a_i + a_j - (j - i) = (a_i + i) + (a_j - j)$. For a fixed $j$ the second bracket is fixed, so the best partner is the $i < j$ with the largest $a_i + i$. Sweep $j$ from left to right and keep that maximum: $O(n)$. The sum can exceed 32 bits. Two neighbours always hear at least $1 + 1 - 1 = 1$, but starting the answer at 0 is a habit worth dropping anyway.`,
    solve: (s) => {
      const [n, ...a] = nums(s) as [number, ...number[]];
      // Divide and conquer: the best pair is on the left, on the right, or crosses the middle.
      const go = (l: number, r: number): number => {
        if (r - l < 2) return -Infinity;
        const m = (l + r) >> 1;
        let [x, y] = [-Infinity, -Infinity];
        for (let i = l; i < m; i++) x = Math.max(x, a[i]! + i);
        for (let j = m; j < r; j++) y = Math.max(y, a[j]! - j);
        return Math.max(go(l, m), go(m, r), x + y);
      };
      return String(go(0, n));
    },
    samples: [['5\n8 1 5 2 6\n', 'Statues 1 and 3: $8 + 5 - 2 = 11$. Statues 1 and 5 give only 10.'], ['2\n1 1\n']],
    small: (r) => {
      const n = r.int(2, 8);
      return line(n) + line(...r.ints(n, 1, 10));
    },
    tests: (r) => {
      const n = 30_000;
      const ends = r.ints(n, 1, 50_000);
      ends[0] = ends[n - 1] = 200_000;
      return ['3\n1 1 1\n', '4\n10 1 1 10\n', '4\n9 9 1 10\n', line(n) + line(...ends), line(n) + line(...r.ints(n, 1, 1e9)), line(n) + line(...Array.from({ length: n }, (_, i) => n - i)), line(n) + line(...Array.from({ length: n }, () => 1e9))];
    },
    ref: String.raw`int n;
cin >> n;
ll best = LLONG_MIN, left = LLONG_MIN / 2;
for (int i = 0; i < n; i++) {
    ll a;
    cin >> a;
    best = max(best, left + a - i);
    left = max(left, a + i);
}
cout << best << '\n';`,
  },
  {
    slug: 'the-patient-gardener',
    title: 'The patient gardener',
    level: 'hard',
    tags: ['greedy', 'heap', 'sorting'],
    text: String.raw`A gardener has $n$ seedlings. Seedling $i$ needs $t_i$ days of undisturbed work to be planted and must be in the ground by the end of day $d_i$. The gardener works on one seedling at a time, starting on day 1, and never leaves one half planted.

How many seedlings can be saved at most?`,
    input: String.raw`The first line contains $n$. Each of the next $n$ lines contains $t_i$ and $d_i$.`,
    output: 'The largest number of seedlings that can be planted in time.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$
- $1 \le t_i \le 10^4$
- $1 \le d_i \le 10^9$`,
    editorial: String.raw`If a set of seedlings can be saved at all, it can be saved in order of deadline: swapping two neighbours that are out of order never makes anything late. So go through the seedlings by deadline and keep the set chosen so far with its total time $T$.

Add the next seedling. If now $T > d_i$, one of the chosen ones has to go, and the best to drop is the one with the largest $t$: every option leaves the same number of seedlings, and this one leaves the smallest $T$ for the future. The set without it is on time, because removing the longest job shifts everything after it earlier by at least $t_i$. A max-heap makes this $O(n \log n)$.

Taking the shortest jobs first fails, because short jobs with late deadlines can push out urgent ones.`,
    solve: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const jobs = Array.from({ length: n }, (_, i) => [v[2 * i]!, v[2 * i + 1]!] as const).sort((a, b) => a[1] - b[1]);
      // Counting sort by duration replaces the heap: at most 10^4 different values.
      const count = new Int32Array(10_001);
      let [total, kept, top] = [0, 0, 0];
      for (const [t, d] of jobs) {
        count[t]!++;
        kept++;
        total += t;
        top = Math.max(top, t);
        if (total > d) {
          while (count[top] === 0) top--;
          count[top]!--;
          kept--;
          total -= top;
        }
      }
      return String(kept);
    },
    brute: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const jobs = Array.from({ length: n }, (_, i) => [v[2 * i]!, v[2 * i + 1]!] as const).sort((a, b) => a[1] - b[1]);
      let best = 0;
      for (let m = 0; m < 1 << n; m++) {
        let [day, k] = [0, 0];
        const ok = jobs.every(([t, d], i) => !((m >> i) & 1) || (k++, (day += t) <= d));
        if (ok) best = Math.max(best, k);
      }
      return String(best);
    },
    samples: [['4\n3 3\n2 4\n2 5\n4 20\n', 'Skip the first seedling and plant the other three.'], ['2\n5 4\n1 1\n']],
    small: (r) => {
      const n = r.int(1, 7);
      return line(n) + Array.from({ length: n }, () => line(r.int(1, 6), r.int(1, 18))).join('');
    },
    tests: (r) => {
      const make = (n: number, t: number, d: number) => line(n) + Array.from({ length: n }, () => line(r.int(1, t), r.int(1, d))).join('');
      const n = 20_000;
      return [
        '1\n1 1\n', '1\n2 1\n', '3\n10 10\n1 11\n1 12\n', make(10, 10, 40), make(n, 10_000, 1e8), make(n, 10_000, 1e9), make(n, 1, 15_000),
        line(n) + Array.from({ length: n }, (_, i) => line(10_000 - Math.floor(i / 2), 10_000 + i * 900)).join(''),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<pair<int, int>> a(n);
for (auto &[d, t] : a) cin >> t >> d;
sort(a.begin(), a.end());
priority_queue<int> chosen;
ll total = 0;
for (auto [d, t] : a) {
    chosen.push(t);
    total += t;
    if (total > d) total -= chosen.top(), chosen.pop();
}
cout << chosen.size() << '\n';`,
  },
];
