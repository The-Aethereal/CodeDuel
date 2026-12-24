import { join, nums } from '../kit';
import { line, type LibraryProblem } from './define';

const row = (xs: readonly (number | string)[]) => `${join(xs)}\n`;
const P = 1_000_000_007;

export const dp3: LibraryProblem[] = [
  {
    slug: 'running-for-gate-n',
    title: 'Running for gate n',
    level: 'easy',
    tags: ['dynamic programming', 'arrays'],
    text: String.raw`An airport corridor has gates $1, \dots, n$ in a row, and you have to get from gate 1 to gate $n$. Walking from a gate to the next one always takes $w$ seconds.

At gate $i$ there may also be a moving walkway that ends at gate $e_i$ and takes $t_i$ seconds. You can step onto it only at its beginning and cannot leave it before its end, but you are free to walk past it. Some walkways are painfully slow.

You never go backwards. How soon can you be at gate $n$?`,
    input: String.raw`The first line contains $n$ and $w$. Line $i$ of the next $n - 1$ lines contains $e_i$ and $t_i$ for gate $i$. If there is no walkway at gate $i$, the line is \`0 0\`.`.replaceAll('\\`', '`'),
    output: 'Print the smallest number of seconds.',
    limits: String.raw`- $2 \le n \le 3 \cdot 10^4$
- $1 \le w \le 10^6$
- For a walkway, $i < e_i \le n$ and $1 \le t_i \le 10^9$`,
    editorial: String.raw`Let $T_i$ be the earliest moment at which you can stand at gate $i$. All movement goes forward, so when the gates are handled in increasing order, $T_i$ is final before anything starts from gate $i$. From there you can do two things, and each offers a time to another gate:

- $T_{i+1} \leftarrow \min(T_{i+1},\; T_i + w)$,
- $T_{e_i} \leftarrow \min(T_{e_i},\; T_i + t_i)$ if there is a walkway.

Start with $T_1 = 0$ and everything else infinite; the answer is $T_n$. That is $O(n)$, and no shortest-path machinery is necessary, because the order of the gates is already the right order.

The usual mistake is to decide locally: "take the walkway whenever it beats walking the same distance". A good walkway may carry you past the start of a much better one. For the same reason it can be right to walk past a fast walkway. Times add up to at most $3 \cdot 10^{10}$, beyond 32 bits.`,
    solve: (s) => {
      const [n, w, ...v] = nums(s) as [number, number, ...number[]];
      // Backwards: seconds still needed from each gate.
      const left = Array<number>(n + 1).fill(0);
      for (let i = n - 1; i >= 1; i--) {
        const [e, t] = [v[2 * i - 2]!, v[2 * i - 1]!];
        left[i] = w + left[i + 1]!;
        if (e) left[i] = Math.min(left[i]!, t + left[e]!);
      }
      return String(left[1]);
    },
    brute: (s) => {
      const [n, w, ...v] = nums(s) as [number, number, ...number[]];
      const go = (i: number): number => (i === n ? 0 : Math.min(w + go(i + 1), v[2 * i - 2] ? v[2 * i - 1]! + go(v[2 * i - 2]!) : Infinity));
      return String(go(1));
    },
    samples: [
      ['5 10\n4 15\n5 12\n0 0\n0 0\n', 'The first walkway saves 15 seconds but skips gate 2. Walk to gate 2 and take the second one: $10 + 12 = 22$.'],
      ['3 5\n3 11\n0 0\n', 'Walking is faster than this walkway.'],
    ],
    small: (r) => {
      const n = r.int(2, 9);
      return line(n, r.int(1, 6)) + Array.from({ length: n - 1 }, (_, i) => (r.next() < 0.3 ? line(0, 0) : line(r.int(i + 2, n), r.int(1, 14)))).join('');
    },
    tests: (r) => {
      const n = 30_000;
      const k = 8000;
      const make = (w: number, f: (i: number) => [number, number], m = k) => line(m, w) + Array.from({ length: m - 1 }, (_, i) => line(...f(i + 1))).join('');
      return [
        '2 7\n0 0\n',
        '2 7\n2 1\n',
        '4 1000000\n2 1000000000\n3 1\n4 1000000\n',
        make(1e6, () => [0, 0], n),
        make(1000, (i) => [Math.min(n, i + r.int(1, 50)), r.int(1, 40_000)], n),
        make(100, (i) => (i % 3 === 1 ? [Math.min(k, i + 3), 200] : i % 3 === 2 ? [Math.min(k, i + 5), 10] : [0, 0])),
        make(1e6, (i) => [r.int(i + 1, k), r.int(1, 1e9)]),
        make(10, (i) => [k, 10 * (k - i) - Math.floor(i / 2) + (i % 2) * 1000]),
      ];
    },
    ref: String.raw`int n;
ll w;
cin >> n >> w;
vector<ll> T(n + 1, LLONG_MAX);
T[1] = 0;
for (int i = 1; i < n; i++) {
    ll e, t;
    cin >> e >> t;
    T[i + 1] = min(T[i + 1], T[i] + w);
    if (e) T[e] = min(T[e], T[i] + t);
}
cout << T[n] << '\n';`,
  },
  {
    slug: 'one-cube-or-half-the-bowl',
    title: 'One cube or half the bowl',
    level: 'easy',
    tags: ['game theory', 'dynamic programming'],
    text: String.raw`Two friends in a café play with a bowl of sugar cubes. They take turns. A turn is either to take exactly **one** cube, or to take **half** of the cubes in the bowl, rounded down; that second move needs at least 2 cubes in the bowl. Whoever takes the last cube wins.

For several bowls, find out who wins if both play as well as possible.`,
    input: String.raw`The first line contains $t$, the number of bowls. The second line contains $t$ integers, the numbers of cubes $c_1, \dots, c_t$.`,
    output: 'For each bowl print one line: `first` if the player who starts wins, otherwise `second`.',
    limits: String.raw`- $1 \le t \le 1000$
- $1 \le c_i \le 10^5$`,
    editorial: String.raw`Call a number of cubes **good** if the player whose turn it is can win. The moves lead from $c$ to $c - 1$ and to $c - \lfloor c/2 \rfloor = \lceil c/2 \rceil$. Both are smaller, so the numbers can be judged in increasing order:

$c$ is good exactly when at least one of the numbers it leads to is not good, because then you can hand your friend a lost bowl. An empty bowl is not good: the other player has just taken the last cube.

Fill one table up to $10^5$ and answer every bowl by looking it up. The table starts with 1 good, 2 bad, 3 and 4 good, 5 bad, 6 good, 7 bad.

Apart from 2 all bad numbers are odd, which invites a parity rule, but 3, 9, 13 and 21 are odd and good. Computing each bowl by plain recursion without a table repeats the same numbers over and over and never ends for $10^5$, and a recursion with memory may exceed the stack depth, so a loop is best.`,
    solve: (s) => {
      const [, ...c] = nums(s);
      const top = Math.max(...c);
      // Go up and mark everything from which a lost bowl can be reached.
      const good = new Uint8Array(2 * top + 3);
      for (let x = 0; x <= top; x++) {
        if (good[x]) continue;
        good[x + 1] = 1;
        for (const y of [2 * x - 1, 2 * x]) if (y >= 2) good[y] = 1;
      }
      return c.map((x) => (good[x] ? 'first' : 'second')).join('\n');
    },
    brute: (s) => {
      const [, ...c] = nums(s);
      const wins = (x: number): boolean => x > 0 && (!wins(x - 1) || (x >= 2 && !wins(x - Math.floor(x / 2))));
      return c.map((x) => (wins(x) ? 'first' : 'second')).join('\n');
    },
    samples: [['4\n1 2 4 5\n', 'With 2 cubes both moves take one cube and leave the last one to the friend. With 4, take half and leave 2. With 5, the friend gets 4 or 3 and wins.']],
    small: (r) => {
      const t = r.int(1, 6);
      return line(t) + row(r.ints(t, 1, 24));
    },
    tests: (r) => ['1\n100000\n', '1\n2\n', '10\n1 2 3 4 5 6 7 8 9 10\n', line(1000) + row(Array.from({ length: 1000 }, (_, i) => i + 1)), line(1000) + row(Array.from({ length: 1000 }, (_, i) => 100_000 - i)), line(1000) + row(r.ints(1000, 1, 100_000)), line(1000) + row(Array.from({ length: 1000 }, (_, i) => 33_001 + 2 * i))],
    ref: String.raw`int t;
cin >> t;
vector<char> good(100001, 0);
for (int c = 1; c <= 100000; c++) good[c] = !good[c - 1] || (c >= 2 && !good[c - c / 2]);
while (t--) {
    int c;
    cin >> c;
    cout << (good[c] ? "first" : "second") << '\n';
}`,
  },
  {
    slug: 'the-signal-lamp',
    title: 'The signal lamp',
    level: 'easy',
    tags: ['dynamic programming', 'combinatorics'],
    text: String.raw`A ship sends messages with a lamp. A message is a sequence of three kinds of element: a short flash takes 1 second, a long flash takes 3 seconds, and a dark pause takes 2 seconds. A message has to begin and end with a flash, and two pauses may not follow each other directly, since they could not be told apart from one long pause.

How many different messages take exactly $n$ seconds?`,
    input: 'One line with the integer $n$.',
    output: String.raw`Print the number of messages modulo $1\,000\,000\,007$.`,
    limits: String.raw`- $1 \le n \le 10^5$`,
    editorial: String.raw`Whether the next element may be a pause depends only on the latest element. So keep two tables: $F(i)$ is the number of beginnings of a message that last $i$ seconds and end with a flash, and $D(i)$ the number of those that end with a dark pause. The last element was

- a pause after a flash: $D(i) = F(i-2)$,
- a short flash after anything: $F(i-1) + D(i-1)$,
- a long flash after anything: $F(i-3) + D(i-3)$.

The last two add up to $F(i)$. The very first flash follows nothing, which is handled by counting one empty beginning at 0 seconds that a flash, but not a pause, may follow. The answer is $F(n)$, since a message must end with a flash. The loop takes $O(n)$ time.

Check it on small values: 1 second gives 1 message, 2 seconds 1, 3 seconds 2, and 4 seconds 4 (four short; short long; long short; short pause short). If your program says 5 or more for 4 seconds, a pause has slipped to the end or the beginning.`,
    solve: (s) => {
      const n = +s;
      // Only messages: strip the last flash and the pause before it, if there is one.
      const f = Array<number>(n + 1).fill(0);
      for (let i = 1; i <= n; i++) {
        let x = i === 1 || i === 3 ? 1 : 0;
        for (const d of [1, 3, 3, 5]) if (i > d) x += f[i - d]!;
        f[i] = x % P;
      }
      return String(f[n]);
    },
    brute: (s) => {
      const go = (left: number, last: string): number => {
        if (left < 0) return 0;
        if (left === 0) return +(last === 'flash');
        return go(left - 1, 'flash') + go(left - 3, 'flash') + (last === 'flash' ? go(left - 2, 'pause') : 0);
      };
      return String(go(+s, ''));
    },
    samples: [['4\n', 'Four short flashes; short, long; long, short; short, pause, short.'], ['2\n', 'Only two short flashes. A pause cannot stand alone.']],
    small: (r) => line(r.int(1, 30)),
    tests: () => ['1\n', '3\n', '5\n', '6\n', '40\n', '61\n', '1000\n', '99999\n', '100000\n'],
    ref: String.raw`int n;
cin >> n;
vector<ll> F(n + 4, 0), D(n + 4, 0);
// Indices are shifted by 3, and D[0] doubles as the empty beginning.
D[3] = 1;
for (int i = 4; i <= n + 3; i++) {
    F[i] = (F[i - 1] + D[i - 1] + F[i - 3] + D[i - 3]) % 1000000007;
    D[i] = F[i - 2];
}
cout << F[n + 3] << '\n';`,
  },
  {
    slug: 'the-tunnel-with-two-doors',
    title: 'The tunnel with two doors',
    level: 'medium',
    tags: ['dynamic programming', 'intervals'],
    text: String.raw`Wheels of cheese stand in a row in a narrow tunnel with a door at each end. Every day exactly one wheel is carried out and sold: the leftmost one through the left door or the rightmost one through the right door. Cheese improves with age, so wheel $i$ sold on day $d$ brings $d \cdot v_i$ coins.

The cart stands at the door used last. Moving it to the other door costs $c$ coins; on day 1 it may start at either door for free. After $n$ days all wheels are sold. What is the largest possible profit?`,
    input: String.raw`The first line contains $n$ and $c$. The second line contains $v_1, \dots, v_n$ from left to right.`,
    output: 'Print the largest profit.',
    limits: String.raw`- $1 \le n \le 1000$
- $0 \le c \le 10^9$
- $1 \le v_i \le 10^4$`,
    editorial: String.raw`After some days the wheels left form a contiguous block from $l$ to $r$. The number of days gone is $n - (r - l + 1)$, so the day is known from the block. The only other thing that matters is the door at which the cart stands.

Let $L(l, r)$ and $R(l, r)$ be the best profit still to be made from this block with the cart at the left or the right door. With $d = n - (r - l)$ as today's day,

$$L(l,r) = \max\bigl(d v_l + L(l+1, r),\; d v_r + R(l, r-1) - c\bigr),$$

and $R$ is symmetric. Empty blocks are worth 0. Compute by increasing block length. The answer is $\max(L(1,n), R(1,n))$: whoever moves on day 1 may simply start at the right door. There are about $n^2/2$ blocks, a million values.

Selling the cheaper of the two outer wheels first looks natural but fails even for $c = 0$: a dear wheel at the end may hide very cheap ones behind it that should have gone early. Leaving the cart out of the state fails as soon as $c > 0$.`,
    solve: (s) => {
      const [n, c, ...v] = nums(s) as [number, number, ...number[]];
      // Forwards by days: after d days, a wheels went left. Keep the best for each last door.
      let left = Array<number>(n + 1).fill(-Infinity);
      let right = Array<number>(n + 1).fill(-Infinity);
      left[0] = right[0] = 0;
      for (let d = 1; d <= n; d++) {
        const [x, y] = [Array<number>(n + 1).fill(-Infinity), Array<number>(n + 1).fill(-Infinity)];
        for (let a = 0; a <= d; a++) {
          if (a > 0) x[a] = d * v[a - 1]! + Math.max(left[a - 1]!, right[a - 1]! - (d > 1 ? c : 0));
          if (a < d) y[a] = d * v[n - (d - a)]! + Math.max(right[a]!, left[a]! - (d > 1 ? c : 0));
        }
        [left, right] = [x, y];
      }
      return String(left.reduce((m, x, i) => Math.max(m, x, right[i]!), -Infinity));
    },
    brute: (s) => {
      const [n, c, ...v] = nums(s) as [number, number, ...number[]];
      let best = -Infinity;
      for (let m = 0; m < 1 << n; m++) {
        let [l, r, sum] = [0, n - 1, 0];
        for (let d = 1; d <= n; d++) {
          const door = (m >> (d - 1)) & 1;
          if (d > 1 && door !== ((m >> (d - 2)) & 1)) sum -= c;
          sum += d * (door ? v[r--]! : v[l++]!);
        }
        best = Math.max(best, sum);
      }
      return String(best);
    },
    samples: [
      ['4 3\n2 9 1 5\n', 'Left, right, right, right: $2 + 10 + 3 + 36$ minus one move of the cart gives 48.'],
      ['3 100\n4 1 3\n', 'Moving the cart is too dear. Selling from the right gives $3 + 2 + 12 = 17$.'],
    ],
    small: (r) => {
      const n = r.int(1, 9);
      return line(n, r.int(0, r.pick([0, 4, 20]))) + row(r.ints(n, 1, 12));
    },
    tests: (r) => {
      const n = 1000;
      return [
        '1 1000000000\n5\n',
        '2 0\n9 1\n',
        '5 0\n9 1 1 1 5\n',
        line(n, 0) + row(r.ints(n, 1, 10_000)),
        line(n, 40_000) + row(r.ints(n, 1, 10_000)),
        line(n, 1e9) + row(r.ints(n, 1, 10_000)),
        line(n, 500) + row(Array.from({ length: n }, (_, i) => (i % 50 === 0 ? 10_000 : 1 + (i % 50)))),
        line(n - 1, 1000) + row(Array.from({ length: n - 1 }, () => 10_000)),
        line(n, 3000) + row(Array.from({ length: n }, (_, i) => 1 + Math.min(i, n - i) * 10)),
      ];
    },
    ref: String.raw`int n;
ll c;
cin >> n >> c;
vector<ll> v(n), L(n + 1, 0), R(n + 1, 0);
for (auto &x : v) cin >> x;
// L[l], R[l]: block of the current length starting at l.
for (int len = 1; len <= n; len++) {
    ll d = n - len + 1;
    for (int l = 0; l + len <= n; l++) {
        ll a = d * v[l], b = d * v[l + len - 1];
        ll goLeft = L[l + 1], goRight = R[l];
        ll x = max(a + goLeft, b + goRight - (len == n ? 0 : c));
        ll y = max(a + goLeft - (len == n ? 0 : c), b + goRight);
        if (len == 1) x = y = max(a, b);
        L[l] = x, R[l] = y;
    }
}
cout << max(L[0], R[0]) << '\n';`,
  },
  {
    slug: 'rest-as-long-as-you-played',
    title: 'Rest as long as you played',
    level: 'medium',
    tags: ['dynamic programming', 'binary search', 'sorting', 'intervals'],
    text: String.raw`A trumpet player has been offered $n$ gigs at a festival. Gig $i$ runs from minute $s_i$ to minute $e_i$ and pays $p_i$ coins. Gigs can only be played completely.

To protect the lips, a gig of $x$ minutes must be followed by a rest of **at least $x$ minutes** before the next gig may start. The next gig may start exactly when the rest is over. How many coins can the player earn at most?`,
    input: String.raw`The first line contains $n$. Each of the next $n$ lines contains $s_i$, $e_i$ and $p_i$.`,
    output: 'Print the largest possible sum of payments.',
    limits: String.raw`- $1 \le n \le 5 \cdot 10^4$
- $0 \le s_i < e_i \le 10^9$
- $1 \le p_i \le 10^9$`,
    editorial: String.raw`After playing gig $i$ the player is ready again at minute $r_i = e_i + (e_i - s_i) = 2e_i - s_i$. For the future only this moment matters, not what was played before.

Sort the gigs by start. Let $f(k)$ be the most that can be earned from the gigs $k, k+1, \dots$ of the sorted list by somebody who is ready when gig $k$ starts. Either skip it, or play it and continue with the first gig that starts at or after $r_k$:

$$f(k) = \max\bigl(f(k+1),\; p_k + f(\text{next}(r_k))\bigr).$$

Since the list is sorted by start, $\text{next}$ is a binary search, and all later gigs are allowed as well, which is exactly what $f$ assumes. Going from the last gig to the first takes $O(n \log n)$.

Sorting by end, the habit from ordinary interval scheduling, does not work with "the last compatible gig before me" unless you sort by the ready moment $r_i$ instead: a long gig that ends earlier can block the player for longer. Greedy choices by pay or by length are wrong too. Sums reach $5 \cdot 10^{13}$.`,
    solve: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      // Sweep over time: starts and ready moments as events, ready ones first at equal times.
      const byStart = Array.from({ length: n }, (_, i) => i).sort((a, b) => v[3 * a]! - v[3 * b]!);
      const ready = (i: number) => 2 * v[3 * i + 1]! - v[3 * i]!;
      const byReady = Array.from({ length: n }, (_, i) => i).sort((a, b) => ready(a) - ready(b));
      const total = Array<number>(n).fill(0);
      let [best, j] = [0, 0];
      for (const i of byStart) {
        while (j < n && ready(byReady[j]!) <= v[3 * i]!) best = Math.max(best, total[byReady[j++]!]!);
        total[i] = best + v[3 * i + 2]!;
      }
      return String(total.reduce((a, b) => Math.max(a, b), 0));
    },
    brute: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const go = (ready: number): number => {
        let best = 0;
        for (let i = 0; i < n; i++) if (v[3 * i]! >= ready) best = Math.max(best, v[3 * i + 2]! + go(2 * v[3 * i + 1]! - v[3 * i]!));
        return best;
      };
      return String(go(0));
    },
    samples: [
      ['4\n0 3 5\n4 5 4\n6 8 6\n7 9 1\n', 'After gig 1 the player is ready at minute 6 and can play gig 3: 11 coins. Gigs 2 and 3 give 10.'],
      ['2\n0 5 3\n9 10 2\n', 'The gigs do not overlap, but the rest after the first one lasts until minute 10.'],
    ],
    small: (r) => {
      const n = r.int(1, 7);
      return line(n) + Array.from({ length: n }, () => r.int(0, 15)).map((a) => line(a, a + r.int(1, 5), r.int(1, 9))).join('');
    },
    tests: (r) => {
      const make = (n: number, f: (i: number) => [number, number, number]) => line(n) + Array.from({ length: n }, (_, i) => line(...f(i))).join('');
      return [
        '1\n0 1000000000 7\n',
        '3\n0 1 1\n2 3 1\n4 5 1\n',
        '3\n5 6 4\n5 6 9\n5 6 2\n',
        '3\n0 10 5\n11 12 3\n14 15 3\n',
        make(50_000, () => {
          const a = r.int(100_000, 999_000);
          return [a, a + r.int(1, 90), r.int(1, 99)];
        }),
        make(4000, () => {
          const a = r.int(0, 999_000_000);
          return [a, a + r.int(1, 1_000_000), r.int(1, 1e9)];
        }),
        make(3000, (i) => [2 * i, 2 * i + 1, 1e9]),
        make(3000, (i) => (i % 2 ? [10 * i, 10 * i + 9, 3] : [10 * i, 10 * i + 3, 2])),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<array<ll, 3>> g(n);
for (auto &x : g) cin >> x[0] >> x[1] >> x[2];
sort(g.begin(), g.end());
vector<ll> f(n + 1, 0);
for (int k = n - 1; k >= 0; k--) {
    ll ready = 2 * g[k][1] - g[k][0];
    int next = lower_bound(g.begin(), g.end(), array<ll, 3>{ready, -1, -1}) - g.begin();
    f[k] = max(f[k + 1], g[k][2] + f[next]);
}
cout << f[0] << '\n';`,
  },
  {
    slug: 'change-in-one-kind-of-coin',
    title: 'Change in one kind of coin',
    level: 'medium',
    tags: ['knapsack', 'number theory', 'dynamic programming'],
    text: String.raw`Your purse holds $n$ coins from many countries, with values $a_1, \dots, a_n$. The owner of a kiosk accepts all of them but has only one kind of coin for change, worth $q$, and an endless supply of it.

You can buy something with price $x$ if you can hand over some of your coins and get back some number (maybe zero) of coins worth $q$ so that you have paid exactly $x$. For how many positive whole prices $x$ is that possible?`,
    input: String.raw`The first line contains $n$ and $q$. The second line contains $a_1, \dots, a_n$.`,
    output: 'Print the number of positive integers $x$ that can be paid.',
    limits: String.raw`- $1 \le n \le 2000$
- $1 \le q \le 1000$
- $1 \le a_i \le 10^9$`,
    editorial: String.raw`Handing over coins with sum $S$ makes exactly the prices $S, S - q, S - 2q, \dots$ possible. All of them have the same remainder modulo $q$. So among all sums with the same remainder, the **largest** one covers everything the others cover, and nothing else has to be known.

Let $B_r$ be the largest sum of some of the coins that leaves remainder $r$, or "impossible". Adding the coins one by one, a new table is

$$B'_{(r + a) \bmod q} = \max\bigl(B_{(r+a) \bmod q},\; B_r + a\bigr).$$

Use a copy of the table for every coin, because with remainders there is no safe direction for updating in place. This takes $O(nq)$, two million steps, however large the coins are.

For each reachable remainder count the positive numbers $x \le B_r$ with $x \equiv r$: that is $\lfloor (B_r - r)/q \rfloor + 1$ for $r > 0$, and $B_0 / q$ for $r = 0$, since a price of 0 does not count.

A knapsack over the sums themselves would need $2 \cdot 10^{12}$ entries. Assuming that all prices up to the total are possible is wrong when remainders cannot be reached.`,
    solve: (s) => {
      const [n, q, ...a] = nums(s) as [number, number, ...number[]];
      // The other way round: hand over everything, then keep back as little as possible for each remainder.
      const total = a.reduce((x, y) => x + y, 0);
      let keep = Array<number>(q).fill(Infinity);
      keep[0] = 0;
      for (let i = 0; i < n; i++) {
        const x = a[i]!;
        const shift = x % q;
        keep = keep.map((k, r) => Math.min(k, keep[(r - shift + q) % q]! + x));
      }
      let count = 0;
      for (const k of keep) if (k <= total) count += Math.ceil((total - k) / q);
      return String(count);
    },
    brute: (s) => {
      const [n, q, ...a] = nums(s) as [number, number, ...number[]];
      const prices = new Set<number>();
      for (let m = 0; m < 1 << n; m++) for (let x = a.reduce((t, y, i) => t + ((m >> i) & 1 ? y : 0), 0); x > 0; x -= q) prices.add(x);
      return String(prices.size);
    },
    samples: [
      ['2 5\n3 10\n', 'The sums 3, 10 and 13 make the prices 3; 10, 5; 13, 8, 3 possible. That is 5 prices.'],
      ['3 1\n4 4 2\n', 'With change in ones every price up to 10 works.'],
    ],
    small: (r) => {
      const n = r.int(1, 7);
      return line(n, r.int(1, 12)) + row(r.ints(n, 1, 25));
    },
    tests: (r) => [
      '1 1000\n1\n',
      '1 7\n7\n',
      '4 6\n2 4 6 8\n',
      '3 10\n5 5 5\n',
      line(2000, 1000) + row(r.ints(2000, 1, 1e9)),
      line(2000, 997) + row(Array.from({ length: 2000 }, () => 997 * r.int(1, 1_000_000))),
      line(2000, 1000) + row(Array.from({ length: 2000 }, () => 50 * r.int(1, 20_000_000))),
      line(12, 991) + row(r.ints(12, 1, 1e9)),
      line(2000, 999) + row(Array.from({ length: 2000 }, () => 1e9)),
      line(500, 1000) + row(Array.from({ length: 500 }, () => 1)),
    ],
    ref: String.raw`int n, q;
cin >> n >> q;
vector<ll> B(q, -1);
B[0] = 0;
while (n--) {
    ll a;
    cin >> a;
    vector<ll> C = B;
    for (int r = 0; r < q; r++)
        if (B[r] >= 0) {
            int to = (r + a) % q;
            C[to] = max(C[to], B[r] + a);
        }
    B = C;
}
ll count = B[0] / q;
for (int r = 1; r < q; r++) if (B[r] >= 0) count += (B[r] - r) / q + 1;
cout << count << '\n';`,
  },
  {
    slug: 'the-glaziers-last-pane',
    title: "The glazier's last pane",
    level: 'medium',
    tags: ['dynamic programming', 'recursion'],
    text: String.raw`A glazier owns one pane of patterned glass, $W$ cm wide and $H$ cm high. A cut always goes straight through a whole piece, from one edge to the opposite edge, parallel to the sides and at a whole number of centimetres. It splits the piece in two, and each cut costs $q$ coins per centimetre of its length.

Customers buy pieces of $k$ formats. Format $i$ is $w_i$ wide, $h_i$ high and brings $p_i$ coins; any number of pieces of the same format can be sold. A piece must have **exactly** the format, and because of the pattern it cannot be turned. Other pieces are worth nothing. What is the largest possible profit?`,
    input: String.raw`The first line contains $W$, $H$, $k$ and $q$. Each of the next $k$ lines contains $w_i$, $h_i$ and $p_i$. Formats may repeat.`,
    output: 'Print the largest profit: the prices of the pieces sold minus the costs of all cuts.',
    limits: String.raw`- $1 \le W, H \le 200$
- $1 \le k \le 1000$
- $0 \le q \le 1000$
- $1 \le w_i \le 200$, $1 \le h_i \le 200$
- $1 \le p_i \le 10^9$`,
    editorial: String.raw`After any cut the two pieces have nothing to do with each other any more, and it does not matter how a piece was made, only its size. So let $f(w, h)$ be the best profit from a piece of that size. Its options are

- throw it away: 0,
- sell it as it is, if there is such a format: the best price for $(w, h)$,
- cut it vertically at $x$: $f(x, h) + f(w - x, h) - q h$,
- cut it horizontally at $y$: $f(w, y) + f(w, h - y) - q w$.

Every option leads to smaller pieces, so fill the table by increasing width and height. By symmetry only cuts up to the middle are needed. This is about $W H (W + H) / 2$, 8 million steps.

The formula also covers trimming: cutting off a strip and throwing it away is a cut whose second part is worth 0. That is why the format does not have to divide the pane.

Choosing the format with the best price per area fails, because leftovers and cutting costs matter. So does cutting the pane into equal strips first. Profits reach $4 \cdot 10^{13}$ when small pieces are dear.`,
    solve: (s) => {
      const [W, H, k, q, ...v] = nums(s) as [number, number, number, number, ...number[]];
      const f = Array.from({ length: W + 1 }, () => new Float64Array(H + 1));
      for (let i = 0; i < k; i++) {
        const [w, h, p] = [v[3 * i]!, v[3 * i + 1]!, v[3 * i + 2]!];
        if (w <= W && h <= H) f[w]![h] = Math.max(f[w]![h]!, p);
      }
      // Push: when a size is final, combine it with every final size of the same height or width.
      for (let w = 1; w <= W; w++)
        for (let h = 1; h <= H; h++) {
          const x = f[w]![h]!;
          for (let w2 = 1; w2 <= w && w + w2 <= W; w2++) f[w + w2]![h] = Math.max(f[w + w2]![h]!, x + f[w2]![h]! - q * h);
          for (let h2 = 1; h2 <= h && h + h2 <= H; h2++) f[w]![h + h2] = Math.max(f[w]![h + h2]!, x + f[w]![h2]! - q * w);
        }
      return String(f[W]![H]);
    },
    brute: (s) => {
      const [W, H, k, q, ...v] = nums(s) as [number, number, number, number, ...number[]];
      const go = (w: number, h: number): number => {
        let best = 0;
        for (let i = 0; i < k; i++) if (v[3 * i] === w && v[3 * i + 1] === h) best = Math.max(best, v[3 * i + 2]!);
        for (let x = 1; x < w; x++) best = Math.max(best, go(x, h) + go(w - x, h) - q * h);
        for (let y = 1; y < h; y++) best = Math.max(best, go(w, y) + go(w, h - y) - q * w);
        return best;
      };
      return String(go(W, H));
    },
    samples: [
      ['5 4 2 1\n2 4 17\n3 2 9\n', 'Cut off a 2 by 4 piece (cost 4) and halve the remaining 3 by 4 piece (cost 3): $17 + 9 + 9 - 7 = 28$.'],
      ['3 2 1 5\n2 3 100\n', 'The piece must not be turned.'],
    ],
    small: (r) => {
      const [W, H, k] = [r.int(1, 4), r.int(1, 4), r.int(1, 3)];
      return line(W, H, k, r.int(0, 3)) + Array.from({ length: k }, () => line(r.int(1, 4), r.int(1, 4), r.int(1, 30))).join('');
    },
    tests: (r) => {
      const make = (W: number, H: number, k: number, q: number, f: (i: number) => [number, number, number]) => line(W, H, k, q) + Array.from({ length: k }, (_, i) => line(...f(i))).join('');
      return [
        '1 1 1 1000\n1 1 5\n',
        '7 7 2 0\n3 3 9\n4 4 16\n',
        '6 5 3 2\n6 5 10\n6 5 30\n6 5 20\n',
        make(200, 200, 1, 0, () => [1, 1, 1e9]),
        make(200, 200, 1, 1000, () => [1, 1, 1001]),
        make(200, 200, 1000, 3, () => {
          const [w, h] = [r.int(5, 90), r.int(5, 90)];
          return [w, h, w * h * 10 + r.int(0, 900)];
        }),
        make(200, 199, 30, 10, () => {
          const [w, h] = [r.int(7, 70), r.int(7, 70)];
          return [w, h, w * h * 5 + r.int(0, 2000)];
        }),
        make(199, 200, 1000, 0, () => [r.int(1, 200), r.int(1, 200), r.int(1, 1e9)]),
        make(200, 3, 50, 1, () => [r.int(1, 200), r.int(1, 3), r.int(1, 500)]),
      ];
    },
    ref: String.raw`int W, H, k;
ll q;
cin >> W >> H >> k >> q;
vector<vector<ll>> f(W + 1, vector<ll>(H + 1, 0));
while (k--) {
    int w, h;
    ll p;
    cin >> w >> h >> p;
    if (w <= W && h <= H) f[w][h] = max(f[w][h], p);
}
for (int w = 1; w <= W; w++)
    for (int h = 1; h <= H; h++) {
        ll best = f[w][h];
        for (int x = 1; 2 * x <= w; x++) best = max(best, f[x][h] + f[w - x][h] - q * h);
        for (int y = 1; 2 * y <= h; y++) best = max(best, f[w][y] + f[w][h - y] - q * w);
        f[w][h] = best;
    }
cout << f[W][H] << '\n';`,
  },
  {
    slug: 'leaving-out-notes',
    title: 'Leaving out notes',
    level: 'medium',
    tags: ['dynamic programming', 'strings', 'combinatorics'],
    text: String.raw`A practice sheet shows a long row of notes, each written as a lowercase letter. A student invents melodies by leaving out some of the notes, possibly none, but never all; the notes that remain keep their order. The teacher only accepts melodies in which **no two neighbouring notes are equal**.

How many different melodies can the student present? Two melodies are different if they sound different: where the notes stood on the sheet does not matter.`,
    input: 'One line with the notes, a string of lowercase letters.',
    output: String.raw`Print the number of different melodies modulo $1\,000\,000\,007$.`,
    limits: 'The string has between 1 and $10^5$ letters.',
    editorial: String.raw`The difficulty is counting each melody once although it can be found in many places. Classify the melodies by their **last note**: let $E_c$ be the number of different accepted melodies that end in $c$ and can be found in the part of the sheet read so far.

Now read the next note $c$. Every accepted melody ending in $c$ within the longer part consists of $c$ alone, or of a shorter accepted melody ending in some $d \ne c$, followed by $c$. The shorter one can be found before this position, and every one of them can now be extended. Therefore

$$E_c = 1 + \sum_{d \ne c} E_d.$$

This is an assignment, not an addition: the old melodies ending in $c$ are all contained in the new count, because their last note can be moved to the newest $c$. That single observation removes all duplicates. The other values do not change.

Keep the sum of all $E$ to do each step in constant time; the final sum is the answer. Adding instead of assigning counts places rather than melodies: \`aa\` would give 2 instead of 1. Deleting equal neighbours on the sheet first is harmless, but does not solve the problem.`.replaceAll('\\`', '`'),
    solve: (s) => {
      const t = [...s.trim()].map((c) => c.charCodeAt(0) - 97);
      // From the right: g[c] counts melodies that start at the first c from here on.
      const g = Array<number>(26).fill(0);
      for (let i = t.length - 1; i >= 0; i--) {
        let sum = 1;
        for (let d = 0; d < 26; d++) if (d !== t[i]) sum += g[d]!;
        g[t[i]!] = sum % P;
      }
      return String(g.reduce((a, b) => a + b, 0) % P);
    },
    brute: (s) => {
      const t = s.trim();
      const seen = new Set<string>();
      for (let m = 1; m < 1 << t.length; m++) {
        const x = [...t].filter((_, i) => (m >> i) & 1).join('');
        if (!/(.)\1/.test(x)) seen.add(x);
      }
      return String(seen.size);
    },
    samples: [
      ['abab\n', 'The melodies are a, b, ab, ba, aba, bab and abab.'],
      ['ccc\n', 'Only the single note c.'],
      ['aba\n'],
    ],
    small: (r) => `${r.string(r.int(1, 9), r.pick(['ab', 'abc', 'abcd']))}\n`,
    tests: (r) => ['z\n', 'abc\n', 'aabbaa\n', 'abcabcabc\n', `${'q'.repeat(100_000)}\n`, `${'ab'.repeat(50_000)}\n`, `${r.string(100_000, 'abcdefghijklmnopqrstuvwxyz')}\n`, `${r.string(99_999, 'aaab')}\n`, `${'abcdefghijklmnopqrstuvwxyz'.repeat(3)}\n`],
    ref: String.raw`const ll M = 1000000007;
string s;
cin >> s;
vector<ll> E(26, 0);
ll all = 0;
for (char ch : s) {
    int c = ch - 'a';
    ll now = (1 + all - E[c] + M) % M;
    all = (all - E[c] + now + M) % M;
    E[c] = now;
}
cout << all << '\n';`,
  },
  {
    slug: 'a-moth-eaten-quilt',
    title: 'A moth-eaten quilt',
    level: 'hard',
    tags: ['bitmask dp', 'dynamic programming', 'grid'],
    text: String.raw`An old quilt is made of $R$ rows of $C$ patches. Moths have ruined some of the patches. A tailor wants to cut as many potholders as possible out of it: a potholder is a square of $2 \times 2$ patches, all of them intact, cut along the seams. Potholders cannot overlap.

How many can the tailor get?`,
    input: String.raw`The first line contains $R$ and $C$. Each of the next $R$ lines contains $C$ characters: a dot for an intact patch and # for a ruined one.`,
    output: 'Print the largest possible number of potholders.',
    limits: String.raw`- $1 \le R \le 500$
- $1 \le C \le 10$`,
    editorial: String.raw`The quilt is long but narrow, which suggests going row by row and remembering what the previous rows did to the current one. A potholder that starts in row $i$ also takes patches of row $i+1$ and nothing further down. So the state is the set of patches of the current row that are already taken: a mask of $C$ bits.

For a row with taken set $m$, choose the potholders that start here. Their left edges form a set $s$ without two neighbouring columns. The patches $p = s \cup (s \ll 1)$ must be intact in rows $i$ and $i+1$ and must not meet $m$. Then $p$ is the taken set of the next row, and the count grows by $|s|$.

There are only 89 sets $s$ without neighbours in 9 columns, and every reachable mask comes from one of them. So each row costs at most $89 \cdot 89$ combinations, about 4 million steps for the whole quilt. Treating the patches one at a time, with a mask of the last $C + 1$ patches, is just as good.

Greedy cutting from the top left fails: a potholder pushed to the left edge can destroy two others that would have fitted around a hole. Counting separately in each pair of rows fails too, since potholders may start in even and odd rows side by side.`,
    solve: (s) => {
      const [head, ...g] = s.trim().split('\n') as [string, ...string[]];
      const [R, C] = nums(head) as [number, number];
      const starts: { p: number; k: number }[] = [];
      for (let m = 0; m < 1 << Math.max(0, C - 1); m++)
        if (!(m & (m << 1))) starts.push({ p: m | (m << 1), k: [...m.toString(2)].filter((c) => c === '1').length });
      const holes = g.map((x) => [...x].reduce((m, c, j) => m | (+(c === '#') << j), 0));
      let best = new Map<number, number>([[0, 0]]);
      for (let i = 0; i + 1 < R; i++) {
        const fits = starts.filter(({ p }) => !(p & (holes[i]! | holes[i + 1]!)));
        const next = new Map<number, number>();
        for (const [m, c] of best) for (const { p, k } of fits) if (!(p & m) && c + k > (next.get(p) ?? -1)) next.set(p, c + k);
        best = next;
      }
      return String(Math.max(...best.values()));
    },
    brute: (s) => {
      const [head, ...g] = s.trim().split('\n') as [string, ...string[]];
      const [R, C] = nums(head) as [number, number];
      const used = g.map((x) => [...x].map((c) => c === '#'));
      const go = (at: number): number => {
        if (at === R * C) return 0;
        const [i, j] = [Math.floor(at / C), at % C];
        let best = go(at + 1);
        if (i + 1 < R && j + 1 < C) {
          const [a, b] = [used[i]!, used[i + 1]!];
          if (!a[j] && !a[j + 1] && !b[j] && !b[j + 1]) {
            a[j] = a[j + 1] = b[j] = b[j + 1] = true;
            best = Math.max(best, 1 + go(at + 1));
            a[j] = a[j + 1] = b[j] = b[j + 1] = false;
          }
        }
        return best;
      };
      return String(go(0));
    },
    samples: [
      ['4 5\n..#..\n.....\n.....\n#...#\n', 'Take the two top corners and the middle of the last two rows. Three is the most.'],
      ['3 4\n#..#\n....\n..#.\n', 'There are two places for a potholder, but both need the second patch of the second row.'],
    ],
    small: (r) => {
      const [R, C] = [r.int(1, 5), r.int(1, 5)];
      const cells = r.pick(['...#', '........#']);
      return line(R, C) + Array.from({ length: R }, () => `${r.string(C, cells)}\n`).join('');
    },
    tests: (r) => {
      const make = (R: number, C: number, f: (i: number, j: number) => boolean) => line(R, C) + Array.from({ length: R }, (_, i) => `${Array.from({ length: C }, (_, j) => (f(i, j) ? '#' : '.')).join('')}\n`).join('');
      return [
        '1 10\n..........\n',
        '3 1\n.\n.\n.\n',
        '2 2\n..\n..\n',
        make(500, 10, () => false),
        make(499, 9, () => false),
        make(500, 10, () => true),
        make(500, 10, () => r.next() < 0.08),
        make(500, 10, () => r.next() < 0.18),
        make(500, 10, (i, j) => (i % 5 === 0 && j % 5 === (i / 5) % 5) || r.next() < 0.02),
        make(500, 9, (i, j) => (3 * i + j) % 13 === 0),
      ];
    },
    ref: String.raw`int R, C;
cin >> R >> C;
vector<string> g(R);
for (auto &x : g) cin >> x;
// Patch by patch. Bit j: patch j of the row being processed (or, left of the cursor, of the next row) is taken.
// One more bit remembers whether the patch at the cursor's left neighbour was free above.
const int NO = -1e9;
vector<int> f(1 << C, NO), h;
f[0] = 0;
for (int i = 0; i + 1 < R; i++) {
    vector<int> cur = f, skip(1 << C, NO);
    // cur: cursor at column j, no potholder reaches into it from the left; skip: one does.
    for (int j = 0; j < C; j++) {
        vector<int> a(1 << C, NO), b(1 << C, NO);
        bool ok = j + 1 < C && g[i][j] == '.' && g[i][j + 1] == '.' && g[i + 1][j] == '.' && g[i + 1][j + 1] == '.';
        for (int m = 0; m < 1 << C; m++) {
            if (cur[m] >= 0) {
                int off = m & ~(1 << j);
                a[off] = max(a[off], cur[m]);
                if (ok && !(m >> j & 3)) b[m | 1 << j] = max(b[m | 1 << j], cur[m] + 1);
            }
            if (skip[m] >= 0) a[m | 1 << j] = max(a[m | 1 << j], skip[m]);
        }
        cur = a, skip = b;
    }
    f = cur;
}
cout << *max_element(f.begin(), f.end()) << '\n';`,
  },
  {
    slug: 'the-grumbling-queue',
    title: 'The grumbling queue',
    level: 'hard',
    tags: ['combinatorics', 'dynamic programming', 'prefix sums'],
    text: String.raw`People of $n$ different heights queue for a puppet show; person 1 is the shortest and person $n$ the tallest. Everybody grumbles once for **each taller person** standing somewhere in front of them. Person $i$ goes home angry after more than $c_i$ grumbles.

In how many orders can the people stand so that nobody goes home and exactly $k$ grumbles are heard in total?`,
    input: String.raw`The first line contains $n$ and $k$. The second line contains $c_1, \dots, c_n$.`,
    output: String.raw`Print the number of orders modulo $1\,000\,000\,007$.`,
    limits: String.raw`- $1 \le n \le 400$
- $0 \le k \le 3 \cdot 10^4$
- $0 \le c_i < n$`,
    editorial: String.raw`Build the queue by inserting people from the **tallest to the shortest**. When person $i$ is inserted, exactly the $n - i$ taller people are there already. Standing behind $x$ of them means $x$ grumbles, and every $x$ from 0 to $n - i$ is one possible place. People inserted later are shorter, so they never change anybody's number of grumbles.

So an order corresponds to a free choice of $x_1, \dots, x_n$ with $0 \le x_i \le m_i$, where $m_i = \min(c_i, n - i)$. The question becomes: how many such choices have the sum $k$? No permutations are left.

Let $f(s)$ be the number of choices with sum $s$ for the people treated so far. Adding person $i$ gives $f'(s) = f(s) + f(s-1) + \dots + f(s - m_i)$. Each of these is a sum over a window, which slides by one when $s$ grows by one. With a running sum (or prefix sums) one person costs $O(k)$ and all together $O(nk)$, 12 million steps. Adding up every window anew would take a few billion.

Inserting from the shortest upwards does not work, because each new person changes the grumbles of everybody behind.`,
    solve: (s) => {
      const [n, k, ...c] = nums(s) as [number, number, ...number[]];
      const f = new Int32Array(k + 1);
      f[0] = 1;
      for (let i = 1; i <= n; i++) {
        // Multiply by (1 - x^(m+1)) / (1 - x) in place.
        const m = Math.min(c[i - 1]!, n - i);
        for (let t = k; t > m; t--) f[t] = (f[t]! - f[t - m - 1]! + P) % P;
        for (let t = 1; t <= k; t++) f[t] = (f[t]! + f[t - 1]!) % P;
      }
      return String(f[k]);
    },
    brute: (s) => {
      const [n, k, ...c] = nums(s) as [number, number, ...number[]];
      let count = 0;
      const go = (front: number[], total: number) => {
        if (front.length === n) count += +(total === k);
        else
          for (let i = 1; i <= n; i++) {
            if (front.includes(i)) continue;
            const g = front.filter((x) => x > i).length;
            if (g <= c[i - 1]!) go([...front, i], total + g);
          }
      };
      go([], 0);
      return String(count);
    },
    samples: [
      ['3 1\n2 2 2\n', 'The orders 1 3 2 and 2 1 3, from front to back.'],
      ['3 2\n1 1 1\n', 'Person 1 may grumble only once, so person 2 has to grumble too: 3 stands in front of 2, and 1 behind exactly one of them, 3 1 2.'],
      ['2 5\n1 1\n'],
    ],
    small: (r) => {
      const n = r.int(1, 6);
      return line(n, r.int(0, Math.min(9, (n * (n - 1)) / 2 + 1))) + row(r.next() < 0.3 ? Array<number>(n).fill(n - 1) : r.ints(n, 0, n - 1));
    },
    tests: (r) => {
      const n = 400;
      const free = Array<number>(n).fill(n - 1);
      return [
        '1 0\n0\n',
        '1 1\n0\n',
        '5 10\n4 4 4 4 4\n',
        '5 0\n0 0 0 0 0\n',
        line(n, 30_000) + row(free),
        line(n, 0) + row(free),
        line(n, 30_000) + row(r.ints(n, 100, n - 1)),
        line(n, 200) + row(Array<number>(n).fill(1)),
        line(n, 20_000) + row(Array.from({ length: n }, (_, i) => (i % 3 ? 399 : 5))),
        line(n - 1, 29_999) + row(r.ints(n - 1, 0, n - 2)),
      ];
    },
    ref: String.raw`const ll M = 1000000007;
int n, k;
cin >> n >> k;
vector<ll> f(k + 1, 0), g(k + 1);
f[0] = 1;
for (int i = 1; i <= n; i++) {
    int c;
    cin >> c;
    c = min(c, n - i);
    ll window = 0;
    for (int s = 0; s <= k; s++) {
        window += f[s];
        if (s > c) window -= f[s - c - 1];
        g[s] = window % M;
    }
    swap(f, g);
}
cout << f[k] << '\n';`,
  },
];
