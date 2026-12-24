import { join, nums, type Rng } from '../kit';
import { line, type LibraryProblem } from './define';

const P = 1_000_000_007;
/** a * b mod P without leaving the exact range of doubles. */
const mul = (a: number, b: number) => (((a * (b >>> 16)) % P) * 65_536 + a * (b & 65_535)) % P;
const inverse = (a: number) => {
  let r = 1;
  for (let e = P - 2; e; e >>= 1, a = mul(a, a)) if (e & 1) r = mul(r, a);
  return r;
};
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const shuffle = <T>(r: Rng, xs: T[]): T[] => {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = r.int(0, i);
    [xs[i], xs[j]] = [xs[j]!, xs[i]!];
  }
  return xs;
};

type Point = readonly [number, number];
const cross = (o: Point, a: Point, b: Point) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
/** Corners of the convex hull, counterclockwise, without points in the middle of an edge. */
const hull = (points: readonly Point[]): Point[] => {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const half = (q: Point[]) => {
    const h: Point[] = [];
    for (const x of q) {
      while (h.length > 1 && cross(h[h.length - 2]!, h[h.length - 1]!, x) <= 0) h.pop();
      h.push(x);
    }
    h.pop();
    return h;
  };
  return [...half(p), ...half(p.reverse())];
};
const twiceArea = (h: readonly Point[]) => h.reduce((s, a, i) => (i > 1 ? s + cross(h[0]!, h[i - 1]!, a) : s), 0);

