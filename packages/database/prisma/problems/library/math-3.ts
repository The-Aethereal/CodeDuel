import { nums } from '../kit';
import { line, type LibraryProblem } from './define';

const P = 1_000_000_007;
/** a * b mod P without leaving the exact range of doubles. */
const mul = (a: number, b: number) => (((a * (b >>> 16)) % P) * 65_536 + a * (b & 65_535)) % P;
const pow = (a: number, e: number) => {
  let r = 1;
  for (; e > 0; e = Math.floor(e / 2), a = mul(a, a)) if (e % 2) r = mul(r, a);
  return r;
};
/** Binomials C(n, k) mod P for all n up to max. */
const binomials = (max: number) => {
  const f = [1];
  for (let i = 1; i <= max; i++) f.push(mul(f[i - 1]!, i));
  const inv = [pow(f[max]!, P - 2)];
  for (let i = max; i > 0; i--) inv.push(mul(inv[max - i]!, i));
  return (n: number, k: number) => (k < 0 || n < 0 || k > n ? 0 : mul(f[n]!, mul(inv[max - k]!, inv[max - n + k]!)));
};
const powBig = (a: bigint, e: bigint, m: bigint) => {
  let r = 1n % m;
  for (a %= m; e; e >>= 1n, a = (a * a) % m) if (e & 1n) r = (r * a) % m;
  return r;
};
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const gcdBig = (a: bigint, b: bigint): bigint => (b ? gcdBig(b, a % b) : a);
const factor = (n: number): [p: number, e: number][] => {
  const out: [number, number][] = [];
  for (let p = 2; n > 1; p++) {
    if (p * p > n) p = n;
    let e = 0;
    for (; n % p === 0; n /= p) e++;
    if (e) out.push([p, e]);
  }
  return out;
};
const lines = (n: number, f: (i: number) => (number | string)[]) => line(n) + Array.from({ length: n }, (_, i) => line(...f(i))).join('');

const POWER = String.raw`const ll M = 1000000007;
ll power(ll a, ll e) {
    ll r = 1;
    for (; e; e >>= 1, a = a * a % M) if (e & 1) r = r * a % M;
    return r;
}`;

