import { nums } from '../kit';
import { line, type LibraryProblem } from './define';

const P = 1_000_000_007n;
const bigs = (s: string) => s.trim().split(/\s+/).map(BigInt);
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

export const math4: LibraryProblem[] = [
  {
    slug: 'pills-through-the-night',
    title: 'Pills through the night',
    level: 'easy',
    tags: ['math', 'number theory', 'simulation'],
    text: String.raw`A patient has to take $n$ pills. He takes the first one at $h$ o'clock and then one more every $k$ hours, so with $h = 20$ and $k = 5$ the pills are due at 20:00, 1:00, 6:00 and so on.

He sleeps every night from $s$ o'clock until $e$ o'clock. A pill due at $s$ or later but **before** $e$ wakes him up; one due exactly at $e$ does not, as he is getting up anyway. The sleep may or may not go past midnight: $s = 22$, $e = 6$ means the hours 22, 23, 0, 1, 2, 3, 4 and 5.

How many of the $n$ pills wake him up?`,
    input: 'One line with five integers $h$, $k$, $n$, $s$ and $e$.',
    output: 'Print the number of pills that wake him up.',
    limits: String.raw`- $0 \le h, s, e \le 23$, $s \ne e$
- $1 \le k \le 10^9$
- $1 \le n \le 10^{15}$`,
    editorial: String.raw`Only the hour of the day matters, and pill number $i$ (counted from 0) is due at hour $(h + ik) \bmod 24$. After 24 pills the clock has moved on by $24k$ hours, a whole number of days, so the hours repeat with period 24, whatever $k$ is.

So simulate 24 pills and count how many of them fall into the sleep, say $c$. The $n$ pills consist of $\lfloor n / 24 \rfloor$ such rounds and a rest of $n \bmod 24$ pills, which behaves like the start of a round. The answer is $c \cdot \lfloor n/24 \rfloor$ plus the count for the rest.

To test whether hour $t$ belongs to the sleep, it helps to move the clock so that the sleep starts at 0: $t$ is in it when $(t - s) \bmod 24 < (e - s) \bmod 24$. That saves the case distinction for sleeps that go past midnight, where the simple test $s \le t < e$ is never true. In languages where the remainder of a negative number is negative, add 24 first.

A loop over all pills is far too slow for $n = 10^{15}$.`,
    solve: (s) => {
      const [h, k, n, from, to] = nums(s) as [number, number, number, number, number];
      let c = 0;
      for (let i = 0; i < 24; i++) if (((h + i * k - from + 24) % 24) < (to - from + 24) % 24) c += Math.floor((n + 23 - i) / 24);
      return String(c);
    },
    brute: (s) => {
      const [h, k, n, from, to] = nums(s) as [number, number, number, number, number];
      let c = 0;
      for (let i = 0, t = h; i < n; i++, t = (t + k) % 24) if (from < to ? t >= from && t < to : t >= from || t < to) c++;
      return String(c);
    },
    samples: [
      ['20 5 6 22 6\n', 'The pills are due at 20, 1, 6, 11, 16 and 21 o\'clock. Only the second one wakes him up.'],
      ['0 24 1000 0 1\n', 'Every pill is due at midnight.'],
      ['13 1 24 13 12\n'],
    ],
    small: (r) => {
      const s = r.int(0, 23);
      return line(r.int(0, 23), r.int(1, 60), r.int(1, 100), s, (s + r.int(1, 23)) % 24);
    },
    tests: () => ['5 7 1 5 6\n', '6 7 1 5 6\n', '23 1000000000 1000000000000000 23 0\n', '0 1 1000000000000000 0 23\n', '7 999999999 999999999999999 21 5\n', '12 48 1000000000000000 1 12\n', '3 18 999999999999991 22 7\n', '8 10 123456789012345 9 17\n', '0 999999983 1000000000000000 14 13\n'],
    ref: String.raw`ll h, k, n, s, e, round = 0, rest = 0;
cin >> h >> k >> n >> s >> e;
ll t = h;
for (int i = 0; i < 24; i++) {
    bool asleep = s < e ? s <= t && t < e : t >= s || t < e;
    if (asleep) {
        round++;
        if (i < n % 24) rest++;
    }
    t = (t + k) % 24;
}
cout << n / 24 * round + rest << '\n';`,
  },
  {
    slug: 'born-on-the-rarest-day',
    title: 'Born on the rarest day',
    level: 'easy',
    tags: ['math', 'simulation', 'binary search'],
    text: String.raw`A vampire was born on 29 February of the year $y$. He insists on celebrating his birthday only on a real 29 February, which exists only in leap years. A year is a leap year if it is divisible by 4, except for those divisible by 100, which are leap years only if they are divisible by 400 as well. So 2000 and 2024 are leap years, 1900 and 2100 are not.

Vampires live long, and the calendar never changes. In which year does he celebrate for the $k$-th time? The day of his birth is not a celebration.`,
    input: 'One line with two integers $y$ and $k$.',
    output: 'Print the year of the $k$-th celebration.',
    limits: String.raw`- $4 \le y \le 10^9$, and $y$ is a leap year
- $1 \le k \le 10^{15}$`,
    editorial: String.raw`Usually the next celebration is 4 years later, but at most turns of a century he has to wait 8 years. So $y + 4k$ is only right for short lives.

The rule repeats every 400 years: such a period contains $100 - 4 + 1 = 97$ leap years, no matter where it starts. So $\lfloor k / 97 \rfloor$ whole periods can be skipped at once, each worth 400 years. Fewer than 97 celebrations remain, and they are found by simply stepping through the years. If the remainder is 0, he celebrates in the last year reached, which is a leap year because $y$ was one.

Alternatively, count the leap years up to year $z$ as $\lfloor z/4 \rfloor - \lfloor z/100 \rfloor + \lfloor z/400 \rfloor$ and binary search the first $z$ where this count exceeds the one for $y$ by $k$. The answer is about $4.12 \cdot 10^{15}$ at most and needs 64 bits.

Stepping through all the years is hopeless for $k = 10^{15}$, and so is correcting $y + 4k$ just once, because the added years contain new exceptions.`,
    solve: (s) => {
      const [y, k] = nums(s) as [number, number];
      let year = y + 400 * Math.floor(k / 97);
      for (let left = k % 97; left; ) {
        year += 4;
        if (year % 100 || year % 400 === 0) left--;
      }
      return String(year);
    },
    brute: (s) => {
      const [y, k] = nums(s) as [number, number];
      let [year, seen] = [y, 0];
      while (seen < k) {
        year++;
        if (new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1) seen++;
      }
      return String(year);
    },
    samples: [
      ['1892 3\n', 'He celebrates in 1896, 1904 and 1908. The year 1900 was not a leap year.'],
      ['1996 1\n', '2000 is divisible by 400.'],
      ['2024 97\n'],
    ],
    small: (r) => {
      for (;;) {
        const y = 4 * r.int(30, 700);
        if (y % 100 || y % 400 === 0) return line(y, r.int(1, 250));
      }
    },
    tests: () => ['4 1\n', '96 1\n', '396 1\n', '1000000000 1000000000000000\n', '4 1000000000000000\n', '999999996 999999999999999\n', '2096 24\n', '400 96\n', '1600 9700000000000\n', '2020 97000000000001\n', '1896 96999999999999\n'],
    ref: String.raw`ll y, k;
cin >> y >> k;
auto leaps = [](ll z) { return z / 4 - z / 100 + z / 400; };
ll lo = y, hi = y + 8 * k;
while (lo < hi) {
    ll m = (lo + hi) / 2;
    if (leaps(m) - leaps(y) >= k) hi = m;
    else lo = m + 1;
}
cout << lo << '\n';`,
  },
  {
    slug: 'an-even-number-of-lights',
    title: 'An even number of lights',
    level: 'easy',
    tags: ['bit manipulation', 'math'],
    text: String.raw`Aboard a spaceship the cabin numbers are shown in binary by a row of small lights, a lit one for each 1 and a dark one for each 0. Cabin 11 has the number $1011_2$ and thus three lit lights.

A superstitious passenger only accepts cabins with an **even** number of lit lights. How many of the cabins from number $l$ to number $r$, both included, would he accept? Zero is an even number, too.`,
    input: 'One line with two integers $l$ and $r$.',
    output: 'Print the number of cabins he accepts.',
    limits: String.raw`- $0 \le l \le r \le 10^{18}$`,
    editorial: String.raw`Write down the numbers of lit lights for $0, 1, 2, 3, 4, 5, \dots$ and look at them in pairs $2m$, $2m + 1$. Both have the same binary digits except for the last one, so exactly one of the two has an even number of ones. Every such pair contributes exactly one accepted cabin.

Let $f(n)$ be the number of accepted cabins among $0, \dots, n - 1$. If $n$ is even, these are $n/2$ whole pairs and $f(n) = n/2$. If $n$ is odd, the last number $n - 1$ has lost its partner: $f(n) = \frac{n-1}{2}$, plus 1 if $n - 1$ has an even number of ones. The answer is $f(r+1) - f(l)$.

Half of the length of the range is a good guess but not always right: at both ends a number may be separated from its partner. This also shows that the answer differs from the half by at most 1. A loop over all cabins would need $10^{18}$ steps. Use 64-bit integers, and a 64-bit version of the function that counts ones.`,
    solve: (s) => {
      const [l, r] = bigs(s) as [bigint, bigint];
      // Bit by bit: numbers below n that agree with n above bit i and have a 0 where n has a 1.
      const f = (n: bigint) => {
        let [c, odd] = [0n, false];
        for (let i = 62n; i >= 0n; i--) {
          if (!((n >> i) & 1n)) continue;
          c += i ? 1n << (i - 1n) : odd ? 0n : 1n;
          odd = !odd;
        }
        return c;
      };
      return String(f(r + 1n) - f(l));
    },
    brute: (s) => {
      const [l, r] = nums(s) as [number, number];
      let c = 0;
      for (let x = l; x <= r; x++) if (x.toString(2).replaceAll('0', '').length % 2 === 0) c++;
      return String(c);
    },
    samples: [
      ['4 10\n', 'He accepts 5, 6, 9 and 10.'],
      ['0 0\n'],
      ['7 8\n', 'These two are not partners: 7 has three lit lights and 8 has one.'],
    ],
    small: (r) => {
      const l = r.int(0, 300);
      return line(l, l + r.int(0, 60));
    },
    tests: () => ['1 1\n', '3 3\n', '0 1000000000000000000\n', '1000000000000000000 1000000000000000000\n', '999999999999999999 1000000000000000000\n', '576460752303423487 576460752303423488\n', '1 999999999999999999\n', '123456789012345678 876543210987654321\n', '4294967295 4294967297\n', '864691128455135231 864691128455135232\n'],
    ref: String.raw`ll l, r;
cin >> l >> r;
auto f = [](ll n) { return n / 2 + (n % 2 && __builtin_popcountll(n - 1) % 2 == 0); };
cout << f(r + 1) - f(l) << '\n';`,
  },
  {
    slug: 'the-third-tent-pole',
    title: 'The third tent pole',
    level: 'easy',
    tags: ['geometry', 'math', 'binary search'],
    text: String.raw`The front of a tent is a triangle of three poles, and it only stands firmly in the wind if this triangle is **acute**, which means that all three angles are smaller than 90 degrees.

You already have two poles of lengths $a$ and $b$ and look for the third one in a shop that sells every whole number of decimetres. How many lengths $c$ are suitable? Answer this for several pairs of poles.`,
    input: String.raw`The first line contains the number of pairs $q$. Each of the next $q$ lines contains two integers $a$ and $b$.`,
    output: 'For each pair print one line with the number of integers $c$ for which the sides $a$, $b$, $c$ form an acute triangle.',
    limits: String.raw`- $1 \le q \le 1000$
- $1 \le a, b \le 10^9$`,
    editorial: String.raw`Let $a \ge b$. By Pythagoras an angle is smaller than 90 degrees exactly when the square of the opposite side is smaller than the sum of the other two squares. For the angle opposite $c$ this means $c^2 < a^2 + b^2$, for the one opposite $a$ it means $a^2 < b^2 + c^2$, that is $c^2 > a^2 - b^2$. The angle opposite the shorter side $b$ is then fine by itself.

There is no need to check the triangle inequality separately: $c^2 < a^2 + b^2 < (a+b)^2$ and $c^2 > a^2 - b^2 \ge (a-b)^2$.

So count the integers $c \ge 1$ with $a^2 - b^2 < c^2 < a^2 + b^2$. With $\operatorname{root}(x) = \lfloor \sqrt x \rfloor$ the answer is $\operatorname{root}(a^2 + b^2 - 1) - \operatorname{root}(a^2 - b^2)$.

The squares reach $2 \cdot 10^{18}$. A double cannot hold such numbers exactly, so correct the floating point root by comparing squares in 64-bit integers, or find it by binary search. Ignoring the lower bound is the usual mistake: if $c$ is too short, the angle opposite $a$ becomes obtuse.`,
    solve: (s) => {
      const root = (x: bigint) => {
        let r = BigInt(Math.floor(Math.sqrt(Number(x))));
        while (r * r > x) r--;
        while ((r + 1n) * (r + 1n) <= x) r++;
        return r;
      };
      const [q, ...v] = bigs(s) as [bigint, ...bigint[]];
      return Array.from({ length: Number(q) }, (_, i) => {
        const [x, y] = [v[2 * i]! ** 2n, v[2 * i + 1]! ** 2n];
        return root(x + y - 1n) - root(x > y ? x - y : y - x);
      }).join('\n');
    },
    brute: (s) => {
      const [q, ...v] = nums(s) as [number, ...number[]];
      return Array.from({ length: q }, (_, i) => {
        let k = 0;
        for (let c = 1; c < v[2 * i]! + v[2 * i + 1]!; c++) {
          const [x, y, z] = [v[2 * i]!, v[2 * i + 1]!, c].sort((a, b) => a - b) as [number, number, number];
          if (x + y > z && x * x + y * y > z * z) k++;
        }
        return k;
      }).join('\n');
    },
    samples: [
      ['3\n3 4\n5 5\n1 9\n', 'For 3 and 4 only $c = 3$ and $c = 4$ work; $c = 5$ gives a right angle. For 5 and 5 everything from 1 to 7 works. For 1 and 9 only $c = 9$ does.'],
    ],
    small: (r) => {
      const q = r.int(1, 4);
      return line(q) + Array.from({ length: q }, () => line(r.int(1, 40), r.int(1, 40))).join('');
    },
    tests: (r) => {
      const make = (rows: number[][]) => line(rows.length) + rows.map((x) => line(...x)).join('');
      const grid: number[][] = [];
      for (let a = 1; a <= 31; a++) for (let b = 1; b <= 31; b++) grid.push([a, b]);
      return [
        '1\n1 1\n',
        '2\n1000000000 1000000000\n1000000000 1\n',
        '4\n600000000 800000000\n1000000000 600000000\n999999999 1000000000\n1 1000000000\n',
        make(grid),
        make(Array.from({ length: 1000 }, () => [r.int(9e8, 1e9), r.int(9e8, 1e9)])),
        make(Array.from({ length: 1000 }, () => [r.int(1, 1e9), r.int(1, 1e5)])),
        // Pythagorean triples, where rounding decides about the borders.
        make(Array.from({ length: 1000 }, () => {
          const [m, n] = [r.int(15_000, 22_000), r.int(1, 14_999)];
          return r.int(0, 1) ? [m * m - n * n, 2 * m * n] : [m * m + n * n, 2 * m * n];
        })),
      ];
    },
    ref: String.raw`int q;
cin >> q;
// The smallest c >= 0 whose square is at least x.
auto first = [](ll x) {
    ll lo = 0, hi = 1500000000;
    while (lo < hi) {
        ll m = (lo + hi) / 2;
        if (m * m >= x) hi = m;
        else lo = m + 1;
    }
    return lo;
};
while (q--) {
    ll a, b;
    cin >> a >> b;
    cout << first(a * a + b * b) - first(abs(a * a - b * b) + 1) << '\n';
}`,
  },
  {
    slug: 'proper-shares-of-gold',
    title: 'Proper shares of gold',
    level: 'medium',
    tags: ['game theory', 'number theory', 'bit manipulation'],
    text: String.raw`Mira and Otto, two very polite pirates, play for the captain's hat. There are $n$ piles of gold coins, pile $i$ with $a_i$ coins. They take turns, and Mira begins.

In a turn a pirate chooses one pile with $x$ coins and takes $d$ coins from it, where $d \ge 1$ must be a divisor of $x$ and **smaller** than $x$. From a pile of 12 one may take 1, 2, 3, 4 or 6 coins. A pile with a single coin cannot be touched any more. Whoever cannot make a move loses.

Both play perfectly. Who gets the hat?`,
    input: String.raw`The first line contains $n$. The second line contains $a_1, \dots, a_n$.`,
    output: 'Print `Mira` or `Otto`.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $1 \le a_i \le 10^9$`,
    editorial: String.raw`The piles are independent games, so by the Sprague-Grundy theorem each pile $x$ has a value $G(x)$, the smallest non-negative integer that is not the value of any position reachable from it, and Mira wins exactly when the XOR of all values is not 0.

Values cannot be computed one by one up to $10^9$, but a small table shows a pattern: $0, 1, 0, 2, 0, 1, 0, 3, \dots$ It is the number of times 2 divides $x$.

Proof by induction. Let $x = 2^t u$ with $u$ odd. A divisor is $d = 2^s v$ with $s \le t$ and $v$ odd. If $s < t$, then $x - d$ is divisible by 2 exactly $s$ times, and $d = 2^s$ shows that each value $0, \dots, t - 1$ can be reached. If $s = t$, then $x - d = 2^t (u - v)$, where $u - v$ is even and positive, so its value is larger than $t$. The value $t$ itself is never reached, so $G(x) = t$.

XOR the numbers of trailing zero bits: $O(n)$. Looking only at whether the piles are odd or even solves the game with one pile but fails with two, for example for piles of 2 and 4.`,
    solve: (s) => {
      let x = 0;
      for (let a of nums(s).slice(1)) {
        let t = 0;
        for (; a % 2 === 0; a /= 2) t++;
        x ^= t;
      }
      return x ? 'Mira' : 'Otto';
    },
    brute: (s) => {
      const memo = new Map<string, boolean>();
      const wins = (a: number[]): boolean => {
        const key = a.sort((x, y) => x - y).join();
        const known = memo.get(key);
        if (known !== undefined) return known;
        let win = false;
        for (let i = 0; i < a.length && !win; i++) for (let d = 1; d < a[i]! && !win; d++) if (a[i]! % d === 0 && !wins(a.map((x, j) => (j === i ? x - d : x)))) win = true;
        memo.set(key, win);
        return win;
      };
      return wins(nums(s).slice(1)) ? 'Mira' : 'Otto';
    },
    samples: [
      ['2\n2 4\n', 'Mira takes 2 coins from the second pile. Then both piles have 2 coins, and she repeats whatever Otto does.'],
      ['3\n1 9 15\n', 'With three odd piles every move of Mira makes one pile even, and Otto can answer.'],
    ],
    small: (r) => {
      const n = r.int(1, 3);
      return line(n) + line(...r.ints(n, 1, n === 3 ? 12 : 30));
    },
    tests: (r) => {
      const odd = (hi: number) => 2 * r.int(0, Math.floor((hi - 1) / 2)) + 1;
      const lost = (n: number) => {
        for (;;) {
          const a = r.ints(n - 1, 1, 1e9);
          const x = a.reduce((v, y) => v ^ (31 - Math.clz32(y & -y)), 0);
          if (x < 28) return line(n) + line(...a, 2 ** x * odd(Math.floor(1e9 / 2 ** x)));
        }
      };
      return ['1\n1\n', '1\n1000000000\n', '1\n999999999\n', '3\n2 4 8\n', '3\n536870912 1 536870912\n', '4\n6 12 24 1\n', lost(5), lost(1000), lost(30_000), lost(29_999), line(30_000) + line(...r.ints(30_000, 9e8, 1e9))];
    },
    ref: String.raw`int n, x = 0;
cin >> n;
while (n--) {
    int a;
    cin >> a;
    x ^= __builtin_ctz(a);
}
cout << (x ? "Mira" : "Otto") << '\n';`,
  },
  {
    slug: 'round-numbers-of-committees',
    title: 'Round numbers of committees',
    level: 'medium',
    tags: ['number theory', 'combinatorics', 'math'],
    text: String.raw`A club with $n$ members elects a committee of exactly $k$ of them. The secretary, a fan of round numbers, computes in how many ways the committee can be chosen and writes this number down in base $b$.

With how many zeros does it end?`,
    input: 'One line with three integers $n$, $k$ and $b$.',
    output: 'Print the number of zeros at the end of the number of possible committees, written in base $b$.',
    limits: String.raw`- $1 \le n \le 10^{18}$
- $0 \le k \le n$
- $2 \le b \le 10^9$`,
    editorial: String.raw`A number ends in $z$ zeros in base $b$ when it is divisible by $b^z$ but not by $b^{z+1}$. So we need to know how often each prime of $b$ divides $\binom{n}{k} = \frac{n!}{k!\,(n-k)!}$.

By Legendre's formula a prime $p$ divides $n!$ exactly $\lfloor n/p \rfloor + \lfloor n/p^2 \rfloor + \dots$ times. Compute this for $n$, $k$ and $n - k$ and subtract: $v_p = L_p(n) - L_p(k) - L_p(n-k)$. (By Kummer's theorem this is also the number of carries when $k$ and $n - k$ are added in base $p$.) If $b$ contains $p$ with exponent $e$, this prime allows $\lfloor v_p / e \rfloor$ zeros. The answer is the minimum over all primes of $b$.

Factoring $b$ by trial division takes $\sqrt b \approx 31623$ steps, and each sum has at most 60 terms.

Typical mistakes: looking only at the largest prime of $b$, which is wrong for bases such as $8$ or $12$ where the exponents matter; dividing the sum before subtracting; and an overflow of $p^i$ when it is computed up to beyond $10^{18}$. Dividing $n$ by $p$ repeatedly avoids the last one.`,
    solve: (s) => {
      const [n, k, base] = bigs(s) as [bigint, bigint, bigint];
      const L = (x: bigint, p: bigint) => {
        let c = 0n;
        for (x /= p; x; x /= p) c += x;
        return c;
      };
      let best = -1n;
      for (let p = 2n, b = base; b > 1n; p++) {
        if (p * p > b) p = b;
        let e = 0n;
        for (; b % p === 0n; b /= p) e++;
        if (!e) continue;
        const z = (L(n, p) - L(k, p) - L(n - k, p)) / e;
        if (best < 0n || z < best) best = z;
      }
      return String(best);
    },
    brute: (s) => {
      const [n, k, b] = bigs(s) as [bigint, bigint, bigint];
      let c = 1n;
      for (let i = 1n; i <= k; i++) c = (c * (n - i + 1n)) / i;
      let z = 0;
      for (; c % b === 0n; c /= b) z++;
      return String(z);
    },
    samples: [
      ['10 3 2\n', 'There are 120 committees, and $120 = 1111000_2$.'],
      ['10 3 12\n', '$120 = 10 \\cdot 12$, written A0 in base 12.'],
      ['7 7 5\n', 'There is one committee.'],
    ],
    small: (r) => {
      const n = r.int(1, 70);
      return line(n, r.int(0, n), r.pick([2, 3, 4, 6, 8, 12, r.int(2, 40)]));
    },
    tests: () => ['1 0 2\n', '1000000000000000000 500000000000000000 2\n', '576460752303423488 1 536870912\n', '576460752303423488 288230376151711745 4\n', '1000000000000000000 1 10\n', '1000000000000000000 999999999999999999 1000000000\n', '999999874000003969 999999937 999999937\n', '1000000000000000000 333333333333333333 6\n', '864691128455135232 123456789123456789 24\n', '850000000000000000 77777777777777777 30\n', '1000000000000000000 123123123123123123 735134400\n'],
    ref: String.raw`ll n, k, b;
cin >> n >> k >> b;
ll best = LLONG_MAX;
auto use = [&](ll p, int e) {
    // Kummer: carries when k and n - k are added in base p.
    ll x = k, y = n - k, carry = 0, c = 0;
    while (x || y || carry) {
        carry = x % p + y % p + carry >= p;
        c += carry;
        x /= p;
        y /= p;
    }
    best = min(best, c / e);
};
for (ll p = 2; p * p <= b; p++) {
    int e = 0;
    while (b % p == 0) b /= p, e++;
    if (e) use(p, e);
}
if (b > 1) use(b, 1);
cout << best << '\n';`,
  },
  {
    slug: 'gear-stages',
    title: 'Gear stages',
    level: 'medium',
    tags: ['number theory', 'math'],
    text: String.raw`A maker of music boxes slows down a motor with gear stages. One stage divides the speed by a whole number of his choice from $1$ to $p$; larger wheels do not fit into the box. He can put as many stages one after another as he likes, and their factors multiply: stages with the factors 6 and 10 slow the motor down 60 times.

For how many whole numbers $x$ from $l$ to $r$, both included, can he build a gear that slows the motor down exactly $x$ times?`,
    input: 'One line with three integers $l$, $r$ and $p$.',
    output: 'Print how many of the factors can be built.',
    limits: String.raw`- $1 \le l \le r \le 10^{12}$
- $r - l \le 5 \cdot 10^5$
- $1 \le p \le 10^6$`,
    editorial: String.raw`When is $x$ a product of numbers up to $p$? A prime factor $q$ of $x$ has to divide one of the stages, so $q \le p$. Conversely, if all prime factors are at most $p$, use one stage for each of them. So we count the $x$ whose prime factors are all at most $p$; the number 1 always counts.

Factoring each $x$ separately costs up to $10^6$ divisions, times $5 \cdot 10^5$ numbers. Turn it around, as in the sieve of Eratosthenes. Find all primes $q \le p$. Keep an array with the numbers $l, \dots, r$, and for each prime walk through its multiples in the range, starting at $\lceil l/q \rceil \cdot q$, and divide $q$ out as often as possible. In the end $x$ can be built exactly when its entry has become 1. A large prime factor, above $p$, simply stays.

All primes together have about $(r - l) \ln \ln p$ multiples in the range, plus one step per prime, so this is fast.

Do not stop at the primes up to $\sqrt r$ and accept the rest, since the rest may be a prime larger than $p$. For $p < 10^6$ it is enough to sieve up to $p$.`,
    solve: (s) => {
      const [l, r, p] = nums(s) as [number, number, number];
      const composite = new Uint8Array(p + 1);
      // The part of each number that small primes explain, built up by multiplication.
      const part = new Float64Array(r - l + 1).fill(1);
      for (let q = 2; q <= p; q++) {
        if (composite[q]) continue;
        for (let m = q * q; m <= p; m += q) composite[m] = 1;
        for (let power = q; power <= r; power *= q) for (let m = Math.ceil(l / power) * power; m <= r; m += power) part[m - l]! *= q;
      }
      return String(part.reduce((c, x, i) => c + (x === l + i ? 1 : 0), 0));
    },
    brute: (s) => {
      const [l, r, p] = nums(s) as [number, number, number];
      const built = new Set([1]);
      for (const x of built) for (let f = 2; f <= p; f++) if (x * f <= r) built.add(x * f);
      return String([...built].filter((x) => x >= l).length);
    },
    samples: [
      ['10 16 5\n', 'He can build $10 = 2 \\cdot 5$, $12 = 3 \\cdot 4$, $15 = 3 \\cdot 5$ and $16 = 4 \\cdot 4$.'],
      ['1 9 1\n', 'Stages with factor 1 change nothing, so only $x = 1$ is possible.'],
    ],
    small: (r) => {
      const l = r.int(1, 300);
      return line(l, l + r.int(0, 80), r.int(1, 30));
    },
    tests: () => ['1 1 1\n', '1000000000000 1000000000000 5\n', '1000000000000 1000000000000 4\n', '999999500000 1000000000000 1000000\n', '999999500000 1000000000000 1000\n', '1 500001 700\n', '1 500001 1000000\n', '999961946176 999962446176 999979\n', '999961946176 999962446176 999983\n', '549755800000 549756300000 40\n', '500000000000 500000500000 99991\n'],
    ref: String.raw`ll l, r, p;
cin >> l >> r >> p;
vector<bool> composite(p + 1);
vector<ll> rest(r - l + 1);
iota(rest.begin(), rest.end(), l);
for (ll q = 2; q <= p; q++) {
    if (composite[q]) continue;
    for (ll m = q * q; m <= p; m += q) composite[m] = true;
    for (ll m = (l + q - 1) / q * q; m <= r; m += q)
        while (rest[m - l] % q == 0) rest[m - l] /= q;
}
cout << count(rest.begin(), rest.end(), 1) << '\n';`,
  },
  {
    slug: 'months-that-begin-on-market-day',
    title: 'Months that begin on market day',
    level: 'medium',
    tags: ['number theory', 'math'],
    text: String.raw`On a distant planet every month has exactly $d$ days and every week has $w$ days, numbered $0$ to $w - 1$. Weeks run on without a break, regardless of where a month ends. The first day of month 1 is a day number $0$ of its week.

Day number $m$ of every week is market day, and a month that **begins** on a market day is said to bring good business. How many of the first $n$ months bring good business?`,
    input: 'One line with four integers $d$, $w$, $m$ and $n$.',
    output: 'Print the number of these months.',
    limits: String.raw`- $1 \le d, w \le 10^{12}$
- $0 \le m < w$
- $1 \le n \le 10^{18}$`,
    editorial: String.raw`Month $i + 1$ begins $i \cdot d$ days after the start, so we count the $i$ with $0 \le i < n$ and $i \cdot d \equiv m \pmod w$.

Let $g = \gcd(d, w)$. Every value $i d \bmod w$ is a multiple of $g$, so if $g$ does not divide $m$, the answer is 0. Otherwise divide everything by $g$: $i \cdot d' \equiv m' \pmod{w'}$, where $d'$ and $w'$ have no common factor. Now $d'$ has an inverse modulo $w'$, found with the extended Euclidean algorithm, and the solutions are $i_0 = m' \cdot d'^{-1} \bmod w'$ and then every $w'$-th month after it. If $i_0 \ge n$ the answer is 0, else $\lfloor \frac{n - 1 - i_0}{w'} \rfloor + 1$.

The product $m' \cdot d'^{-1}$ can reach $10^{24}$, so multiply in 128 bits. Dividing only $d$ and $w$ by $g$ but not $m$ is a common slip, and so is using Fermat's theorem for the inverse, since $w'$ is usually not a prime.

Walking through the months until the pattern repeats takes $w'$ steps, up to $10^{12}$, which is far too many.`,
    solve: (s) => {
      const [d, w, m, n] = bigs(s) as [bigint, bigint, bigint, bigint];
      // Smallest x >= 0 with a x = b (mod m), by passing to the equation m y = -b (mod a).
      const first = (a: bigint, b: bigint, m: bigint): bigint => {
        if (b === 0n) return 0n;
        if (a === 0n) return -1n;
        const y = first(m % a, (a - (b % a)) % a, a);
        return y < 0n ? y : (b + m * y) / a;
      };
      const i = first(d % w, m, w);
      if (i < 0n || i >= n) return '0';
      let [x, y] = [d, w];
      while (y) [x, y] = [y, x % y];
      return String((n - 1n - i) / (w / x) + 1n);
    },
    brute: (s) => {
      const [d, w, m, n] = nums(s) as [number, number, number, number];
      let c = 0;
      for (let i = 0, day = 0; i < n; i++, day = (day + d) % w) if (day === m) c++;
      return String(c);
    },
    samples: [
      ['30 7 4 12\n', 'The months begin on days 0, 2, 4, 6, 1, 3, 5, 0, 2, 4, 6 and 1 of the week. Months 3 and 10 are the good ones.'],
      ['28 8 2 1000\n', 'Months always begin on day 0 or 4.'],
      ['10 5 0 6\n'],
    ],
    small: (r) => {
      const w = r.int(1, 30);
      return line(r.int(1, 60), w, r.int(0, 2) ? r.int(0, w - 1) : 0, r.int(1, 100));
    },
    tests: (r) => {
      const even = 2 * r.int(1e11, 4e11);
      return ['1 1 0 1000000000000000000\n', '1000000000000 999999999989 999999999988 1000000000000000000\n', '999999999989 1000000000000 1 999999999999999999\n', '999999999999 1000000000000 1 1000000000000\n', '999999999999 1000000000000 1 999999999999\n', '600000000000 1000000000000 400000000000 1000000000000000000\n', '600000000000 1000000000000 300000000000 1000000000000000000\n', line(even, 987_654_321_012, 2 * r.int(1, 4e11), 987_654_321_987_654_321n), line(999_983, 999_999_999_961, 500_000_000_000, 10n ** 18n), '1000000000000 7 3 20\n', '963761198400 735134400000 0 1000000000000000000\n'];
    },
    helpers: String.raw`ll euclid(ll a, ll b, ll &x, ll &y) {
    if (!b) {
        x = 1;
        y = 0;
        return a;
    }
    ll g = euclid(b, a % b, y, x);
    y -= a / b * x;
    return g;
}`,
    ref: String.raw`ll d, w, m, n, x, y;
cin >> d >> w >> m >> n;
ll g = euclid(d, w, x, y);
if (m % g) {
    cout << 0 << '\n';
    return 0;
}
w /= g;
ll i = (__int128)(m / g) * ((x % w + w) % w) % w;
cout << (i < n ? (n - 1 - i) / w + 1 : 0) << '\n';`,
  },
  {
    slug: 'three-of-a-kind-of-cogs',
    title: 'Three of a kind of cogs',
    level: 'hard',
    tags: ['number theory', 'combinatorics', 'math'],
    text: String.raw`A clockmaker owns $n$ cogwheels, wheel $i$ with $a_i$ teeth. Two wheels are called **strangers** if their numbers of teeth have no common divisor except 1, because then every tooth meets every other one. Otherwise they are called **relatives**.

For his logo he wants to pick three wheels that are of one mind: either all three pairs among them are strangers, or all three pairs are relatives. In how many ways can he choose the three wheels? Wheels with the same number of teeth are different objects.`,
    input: String.raw`The first line contains $n$. The second line contains $a_1, \dots, a_n$.`,
    output: 'Print the number of ways to choose three such wheels.',
    limits: String.raw`- $3 \le n \le 3 \cdot 10^4$
- $1 \le a_i \le 10^5$`,
    editorial: String.raw`Count the opposite: triples that contain both kinds of pairs. In such a mixed triple exactly **two** of the three wheels have one stranger and one relative in the triple; the third one has two of the same kind. So if wheel $i$ has $c_i$ strangers among the other wheels, the sum $\sum_i c_i (n - 1 - c_i)$ counts each mixed triple twice. The answer is $\binom{n}{3} - \frac12 \sum_i c_i (n-1-c_i)$.

It remains to find $c_i$, the number of wheels coprime to $a_i$. Let $m_d$ be the number of wheels whose teeth are divisible by $d$; all $m_d$ together take $O(A \log A)$ steps for $A = 10^5$. By inclusion and exclusion over the primes of $a_i$,

$$c_i = \sum_{d \mid a_i} \mu(d) \, m_d,$$

where only products of different primes matter: at most $2^6 = 64$ terms. Equivalently, add $\mu(d) m_d$ to all multiples of $d$ in one sieve.

A wheel with one tooth is coprime to itself, so subtract 1 from its $c_i$; that is easy to miss. Computing the gcd of all $4.5 \cdot 10^8$ pairs is too slow. Counting stranger triples and relative triples separately is much harder than the trick with the mixed ones.`,
    solve: (s) => {
      const [n, ...a] = nums(s) as [number, ...number[]];
      const A = 100_000;
      const have = new Int32Array(A + 1);
      for (const x of a) have[x]!++;
      const mu = new Int32Array(A + 1);
      const strangers = new Int32Array(A + 1);
      mu[1] = 1;
      for (let d = 1; d <= A; d++) {
        if (!mu[d]) continue;
        for (let m = 2 * d; m <= A; m += d) mu[m]! -= mu[d]!;
        let c = 0;
        for (let m = d; m <= A; m += d) c += have[m]!;
        for (let m = d; m <= A; m += d) strangers[m]! += mu[d]! * c;
      }
      let mixed = 0;
      for (const x of a) {
        const c = strangers[x]! - (x === 1 ? 1 : 0);
        mixed += c * (n - 1 - c);
      }
      return String((n * (n - 1) * (n - 2)) / 6 - mixed / 2);
    },
    brute: (s) => {
      const [n, ...a] = nums(s) as [number, ...number[]];
      let c = 0;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < i; j++)
          for (let k = 0; k < j; k++) {
            const strange = [gcd(a[i]!, a[j]!), gcd(a[i]!, a[k]!), gcd(a[j]!, a[k]!)].filter((g) => g === 1).length;
            if (strange === 0 || strange === 3) c++;
          }
      return String(c);
    },
    samples: [
      ['5\n6 10 15 7 11\n', 'The wheels 6, 10 and 15 are relatives of each other. The wheels 7 and 11 are strangers to everybody, so each of the first three forms a trio with them.'],
      ['3\n2 6 3\n', '2 and 3 are strangers, but both are relatives of 6.'],
      ['4\n1 1 1 8\n', 'Everybody is a stranger to everybody.'],
    ],
    small: (r) => {
      const n = r.int(3, 9);
      return line(n) + line(...r.ints(n, 1, r.pick([4, 12, 40])));
    },
    tests: (r) => {
      const n = 30_000;
      const products = [30_030, 60_060, 90_090, 39_270, 46_410, 2310, 17, 19, 23, 1];
      return ['3\n1 1 1\n', '3\n100000 100000 100000\n', line(n) + line(...r.ints(n, 1, 1e5)), line(n) + line(...Array.from({ length: n }, (_, i) => i + 1)), line(n) + line(...Array.from({ length: n }, () => r.pick(products))), line(n) + line(...r.ints(n, 1, 3)), line(n) + line(...r.ints(n, 99_000, 1e5)), line(200) + line(...r.ints(200, 1, 60))];
    },
    ref: String.raw`int n;
cin >> n;
vector<int> a(n);
for (int &x : a) cin >> x;
vector<vector<int>> parts(n);
vector<int> divisible(100001);
for (int i = 0; i < n; i++) {
    // Products of different primes of a[i], negative for an odd number of them.
    parts[i] = {1};
    int x = a[i];
    for (int p = 2; x > 1; p++) {
        if (p * p > x) p = x;
        if (x % p) continue;
        while (x % p == 0) x /= p;
        for (int k = parts[i].size() - 1; k >= 0; k--) parts[i].push_back(-p * parts[i][k]);
    }
    for (int d : parts[i]) divisible[abs(d)]++;
}
ll mixed = 0;
for (int i = 0; i < n; i++) {
    ll c = a[i] == 1 ? -1 : 0;
    for (int d : parts[i]) c += d > 0 ? divisible[d] : -divisible[-d];
    mixed += c * (n - 1 - c);
}
cout << (ll)n * (n - 1) * (n - 2) / 6 - mixed / 2 << '\n';`,
  },
  {
    slug: 'the-drummers-exercise-book',
    title: "The drummer's exercise book",
    level: 'hard',
    tags: ['matrix', 'dynamic programming', 'math'],
    text: String.raw`A drum exercise has $n$ beats. On each beat the drummer strikes with the left hand, strikes with the right hand, or pauses. Two rules make an exercise playable:

- the same hand never strikes on two consecutive beats (after a pause either hand may strike);
- the number of pauses in the exercise is divisible by 3; no pause at all is fine.

A diligent drummer writes **all** playable exercises with $n$ beats into a book and then plays the whole book once. How many strokes does he make in total?`,
    input: 'One line with the integer $n$.',
    output: String.raw`Print the total number of strokes modulo $1\,000\,000\,007$.`,
    limits: String.raw`- $1 \le n \le 10^{18}$`,
    editorial: String.raw`First count the exercises. While writing one from left to right we need to remember only two things: the number of pauses modulo 3, and whether the last beat was a stroke. After a pause (or at the start) there are 2 possible strokes, after a stroke only 1, the other hand; a pause is always possible. That makes 6 states and a fixed transition matrix.

To add up the strokes, keep a second number for each state: the total number of strokes in all beginnings that lead there. If a stroke leads from state $u$ to $v$ in $t$ ways, then $v$ receives $t \cdot \text{strokes}(u) + t \cdot \text{count}(u)$, because each of these beginnings becomes one stroke longer. This is linear as well, so 12 numbers per beat are enough, and one beat is a multiplication by a fixed $12 \times 12$ matrix.

With $n$ up to $10^{18}$, raise this matrix to the $n$-th power by repeated squaring: about $12^3 \cdot 120 \approx 2 \cdot 10^5$ multiplications. Sum the stroke totals of the two states with a number of pauses divisible by 3.

Multiplying the number of exercises by an average number of strokes does not work, because the distribution is not symmetric. The initial state must behave like a pause, otherwise the first stroke has only one choice.`,
    solve: (s) => {
      // Entries are a + b e with e^2 = 0, where b counts the strokes. State: 2 * (pauses mod 3) + (last beat was a stroke).
      type M = [bigint, bigint][][];
      const times = (x: M, y: M): M =>
        x.map((row) =>
          row.map((_, j) => {
            let [a, b] = [0n, 0n];
            row.forEach(([p, q], k) => {
              const [u, v] = y[k]![j]!;
              a += p * u;
              b += p * v + q * u;
            });
            return [a % P, b % P];
          }),
        );
      const six = [0, 1, 2, 3, 4, 5];
      let step: M = six.map((i) => six.map((j) => (j % 2 ? (i >> 1 === j >> 1 ? (i % 2 ? [1n, 1n] : [2n, 2n]) : [0n, 0n]) : ((i >> 1) + 1) % 3 === j >> 1 ? [1n, 0n] : [0n, 0n])));
      let all: M = six.map((i) => six.map((j) => (i === j ? [1n, 0n] : [0n, 0n])));
      for (let n = BigInt(s.trim()); n; n >>= 1n) {
        if (n & 1n) all = times(all, step);
        step = times(step, step);
      }
      return String((all[0]![0]![1] + all[0]![1]![1]) % P);
    },
    brute: (s) => {
      const n = Number(s);
      const go = (i: number, last: number, pauses: number): number => {
        if (i === n) return pauses % 3 ? 0 : n - pauses;
        let c = go(i + 1, 0, pauses + 1);
        for (const hand of [1, 2]) if (hand !== last) c += go(i + 1, hand, pauses);
        return c;
      };
      if (n <= 11) return String(go(0, 0, 0));
      // Beyond that, count the exercises for each exact number of pauses: strokes in runs between pauses.
      const choose = (a: number, b: number) => Array.from({ length: b }, (_, i) => BigInt(i)).reduce((c, i) => (c * (BigInt(a) - i)) / (i + 1n), 1n);
      let total = 0n;
      for (let pauses = 0; pauses <= n; pauses += 3) for (let runs = 1; runs <= pauses + 1 && runs <= n - pauses; runs++) total += BigInt(n - pauses) * choose(pauses + 1, runs) * choose(n - pauses - 1, runs - 1) * 2n ** BigInt(runs);
      return String(total % P);
    },
    samples: [
      ['2\n', 'The exercises are left right and right left.'],
      ['4\n', 'Two exercises have no pause and 4 strokes each. With three pauses there is one stroke: 4 beats to choose from and 2 hands.'],
      ['3\n', 'Besides the two exercises without a pause there is the one that consists of pauses only.'],
    ],
    small: (r) => line(r.int(1, r.pick([11, 70]))),
    tests: () => ['1\n', '5\n', '30\n', '1000\n', '1000000\n', '1000000007\n', '1000000006\n', '1000000000000000000\n', '999999999999999999\n', '576460752303423487\n', '123456789123456789\n'],
    ref: String.raw`const ll M = 1000000007;
const int S = 18;
using Mat = array<array<ll, S>, S>;
auto times = [&](const Mat &a, const Mat &b) {
    Mat c{};
    for (int i = 0; i < S; i++)
        for (int k = 0; k < S; k++) if (a[i][k])
            for (int j = 0; j < S; j++) c[i][j] = (c[i][j] + a[i][k] * b[k][j]) % M;
    return c;
};
// State 3 * pauses + last beat (0 pause, 1 left, 2 right); the second half holds stroke totals.
Mat step{}, all{};
for (int p = 0; p < 3; p++)
    for (int last = 0; last < 3; last++)
        for (int next = 0; next < 3; next++) {
            if (next && next == last) continue;
            int from = 3 * p + last, to = 3 * (next ? p : (p + 1) % 3) + next;
            step[from][to] = step[from + 9][to + 9] = 1;
            if (next) step[from][to + 9] = 1;
        }
for (int i = 0; i < S; i++) all[i][i] = 1;
ll n;
cin >> n;
for (; n; n >>= 1) {
    if (n & 1) all = times(all, step);
    step = times(step, step);
}
cout << (all[0][9] + all[0][10] + all[0][11]) % M << '\n';`,
  },
];