export const math5: LibraryProblem[] = [
  {
    slug: 'a-new-desk-for-everyone',
    title: 'A new desk for everyone',
    level: 'easy',
    tags: ['constructive', 'greedy', 'combinatorics'],
    text: String.raw`An office with $n$ desks and $n$ employees has a rule against habits: every morning each employee must sit at a **different** desk from the day before. Yesterday employee $i$ sat at desk $f_i$; everybody had a desk of their own, and today it has to be the same.

Desk 1 has the best view, desk 2 the second best, and so on. Employee 1 has been there the longest and gets the best desk possible. Under this condition employee 2 gets the best desk possible, then employee 3, and so on. In other words, you want the lexicographically smallest valid list of today's desks.`,
    input: String.raw`The first line contains $n$. The second line contains $f_1, \dots, f_n$, a permutation of $1, \dots, n$.`,
    output: 'Print today\'s desks of employees $1, \\dots, n$ on one line, separated by spaces. If the rule cannot be obeyed, print `-1`.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$`,
    editorial: String.raw`Let the employees choose in order, each taking the smallest free desk that is not their own from yesterday. Among the free desks only the smallest one can be forbidden, so the choice is always the smallest or the second smallest free desk.

Can an early choice ruin things for the later ones? If at least two employees are left, no: they have different forbidden desks, so there is always a valid way to share the free desks. The only problem is the last employee, for whom a single desk $x$ is left, which may be the forbidden one, $x = f_n$.

Then employee $n - 1$ has to give way. Swap the last two desks: employee $n-1$ gets $f_n$, which is not $f_{n-1}$, and employee $n$ gets a desk other than $f_n$. All earlier choices stay as good as possible, and employee $n - 1$ had only these two desks to choose from, so the result is the smallest valid list. Only $n = 1$ has no solution.

Forgetting this last step is the classic mistake; it already shows for yesterday's desks 1 2 3. A pointer to the smallest free desk, or a sorted list of which only the first two entries are used, makes it $O(n)$.`,
    solve: (s) => {
      const [n, ...f] = nums(s) as [number, ...number[]];
      if (n === 1) return '-1';
      const out: number[] = [];
      // At most two desks matter: the smallest free ones.
      let [a, b, next] = [1, 2, 3];
      for (let i = 0; i < n - 2; i++) {
        if (a !== f[i]) {
          out.push(a);
          a = b;
        } else out.push(b);
        b = next++;
      }
      return join([...out, ...(a !== f[n - 2] && b !== f[n - 1] ? [a, b] : [b, a])]);
    },
    brute: (s) => {
      const [n, ...f] = nums(s) as [number, ...number[]];
      const go = (row: number[]): number[] | undefined => {
        if (row.length === n) return row;
        for (let x = 1; x <= n; x++) {
          const found = x !== f[row.length] && !row.includes(x) && go([...row, x]);
          if (found) return found;
        }
        return undefined;
      };
      return join(go([]) ?? [-1]);
    },
    samples: [
      ['4\n3 1 4 2\n', 'Employees 1, 2 and 3 get desks 1, 2 and 3, none of them their old one, and employee 4 gets desk 4.'],
      ['3\n1 2 3\n', 'Taking 2 and 1 would leave desk 3 for employee 3, who had it yesterday. So employee 2 has to take desk 3.'],
      ['1\n1\n'],
    ],
    small: (r) => {
      const n = r.int(1, 7);
      return line(n) + line(...shuffle(r, Array.from({ length: n }, (_, i) => i + 1)));
    },
    tests: (r) => {
      const n = 30_000;
      const up = Array.from({ length: n }, (_, i) => i + 1);
      const make = (f: number[]) => line(f.length) + line(...f);
      return ['2\n1 2\n', '2\n2 1\n', '5\n1 2 3 4 5\n', '5\n2 1 4 3 5\n', '6\n6 5 4 3 2 1\n', make(up), make(up.slice(0, n - 1)), make([...up].reverse()), make(shuffle(r, [...up]))];
    },
    ref: String.raw`int n;
cin >> n;
vector<int> f(n), p(n);
for (int &x : f) cin >> x;
if (n == 1) {
    cout << -1 << '\n';
    return 0;
}
set<int> freeDesks;
for (int i = 1; i <= n; i++) freeDesks.insert(i);
for (int i = 0; i < n; i++) {
    auto it = freeDesks.begin();
    if (*it == f[i] && i + 1 < n) ++it;
    p[i] = *it;
    freeDesks.erase(it);
}
if (p[n - 1] == f[n - 1]) swap(p[n - 1], p[n - 2]);
for (int i = 0; i < n; i++) cout << p[i] << (i + 1 < n ? ' ' : '\n');`,
  },
  {
    slug: 'the-endless-price-tag',
    title: 'The endless price tag',
    level: 'easy',
    tags: ['math', 'number theory'],
    text: String.raw`A label printer has lost its line breaks. It should have printed all whole numbers from $l$ to $r$, each on its own label, but it wrote them one after the other into a single enormous number. For $l = 9$ and $r = 12$ this number is $9101112$.

The shop assistant wants to know the remainder when this enormous number is divided by 18.`,
    input: 'One line with two integers $l$ and $r$.',
    output: 'Print the remainder, a number from 0 to 17.',
    limits: String.raw`- $1 \le l \le r \le 10^{18}$`,
    editorial: String.raw`Look at 9 and 2 separately, since $18 = 9 \cdot 2$.

Modulo 9, a number is as good as the sum of its digits, because $10 \equiv 1$. The digit sum of the long number is the sum of the digit sums of all its parts, so the long number leaves the same remainder as the ordinary sum $l + (l+1) + \dots + r = \frac{(l + r)(r - l + 1)}{2}$. Where one part ends and the next one begins does not matter at all.

Modulo 2 only the last digit counts, and that is the last digit of $r$.

Exactly one number from 0 to 17 has a given remainder modulo 9 and a given parity: if $x$ is the remainder modulo 9 and its parity is wrong, take $x + 9$.

The product $(l + r)(r - l + 1)$ reaches $2 \cdot 10^{36}$. Either divide the even factor by 2 and reduce both factors modulo 9 before multiplying, or use big integers. Reducing first and dividing by 2 afterwards is a typical mistake. Appending the numbers one by one is far too slow.`,
    solve: (s) => {
      const [l, r] = s.trim().split(' ').map(BigInt) as [bigint, bigint];
      const x = Number((((l + r) * (r - l + 1n)) / 2n) % 9n);
      return String(x % 2 === Number(r % 2n) ? x : x + 9);
    },
    brute: (s) => {
      const [l, r] = nums(s) as [number, number];
      return String(BigInt(Array.from({ length: r - l + 1 }, (_, i) => l + i).join('')) % 18n);
    },
    samples: [
      ['9 12\n', '$9101112 = 18 \\cdot 505617 + 6$.'],
      ['7 7\n'],
      ['1 5\n'],
    ],
    small: (r) => {
      const l = r.int(1, 300);
      return line(l, l + r.int(0, 60));
    },
    tests: () => ['1 1\n', '18 18\n', '1 1000000000000000000\n', '1000000000000000000 1000000000000000000\n', '999999999999999999 1000000000000000000\n', '123456789012345678 876543210987654321\n', '5 999999999999999997\n', '2 777777777777777777\n', '99999999 100000001\n', '314159265358979323 314159265358979326\n'],
    ref: String.raw`ll l, r;
cin >> l >> r;
// Nine numbers in a row add up to a multiple of 9, so at most 8 at the end matter.
ll sum = 0;
for (ll x = r; x >= l && (r - x) < (r - l + 1) % 9; x--) sum += x % 9;
int answer = sum % 9;
if (answer % 2 != r % 2) answer += 9;
cout << answer << '\n';`,
  },
  {
    slug: 'further-with-every-throw',
    title: 'Further with every throw',
    level: 'easy',
    tags: ['number theory', 'simulation', 'math'],
    text: String.raw`$n$ children stand in a circle, numbered $0$ to $n - 1$ clockwise, and child 0 holds a frisbee. The first throw goes to the next child, one place on. The second throw goes two places on from there, the third three places, and so on: throw number $i$ always moves the frisbee $i$ places clockwise, if necessary several times around the circle.

The game goes on forever. How many children will **never** hold the frisbee?`,
    input: 'One line with the integer $n$.',
    output: 'Print the number of children who never get the frisbee. Child 0 held it at the start and does not count.',
    limits: String.raw`- $1 \le n \le 10^6$`,
    editorial: String.raw`After $i$ throws the frisbee is at place $1 + 2 + \dots + i = \frac{i(i+1)}{2}$ modulo $n$. The game never ends, so the question is how long we have to watch.

The next move depends only on the current place and on $i \bmod n$. After $2n$ throws the sum is $\frac{2n(2n+1)}{2} = n(2n+1)$, divisible by $n$: the frisbee is back at child 0, and throw $2n + 1$ is worth the same as throw 1. From here everything repeats. So simulate $2n$ throws, mark the children and count the unmarked ones, in $O(n)$. (Even $n$ throws are enough, because the second half visits the same places in reverse order.)

It is wrong to stop when the frisbee reaches somebody for the second time. For $n = 6$ the places are 0, 1, 3, 0, 4, 3, 3, ..., and child 4 comes only after child 0 has had it again. Unlike in a game with throws of equal length, being at the same place does not mean being in the same situation.

By the way, everybody gets the frisbee exactly when $n$ is a power of two.`,
    solve: (s) => {
      let n = Number(s);
      let reached = 1;
      const all = n;
      // By the Chinese remainder theorem the prime powers of n can be treated separately.
      for (let p = 2; n > 1; p++) {
        let q = 1;
        for (; n % p === 0; n /= p) q *= p;
        if (q === 1) continue;
        const seen = new Set<number>();
        for (let i = 0; i < 2 * q; i++) seen.add(((i * (i + 1)) / 2) % q);
        reached *= seen.size;
      }
      return String(all - reached);
    },
    brute: (s) => {
      const n = Number(s);
      const seen = new Set<number>();
      for (let i = 0, at = 0; i < n * n + 10; i++, at = (at + i) % n) seen.add(at);
      return String(n - seen.size);
    },
    samples: [
      ['6\n', 'The frisbee visits 0, 1, 3, 0, 4, 3, 3, 4, 0, 3, 1, 0 and then starts again. Children 2 and 5 wait in vain.'],
      ['8\n', 'Everybody gets it.'],
      ['5\n'],
    ],
    small: (r) => line(r.int(1, 120)),
    tests: () => ['1\n', '2\n', '3\n', '1000000\n', '999983\n', '524288\n', '999999\n', '531441\n', '720720\n', '786432\n', '994009\n'],
    ref: String.raw`int n;
cin >> n;
vector<bool> held(n);
ll at = 0;
for (int i = 0; i <= 2 * n; i++) {
    at = (at + i) % n;
    held[at] = true;
}
cout << count(held.begin(), held.end(), false) << '\n';`,
  },
  {
    slug: 'two-jars-of-olives',
    title: 'Two jars of olives',
    level: 'easy',
    tags: ['game theory', 'math'],
    text: String.raw`Two sisters share two jars with $a$ and $b$ olives by turning it into a game. They take turns, and the older one begins. In her turn a sister eats either exactly one olive, from a jar of her choice, or exactly two olives, namely one from **each** jar. Passing is not allowed.

Whoever eats the last olive wins, and both play perfectly. For several pairs of jars, find out who wins.`,
    input: String.raw`The first line contains the number of games $q$. Each of the next $q$ lines contains $a$ and $b$.`,
    output: 'For each game print a line with `older` or `younger`.',
    limits: String.raw`- $1 \le q \le 10^4$
- $0 \le a, b \le 10^{18}$, not both 0`,
    editorial: String.raw`Work out small cases by hand. With $(0, 0)$ the player to move has lost, since the other one just ate the last olive. From $(1,0)$, $(0,1)$ and $(1,1)$ this position can be reached, so they are wins. $(2, 0)$ only leads to $(1, 0)$, a win for the opponent, so it is a loss. Continue the table, and the losses appear at the places where **both** numbers are even.

Proof: from two even numbers every move makes at least one of them odd. From any other position there is a move to two even numbers: if one number is odd, take an olive from that jar, if both are odd, take one from each. So a player who faces two even numbers always gets two even numbers again, until nothing is left on her turn.

The older sister therefore wins exactly when $a$ or $b$ is odd.

Filling a table is a good way to find the pattern, but the limits rule it out as a solution. A tempting wrong idea is to look at the total number of olives: $(1, 1)$ and $(2, 2)$ both have an even total, yet one is a win and the other a loss.`,
    solve: (s) => s.trim().split('\n').slice(1).map((l) => (l.split(' ').some((x) => Number(x.at(-1)) % 2) ? 'older' : 'younger')).join('\n'),
    brute: (s) => {
      const memo = new Map<number, boolean>();
      const wins = (a: number, b: number): boolean => {
        const known = memo.get(a * 1000 + b);
        if (known !== undefined) return known;
        const win = (a > 0 && !wins(a - 1, b)) || (b > 0 && !wins(a, b - 1)) || (a > 0 && b > 0 && !wins(a - 1, b - 1));
        memo.set(a * 1000 + b, win);
        return win;
      };
      const v = nums(s).slice(1);
      return Array.from({ length: v.length / 2 }, (_, i) => (wins(v[2 * i]!, v[2 * i + 1]!) ? 'older' : 'younger')).join('\n');
    },
    samples: [
      ['4\n1 1\n2 0\n2 2\n3 2\n', 'In the first game she eats both olives at once. In the third one, whatever she does, her sister can leave 2 and 0, 0 and 2, or nothing at all.'],
    ],
    small: (r) => {
      const q = r.int(1, 5);
      return line(q) + Array.from({ length: q }, () => line(r.int(0, 12), r.int(1, 12))).join('');
    },
    tests: (r) => {
      const make = (q: number, f: (i: number) => (number | bigint)[]) => line(q) + Array.from({ length: q }, (_, i) => line(...f(i))).join('');
      const big = () => BigInt(r.int(1, 1e9)) * BigInt(r.int(1, 1e9)) - BigInt(r.int(0, 1));
      return ['1\n0 1\n', '1\n0 2\n', '3\n1000000000000000000 1000000000000000000\n999999999999999999 1000000000000000000\n999999999999999999 999999999999999999\n', make(440, (i) => [Math.floor((i + 1) / 21), (i + 1) % 21]), make(1000, () => [2 * r.int(0, 1e6), 2 * r.int(1, 1e6)]), make(10_000, () => [big(), big()]), make(10_000, () => [2n * (big() / 2n), 2n * (big() / 2n) + BigInt(r.int(0, 1))])];
    },
    ref: String.raw`int q;
cin >> q;
while (q--) {
    ll a, b;
    cin >> a >> b;
    cout << ((a | b) & 1 ? "older" : "younger") << '\n';
}`,
  },
  {
    slug: 'the-tidy-set-of-tokens',
    title: 'The tidy set of tokens',
    level: 'medium',
    tags: ['constructive', 'greedy', 'math'],
    text: String.raw`An arcade hands out tokens worth $1, 2, 3, \dots, n$ points, exactly one of each. A pinball machine demands **exactly** $s$ points, and you may insert any set of tokens.

The low tokens are ugly, so you want to get rid of them. Write the values of the inserted tokens in increasing order; among all sets that are worth $s$ points, choose the one whose list is lexicographically smallest. That is, its first value is as small as possible, among those lists the second value is as small as possible, and so on.`,
    input: 'One line with two integers $n$ and $s$.',
    output: 'Print the values of the chosen tokens in increasing order on one line, separated by spaces.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $1 \le s \le \frac{n(n+1)}{2}$, so there is always a solution`,
    editorial: String.raw`Go through the values $k = 1, 2, \dots, n$ and insert token $k$ whenever the rest $r - k$ can still be paid with tokens from $k + 1, \dots, n$. That gives the smallest list by definition. What we need is a fast test.

Which sums can be made with exactly $m$ different tokens from $a, \dots, n$? The smallest is $a + (a+1) + \dots$ with $m$ terms, the largest consists of the $m$ highest tokens, and **every** sum in between is possible: as long as the set is not the highest one, some token can be replaced by the next higher one, which adds 1.

So $r$ can be paid if $r = 0$ or some $m$ has $\min_m \le r \le \max_m$. Take the largest $m$ with $\min_m \le r$; a smaller $m$ has a smaller maximum, so if this one fails, all fail. Find it by binary search, which gives $O(n \log n)$.

Just taking $1, 2, 3, \dots$ until the rest is smaller than the next token is wrong: for $n = 6$, $s = 14$ it takes 1, 2, 3 and then needs 8 from the tokens 4, 5 and 6, which is impossible. The answer is 1 2 5 6. A knapsack table over all sums would have more than $10^{13}$ entries.`,
    solve: (s) => {
      const [n, total] = nums(s) as [number, number];
      const can = (r: number, a: number) => {
        if (r === 0) return true;
        if (r < a) return false;
        // m a + m (m - 1) / 2 <= r, solved for m.
        let m = Math.floor((1 - 2 * a + Math.sqrt((2 * a - 1) ** 2 + 8 * r)) / 2);
        while (m * a + (m * (m - 1)) / 2 > r) m--;
        while ((m + 1) * a + (m * (m + 1)) / 2 <= r) m++;
        m = Math.min(m, n - a + 1);
        return r <= m * n - (m * (m - 1)) / 2;
      };
      const out: number[] = [];
      for (let [k, r] = [1, total]; r; k++) {
        if (r < k || !can(r - k, k + 1)) continue;
        out.push(k);
        r -= k;
      }
      return join(out);
    },
    brute: (s) => {
      const [n, total] = nums(s) as [number, number];
      let best: number[] | undefined;
      for (let m = 1; m < 1 << n; m++) {
        const set = Array.from({ length: n }, (_, i) => i + 1).filter((x) => (m >> (x - 1)) & 1);
        if (set.reduce((a, b) => a + b, 0) !== total) continue;
        const at = best ? set.findIndex((x, i) => x !== best![i]) : 0;
        if (!best || set[at]! < best[at]!) best = set;
      }
      return join(best!);
    },
    samples: [
      ['6 14\n', 'Lists that begin with 1 2 3 would need 8 more points from 4, 5 and 6.'],
      ['5 5\n', '1 4 comes before 2 3 and before 5.'],
      ['3 6\n'],
    ],
    small: (r) => {
      const n = r.int(1, 9);
      return line(n, r.int(1, (n * (n + 1)) / 2));
    },
    tests: () => ['1 1\n', '10 54\n', '10 20\n', '30000 450015000\n', '30000 450014999\n', '30000 30001\n', '30000 1\n', '30000 200000000\n', '29999 449000000\n', '30000 2999999\n', '1000 1002\n'],
    ref: String.raw`ll n, r;
cin >> n >> r;
auto can = [&](ll r, ll a) {
    ll lo = 0, hi = n - a + 1;
    while (lo < hi) {
        ll m = (lo + hi + 1) / 2;
        if (m * (2 * a + m - 1) / 2 <= r) lo = m;
        else hi = m - 1;
    }
    return r <= lo * (2 * n - lo + 1) / 2;
};
bool first = true;
for (ll k = 1; k <= n && r > 0; k++) {
    if (r < k || !can(r - k, k + 1)) continue;
    if (!first) cout << ' ';
    first = false;
    cout << k;
    r -= k;
}
cout << '\n';`,
  },
  {
    slug: 'the-antique-dealers-code',
    title: "The antique dealer's code",
    level: 'medium',
    tags: ['math', 'number theory'],
    text: String.raw`An antique dealer does not want customers to know what he paid for his goods. So he writes a coded number on the bottom of each piece: the price multiplied by the digit sum of the price. A vase that cost 24 coins gets the number $24 \cdot (2 + 4) = 144$.

His apprentice turns over a clock and reads the number $c$. Which prices, positive whole numbers of coins, could the dealer have paid?`,
    input: 'One line with the integer $c$.',
    output: 'Print all possible prices in increasing order on one line, separated by spaces. If the number cannot be such a code, print `-1`.',
    limits: String.raw`- $1 \le c \le 10^{15}$`,
    editorial: String.raw`We look for all $x$ with $x \cdot D(x) = c$, where $D$ is the digit sum. The price can be as large as $c$, so trying all prices is hopeless, and listing all divisors of $c$ takes a loop of $3 \cdot 10^7$ steps or a factorisation.

The observation: the digit sum is **tiny**. A number with at most 16 digits has $D(x) \le 144$. So guess the digit sum instead of the price. For each $d$ from 1 to 144 that divides $c$, the price can only be $x = c / d$; check whether its digit sum really is $d$. No price is found twice, since different $d$ give different $x$.

Larger $d$ give smaller prices, so going from $d = 144$ down to 1 produces them in increasing order.

This way of turning things around is useful whenever a function of a large number has only few possible values. Without the check of the digit sum every divisor up to 144 would be reported. Searching for the price by bisection fails, because $x \cdot D(x)$ goes up and down: 99 gives 1782, but 100 gives 100.`,
    solve: (s) => {
      const c = Number(s);
      const out: number[] = [];
      for (let d = 144; d >= 1; d--) if (c % d === 0 && [...String(c / d)].reduce((a, x) => a + Number(x), 0) === d) out.push(c / d);
      return out.length ? join(out) : '-1';
    },
    brute: (s) => {
      const c = Number(s);
      const out: number[] = [];
      for (let x = 1; x <= c; x++) {
        let d = 0;
        for (let y = x; y; y = Math.floor(y / 10)) d += y % 10;
        if (x * d === c) out.push(x);
      }
      return out.length ? join(out) : '-1';
    },
    samples: [
      ['144\n'],
      ['1000\n', 'Both $1000 \\cdot 1$ and $200 \\cdot 2 = 400$ are codes, but only the first one equals 1000.'],
      ['11\n', 'The price would have to be 11 or 1, and neither fits.'],
    ],
    small: (r) => {
      const x = r.int(1, 120);
      return line(r.int(0, 3) ? x * [...String(x)].reduce((a, d) => a + Number(d), 0) : r.int(1, 1500));
    },
    tests: () => {
      const code = (x: number) => line(x * [...String(x)].reduce((a, d) => a + Number(d), 0));
      return ['1\n', '2\n', '36\n', '1000000000000000\n', '999999999999989\n', code(9_999_999_999_999), code(7_407_407_407_407), code(123_456_789_012), code(111_111_111_111_111), code(8_888_888_888_888), '108000000000000\n', '756000000000000\n', '900000000000000\n', '453600000000000\n', '302400\n'];
    },
    ref: String.raw`ll c;
cin >> c;
set<ll> prices;
for (ll d = 1; d <= 200 && d <= c; d++) {
    if (c % d) continue;
    ll x = c / d, sum = 0;
    for (ll y = x; y; y /= 10) sum += y % 10;
    if (sum == d) prices.insert(x);
}
if (prices.empty()) cout << -1;
bool first = true;
for (ll x : prices) {
    if (!first) cout << ' ';
    first = false;
    cout << x;
}
cout << '\n';`,
  },
  {
    slug: 'the-shortest-way-round-the-pond',
    title: 'The shortest way round the pond',
    level: 'medium',
    tags: ['geometry', 'math'],
    text: String.raw`In a wide flat meadow lies a circular pond with its centre at $(p, q)$ and radius $r$. A duck stands at $(a, b)$ and has spotted some bread at $(c, d)$. The water is frozen and slippery, so she walks around it; walking exactly along the shore is allowed.

How long is the shortest way for the duck? Neither the duck nor the bread is inside the pond, but they may be right on the shore.`,
    input: 'The first line contains $a$, $b$, $c$ and $d$, the second line $p$, $q$ and $r$. All numbers are integers.',
    output: String.raw`Print the length of the shortest way. A relative or absolute error of at most $10^{-6}$ is accepted.`,
    limits: String.raw`- $-10^4 \le a, b, c, d, p, q \le 10^4$
- $1 \le r \le 10^4$
- The duck and the bread are at different points`,
    checker: { type: 'float', tolerance: 1e-6 },
    editorial: String.raw`If the straight segment does not enter the pond, its length is the answer. For this test use the distance from the centre to the **segment**, not to the line: a pond behind the bread is no obstacle.

Otherwise imagine a rubber band stretched around the pond. It consists of a tangent from the duck to the shore, an arc, and a tangent to the bread. Let $u$ and $v$ be the distances of the duck and the bread from the centre $M$. The tangents have lengths $\sqrt{u^2 - r^2}$ and $\sqrt{v^2 - r^2}$, by Pythagoras.

For the arc, look at angles at $M$. Let $\theta \le \pi$ be the angle between the directions to the duck and to the bread. The first tangent covers $\arccos(r/u)$ of it and the second one $\arccos(r/v)$. What is left belongs to the arc, which has the length $r(\theta - \arccos\frac{r}{u} - \arccos\frac{r}{v})$. Since $\theta$ is the smaller angle, this is the shorter side of the pond.

In fact the segment is blocked exactly when this remaining angle is positive, which can replace the first test. Compute $\theta$ with atan2 of cross and dot product; an arccos of a rounded value slightly above 1 gives an error.`,
    solve: (s) => {
      const [a, b, c, d, p, q, r] = nums(s) as [number, number, number, number, number, number, number];
      const [x, y, z, w] = [a - p, b - q, c - p, d - q];
      const length = Math.hypot(z - x, w - y);
      // Position of the point of the segment that is closest to the centre.
      const t = Math.min(1, Math.max(0, -(x * (z - x) + y * (w - y)) / length ** 2));
      if (Math.hypot(x + t * (z - x), y + t * (w - y)) >= r) return length.toFixed(9);
      const [u, v] = [Math.hypot(x, y), Math.hypot(z, w)];
      const theta = Math.abs(Math.atan2(x * w - y * z, x * z + y * w));
      const arc = theta - Math.acos(Math.min(1, r / u)) - Math.acos(Math.min(1, r / v));
      return (Math.sqrt(u * u - r * r) + Math.sqrt(v * v - r * r) + r * Math.max(0, arc)).toFixed(9);
    },
    brute: (s) => {
      const [a, b, c, d, p, q, r] = nums(s) as [number, number, number, number, number, number, number];
      const [A, B]: [Point, Point] = [[a, b], [c, d]];
      const straight = Math.hypot(c - a, d - b);
      let free = true;
      for (let i = 0; i <= 4000; i++) if (Math.hypot(a + ((c - a) * i) / 4000 - p, b + ((d - b) * i) / 4000 - q) < r - 1e-9) free = false;
      if (free) return straight.toFixed(9);
      // A rubber band around both points and many points of the shore on one side of the segment.
      const shore = Array.from({ length: 6000 }, (_, i): Point => [p + r * Math.cos((i * Math.PI) / 3000), q + r * Math.sin((i * Math.PI) / 3000)]);
      const around = [1, -1].map((side) => {
        const h = hull([A, B, ...shore.filter((x) => side * cross(A, B, x) > 0)]);
        return h.reduce((sum, x, i) => sum + Math.hypot(x[0] - h[(i + 1) % h.length]![0], x[1] - h[(i + 1) % h.length]![1]), 0) - straight;
      });
      return Math.min(...around).toFixed(9);
    },
    samples: [
      ['-2 0 2 0\n0 0 1\n', 'Each tangent has length $\\sqrt 3$, and the arc between them covers 60 degrees.'],
      ['3 0 5 1\n0 0 3\n', 'The duck stands on the shore, but the bread is on the other side of her.'],
      ['0 5 5 0\n0 0 5\n', 'A quarter of the shore.'],
    ],
    small: (r) => {
      for (;;) {
        const [a, b, c, d, p, q] = r.ints(6, -8, 8) as [number, number, number, number, number, number];
        const R = r.int(1, 8);
        if ((a - p) ** 2 + (b - q) ** 2 >= R * R && (c - p) ** 2 + (d - q) ** 2 >= R * R && (a !== c || b !== d)) return line(a, b, c, d) + line(p, q, R);
      }
    },
    tests: () => ['0 1 0 -1\n0 0 1\n', '-10000 1 10000 1\n0 0 1\n', '-10000 0 10000 0\n0 0 1\n', '-10000 0 10000 0\n0 0 10000\n', '-10000 -10000 10000 10000\n1 0 9999\n', '1 0 9 0\n20 0 5\n', '-9000 100 9000 -100\n10 -20 7500\n', '-9000 9000 -8999 -9000\n0 0 8990\n', '10000 10000 -10000 9999\n0 0 9999\n', '3 4 -4 3\n0 0 5\n', '5000 1 5000 -1\n0 0 5000\n'],
    ref: String.raw`long double a, b, c, d, p, q, r;
cin >> a >> b >> c >> d >> p >> q >> r;
complex<long double> x(a - p, b - q), y(c - p, d - q);
long double s = sqrtl(max(0.0L, norm(x) - r * r)), t = sqrtl(max(0.0L, norm(y) - r * r));
long double arc = fabsl(arg(y * conj(x))) - atan2l(s, r) - atan2l(t, r);
cout << fixed << setprecision(10) << (arc > 0 ? s + t + r * arc : abs(x - y)) << '\n';`,
  },
  {
    slug: 'the-lace-triangle',
    title: 'The lace triangle',
    level: 'medium',
    tags: ['math', 'recursion', 'bit manipulation'],
    text: String.raw`A lace maker works on a triangular shawl. Row 1 consists of a single knot, and every row has one place more than the row before. The first and the last place of each row are always knots. Any other place lies below two neighbouring places of the row above; it becomes a knot if **exactly one** of these two is a knot, and stays a hole otherwise.

The first rows look like this, with \`#\` for a knot and \`o\` for a hole:

\`\`\`
#
##
#o#
####
#ooo#
\`\`\`

How many knots does she have to make for $n$ rows?`.replaceAll('\\`', '`'),
    input: 'One line with the number of rows $n$.',
    output: 'Print the total number of knots.',
    limits: String.raw`- $1 \le n \le 10^{11}$`,
    editorial: String.raw`Draw 8 rows and the structure becomes visible. Rows 1 to 4 form a triangle of 9 knots. Row 5 has knots only at its two ends, and as long as they do not meet, each of them grows exactly like the single knot of row 1. So rows 5 to 8 consist of two copies of the first triangle with holes in between. In row 8 every place is a knot, and the game starts again with row 9.

In general, for $n = 2^k + m$ with $0 \le m \le 2^k$, the first $2^k$ rows contain $3^k$ knots (three copies of the triangle half as high), and the next $m$ rows two copies of the first $m$ rows:

$$f(2^k + m) = 3^k + 2 f(m), \qquad f(0) = 0.$$

Take the highest bit of $n$ in each step: at most 37 steps. Unrolled, if the ones in the binary form of $n$ are at positions $k_0 > k_1 > \dots$, the answer is $\sum_j 2^j 3^{k_j}$. It stays below $5 \cdot 10^{17}$.

The rule is that of Pascal's triangle modulo 2, so row $i + 1$ has $2^{\text{ones}(i)}$ knots, but adding this up for $10^{11}$ rows is still too slow. Drawing the shawl needs $n^2/2$ places and fails much earlier.`,
    solve: (s) => {
      const bits = Number(s).toString(2);
      let [sum, copies] = [0n, 1n];
      for (let i = 0; i < bits.length; i++) {
        if (bits[i] === '0') continue;
        sum += copies * 3n ** BigInt(bits.length - 1 - i);
        copies *= 2n;
      }
      return String(sum);
    },
    brute: (s) => {
      const n = Number(s);
      let row = [1];
      let c = 1;
      for (let i = 1; i < n; i++) {
        row = Array.from({ length: i + 1 }, (_, j) => (row[j - 1] ?? 0) ^ (row[j] ?? 0));
        c += row.reduce((a, b) => a + b, 0);
      }
      return String(c);
    },
    samples: [
      ['5\n', 'The rows contain 1, 2, 2, 4 and 2 knots.'],
      ['8\n'],
      ['1\n'],
    ],
    small: (r) => line(r.int(1, 130)),
    tests: () => ['2\n', '3\n', '7\n', '1000\n', '65535\n', '1000000000\n', '100000000000\n', '99999999999\n', '68719476736\n', '68719476735\n', '91625968981\n'],
    helpers: String.raw`map<ll, ll> known = {{0, 0}, {1, 1}};
// Rows 1, 3, 5, ... have as many knots as rows 1, 2, 3, ..., and rows 2, 4, 6, ... twice as many.
ll knots(ll n) {
    if (known.count(n)) return known[n];
    ll v = 2 * knots(n / 2) + knots(n - n / 2);
    return known[n] = v;
}`,
    ref: String.raw`ll n;
cin >> n;
cout << knots(n) << '\n';`,
  },
  {
    slug: 'pull-out-one-post',
    title: 'Pull out one post',
    level: 'hard',
    tags: ['geometry', 'sorting'],
    text: String.raw`$n$ posts stick out of a field, and a tight rope runs around all of them. The land inside the rope is taxed by its area.

The farmer may pull out exactly **one** post, no matter whether the rope touches it or not. The rope then tightens around the remaining posts. How small can the area inside the rope become?`,
    input: String.raw`The first line contains $n$. Each of the next $n$ lines contains the coordinates $x_i$ and $y_i$ of a post.`,
    output: 'Print **twice** the smallest possible area, which is always an integer.',
    limits: String.raw`- $3 \le n \le 3 \cdot 10^4$
- $-10^6 \le x_i, y_i \le 10^6$
- All posts are at different points, and not all of them are on one line`,
    editorial: String.raw`Only pulling a corner of the convex hull changes anything. A hull can have all $n$ posts as corners, so building a new one for each corner costs $O(n^2)$, which is too slow.

When corner $v$ with neighbours $u$ and $w$ disappears, the rope changes only inside the triangle $u v w$. It then runs from $u$ to $w$ around the posts in this triangle. The area lost is the triangle minus the area between the segment $uw$ and this new chain.

The trick is to remove many corners at once. The triangles of corners that are not neighbours do not overlap, so remove every second corner, build **one** hull of the rest, and walk around it: the remaining old corners are still corners, and between two of them you find exactly the chain that would appear if only the corner between them were gone. Then do the same for the other half. With an odd number of corners a third round handles the last one. This makes three hulls in total, $O(n \log n)$. Treat hulls with up to five corners directly, since too little may remain of them.

Subtracting the whole triangle $uvw$ without looking for posts inside is the typical wrong answer. Pulling the corner with the largest triangle is wrong for the same reason. Posts in the middle of an edge are not corners, but they can become some.`,
    solve: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const all = Array.from({ length: n }, (_, i): Point => [v[2 * i]!, v[2 * i + 1]!]);
      const outer = hull(all);
      const corners = new Set(outer);
      // A new corner is a corner of what remains without the whole outer layer.
      const inner = hull(all.filter((p) => !corners.has(p)));
      let best = 0;
      outer.forEach((p, i) => {
        const [u, w] = [outer[(i + outer.length - 1) % outer.length]!, outer[(i + 1) % outer.length]!];
        const [dx, dy] = [w[0] - u[0], w[1] - u[1]];
        const near: Point[] = [u, w];
        for (const q of inner) if (dx * (q[1] - u[1]) - dy * (q[0] - u[0]) < 0) near.push(q);
        best = Math.max(best, cross(u, p, w) - twiceArea(hull(near)));
      });
      return String(twiceArea(outer) - best);
    },
    brute: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const all = Array.from({ length: n }, (_, i): Point => [v[2 * i]!, v[2 * i + 1]!]);
      return String(Math.min(...all.map((p) => twiceArea(hull(all.filter((q) => q !== p))))));
    },
    samples: [
      ['5\n0 0\n6 0\n6 6\n0 6\n5 5\n', 'Without the post at (0, 0), (6, 0) or (0, 6) the area is 18, and without the one at (6, 6) it is 30, because the rope then runs around (5, 5). Twice 18 is 36.'],
      ['4\n0 0\n2 0\n4 0\n0 3\n', 'Without (0, 3) all posts are on one line.'],
      ['4\n0 0\n10 0\n0 10\n1 1\n', 'Pull out the post at (0, 0): the rope then runs around (1, 1).'],
    ],
    small: (r) => {
      for (;;) {
        const n = r.int(3, 11);
        const hi = r.int(2, 9);
        const pts = [...new Map(Array.from({ length: n }, () => r.ints(2, -hi, hi)).map((p) => [p.join(), p])).values()] as unknown as Point[];
        if (pts.length >= 3 && twiceArea(hull(pts))) return line(pts.length) + pts.map((p) => line(...p)).join('');
      }
    },
    tests: (r) => {
      const make = (pts: Point[]) => {
        const p = [...new Map(pts.map((x) => [x.join(), x])).values()];
        return line(p.length) + shuffle(r, p).map((x) => line(...x)).join('');
      };
      // A polygon whose sides are all short vectors in different directions has the most corners.
      const polygon = (count: number, scale: number): Point[] => {
        const sides: Point[] = [];
        for (let x = -130; x <= 130; x++) for (let y = -130; y <= 130; y++) if (gcd(Math.abs(x), Math.abs(y)) === 1) sides.push([x, y]);
        const size = (p: Point) => p[0] ** 2 + p[1] ** 2;
        sides.sort((a, b) => size(a) - size(b));
        const limit = size(sides[count]!);
        const used = sides.filter((p) => size(p) < limit).sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]));
        let [x, y] = [0, 0];
        const pts = used.map(([dx, dy]): Point => [(x += dx), (y += dy)]);
        const mid = [0, 1].map((k) => Math.round((pts.reduce((m, p) => Math.min(m, p[k]!), 0) + pts.reduce((m, p) => Math.max(m, p[k]!), 0)) / 2));
        return pts.map((p) => [scale * (p[0] - mid[0]!), scale * (p[1] - mid[1]!)]);
      };
      const two = polygon(8000, 5);
      const square = (n: number, hi: number) => Array.from({ length: n }, () => r.ints(2, -hi, hi) as unknown as Point);
      return [
        '3\n0 0\n1 0\n0 1\n',
        make([[-1e6, -1e6], [1e6, -1e6], [1e6, 1e6], [-1e6, 1e6]]),
        make([[0, 0], [10, 0], [20, 0], [20, 20], [0, 20], [10, 20], [5, 0], [19, 19]]),
        make(square(300, 20)),
        make([...square(300, 100), [1e6, 1e6], [-1e6, 999_999], [3, -1e6]]),
        make(square(10_000, 1e6)),
        make(polygon(30_000, 1)),
        make([...two, ...two.map((p): Point => [p[0] + 3, p[1] + 1])]),
        make(polygon(41, 7)),
      ];
    },
    helpers: String.raw`struct Post { ll x, y; int id; };
ll turn(const Post &o, const Post &a, const Post &b) {
    return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}
// The posts have to be sorted by x, then y.
vector<Post> hull(const vector<Post> &p) {
    if (p.size() < 3) return p;
    vector<Post> h;
    for (int round = 0; round < 2; round++) {
        size_t start = h.size();
        for (size_t k = 0; k < p.size(); k++) {
            const Post &q = round ? p[p.size() - 1 - k] : p[k];
            while (h.size() >= start + 2 && turn(h[h.size() - 2], h.back(), q) <= 0) h.pop_back();
            h.push_back(q);
        }
        h.pop_back();
    }
    return h;
}
ll area(const vector<Post> &h) {
    ll s = 0;
    for (size_t i = 2; i < h.size(); i++) s += turn(h[0], h[i - 1], h[i]);
    return s;
}`,
    ref: String.raw`int n;
cin >> n;
vector<Post> p(n);
for (auto &q : p) cin >> q.x >> q.y;
sort(p.begin(), p.end(), [](const Post &a, const Post &b) { return a.x != b.x ? a.x < b.x : a.y < b.y; });
for (int i = 0; i < n; i++) p[i].id = i;
auto h = hull(p);
int m = h.size();
ll total = area(h), best = total;
vector<int> place(n, -1), group(n, -1);
for (int i = 0; i < m; i++) {
    place[h[i].id] = i;
    group[h[i].id] = m <= 5 ? i : i == m - 1 && m % 2 ? 2 : i % 2;
}
for (int g = 0; g < (m <= 5 ? m : 3); g++) {
    vector<Post> rest;
    for (auto &q : p) if (group[q.id] != g) rest.push_back(q);
    auto k = hull(rest);
    if (m <= 5) {
        best = min(best, area(k));
        continue;
    }
    int s = k.size(), first = 0;
    while (place[k[first].id] < 0) first++;
    for (int i = 0; i < s;) {
        const Post &u = k[(first + i) % s];
        ll chain = 0;
        int j = i + 1;
        while (place[k[(first + j) % s].id] < 0) {
            chain += turn(u, k[(first + j) % s], k[(first + j + 1) % s]);
            j++;
        }
        const Post &w = k[(first + j) % s];
        int gone = (place[u.id] + 1) % m;
        if (gone != place[w.id]) best = min(best, total - turn(u, h[gone], w) + chain);
        i = j;
    }
}
cout << best << '\n';`,
  },
  {
    slug: 'the-parrot-at-the-typewriter',
    title: 'The parrot at the typewriter',
    level: 'hard',
    tags: ['probability', 'string matching', 'math'],
    text: String.raw`A parrot pecks at a typewriter with $m$ keys, the first $m$ letters of the alphabet. It likes some keys better than others: each peck hits the $i$-th letter with probability $w_i / W$, where $W = w_1 + \dots + w_m$, independently of everything before.

Its owner has promised it a nut as soon as the letters typed last, read in order, form her favourite word $s$. How many pecks does this take on average?`,
    input: String.raw`The first line contains $m$. The second line contains $w_1, \dots, w_m$. The third line contains the word $s$, which consists of the first $m$ lowercase letters only.`,
    output: String.raw`The expected number is a fraction $\frac{A}{B}$ where $B$ is not divisible by the prime $M = 1\,000\,000\,007$. Print $A \cdot B^{-1} \bmod M$, where $B^{-1}$ is the inverse of $B$ modulo $M$.`,
    limits: String.raw`- $1 \le m \le 26$
- $1 \le w_i \le 1000$
- $1 \le |s| \le 10^5$`,
    editorial: String.raw`Let $p(t)$ be the probability of typing a word $t$ in $|t|$ given pecks, the product of its letter probabilities. One might expect $1/p(s)$ pecks, but words that overlap themselves take longer: hits of "aa" come in clusters, so the first one comes later.

A fair casino makes this precise. Before each peck a new gambler arrives with 1 coin and bets everything that the next letters will be $s_1, s_2, \dots$; every correct letter multiplies his money by $1/p(s_i)$, a wrong one ruins him. All bets are fair, so on average the casino has taken in as much as it pays out. When the word is complete after $T$ pecks, it has received $T$ coins. The only gamblers with money are those whose letters so far match the end of the text, that is, one for each $k$ such that the first $k$ letters of $s$ equal the last $k$ letters. He owns $1/p(s_1 \dots s_k)$. Hence

$$E[T] = \sum_{k \text{ border of } s} \; \prod_{i=1}^{k} \frac{W}{w_{s_i}},$$

where $k = |s|$ counts as a border as well.

The prefix function of $s$ lists all borders, so everything takes $O(|s| + m \log M)$. Solving linear equations for the $|s| + 1$ states of the matching automaton also gives the answer, but elimination is cubic and too slow here.`,
    solve: (s) => {
      const [, weights, word] = s.trim().split('\n') as [string, string, string];
      const w = nums(weights);
      const W = w.reduce((a, b) => a + b, 0);
      const factor = w.map((x) => mul(W, inverse(x)));
      const n = word.length;
      // z[i]: length of the common prefix of the word and its suffix from i.
      const z = new Int32Array(n);
      for (let i = 1, l = 0, r = 0; i < n; i++) {
        if (i < r) z[i] = Math.min(r - i, z[i - l]!);
        while (i + z[i]! < n && word[z[i]!] === word[i + z[i]!]) z[i]!++;
        if (i + z[i]! > r) [l, r] = [i, i + z[i]!];
      }
      let [sum, product] = [0, 1];
      for (let k = 1; k <= n; k++) {
        product = mul(product, factor[word.charCodeAt(k - 1) - 97]!);
        if (k === n || z[n - k] === k) sum = (sum + product) % P;
      }
      return String(sum);
    },
    brute: (s) => {
      const [, weights, word] = s.trim().split('\n') as [string, string, string];
      const w = nums(weights);
      const all = inverse(w.reduce((a, b) => a + b, 0));
      const n = word.length;
      // E[j] = 1 + sum of p(c) E[next(j, c)], solved by elimination modulo the prime.
      const rows = Array.from({ length: n }, (_, j) => {
        const row = Array<number>(n + 1).fill(0);
        row[j] = 1;
        row[n] = 1;
        w.forEach((x, c) => {
          const typed = word.slice(0, j) + String.fromCharCode(97 + c);
          let k = Math.min(n, j + 1);
          while (!typed.endsWith(word.slice(0, k))) k--;
          if (k < n) row[k] = (row[k]! + P - mul(x, all)) % P;
        });
        return row;
      });
      for (let i = 0; i < n; i++) {
        const at = rows.findIndex((row, j) => j >= i && row[i]);
        [rows[i], rows[at]] = [rows[at]!, rows[i]!];
        const inv = inverse(rows[i]![i]!);
        rows[i] = rows[i]!.map((x) => mul(x, inv));
        rows.forEach((row, j) => {
          const f = row[i]!;
          if (j !== i && f) rows[j] = row.map((x, k) => (x + P - mul(f, rows[i]![k]!)) % P);
        });
      }
      return String(rows[0]![n]);
    },
    samples: [
      ['2\n1 1\naa\n', 'It takes 6 pecks on average.'],
      ['2\n1 1\nab\n', 'Only 4 pecks, although this word is as likely as the other one.'],
      ['3\n1 2 3\nc\n'],
    ],
    small: (r) => {
      const m = r.int(1, 3);
      return line(m) + line(...r.ints(m, 1, 5)) + line(r.string(r.int(1, 8), 'abc'.slice(0, m)));
    },
    tests: (r) => {
      const n = 100_000;
      const make = (w: number[], s: string) => line(w.length) + line(...w) + line(s);
      const letters = 'abcdefghijklmnopqrstuvwxyz';
      let fib = ['a', 'ab'];
      while (fib[1]!.length < 60_000) fib = [fib[1]!, fib[1]! + fib[0]!];
      return [make([7], 'a'), make([1000], 'a'.repeat(1000)), make([1, 1000], 'ab'.repeat(20)), make([3, 5], 'a'.repeat(n)), make(r.ints(26, 1, 1000), r.string(n, letters)), make([2, 9], fib[1]!), make([4, 1, 6], 'abacaba'.repeat(14_285)), make([500, 501], `${'a'.repeat(49_999)}b${'a'.repeat(49_999)}`), make(r.ints(26, 1, 1000), letters.repeat(3) + 'abc')];
    },
    helpers: String.raw`const ll M = 1000000007;
ll power(ll a, ll e) {
    ll r = 1;
    for (; e; e >>= 1, a = a * a % M) if (e & 1) r = r * a % M;
    return r;
}`,
    ref: String.raw`int m;
cin >> m;
vector<ll> w(m);
ll total = 0;
for (ll &x : w) cin >> x, total += x;
for (ll &x : w) x = total * power(x, M - 2) % M;
string s;
cin >> s;
int n = s.size();
vector<int> pre(n + 1);
vector<ll> product(n + 1, 1);
for (int i = 1, k = 0; i <= n; i++) {
    product[i] = product[i - 1] * w[s[i - 1] - 'a'] % M;
    if (i == 1) continue;
    while (k && s[k] != s[i - 1]) k = pre[k];
    if (s[k] == s[i - 1]) k++;
    pre[i] = k;
}
ll sum = 0;
for (int k = n; k; k = pre[k]) sum += product[k];
cout << sum % M << '\n';`,
  },
];