export const math3: LibraryProblem[] = [
  {
    slug: 'the-angle-in-the-photograph',
    title: 'The angle in the photograph',
    level: 'easy',
    tags: ['math', 'simulation', 'geometry'],
    text: String.raw`A detective finds a photograph of an ordinary 12-hour clock. The picture is so badly turned and blurred that only the angle between the hour hand and the minute hand can be measured, the smaller one of the two, between 0 and 180 degrees.

The photo was taken exactly at a full minute, when the second hand pointed straight up. The hour hand moves evenly: at 3:30 it is halfway between 3 and 4.

Which times between 0:00 and 11:59 fit? All angles at full minutes are multiples of half a degree, so the measurement is given in **half degrees**.`,
    input: String.raw`One line with the integer $a$, the angle in half degrees. For example, $a = 165$ stands for 82.5 degrees.`,
    output: 'Print all possible times in increasing order on one line, separated by single spaces, in the form `HH:MM` with two digits for the hour (`00` to `11`) and two for the minute. There is always at least one.',
    limits: String.raw`- $0 \le a \le 360$`,
    editorial: String.raw`Measure everything in half degrees, so that no fractions occur. The full circle has 720 of them. In one minute the hour hand moves by 1 half degree and the minute hand by 12. At $t$ minutes after 0:00 the hour hand is at $t$ and the minute hand at $12t \bmod 720$.

There are only 720 different times on the dial, so try them all. The distance in one direction is $x = 11t \bmod 720$, and the smaller angle is $\min(x, 720 - x)$. Print the times where it equals $a$.

The usual mistakes: letting the hour hand stand still during the hour, forgetting the other way around the dial, and comparing floating point numbers. It is worth knowing how many answers there are. Since 11 and 720 have no common factor, $11t \bmod 720$ takes every value exactly once, so there are two times for each angle, one with the minute hand ahead and one with it behind, and only one time for 0 and for 180 degrees (0:00 and 6:00).`,
    solve: (s) => {
      const a = Number(s);
      // 11 * 131 = 1441 = 1 modulo 720.
      const times = [...new Set([(a * 131) % 720, ((720 - a) * 131) % 720])].sort((x, y) => x - y);
      return times.map((t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`).join(' ');
    },
    samples: [
      ['180\n', 'The hands form a right angle at 3:00 and at 9:00. At 3:30 the angle is only 75 degrees, and at other right angles the time is not a full minute.'],
      ['165\n', 'At 0:15 the hour hand has moved by 7.5 degrees and the minute hand by 90.'],
      ['0\n'],
    ],
    small: (r) => line(r.int(0, 360)),
    tests: () => ['360\n', '1\n', '359\n', '11\n', '150\n', '240\n', '349\n', '77\n', '2\n'],
    ref: String.raw`int a;
cin >> a;
bool first = true;
for (int t = 0; t < 720; t++) {
    int x = abs(t - t % 60 * 12);
    if (min(x, 720 - x) != a) continue;
    if (!first) cout << ' ';
    first = false;
    cout << setfill('0') << setw(2) << t / 60 << ':' << setw(2) << t % 60;
}
cout << '\n';`,
  },
  {
    slug: 'clinking-glasses',
    title: 'Clinking glasses',
    level: 'easy',
    tags: ['combinatorics', 'math', 'prefix sums'],
    text: String.raw`At a wedding $n$ tables stand in a row, with $a_i$ guests at table $i$. During dinner everybody has already clinked glasses with all guests at the same table and with all guests at the tables directly next to it.

After the speech the rest is made up for: every two guests who have not clinked glasses yet do it now, exactly once. How often do glasses clink after the speech?`,
    input: String.raw`The first line contains $n$. The second line contains $a_1, \dots, a_n$.`,
    output: 'Print the number of clinks.',
    limits: String.raw`- $1 \le n \le 10^5$
- $1 \le a_i \le 100$`,
    editorial: String.raw`A clink is a pair of guests whose tables are at least two places apart. Trying all pairs of tables means $5 \cdot 10^9$ steps, too many.

Go through the tables from left to right and count each pair at its right table. The guests at table $i$ clink with everybody at the tables $1, \dots, i-2$. If $S$ is the number of guests there, table $i$ adds $a_i \cdot S$. When moving on, add $a_{i-1}$ to $S$: the table that was too close becomes far enough. One pass, $O(n)$.

You can also count what is left over: with $T$ guests in total there are $\binom{T}{2}$ pairs, minus $\binom{a_i}{2}$ for every table and minus $a_i a_{i+1}$ for all neighbours. Both ways give the same number, which is a good check.

The total reaches about $5 \cdot 10^{13}$ and overflows 32 bits. The other common slip is to count each clink twice, once for either guest.`,
    solve: (s) => {
      const a = nums(s).slice(1);
      const T = a.reduce((x, y) => x + y, 0);
      let c = (T * (T - 1)) / 2;
      a.forEach((x, i) => (c -= (x * (x - 1)) / 2 + x * (a[i + 1] ?? 0)));
      return String(c);
    },
    brute: (s) => {
      const who = nums(s).slice(1).flatMap((x, i) => Array.from({ length: x }, () => i));
      let c = 0;
      for (const x of who) for (const y of who) if (x - y >= 2) c++;
      return String(c);
    },
    samples: [
      ['4\n2 3 1 4\n', 'Tables 1 and 3 clink 2 times, tables 1 and 4 clink 8 times and tables 2 and 4 clink 12 times.'],
      ['2\n50 60\n', 'Everyone has met everyone already.'],
    ],
    small: (r) => {
      const n = r.int(1, 8);
      return line(n) + line(...r.ints(n, 1, 6));
    },
    tests: (r) => {
      const make = (n: number, lo: number, hi: number) => line(n) + line(...r.ints(n, lo, hi));
      return ['1\n100\n', '3\n1 100 1\n', '3\n100 1 100\n', '5\n1 1 1 1 1\n', make(1000, 1, 100), make(100_000, 100, 100), make(100_000, 1, 9), make(99_999, 1, 20)];
    },
    ref: String.raw`int n;
cin >> n;
ll far = 0, last = 0, c = 0;
while (n--) {
    ll a;
    cin >> a;
    c += a * far;
    far += last;
    last = a;
}
cout << c << '\n';`,
  },
  {
    slug: 'the-sugar-cube',
    title: 'The sugar cube',
    level: 'easy',
    tags: ['number theory', 'math'],
    text: String.raw`Every box from the sugar mill contains exactly $n$ small sugar cubes, all of the same size. For the window of a sweet shop you want to stack them into one large solid cube, as high as it is wide and deep. No sugar cube may be left over, and you can only buy full boxes.

What is the smallest number of boxes you have to buy?`,
    input: 'One line with the integer $n$.',
    output: 'Print the smallest number of boxes, at least 1.',
    limits: String.raw`- $1 \le n \le 10^9$`,
    editorial: String.raw`We look for the smallest $k \ge 1$ such that $k \cdot n$ is a cube number. A number is a cube exactly when every prime occurs in it with an exponent divisible by 3. So factor $n$. If a prime $p$ occurs $e$ times, the boxes have to supply it $(3 - e \bmod 3) \bmod 3$ more times. Primes that do not divide $n$ are not needed at all. Multiply the missing factors.

Trial division up to $\sqrt n \approx 31623$ is enough. Whatever remains above 1 is a prime with exponent 1, and it has to be supplied twice; forgetting this rest is the most common mistake.

If $n$ is a prime near $10^9$, the answer is $n^2 \approx 10^{18}$. That still fits into a signed 64-bit integer, but it shows why trying $k = 1, 2, 3, \dots$ cannot work. Trying side lengths is no help either, since the side may be $n$ itself; it always is a divisor of $n$, though, which leads to a second solution.`,
    solve: (s) => {
      const n = Number(s);
      // The side is the smallest number whose cube is divisible by n.
      const side = factor(n).reduce((x, [p, e]) => x * BigInt(p) ** BigInt(Math.ceil(e / 3)), 1n);
      return String(side ** 3n / BigInt(n));
    },
    brute: (s) => {
      const n = Number(s);
      for (let k = 1; ; k++) if (Math.round(Math.cbrt(k * n)) ** 3 === k * n) return String(k);
    },
    samples: [
      ['12\n', '18 boxes contain 216 pieces, which make a cube of side 6.'],
      ['64\n', 'One box is enough: 4 by 4 by 4.'],
    ],
    small: (r) => line(r.int(1, 130)),
    tests: () => ['1\n', '2\n', '999999937\n', '1000000000\n', '536870912\n', '268435456\n', '999950884\n', '735134400\n', '997002999\n', '500000003\n', '887503681\n'],
    ref: String.raw`ll n, k = 1;
cin >> n;
for (ll p = 2; p * p <= n; p++) {
    int e = 0;
    while (n % p == 0) n /= p, e++;
    for (; e % 3; e++) k *= p;
}
if (n > 1) k *= n * n;
cout << k << '\n';`,
  },
  {
    slug: 'folded-and-cut',
    title: 'Folded and cut',
    level: 'easy',
    tags: ['math', 'ad hoc', 'simulation'],
    text: String.raw`A ribbon is $w \cdot 2^k$ centimetres long. It lies flat on the table and is folded in half $k$ times, each time by laying the right half over the left one. The result is a small packet, $w$ centimetres wide.

Now somebody cuts straight through all layers, $x$ centimetres from the left edge of the packet, with $0 < x < w$, and unfolds the pieces. How many pieces of ribbon are there, and how many of them have the greatest length that occurs?

The ribbon is so thin that the folds use up no length.`,
    input: 'One line with three integers $k$, $w$ and $x$.',
    output: 'Print two integers separated by a space: the number of pieces, and the number of pieces of the greatest length.',
    limits: String.raw`- $0 \le k \le 50$
- $1 \le x < w \le 10^9$`,
    editorial: String.raw`The packet has $2^k$ layers, each layer is cut once, so there are $2^k + 1$ pieces.

For the lengths, follow the ribbon through the packet. It runs from the left edge to the right one, turns, comes back, and so on. The parts to the right of the cut are joined in pairs at the right edge, which gives $2^{k-1}$ pieces of length $2(w - x)$. On the left edge the inner parts are joined in pairs, too, but the two ends of the ribbon are free, and both lie on the left edge. That leaves 2 pieces of length $x$ and $2^{k-1} - 1$ pieces of length $2x$. The case $k = 0$ is special: one piece of length $x$ and one of length $w - x$.

Now take the maximum among the lengths that really occur, and add up the counts of all kinds that reach it. Kinds can tie: for $w = 2x$ the pieces of length $2x$ and $2(w-x)$ are equal, and for $k = 1$ there is no piece of length $2x$ at all, so the ends of length $x$ can be the longest ones. These two cases are where most solutions fail.`,
    solve: (s) => {
      const [k, w, x] = nums(s) as [number, number, number];
      const half = 2 ** (k - 1);
      const kinds = k === 0 ? [[x, 1], [w - x, 1]] : [[x, 2], [2 * (w - x), half], [2 * x, half - 1]];
      const top = Math.max(...kinds.filter((t) => t[1]).map((t) => t[0]!));
      return `${2 ** k + 1} ${kinds.reduce((c, t) => c + (t[0] === top ? t[1]! : 0), 0)}`;
    },
    brute: (s) => {
      const [k, w, x] = nums(s) as [number, number, number];
      // Each centimetre cell of the ribbon knows its column in the packet while we fold.
      const at = Array.from({ length: w * 2 ** k }, (_, i) => i);
      for (let width = w * 2 ** k; width > w; width /= 2) at.forEach((c, i) => (at[i] = c >= width / 2 ? width - 1 - c : c));
      const pieces = [1];
      for (let i = 1; i < at.length; i++) {
        if (at[i]! >= x === at[i - 1]! >= x) pieces[pieces.length - 1]!++;
        else pieces.push(1);
      }
      const top = Math.max(...pieces);
      return `${pieces.length} ${pieces.filter((p) => p === top).length}`;
    },
    samples: [
      ['2 10 3\n', 'The pieces measure 3, 14, 6, 14 and 3 centimetres.'],
      ['1 5 4\n', 'The pieces measure 4, 2 and 4 centimetres.'],
      ['3 6 3\n', 'All inner pieces have the same length of 6 centimetres.'],
    ],
    small: (r) => {
      const w = r.int(2, 9);
      return line(r.int(0, 5), w, r.int(1, w - 1));
    },
    tests: () => ['0 2 1\n', '0 1000000000 1\n', '1 3 2\n', '1 3 1\n', '1 2 1\n', '50 1000000000 500000000\n', '50 1000000000 500000001\n', '50 1000000000 499999999\n', '2 7 6\n', '35 999999999 999999998\n'],
    ref: String.raw`ll k, w, x;
cin >> k >> w >> x;
map<ll, ll> count;
if (k == 0) count[x]++, count[w - x]++;
else {
    ll layers = 1LL << k;
    count[x] += 2;
    count[2 * w - 2 * x] += layers / 2;
    if (layers > 2) count[2 * x] += layers / 2 - 1;
}
cout << (1LL << k) + 1 << ' ' << count.rbegin()->second << '\n';`,
  },
  {
    slug: 'colour-changes-on-the-bunting',
    title: 'Colour changes on the bunting',
    level: 'medium',
    tags: ['combinatorics', 'math'],
    text: String.raw`For a street party a rope is to be decorated with $r$ red and $b$ blue pennants in a row. Pennants of one colour all look alike. The committee has decided on the liveliness of the decoration: walking along the rope from its left end to its right end, the colour has to change **exactly** $c$ times between neighbouring pennants.

In how many ways can the pennants be arranged?`,
    input: 'One line with three integers $r$, $b$ and $c$.',
    output: String.raw`Print the number of arrangements modulo $1\,000\,000\,007$.`,
    limits: String.raw`- $1 \le r, b \le 10^6$
- $0 \le c \le 2 \cdot 10^6$`,
    editorial: String.raw`With $c$ changes the row consists of $c + 1$ blocks of equal colour, and the colours of the blocks alternate. Once we know the colour of the first block, we know how many blocks each colour gets: the first colour has $\lceil \frac{c+1}{2} \rceil$ and the other one $\lfloor \frac{c+1}{2} \rfloor$.

So the only freedom left is how the red pennants are divided among the red blocks, and the same for blue. Dividing $r$ pennants into $u$ ordered blocks, **none of them empty**, means to choose $u - 1$ of the $r - 1$ gaps between them as borders: $\binom{r-1}{u-1}$ ways. With $u = \lceil \frac{c+1}{2} \rceil$ and $v = \lfloor \frac{c+1}{2} \rfloor$ the answer is

$$\binom{r-1}{u-1}\binom{b-1}{v-1} + \binom{r-1}{v-1}\binom{b-1}{u-1}.$$

The two terms belong to the colour of the first pennant. Even if $u = v$ both have to be counted. Allowing empty blocks is the typical error, because an empty block would merge its neighbours and destroy two changes. Factorials and their inverses up to $10^6$ make this fast; a table over $r$, $b$ and $c$ would be far too large.`,
    solve: (s) => {
      const [r, b, c] = nums(s) as [number, number, number];
      const C = binomials(Math.max(r, b));
      const [u, v] = [Math.ceil((c + 1) / 2), Math.floor((c + 1) / 2)];
      return String((mul(C(r - 1, u - 1), C(b - 1, v - 1)) + mul(C(r - 1, v - 1), C(b - 1, u - 1))) % P);
    },
    brute: (s) => {
      const [r, b, c] = nums(s) as [number, number, number];
      const go = (r: number, b: number, c: number, last: number): number => {
        if (c < 0) return 0;
        if (r + b === 0) return c === 0 ? 1 : 0;
        return (r ? go(r - 1, b, c - (last === 1 ? 1 : 0), 0) : 0) + (b ? go(r, b - 1, c - (last === 0 ? 1 : 0), 1) : 0);
      };
      return String(go(r, b, c, 2));
    },
    samples: [
      ['3 2 2\n', 'RBBRR, RRBBR and BRRRB.'],
      ['2 2 3\n', 'Only RBRB and BRBR.'],
      ['4 1 3\n', 'A single blue pennant causes at most two changes.'],
    ],
    small: (r) => line(r.int(1, 7), r.int(1, 7), r.int(0, r.int(1, 14))),
    tests: (r) => ['1 1 0\n', '1 1 1\n', '1000000 1000000 1999999\n', '1000000 1000000 1000000\n', '1000000 999999 1999998\n', '1000000 999999 1999999\n', '1000000 1000000 2000000\n', '1000000 1 2\n', line(r.int(9e5, 1e6), r.int(9e5, 1e6), r.int(8e5, 1e6)), '500000 1000000 77777\n'],
    helpers: POWER,
    ref: String.raw`ll r, b, c;
cin >> r >> b >> c;
vector<ll> f(2000005, 1);
for (int i = 1; i < (int)f.size(); i++) f[i] = f[i - 1] * i % M;
// Ways to cut a row of x pennants into k blocks.
auto cut = [&](ll x, ll k) -> ll {
    if (k < 1 || k > x) return 0;
    return f[x - 1] * power(f[k - 1] * f[x - k] % M, M - 2) % M;
};
ll blocks = c + 1, sum = 0;
for (int redFirst = 0; redFirst < 2; redFirst++) {
    ll red = redFirst ? blocks - blocks / 2 : blocks / 2;
    sum += cut(r, red) * cut(b, blocks - red) % M;
}
cout << sum % M << '\n';`,
  },
  {
    slug: 'all-lamps-at-the-last-second',
    title: 'All lamps at the last second',
    level: 'medium',
    tags: ['matrix', 'combinatorics', 'math'],
    text: String.raw`An artist has built a wall of $d$ lamps, all of them different, each with its own switch. At the beginning all lamps are off. In every second of the show exactly one switch is flipped, which turns its lamp on or off.

After $n$ seconds all $d$ lamps have to be on. It does not matter if this already happened in between. How many different sequences of $n$ flips lead to this end?`,
    input: 'One line with two integers $d$ and $n$.',
    output: String.raw`Print the number of sequences modulo $1\,000\,000\,007$.`,
    limits: String.raw`- $1 \le d \le 30$
- $1 \le n \le 10^{18}$`,
    editorial: String.raw`There are $2^d$ patterns of lamps, too many to track, but they are not all different in character. All that matters is the **number** $i$ of lamps that are on: in the next second $d - i$ of the flips lead to $i + 1$ and $i$ of them to $i - 1$.

This is a linear recurrence with $d + 1$ states. Write the step as a matrix $A$ with $A_{i,i+1} = d - i$ and $A_{i,i-1} = i$. The entry of $A^n$ from state 0 to state $d$ is the answer: state $d$ is a single pattern, so nothing has to be divided. Repeated squaring takes $O(d^3 \log n)$, about $31^3 \cdot 120 \approx 3.6 \cdot 10^6$ steps.

There is also a closed form. Every lamp has to be flipped an odd number of times, and with exponential generating functions this is $\left(\frac{e^x - e^{-x}}{2}\right)^d$, which gives $2^{-d} \sum_j (-1)^j \binom{d}{j} (d - 2j)^n$.

If $n$ and $d$ differ in parity or $n < d$, the result is 0 by itself. Simulating the seconds one by one with the $d + 1$ states is right but needs $10^{18}$ rounds.`,
    solve: (s) => {
      const [d, n] = s.trim().split(' ').map(BigInt) as [bigint, bigint];
      const p = BigInt(P);
      let [sum, c] = [0n, 1n];
      for (let j = 0n; j <= d; j++) {
        sum += (j % 2n ? -c : c) * powBig((((d - 2n * j) % p) + p) % p, n, p);
        c = (c * (d - j)) / (j + 1n);
      }
      return String((((sum % p) + p) * powBig(2n ** d, p - 2n, p)) % p);
    },
    brute: (s) => {
      const [d, n] = nums(s) as [number, number];
      let ways = Array<number>(1 << d).fill(0);
      ways[0] = 1;
      for (let t = 0; t < n; t++) ways = ways.map((_, m) => Array.from({ length: d }, (_, i) => ways[m ^ (1 << i)]!).reduce((a, b) => a + b, 0) % P);
      return String(ways[(1 << d) - 1]);
    },
    samples: [
      ['2 4\n', 'One lamp is flipped three times and the other once: 4 orders for each choice of the lamp.'],
      ['3 3\n', 'Every lamp is flipped once, in any order.'],
      ['3 4\n'],
    ],
    small: (r) => line(r.int(1, 6), r.int(1, 14)),
    tests: () => ['1 1\n', '1 1000000000000000000\n', '1 999999999999999999\n', '30 1000000000000000000\n', '30 30\n', '30 28\n', '29 999999999999999999\n', '2 1000000000000000000\n', '30 1000000006\n', '17 123456789012345679\n', '24 64\n'],
    ref: String.raw`const ll M = 1000000007;
ll d, n;
cin >> d >> n;
using Mat = vector<vector<ll>>;
auto times = [&](const Mat &a, const Mat &b) {
    Mat c(a.size(), vector<ll>(d + 1));
    for (size_t i = 0; i < a.size(); i++)
        for (int k = 0; k <= d; k++) if (a[i][k])
            for (int j = 0; j <= d; j++) c[i][j] = (c[i][j] + a[i][k] * b[k][j]) % M;
    return c;
};
Mat step(d + 1, vector<ll>(d + 1)), row(1, vector<ll>(d + 1));
for (int i = 0; i <= d; i++) {
    if (i < d) step[i][i + 1] = d - i;
    if (i) step[i][i - 1] = i;
}
row[0][0] = 1;
for (; n; n >>= 1) {
    if (n & 1) row = times(row, step);
    step = times(step, step);
}
cout << row[0][d] << '\n';`,
  },
  {
    slug: 'avenues-at-right-angles',
    title: 'Avenues at right angles',
    level: 'medium',
    tags: ['geometry', 'hash table', 'number theory'],
    text: String.raw`A town has $n$ dead straight avenues. For each of them the surveyor noted a direction vector $(x, y)$: following the avenue you move $x$ metres east for every $y$ metres north. The vectors have different lengths, and an avenue may have been noted from either of its two ends, so $(2, 4)$ and $(-1, -2)$ describe parallel avenues.

The town wants to advertise itself with its many right angles. How many pairs of avenues are perpendicular to each other?`,
    input: String.raw`The first line contains $n$. Each of the next $n$ lines contains $x_i$ and $y_i$.`,
    output: 'Print the number of perpendicular pairs.',
    limits: String.raw`- $1 \le n \le 10^5$
- $-1000 \le x_i, y_i \le 1000$, not both 0`,
    editorial: String.raw`Two vectors are perpendicular when $x_i x_j + y_i y_j = 0$. Testing all pairs takes $5 \cdot 10^9$ steps, so avenues with the same direction have to be handled together.

Give every direction one fixed name: divide $x$ and $y$ by their greatest common divisor, and if $x < 0$, or $x = 0$ and $y < 0$, change both signs. Then parallel avenues get the same name and others different ones. Count each name in a hash map.

Turning $(x, y)$ by 90 degrees gives $(-y, x)$. Its name is found the same way (only the sign may need fixing). While reading the avenues, add the number of earlier avenues with the perpendicular name to the answer, then count the new one. Every pair is counted once, at its later avenue. The time is $O(n \log 1000)$.

Slopes as floating point numbers are risky: vertical avenues have none, and products such as $\frac{1}{49} \cdot (-49)$ do not come out as exactly $-1$. The gcd must be taken of the absolute values, and $\gcd(0, y) = |y|$ takes care of the axes. The answer can reach $2.5 \cdot 10^9$, more than 32 bits.`,
    solve: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const seen = new Map<number, number>();
      const name = (x: number, y: number) => {
        const g = gcd(Math.abs(x), Math.abs(y)) * (x < 0 || (x === 0 && y < 0) ? -1 : 1);
        return (x / g) * 10_000 + y / g;
      };
      let c = 0;
      for (let i = 0; i < n; i++) {
        const [x, y] = [v[2 * i]!, v[2 * i + 1]!];
        c += seen.get(name(-y, x)) ?? 0;
        seen.set(name(x, y), (seen.get(name(x, y)) ?? 0) + 1);
      }
      return String(c);
    },
    brute: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      let c = 0;
      for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) if (v[2 * i]! * v[2 * j]! + v[2 * i + 1]! * v[2 * j + 1]! === 0) c++;
      return String(c);
    },
    samples: [
      ['5\n2 4\n-1 -2\n6 -3\n0 5\n-7 0\n', 'The third avenue is perpendicular to the first two, and the fourth to the fifth.'],
      ['3\n1 1\n1 2\n1 3\n'],
    ],
    small: (r) => {
      const hi = r.pick([1, 2, 4]);
      return lines(r.int(1, 9), () => {
        const [x, y] = [r.int(-hi, hi), r.int(-hi, hi)];
        return x || y ? [x, y] : [r.pick([-hi, hi]), 0];
      });
    },
    tests: (r) => {
      const any = (hi: number) => () => {
        const [x, y] = [r.int(-hi, hi), r.int(-hi, hi)];
        return x || y ? [x, y] : [1, 0];
      };
      return ['1\n0 -1\n', '2\n1000 0\n0 -1000\n', '4\n999 1000\n-1000 999\n1000 -999\n1000 999\n', lines(300, any(3)), lines(20_000, any(1000)), lines(5000, (i) => (i % 2 ? [r.int(1, 1000), 0] : [0, -r.int(1, 1000)])), lines(100_000, any(9)), lines(4000, () => { const k = r.pick([-3, -2, -1, 1, 2, 3]); return r.int(0, 1) ? [101 * k, 307 * k] : [307 * k, -101 * k]; })];
    },
    ref: String.raw`int n;
cin >> n;
vector<pair<int, int>> v(n);
auto fix = [](int x, int y) {
    int g = __gcd(abs(x), abs(y));
    if (y < 0 || (y == 0 && x < 0)) g = -g;
    return make_pair(x / g, y / g);
};
for (auto &[x, y] : v) {
    cin >> x >> y;
    tie(x, y) = fix(x, y);
}
sort(v.begin(), v.end());
ll twice = 0;
for (auto [x, y] : v) {
    auto r = equal_range(v.begin(), v.end(), fix(-y, x));
    twice += r.second - r.first;
}
cout << twice / 2 << '\n';`,
  },
  {
    slug: 'heads-above-the-neighbours',
    title: 'Heads above the neighbours',
    level: 'medium',
    tags: ['probability', 'sorting', 'combinatorics'],
    text: String.raw`$n$ guests with known heights line up for a group photo in a completely random order; all $n!$ orders are equally likely. The photographer notices everybody who stands between two neighbours and is **strictly taller than both** of them. The two people at the ends of the row have only one neighbour and never count.

How many people does the photographer notice on average?`,
    input: String.raw`The first line contains $n$. The second line contains the heights $h_1, \dots, h_n$ in millimetres.`,
    output: String.raw`Print the expected number. A relative or absolute error of at most $10^{-6}$ is accepted.`,
    limits: String.raw`- $3 \le n \le 3 \cdot 10^4$
- $1 \le h_i \le 10^9$ (they are giants)`,
    checker: { type: 'float', tolerance: 1e-6 },
    editorial: String.raw`The events for different people depend on each other, but expected values add up regardless. So compute for each guest the probability of being noticed and sum these.

Let $s$ guests be strictly shorter than guest $i$. With probability $\frac{n-2}{n}$ guest $i$ does not stand at an end. Then the two neighbours are a random pair of the other $n - 1$ guests, and both are shorter with probability $\frac{s(s-1)}{(n-1)(n-2)}$. The product simplifies to

$$\frac{s(s-1)}{n(n-1)}.$$

After sorting, $s$ is the index of the first guest with the same height, so one pass with a pointer or a binary search per guest is enough: $O(n \log n)$.

If all heights are different, the sum is $\frac{n-2}{3}$: among three neighbours each is the tallest equally often. This nice shortcut is a trap, since guests of equal height hide each other. Counting guests who are not taller instead of strictly shorter goes wrong in the same place. Random simulation does not reach the required precision, and counting $s$ by comparing all pairs takes $9 \cdot 10^8$ steps.`,
    solve: (s) => {
      const [n, ...h] = nums(s) as [number, ...number[]];
      h.sort((a, b) => a - b);
      let [sum, first] = [0, 0];
      for (let i = 0; i < n; i++) {
        if (h[i] !== h[first]) first = i;
        sum += (first * (first - 1)) / (n * (n - 1));
      }
      return sum.toFixed(9);
    },
    brute: (s) => {
      const [n, ...h] = nums(s) as [number, ...number[]];
      let [seen, orders] = [0, 0];
      const go = (row: number[], left: number[]) => {
        if (!left.length) {
          orders++;
          for (let i = 1; i < n - 1; i++) if (row[i]! > row[i - 1]! && row[i]! > row[i + 1]!) seen++;
        }
        left.forEach((x, i) => go([...row, x], left.filter((_, j) => j !== i)));
      };
      go([], h);
      return (seen / orders).toFixed(9);
    },
    samples: [
      ['3\n1700 1850 1620\n', 'The tallest guest is in the middle in 2 of 6 orders.'],
      ['4\n5 5 3 3\n', 'A guest of height 5 is noticed when both guests of height 3 are the neighbours.'],
      ['5\n8 8 8 8 8\n'],
    ],
    small: (r) => {
      const n = r.int(3, 6);
      return line(n) + line(...r.ints(n, 1, r.pick([2, 3, 9])));
    },
    tests: (r) => {
      const n = 30_000;
      return ['3\n1 1 2\n', '3\n2 2 1\n', line(n) + line(...r.ints(n, 1, 1e9)), line(n) + line(...r.ints(n, 1, 3)), line(n) + line(...Array.from({ length: n }, (_, i) => n - i)), line(n) + line(...r.ints(n, 1, 200)), line(n) + line(...Array.from({ length: n }, (_, i) => (i === 77 ? 2 : 1))), line(100) + line(...r.ints(100, 1, 40))];
    },
    ref: String.raw`int n;
cin >> n;
map<int, ll> count;
for (int i = 0; i < n; i++) {
    int h;
    cin >> h;
    count[h]++;
}
ll shorter = 0;
long double sum = 0;
for (auto [h, c] : count) {
    sum += (long double)c * shorter * (shorter - 1);
    shorter += c;
}
cout << fixed << setprecision(10) << sum / n / (n - 1) << '\n';`,
  },
  {
    slug: 'stamped-side-by-side',
    title: 'Stamped side by side',
    level: 'hard',
    tags: ['number theory', 'math'],
    text: String.raw`An office stamp prints the number $w$. Pressing it $k$ times side by side, without gaps, gives one long number. For example, the stamp 27 pressed three times gives 272727.

An idle clerk wants to know how often he has to press the stamp at least until the long number is divisible by $n$. Tell him, or tell him that it will never happen.`,
    input: 'One line with two integers $w$ and $n$, without leading zeros.',
    output: String.raw`Print the smallest $k \ge 1$, or ${'`-1`'} if no number of presses is enough.`,
    limits: String.raw`- $1 \le w \le 9999$
- $1 \le n \le 10^9$`,
    editorial: String.raw`Let $w$ have $\ell$ digits and $T = 10^\ell$. After $k$ presses the number is $w(1 + T + \dots + T^{k-1}) = w \frac{T^k - 1}{T - 1}$. It is divisible by $n$ exactly when $n(T-1)$ divides $w (T^k - 1)$. Cancel the common factor: with

$$m = \frac{n (T-1)}{\gcd(w, \, n(T-1))}$$

the condition is $T^k \equiv 1 \pmod m$. So we look for the multiplicative order of $T$ modulo $m$.

If $T$ and $m$ share a factor (2 or 5), no power of $T$ is ever 1 and the answer is $-1$. Otherwise the order divides $\varphi(m)$ by Euler's theorem. Factor $m < 10^{13}$ by trial division, compute $\varphi(m)$, factor that as well, and start with $k = \varphi(m)$: while $k$ can be divided by one of its primes $q$ and $T^{k/q} \equiv 1$ still holds, divide. What remains is the order. Products reach $10^{26}$, so 128-bit multiplication is needed.

Appending one stamp after another and tracking the remainder is right, but may take almost $n$ presses, that is $10^9$ slow divisions. Working modulo $n$ only, without the factor $T - 1$, gives wrong answers as soon as $n$ and $T - 1$ share a factor.`,
    solve: (s) => {
      const [w, n] = nums(s) as [number, number];
      const T = 10 ** String(w).length;
      const m = (n * (T - 1)) / gcd(w, n * (T - 1));
      if (m % 2 === 0 || m % 5 === 0) return '-1';
      // The order modulo m is the least common multiple of the orders modulo its prime powers.
      let k = 1n;
      for (const [p, e] of factor(m)) {
        const mod = BigInt(p) ** BigInt(e);
        let o = (mod / BigInt(p)) * BigInt(p - 1);
        for (const q of [p, ...factor(p - 1).map((f) => f[0])].map(BigInt)) while (o % q === 0n && powBig(BigInt(T), o / q, mod) === 1n) o /= q;
        k = (k / gcdBig(k, o)) * o;
      }
      return String(k);
    },
    brute: (s) => {
      const [w, n] = nums(s) as [number, number];
      const T = 10 ** String(w).length;
      let x = 0;
      for (let k = 1; k <= n; k++) {
        x = (x * T + w) % n;
        if (x === 0) return String(k);
      }
      return '-1';
    },
    samples: [
      ['27 13\n', '$272727 = 13 \\cdot 20979$, while 27 and 2727 are not divisible by 13.'],
      ['5 10\n', 'The number always ends in 5.'],
      ['12 4\n'],
    ],
    small: (r) => line(r.pick([r.int(1, 9), r.int(1, 99), r.int(1, 9999)]), r.int(1, 400)),
    tests: () => ['1 1\n', '1 999999937\n', '7 999999929\n', '10 999999893\n', '9999 999999883\n', '1234 387420489\n', '3 1000000000\n', '2000 1000\n', '9998 999999999\n', '17 893871739\n', '101 999950883\n', '64 536870912\n', '999 999000999\n', '8 777777777\n'],
    helpers: String.raw`using big = __int128;
vector<ll> primes(ll x) {
    vector<ll> r;
    for (ll p = 2; p * p <= x; p++) if (x % p == 0) {
        r.push_back(p);
        while (x % p == 0) x /= p;
    }
    if (x > 1) r.push_back(x);
    return r;
}`,
    ref: String.raw`ll w, n;
cin >> w >> n;
ll t = 10;
while (t <= w) t *= 10;
ll m = n * (t - 1);
m /= __gcd(m, w);
if (m % 2 == 0 || m % 5 == 0) {
    cout << -1 << '\n';
    return 0;
}
auto one = [&](ll e) {
    big r = 1, a = t % m;
    for (; e; e >>= 1, a = a * a % m) if (e & 1) r = r * a % m;
    return r % m == 1 % m;
};
ll k = m;
for (ll p : primes(m)) k = k / p * (p - 1);
for (ll q : primes(k)) while (k % q == 0 && one(k / q)) k /= q;
cout << k << '\n';`,
  },
  {
    slug: 'the-restless-night-guard',
    title: 'The restless night guard',
    level: 'hard',
    tags: ['combinatorics', 'math'],
    text: String.raw`A museum corridor has $w$ rooms in a row, numbered $1$ to $w$. The night guard starts his shift in room $x$. Every minute he must walk into a neighbouring room, to the left or to the right; he never stays where he is, and there are walls at both ends of the corridor. After exactly $n$ minutes his shift ends in room $y$.

How many different walks are possible?`,
    input: 'One line with four integers $w$, $x$, $y$ and $n$.',
    output: String.raw`Print the number of walks modulo $1\,000\,000\,007$.`,
    limits: String.raw`- $1 \le w \le 10^6$
- $1 \le x, y \le w$
- $1 \le n \le 10^6$`,
    editorial: String.raw`Without walls a walk from $x$ to $y$ needs $\frac{n + y - x}{2}$ steps to the right, so there are $N(y - x) = \binom{n}{(n+y-x)/2}$ walks, or 0 if the parity is wrong. We must remove those that touch the forbidden places $0$ and $W = w + 1$.

With one wall at 0, reflect the part of a bad walk up to its first visit of 0: bad walks correspond to all walks from $-x$ to $y$, and there are $N(y + x)$. With two walls, subtracting the bad walks for each wall removes too much, because some walks touch both. Those have to be added again, then walks touching the walls in the order 0, $W$, 0 subtracted, and so on. Each further reflection moves the start by $2W$ in total, and everything collects to

$$\sum_{j} N(y - x + 2jW) - N(y + x + 2jW)$$

over all integers $j$. Only terms with a distance of at most $n$ are not zero, so there are about $n / W$ of them, each $O(1)$ with precomputed factorials.

A table over minutes and rooms takes $n \cdot w$ up to $10^{12}$ steps. Stopping after the first correction for each wall is the typical wrong answer; it only shows up when the walk is long compared with the corridor.`,
    solve: (s) => {
      const [w, x, y, n] = nums(s) as [number, number, number, number];
      const C = binomials(n);
      const N = (d: number) => ((n + d) % 2 ? 0 : C(n, (n + d) / 2));
      const W = 2 * (w + 1);
      let sum = 0;
      for (let j = -Math.ceil(n / W) - 1; j * W <= n + W; j++) sum = (sum + N(y - x + j * W) - N(y + x + j * W) + P) % P;
      return String(sum);
    },
    brute: (s) => {
      const [w, x, y, n] = nums(s) as [number, number, number, number];
      let ways: number[] = Array.from({ length: w + 2 }, (_, i) => (i === x ? 1 : 0));
      for (let t = 0; t < n; t++) ways = ways.map((_, i) => (i < 1 || i > w ? 0 : (ways[i - 1]! + ways[i + 1]!) % P));
      return String(ways[y]);
    },
    samples: [
      ['3 1 3 4\n', 'He can go 1, 2, 1, 2, 3 or 1, 2, 3, 2, 3.'],
      ['5 2 2 3\n', 'After an odd number of minutes he cannot be back.'],
      ['1 1 1 1\n', 'There is no neighbouring room.'],
    ],
    small: (r) => {
      const w = r.int(1, 7);
      return line(w, r.int(1, w), r.int(1, w), r.int(1, 30));
    },
    tests: () => ['1 1 1 1000000\n', '2 1 2 999999\n', '3 2 2 1000000\n', '1000000 1 1000000 999999\n', '1000000 500000 500000 1000000\n', '1000 1 1000 999999\n', '997 498 3 999999\n', '10000 5000 7000 1000000\n', '100000 100000 1 999999\n', '1000000 1 2 999999\n', '700 350 351 1000000\n'],
    helpers: POWER,
    ref: String.raw`ll w, x, y, n;
cin >> w >> x >> y >> n;
if ((n + x + y) % 2) {
    cout << 0 << '\n';
    return 0;
}
vector<ll> f(n + 1, 1), g(n + 1);
for (int i = 1; i <= n; i++) f[i] = f[i - 1] * i % M;
g[n] = power(f[n], M - 2);
for (int i = n; i; i--) g[i - 1] = g[i] * i % M;
// Steps to the right modulo w + 1 decide whether a free walk counts as good, bad or not at all.
ll good = ((n + y - x) / 2) % (w + 1);
ll bad = (((n - y - x) / 2) % (w + 1) + w + 1) % (w + 1);
ll sum = 0;
for (ll k = good; k <= n; k += w + 1) sum += f[n] * g[k] % M * g[n - k] % M;
for (ll k = bad; k <= n; k += w + 1) sum += M - f[n] * g[k] % M * g[n - k] % M;
cout << sum % M << '\n';`,
  },
];
