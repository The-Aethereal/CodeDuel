import { nums } from '../kit';
import { line, type LibraryProblem } from './define';

const bigs = (s: string) => s.trim().split(/\s+/).map(BigInt);
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

export const math1: LibraryProblem[] = [
  {
    slug: 'two-stubborn-clocks',
    title: 'Two stubborn clocks',
    level: 'easy',
    tags: ['math', 'number theory', 'simulation'],
    text: String.raw`Two old clocks with ordinary 12-hour dials hang in a station hall. At noon on day 0 both are set to 12 o'clock sharp. From then on the left clock gains exactly $a$ seconds per day and the right clock loses exactly $b$ seconds per day.

The station master looks at them once a day, exactly at noon. A dial shows the same picture again after 12 hours, that is 43200 seconds, and he cannot tell the difference.

On which day will the two clocks first show the same time as each other? And on which day will both first show 12 o'clock again?`,
    input: 'One line with two integers $a$ and $b$.',
    output: String.raw`Print two integers separated by a space: the first day $d \ge 1$ on which the clocks agree at noon, and the first day $d \ge 1$ on which both are right at noon.`,
    limits: String.raw`- $1 \le a, b \le 3600$`,
    editorial: String.raw`At noon on day $d$ the left clock is $a \cdot d$ seconds ahead and the right one $b \cdot d$ seconds behind. Dials only matter modulo $43200$, so the left clock is right when $43200$ divides $ad$, and the right clock when it divides $bd$. They agree with each other when their distance $(a+b)d$ is divisible by $43200$.

Day $43200$ satisfies all of these conditions whatever $a$ and $b$ are, so a loop over $d = 1, \dots, 43200$ always finds both answers. No formula is needed, but there is one: $43200 / \gcd(43200, x)$ is the first $d$ for a daily drift of $x$, and the second answer is the least common multiple of the values for $a$ and $b$.

A common slip is to use the difference $a - b$: the clocks drift in opposite directions, so the gap between them grows by the sum. Another is to think that clocks which agree must also be right.`,
    solve: (s) => {
      const [a, b] = nums(s) as [number, number];
      let [agree, right] = [0, 0];
      for (let d = 43_200; d >= 1; d--) {
        if (((a + b) * d) % 43_200 === 0) agree = d;
        if ((a * d) % 43_200 === 0 && (b * d) % 43_200 === 0) right = d;
      }
      return `${agree} ${right}`;
    },
    samples: [
      ['900 1500\n', 'The gap grows by 2400 seconds a day, which makes 43200 after 18 days. The left clock is right every 48 days and the right one every 144 days.'],
      ['3600 3600\n', 'After 6 days one clock is 6 hours ahead and the other 6 hours behind: both show 6 o\'clock. After 12 days both are right.'],
    ],
    small: (r) => (r.int(0, 1) ? line(r.int(1, 3600), r.int(1, 3600)) : line(60 * r.int(1, 60), 60 * r.int(1, 60))),
    tests: () => ['1 1\n', '1 3599\n', '3599 3593\n', '2700 1350\n', '1728 3200\n', '675 128\n', '7 5\n', '2160 2160\n', '3600 1\n'],
    ref: String.raw`ll a, b, m = 43200;
cin >> a >> b;
ll x = m / __gcd(m, a), y = m / __gcd(m, b);
cout << m / __gcd(m, a + b) << ' ' << x / __gcd(x, y) * y << '\n';`,
  },
  {
    slug: 'the-forgotten-group-size',
    title: 'The forgotten group size',
    level: 'easy',
    tags: ['number theory', 'math'],
    text: String.raw`After a youth camp only two numbers are left in the notes: $n$ children took part, and when they were split into groups of equal size, as many full groups as possible were formed and $r$ children were left over. They helped in the kitchen.

Nobody remembers the size $g$ of the groups. How many values of $g$ fit the notes?`,
    input: 'One line with two integers $n$ and $r$.',
    output: 'Print the number of possible group sizes. It can be 0.',
    limits: String.raw`- $1 \le n \le 10^{12}$
- $0 \le r < n$`,
    editorial: String.raw`Splitting $n$ children into groups of $g$ leaves the remainder of $n$ divided by $g$. So we count the $g$ with $n \bmod g = r$, which means two things at once: $g$ divides $n - r$, and $g > r$, because a remainder is always smaller than the divisor. If $r$ or more were left with $g \le r$, another full group could have been formed.

Now it is enough to list the divisors of $m = n - r \ge 1$. They come in pairs $x \cdot y = m$ with $x \le \sqrt m$, so a loop up to $10^6$ finds all of them. Count $x$ if it exceeds $r$, and $y$ if it exceeds $r$ and differs from $x$.

Typical mistakes are to forget the condition $g > r$, to count the root of a perfect square twice, and to test all $g$ up to $n$, which is far too slow for $10^{12}$. The running time is $O(\sqrt n)$.`,
    solve: (s) => {
      const [n, r] = nums(s) as [number, number];
      let m = n - r;
      let divisors = [1];
      for (let p = 2; m > 1; p++) {
        if (p * p > m) p = m;
        const old = divisors;
        for (let q = p; m % p === 0; q *= p) {
          m /= p;
          divisors = divisors.concat(old.map((d) => d * q));
        }
      }
      return String(divisors.filter((d) => d > r).length);
    },
    brute: (s) => {
      const [n, r] = nums(s) as [number, number];
      let c = 0;
      for (let g = 1; g <= n; g++) if (n % g === r) c++;
      return String(c);
    },
    samples: [
      ['23 3\n', 'The divisors of 20 are 1, 2, 4, 5, 10 and 20. Groups of 1 or 2 cannot leave 3 children over.'],
      ['10 7\n', 'Groups of 8 would leave 2 children over, groups of 9 one child. Nothing leaves 7.'],
    ],
    small: (r) => {
      const n = r.int(1, 150);
      return line(n, r.int(0, 2) ? r.int(0, Math.min(n - 1, 12)) : r.int(0, n - 1));
    },
    tests: () => ['1 0\n', '2 1\n', '1000000000000 0\n', '999999999989 0\n', '963761198400 0\n', '963761198437 37\n', '999998000001 0\n', '999998000500 499\n', '1000000000000 999999999999\n', '963762180160 981760\n', '1000000000000 499999999999\n'],
    ref: String.raw`ll n, r, c = 0;
cin >> n >> r;
ll m = n - r;
for (ll x = 1; x * x <= m; x++) {
    if (m % x) continue;
    if (x > r) c++;
    if (m / x != x && m / x > r) c++;
}
cout << c << '\n';`,
  },
  {
    slug: 'the-torn-leaf',
    title: 'The torn leaf',
    level: 'easy',
    tags: ['math', 'binary search'],
    text: String.raw`The pages of an exercise book are numbered $1, 2, \dots, n$, where $n$ is even. Every leaf carries two pages: the first leaf has pages 1 and 2, the second one pages 3 and 4, and so on.

Exactly one leaf has been torn out. A bored pupil added up the numbers of all remaining pages and got $s$. How many pages did the book have, and which leaf is missing?`,
    input: 'One line with the integer $s$.',
    output: 'Print two integers separated by a space: the original number of pages $n$ and the smaller page number on the torn leaf. If the pupil must have made a mistake because no book fits, print `-1`. It can be proved that at most one book and leaf fit.',
    limits: String.raw`- $0 \le s \le 10^{15}$`,
    editorial: String.raw`A complete book has the sum $T(n) = n(n+1)/2$. The missing leaf carries $p$ and $p+1$ with $p$ odd, so $T(n) - s = 2p + 1$, a number between $3$ and $2n - 1$.

Take the smallest even $n$ with $T(n) \ge s + 3$. A larger one cannot work: going from $n$ to $n + 2$ adds $2n + 3$ to the difference, which then is at least $2n + 6$, more than the largest possible leaf $2(n+2) - 1 = 2n + 3$. So there is a single candidate, found with a square root, a binary search, or a loop of about $\sqrt{2s}/2 \approx 2.2 \cdot 10^7$ steps in a fast language.

For this candidate let $x = T(n) - s$. The book fits exactly when $p = (x-1)/2$ is an odd integer with $p + 1 \le n$. Forgetting that $p$ must be odd is the usual mistake: pages 2 and 3 are neighbours, but they are on different leaves.`,
    solve: (s) => {
      const S = Number(s);
      let n = 2 * Math.max(1, Math.floor(Math.sqrt(2 * S) / 2) - 2);
      while ((n / 2) * (n + 1) < S + 3) n += 2;
      const x = (n / 2) * (n + 1) - S;
      return x % 4 === 3 && x <= 2 * n - 1 ? `${n} ${(x - 1) / 2}` : '-1';
    },
    brute: (s) => {
      const S = Number(s);
      for (let n = 2; n <= S + 4; n += 2) for (let p = 1; p < n; p += 2) if ((n * (n + 1)) / 2 - 2 * p - 1 === S) return `${n} ${p}`;
      return '-1';
    },
    samples: [
      ['14\n', 'Pages 1 to 6 add up to 21. Without 3 and 4 the sum is 14.'],
      ['16\n', 'With 6 pages the missing leaf would have the sum 5, that is pages 2 and 3, but they are not on the same leaf.'],
    ],
    small: (r) => line(r.int(0, 400)),
    tests: () => {
      const make = (n: number, p: number) => line((n / 2) * (n + 1) - 2 * p - 1);
      return ['0\n', '1\n', '3\n', make(44_720_000, 1), make(44_720_000, 44_719_999), make(44_720_000, 23_456_789), make(31_622_776, 31_622_775), '1000000000000000\n', '999999999999999\n', line(22_360_000 * 44_720_001 - 5), make(1000, 501)];
    },
    ref: String.raw`ll s;
cin >> s;
ll lo = 1, hi = 50000000;
while (lo < hi) {
    ll m = (lo + hi) / 2;
    if (m * (2 * m + 1) >= s + 3) hi = m;
    else lo = m + 1;
}
ll n = 2 * lo, x = lo * (n + 1) - s, p = (x - 1) / 2;
if (x % 2 == 1 && p % 2 == 1 && p + 1 <= n) cout << n << ' ' << p << '\n';
else cout << -1 << '\n';`,
  },
  {
    slug: 'two-gloves-in-the-dark',
    title: 'Two gloves in the dark',
    level: 'easy',
    tags: ['probability', 'combinatorics', 'math'],
    text: String.raw`The power is out, and you have to leave. In the drawer are loose gloves of $n$ colours: of colour $i$ there are $l_i$ left gloves and $r_i$ right gloves. You pull out two gloves at random; every two gloves are equally likely.

What is the probability that you can wear them as a proper pair, that is, one left and one right glove of the same colour?`,
    input: String.raw`The first line contains $n$. Each of the next $n$ lines contains $l_i$ and $r_i$.`,
    output: String.raw`Print the probability. An absolute error of at most $10^{-6}$ is accepted.`,
    limits: String.raw`- $1 \le n \le 10^4$
- $0 \le l_i, r_i \le 10^4$
- There are at least two gloves in total`,
    checker: { type: 'float', tolerance: 1e-6 },
    editorial: String.raw`Count pairs of gloves instead of thinking about first and second. With $S$ gloves in total there are $S(S-1)/2$ equally likely pairs. A proper pair of colour $i$ consists of one of the $l_i$ left gloves and one of the $r_i$ right ones, so there are $l_i \cdot r_i$ of them. The answer is

$$\frac{2 \sum l_i r_i}{S (S - 1)}.$$

The usual mistakes come from ordering. If you say "the first is a left glove, the second its partner", you get only half of the cases, because the right glove may come first. And the second glove is drawn from $S - 1$ gloves, not from $S$.

$S$ can reach $2 \cdot 10^8$ and $S^2$ about $4 \cdot 10^{16}$, so 32-bit integers overflow; use 64-bit integers or floating point numbers. The time is $O(n)$, while listing all pairs of gloves is hopeless.`,
    solve: (s) => {
      const [, ...v] = nums(s);
      const S = v.reduce((a, b) => a + b, 0);
      let p = 0;
      for (let i = 0; i < v.length; i += 2) p += (v[i]! / S) * (v[i + 1]! / (S - 1));
      return (2 * p).toFixed(9);
    },
    brute: (s) => {
      const [, ...v] = nums(s);
      const g = v.flatMap((c, i) => Array.from({ length: c }, () => i));
      let [good, all] = [0, 0];
      for (let i = 0; i < g.length; i++)
        for (let j = 0; j < i; j++) {
          all++;
          if (g[i] !== g[j] && g[i]! >> 1 === g[j]! >> 1) good++;
        }
      return (good / all).toFixed(9);
    },
    samples: [
      ['2\n2 1\n1 1\n', 'There are 5 gloves and 10 ways to choose two. Two choices give a pair of the first colour and one a pair of the second.'],
      ['1\n3 0\n', 'Only left gloves.'],
    ],
    small: (r) => {
      const n = r.int(1, 4);
      const v = r.ints(2 * n, 0, 4);
      if (v.reduce((a, b) => a + b, 0) < 2) v[0] = 2;
      return line(n) + Array.from({ length: n }, (_, i) => line(v[2 * i]!, v[2 * i + 1]!)).join('');
    },
    tests: (r) => {
      const make = (n: number, f: (i: number) => [number, number]) => line(n) + Array.from({ length: n }, (_, i) => line(...f(i))).join('');
      return ['1\n1 1\n', '2\n1 0\n0 1\n', '1\n10000 10000\n', '3\n10000 1\n1 10000\n5000 5000\n', make(20, () => [r.int(0, 10_000), r.int(0, 10_000)]), make(10_000, (i) => (i ? [r.int(0, 1), r.int(0, 1)] : [9000, 8000])), make(10_000, (i) => (i < 5 ? [10_000, 10_000] : [0, 2])), make(10_000, () => [10_000, 10_000])];
    },
    ref: String.raw`int n;
cin >> n;
ll good = 0, s = 0;
while (n--) {
    ll l, r;
    cin >> l >> r;
    good += l * r;
    s += l + r;
}
cout << fixed << setprecision(10) << (long double)(2 * good) / ((long double)s * (s - 1)) << '\n';`,
  },
  {
    slug: 'laser-in-a-mirror-box',
    title: 'Laser in a mirror box',
    level: 'medium',
    tags: ['geometry', 'number theory', 'math'],
    text: String.raw`A flat box, $w$ centimetres wide and $h$ centimetres high, has mirrors on all four inner sides. A laser beam enters exactly at the lower left corner at an angle of 45 degrees and is reflected at the sides in the usual way. As soon as it hits any corner of the box, it leaves.

In thin smoke the whole path of the beam becomes visible. How many times is the beam reflected at a side, and at how many points inside the box does the path cross itself?`,
    input: 'One line with two integers $w$ and $h$.',
    output: 'Print two integers separated by a space: the number of reflections and the number of crossing points. Leaving at a corner is not a reflection.',
    limits: String.raw`- $1 \le w, h \le 10^9$`,
    editorial: String.raw`Instead of reflecting the beam, reflect the box: in a plane tiled with copies of it the beam is a straight diagonal. It reaches a corner after $\operatorname{lcm}(w, h)$ centimetres in each direction. With $g = \gcd(w,h)$, $p = w/g$ and $q = h/g$ it has then crossed $q$ boxes horizontally and $p$ vertically, so it met $q - 1$ vertical and $p - 1$ horizontal sides: $p + q - 2$ reflections.

For the crossings, scale the box to $p \times q$. The path passes through every inner lattice point whose coordinates have an even sum either once or twice. Look along the horizontal lines instead: the pieces of the path run in two directions, and unfolding shows that every inner point with even sum is hit in both directions, since the beam uses all diagonals open to it. Since $p$ and $q$ are coprime, they are not both even, so one side of the inner grid of $(p-1)(q-1)$ points is even and exactly half of the points have an even sum. The answer is $(p-1)(q-1)/2$, up to $5 \cdot 10^{17}$: use 64 bits. Drawing two or three small boxes suggests the formula; simulation is too slow.`,
    solve: (s) => {
      const [w, h] = nums(s) as [number, number];
      const g = gcd(w, h);
      const [p, q] = [BigInt(w / g), BigInt(h / g)];
      return `${p + q - 2n} ${((p - 1n) * (q - 1n)) / 2n}`;
    },
    brute: (s) => {
      const [w, h] = nums(s) as [number, number];
      const seen = new Map<number, number>();
      let [x, y, dx, dy, bounces] = [1, 1, 1, 1, 0];
      for (;;) {
        const [side, cap] = [x === 0 || x === w, y === 0 || y === h];
        if (side && cap) break;
        if (side) dx = -dx;
        if (cap) dy = -dy;
        if (side || cap) bounces++;
        else seen.set(x * 1000 + y, (seen.get(x * 1000 + y) ?? 0) + 1);
        x += dx;
        y += dy;
      }
      return `${bounces} ${[...seen.values()].filter((c) => c > 1).length}`;
    },
    samples: [
      ['3 2\n', 'The beam touches the top at (2, 2), the right side at (3, 1) and the bottom at (2, 0), and leaves at (0, 2). On its last stretch it crosses its first one at (1, 1).'],
      ['6 6\n', 'It goes straight to the opposite corner.'],
    ],
    small: (r) => line(r.int(1, 24), r.int(1, 24)),
    tests: () => ['1 1\n', '1 1000000000\n', '1000000000 999999999\n', '1000000000 1000000000\n', '600000000 800000000\n', '999999937 999999929\n', '735134400 698377680\n', '1000000000 2\n', '5 7\n'],
    ref: String.raw`ll w, h;
cin >> w >> h;
ll l = w / __gcd(w, h) * h;
ll up = l / h - 1, side = l / w - 1;
cout << up + side << ' ' << (up % 2 == 0 ? up / 2 * side : side / 2 * up) << '\n';`,
  },
  {
    slug: 'weights-on-both-pans',
    title: 'Weights on both pans',
    level: 'medium',
    tags: ['bit manipulation', 'greedy', 'math'],
    text: String.raw`A post office still uses a balance with two pans. Its set of weights is unusual: exactly one weight of each of 1, 2, 4, 8, 16, ... grams, as far as you like.

A parcel of $n$ grams lies on the left pan. The clerk may put weights on **either pan**, also next to the parcel, until the balance is level. She hates carrying weights. What is the smallest number of weights she needs?`,
    input: 'One line with the integer $n$.',
    output: 'Print the smallest number of weights.',
    limits: String.raw`- $1 \le n \le 10^{18}$`,
    editorial: String.raw`We write $n$ as a sum of powers of two with signs: plus for the right pan, minus for the left one. Without the left pan the answer is the number of ones in binary, but a run of ones is cheaper with a subtraction: $15 = 16 - 1$.

Decide from the lowest bit. If $n$ is even, the 1-gram weight is useless, because every other weight is even, and the answer is the one for $n/2$. If $n$ is odd, the 1-gram weight must be used, on one of the pans, which leaves $(n-1)/2$ or $(n+1)/2$. So $f(n) = 1 + \min(f(\frac{n-1}{2}), f(\frac{n+1}{2}))$, and on each level only two different numbers occur, which makes about 120 states with memoisation.

Greedy is enough, too: for odd $n$ choose the sign that makes the rest divisible by 4, so that the next weight is not needed. This gives the form without neighbouring non-zero digits, whose size is the number of ones in $n \oplus 3n$. Going to the nearest power of two repeatedly also works, but rounding in floating point breaks it for large $n$.`,
    solve: (s) => {
      const memo = new Map<bigint, number>([[0n, 0], [1n, 1]]);
      const f = (n: bigint): number => {
        const known = memo.get(n);
        if (known !== undefined) return known;
        const v = n % 2n === 0n ? f(n / 2n) : 1 + Math.min(f((n - 1n) / 2n), f((n + 1n) / 2n));
        memo.set(n, v);
        return v;
      };
      return String(f(BigInt(s.trim())));
    },
    brute: (s) => {
      const n = Number(s);
      const go = (i: number, rest: number, used: number): number => (i < 0 ? (rest ? 99 : used) : Math.min(go(i - 1, rest, used), go(i - 1, rest - 2 ** i, used + 1), go(i - 1, rest + 2 ** i, used + 1)));
      return String(go(8, n, 0));
    },
    samples: [
      ['15\n', 'Put 16 grams on the right and 1 gram next to the parcel.'],
      ['11\n', 'For example 8 + 2 + 1 on the right, or 16 on the right and 4 + 1 on the left. Two weights are not enough.'],
    ],
    small: (r) => line(r.int(1, 200)),
    tests: () => ['1\n', '3\n', '1000000000000000000\n', '576460752303423487\n', '576460752303423489\n', '768614336404564650\n', '999999999999999999\n', '864691128455135231\n', '983054863412847581\n', '123456789123456789\n'],
    ref: String.raw`unsigned long long n;
cin >> n;
cout << __builtin_popcountll(n ^ (3 * n)) << '\n';`,
  },
  {
    slug: 'every-throw-length',
    title: 'Every throw length',
    level: 'medium',
    tags: ['number theory', 'math'],
    text: String.raw`$n$ children sit in a circle for a ball game with $n$ rounds. In round $k$ the ball starts at the birthday child, and everyone who has the ball throws it to the child $k$ seats further on, clockwise. The round ends as soon as the birthday child has the ball again.

In round $n$ the birthday child throws the ball once around, to itself; that is one throw. How many throws are there in all rounds $k = 1, 2, \dots, n$ together?`,
    input: 'One line with the integer $n$.',
    output: 'Print the total number of throws.',
    limits: String.raw`- $1 \le n \le 10^9$`,
    editorial: String.raw`In round $k$ the ball is back after $t$ throws when $n$ divides $kt$; the first such $t$ is $n / \gcd(n, k)$. So the answer is $\sum_{k=1}^{n} n / \gcd(n,k)$, and with $n = 10^9$ we cannot loop over all $k$ and compute a gcd each time.

Group the rounds by their length. A round has length $d$ exactly when $\gcd(n,k) = n/d$, which happens for $k = j \cdot n/d$ with $j \le d$ coprime to $d$. There are $\varphi(d)$ of these, so the answer is $\sum_{d \mid n} d \cdot \varphi(d)$. A number up to $10^9$ has at most 1344 divisors, and each $\varphi$ is quick once the primes of $n$ are known.

The sum is also multiplicative: for a prime power $p^e$ it is $1 + \sum_{i=1}^{e} p^i (p^i - p^{i-1})$, and the values for the different primes are multiplied. This needs only the factorisation, $O(\sqrt n)$. The result is below $n^2 \le 10^{18}$ and needs 64 bits.`,
    solve: (s) => {
      let n = Number(s);
      let total = 1n;
      for (let p = 2; n > 1; p++) {
        if (p * p > n) p = n;
        if (n % p) continue;
        let [sum, q] = [1n, 1n];
        for (; n % p === 0; n /= p) {
          sum += q * BigInt(p) * (q * BigInt(p) - q);
          q *= BigInt(p);
        }
        total *= sum;
      }
      return String(total);
    },
    brute: (s) => {
      const n = Number(s);
      let c = 0;
      for (let k = 1; k <= n; k++) {
        let at = 0;
        do {
          at = (at + k) % n;
          c++;
        } while (at);
      }
      return String(c);
    },
    samples: [
      ['6\n', 'Rounds 1 and 5 take 6 throws each, rounds 2 and 4 take 3, round 3 takes 2 and round 6 takes 1.'],
      ['5\n'],
    ],
    small: (r) => line(r.int(1, 150)),
    tests: () => ['1\n', '2\n', '999999937\n', '1000000000\n', '735134400\n', '536870912\n', '999950884\n', '999002449\n', '387420489\n', '892371480\n'],
    ref: String.raw`ll n;
cin >> n;
vector<ll> primes;
ll m = n;
for (ll p = 2; p * p <= m; p++) if (m % p == 0) {
    primes.push_back(p);
    while (m % p == 0) m /= p;
}
if (m > 1) primes.push_back(m);
auto phi = [&](ll d) {
    ll f = d;
    for (ll p : primes) if (d % p == 0) f = f / p * (p - 1);
    return f;
};
ll sum = 0;
for (ll d = 1; d * d <= n; d++) if (n % d == 0) {
    sum += d * phi(d);
    if (d * d != n) sum += n / d * phi(n / d);
}
cout << sum << '\n';`,
  },
  {
    slug: 'ledges-on-the-climbing-wall',
    title: 'Ledges on the climbing wall',
    level: 'medium',
    tags: ['probability', 'math'],
    text: String.raw`A beginner climbs a wall of $n$ metres. At heights $0, L, 2L, 3L, \dots$ there are ledges to stand on. Every minute she tries to climb one more metre. With probability $p$ percent it works. Otherwise she falls onto the nearest ledge at or below her current height; if she is standing on a ledge at that moment, she just stays there. Falling takes no extra time, and all tries are independent.

How many minutes does it take on average until she reaches height $n$ for the first time?`,
    input: 'One line with three integers $n$, $L$ and $p$.',
    output: String.raw`Print the expected number of minutes. A relative or absolute error of at most $10^{-6}$ is accepted.`,
    limits: String.raw`- $1 \le n \le 10^9$
- $1 \le L \le 30$
- $50 \le p \le 100$`,
    checker: { type: 'float', tolerance: 1e-6 },
    editorial: String.raw`Once she stands on a ledge she never drops below it, so the climb splits into independent parts: $\lfloor n/L \rfloor$ full stretches of $L$ metres and a last one of $n \bmod L$ metres. By linearity we add up the expected times.

Let $T_j$ be the expected time to get from a ledge to the height $j \le L$ metres above it, and $q = p/100$. To reach $j$ she first has to reach $j-1$, then tries once. With probability $1 - q$ she is back on the ledge and needs $T_j$ again:

$$T_j = T_{j-1} + 1 + (1-q) T_j \quad\Rightarrow\quad T_j = \frac{T_{j-1} + 1}{q}, \qquad T_0 = 0.$$

The answer is $\lfloor n/L \rfloor \cdot T_L + T_{n \bmod L}$, computed in $O(L)$.

A common mistake is to take $L / q$ minutes for a stretch. That ignores the metres lost in a fall, and for $q = 1/2$ and $L = 30$ the truth is about $2 \cdot 10^9$ minutes instead of 60. Simulating the climb is hopeless for the same reason.`,
    solve: (s) => {
      const [n, L, p] = nums(s) as [number, number, number];
      const T = (m: number) => {
        let [sum, x] = [0, 1];
        for (let j = 0; j < m; j++) sum += x *= 100 / p;
        return sum;
      };
      return (Math.floor(n / L) * T(L) + T(n % L)).toFixed(6);
    },
    brute: (s) => {
      const [n, L, p] = nums(s) as [number, number, number];
      const E = Array<number>(n + 1).fill(0);
      for (let round = 0; round < 6000; round++) for (let i = n - 1; i >= 0; i--) E[i] = 1 + (p / 100) * E[i + 1]! + (1 - p / 100) * E[i - (i % L)]!;
      return E[0]!.toFixed(9);
    },
    samples: [
      ['3 2 50\n', 'The first two metres take 6 minutes on average, and the last one, above the ledge at 2 metres, takes 2.'],
      ['10 30 100\n', 'She never falls.'],
    ],
    small: (r) => line(r.int(1, 9), r.int(1, 4), r.int(50, 100)),
    tests: () => ['1 1 50\n', '30 30 50\n', '29 30 50\n', '1000000000 30 50\n', '1000000000 1 73\n', '999999999 28 61\n', '31 30 99\n', '1000000000 30 100\n', '12345 7 85\n'],
    ref: String.raw`ll n, l;
double p;
cin >> n >> l >> p;
p /= 100;
vector<double> t(l + 1);
for (int j = 1; j <= l; j++) t[j] = (t[j - 1] + 1) / p;
cout << fixed << setprecision(9) << (n / l) * t[l] + t[n % l] << '\n';`,
  },
  {
    slug: 'landings-on-the-red-arc',
    title: 'Landings on the red arc',
    level: 'hard',
    tags: ['number theory', 'math', 'divide and conquer'],
    text: String.raw`A mechanical frog runs on a circular track with $m$ fields, numbered $0$ to $m-1$. Fields $0, 1, \dots, r-1$ are painted red. The frog starts on field 0 and makes $n$ jumps, each exactly $a$ fields forward; after field $m-1$ comes field 0 again.

After how many of its $n$ jumps does the frog land on a red field? The start does not count, since there it did not land.`,
    input: 'One line with four integers $m$, $r$, $a$ and $n$.',
    output: 'Print the number of landings on red fields.',
    limits: String.raw`- $1 \le r \le m \le 10^{12}$
- $1 \le a, n \le 10^{12}$`,
    editorial: String.raw`We count the $i$ in $1..n$ with $ai \bmod m < r$. This test can be written with floors: $x \bmod m < r$ exactly when adding $m - r$ to $x$ does not carry into the next multiple of $m$. So

$$[x \bmod m < r] = 1 - \left( \left\lfloor \frac{x + m - r}{m} \right\rfloor - \left\lfloor \frac{x}{m} \right\rfloor \right).$$

Summed up, the answer is $n$ minus the difference of two sums of the form $F = \sum_{i=0}^{n-1} \lfloor (ai + b)/m \rfloor$. Such a sum counts lattice points under a line and can be found like a gcd. If $a \ge m$ or $b \ge m$, take out the whole parts: they contribute $\lfloor a/m \rfloor \cdot n(n-1)/2$ and $\lfloor b/m \rfloor \cdot n$. Then swap the axes: with $y = an + b$, the sum equals the one with $n' = \lfloor y/m \rfloor$, slope $m/a$ and offset $y \bmod m$. The pair $(a, m)$ shrinks as in Euclid's algorithm, which gives $O(\log m)$ steps.

The track repeats after $m / \gcd(a, m)$ jumps, but this can be $10^{12}$, so using the period alone is too slow. Products reach $10^{24}$ and sums $10^{36}$, so 128-bit integers are needed.`,
    solve: (s) => {
      const [m, r, a, n] = bigs(s) as [bigint, bigint, bigint, bigint];
      // Sum of floor((a i + b) / m) for i = 0..n-1.
      const F = (n: bigint, m: bigint, a: bigint, b: bigint): bigint => {
        if (n === 0n) return 0n;
        const whole = ((a / m) * n * (n - 1n)) / 2n + (b / m) * n;
        const y = (a % m) * n + (b % m);
        return y < m ? whole : whole + F(y / m, a % m, m, y % m);
      };
      return String(n - F(n, m, a, a + m - r) + F(n, m, a, a));
    },
    brute: (s) => {
      const [m, r, a, n] = nums(s) as [number, number, number, number];
      let c = 0;
      for (let i = 1; i <= n; i++) if ((a * i) % m < r) c++;
      return String(c);
    },
    samples: [
      ['7 3 5 6\n', 'The frog lands on fields 5, 3, 1, 6, 4 and 2. Fields 1 and 2 are red.'],
      ['4 1 8 10\n', 'Every jump goes twice around and ends on field 0.'],
    ],
    small: (r) => {
      const m = r.int(1, 25);
      return line(m, r.int(1, m), r.int(1, 40), r.int(1, 80));
    },
    tests: (r) => {
      const e = 1e12;
      const big = () => {
        const m = r.int(9e11, e);
        return line(m, r.int(1, m), r.int(1, e), r.int(9e11, e));
      };
      return ['1 1 1 1\n', line(e, e, e, e), line(e, 1, e - 1, e), line(e - 11, 1, 1, e), line(e, 5e11, 618_033_988_751, e), line(e, 1e6, 999_999, e), line(e - 11, 123_456_789, 2, e), line(1e6, 10, 999_983, e), big(), big(), big()];
    },
    helpers: String.raw`using big = __int128;
big under(big n, big m, big a, big b) {
    big sum = 0;
    while (n > 0) {
        sum += n * (n - 1) / 2 * (a / m) + n * (b / m);
        a %= m;
        b %= m;
        big y = a * n + b;
        n = y / m;
        b = y % m;
        swap(a, m);
    }
    return sum;
}`,
    ref: String.raw`ll m, r, a, n;
cin >> m >> r >> a >> n;
a %= m;
// Sums over i = 0..n, where i = 0 adds the same to both or one missing red field.
big carry = under((big)n + 1, m, a, m - r) - under((big)n + 1, m, a, 0);
cout << (ll)((big)n - carry) << '\n';`,
  },
  {
    slug: 'selling-spare-switches',
    title: 'Selling spare switches',
    level: 'hard',
    tags: ['bit manipulation', 'greedy', 'math', 'matrix'],
    text: String.raw`A stage has 40 lamps, numbered $0$ to $39$, and a desk with $n$ push switches. Switch $i$ is wired to a fixed set of lamps: pressing it turns each lamp of this set on if it was off, and off if it was on. The set is given as an integer $x_i$: lamp $j$ belongs to it when bit $j$ (with value $2^j$) of $x_i$ is 1.

At the start of a show all lamps are off. A collector offers $c_i$ coins for switch $i$. The theatre wants to sell as many coins' worth of switches as possible, but every pattern of lamps that can be produced now must **still be possible** with the switches that are kept.

How many coins can it earn at most?`,
    input: String.raw`The first line contains $n$. Each of the next $n$ lines contains $x_i$ and $c_i$.`,
    output: 'Print the largest total price of the switches sold.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$
- $0 \le x_i < 2^{40}$
- $1 \le c_i \le 10^9$`,
    editorial: String.raw`Pressing switches combines their sets by XOR, and pressing one twice does nothing. So the possible patterns are the XORs of subsets of the $x_i$, a vector space over $\{0, 1\}$, and the switches kept must span the same space. A smallest spanning set is a basis. All prices are positive, so we keep exactly a basis, the cheapest one.

As with a minimum spanning tree, greedy works: go through the switches from cheap to expensive and keep one only if its pattern cannot be made from those already kept. Suppose the greedy choice were not optimal. Take the cheapest optimal basis and the first switch where they differ; adding the greedy one creates a dependency that contains a switch which is at least as expensive, and exchanging them loses nothing.

To test independence, store kept patterns by their highest bit and reduce a new one from the top bit down. If something other than 0 remains, it is independent and gets stored. This takes $O(40 n)$ after sorting.

Counting how often each lamp is covered, or keeping the switches with the most lamps, does not capture dependencies such as $3 = 1 \oplus 2$. A basis has at most 40 switches, so nearly everything is sold.`,
    solve: (s) => {
      const [n, ...v] = s.trim().split(/\s+/);
      const keys = Array.from({ length: Number(n) }, (_, i) => ({ x: BigInt(v[2 * i]!), c: Number(v[2 * i + 1]!) })).sort((a, b) => b.c - a.c);
      // Eliminate lamp by lamp: the cheapest switch that still has the lamp becomes the pivot.
      let kept = 0;
      let left = keys.reverse();
      for (let j = 0n; j < 40n && left.length; j++) {
        const at = left.findIndex((k) => (k.x >> j) & 1n);
        if (at < 0) continue;
        // Switches before the pivot do not have lamp j, so every dependency found later stays in price order.
        const pivot = left[at]!;
        kept += pivot.c;
        left = left.filter((_, i) => i !== at).map((k) => ((k.x >> j) & 1n ? { x: k.x ^ pivot.x, c: k.c } : k)).filter((k) => k.x);
      }
      return String(v.reduce((sum, c, i) => sum + (i % 2 ? Number(c) : 0), 0) - kept);
    },
    brute: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const span = (m: number) => {
        let seen = new Set([0]);
        for (let i = 0; i < n; i++) if ((m >> i) & 1) seen = new Set([...seen, ...[...seen].map((y) => y ^ v[2 * i]!)]);
        return seen.size;
      };
      const full = span((1 << n) - 1);
      let best = 0;
      for (let m = 0; m < 1 << n; m++) {
        let sold = 0;
        for (let i = 0; i < n; i++) if (!((m >> i) & 1)) sold += v[2 * i + 1]!;
        if (sold > best && span(m) === full) best = sold;
      }
      return String(best);
    },
    samples: [
      ['4\n3 10\n1 4\n2 7\n4 5\n', 'The first switch does the same as pressing the second and the third. Every other switch is needed, so only the first is sold.'],
      ['3\n0 6\n5 2\n5 9\n', 'The first switch is not wired to anything. Of the two equal ones the cheaper is kept.'],
    ],
    small: (r) => {
      const n = r.int(1, 7);
      const hi = r.pick([3, 7, 15]);
      return line(n) + Array.from({ length: n }, () => line(r.int(0, hi), r.int(1, 9))).join('');
    },
    tests: (r) => {
      const any = () => (BigInt(r.int(0, 2 ** 20 - 1)) << 20n) | BigInt(r.int(0, 2 ** 20 - 1));
      const make = (n: number, x: (i: number) => bigint, c: (i: number) => number) => line(n) + Array.from({ length: n }, (_, i) => line(x(i), c(i))).join('');
      const few = Array.from({ length: 12 }, any);
      const mix = () => few.reduce((a, b) => (r.int(0, 1) ? a ^ b : a), 0n);
      return [
        '1\n0 5\n',
        '1\n1099511627775 1000000000\n',
        make(40, (i) => 1n << BigInt(i), (i) => i + 1),
        make(200, (i) => (1n << BigInt((i % 39) + 1)) | 1n, () => r.int(1, 1e9)),
        make(300, mix, () => r.int(1, 100)),
        make(12_000, mix, () => r.int(1, 1e9)),
        make(20_000, any, () => r.int(1, 1e9)),
        // The cheap switches span little, the space only fills up with the expensive ones.
        make(12_000, (i) => (i < 11_000 ? mix() : any()), (i) => (i < 11_000 ? r.int(1, 1000) : r.int(1e8, 1e9))),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<pair<ll, ll>> v(n);
ll total = 0;
for (auto &[c, x] : v) cin >> x >> c, total += c;
sort(v.begin(), v.end());
ll basis[40] = {};
for (auto [c, x] : v) {
    for (int j = 39; j >= 0 && x; j--) {
        if (!(x >> j & 1)) continue;
        if (!basis[j]) {
            basis[j] = x;
            total -= c;
            break;
        }
        x ^= basis[j];
    }
}
cout << total << '\n';`,
  },
];
