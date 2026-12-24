import { join, nums } from '../kit';
import { line, type LibraryProblem } from './define';

const row = (xs: readonly (number | string)[]) => `${join(xs)}\n`;
const P = 1_000_000_007;
/** a * b modulo P without leaving the exact range of doubles. */
const mul = (a: number, b: number) => (((a * (b >>> 16)) % P) * 65_536 + a * (b & 65_535)) % P;

export const dp4: LibraryProblem[] = [
  {
    slug: 'left-hand-right-hand',
    title: 'Left hand, right hand',
    level: 'easy',
    tags: ['dynamic programming', 'arrays'],
    text: String.raw`A climbing route has $n$ holds, and a climber grabs all of them in order, each with one hand. Grabbing hold $i$ with the left hand takes $l_i$ units of strength, with the right hand $r_i$ units.

Grabbing two holds in a row with the **same** hand is awkward and takes $c$ units extra each time it happens. How much strength does the route take at least?`,
    input: String.raw`The first line contains $n$ and $c$. The second line contains $l_1, \dots, l_n$, the third line $r_1, \dots, r_n$.`,
    output: 'Print the smallest total strength.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $0 \le c \le 10^9$
- $1 \le l_i, r_i \le 10^9$`,
    editorial: String.raw`The past influences the future only through the hand used last. So keep two numbers while going up the route: $L$, the least strength used so far if the latest hold was grabbed with the left hand, and $R$, the same for the right hand. For the next hold both are replaced at the same time:

$$L' = l_i + \min(L + c,\; R), \qquad R' = r_i + \min(R + c,\; L).$$

Start with $L = l_1$ and $R = r_1$ and print the smaller of the two at the end. Each hold takes constant time.

The new $R'$ must use the **old** $L$, so compute both before storing either.

Choosing the cheaper hand hold by hold ignores the penalty, and choosing the hand that is cheaper now including the penalty is still short-sighted: accepting a slightly worse hand on this hold can put the right hand in place for a much dearer one later. Totals reach $6 \cdot 10^{13}$, so use 64-bit integers.`,
    solve: (s) => {
      const [n, c, ...v] = nums(s) as [number, number, ...number[]];
      // Start from the alternating plan that is forced between two repeats: f[i][h] over the place of the last repeat.
      const cost = (i: number, hand: number) => v[hand * n + i]!;
      const alt = [[0], [0]]; // strength of holds 0..i-1 when hand (i + side) % 2 grabs hold i
      for (const side of [0, 1]) for (let i = 0; i < n; i++) alt[side]!.push(alt[side]![i]! + cost(i, (i + side) % 2));
      // A repeat switches between the two alternating patterns.
      let best = [0, 0] as [number, number]; // cheapest way to be in the pattern, minus its prefix
      for (let i = 1; i < n; i++) {
        const gap = alt[0]![i]! - alt[1]![i]!;
        best = [Math.min(best[0], best[1] - gap + c), Math.min(best[1], best[0] + gap + c)];
      }
      return String(Math.min(best[0] + alt[0]![n]!, best[1] + alt[1]![n]!));
    },
    brute: (s) => {
      const [n, c, ...v] = nums(s) as [number, number, ...number[]];
      let best = Infinity;
      for (let m = 0; m < 1 << n; m++) {
        let sum = 0;
        for (let i = 0; i < n; i++) {
          const h = (m >> i) & 1;
          sum += v[h * n + i]! + (i && ((m >> (i - 1)) & 1) === h ? c : 0);
        }
        best = Math.min(best, sum);
      }
      return String(best);
    },
    samples: [
      ['4 3\n2 6 2 9\n5 5 4 1\n', 'Left, right, left, right: $2 + 5 + 2 + 1 = 10$ without any repeat.'],
      ['3 2\n1 1 1\n9 7 9\n', 'Three times left costs $3 + 2 \\cdot 2 = 7$. Alternating costs $1 + 7 + 1 = 9$.'],
    ],
    small: (r) => {
      const n = r.int(1, 9);
      return line(n, r.int(0, 6)) + row(r.ints(n, 1, 10)) + row(r.ints(n, 1, 10));
    },
    tests: (r) => {
      const n = 30_000;
      const k = 8000;
      return [
        '1 5\n3\n2\n',
        '2 1000000000\n1 1\n1000000000 1000000000\n',
        '5 0\n1 9 1 1 9\n9 1 9 9 1\n',
        '6 4\n1 1 1 1 1 50\n4 4 4 4 4 1\n',
        line(n, 40) + row(r.ints(n, 1, 100)) + row(r.ints(n, 1, 100)),
        line(k, 3e8) + row(r.ints(k, 1, 1e9)) + row(r.ints(k, 1, 1e9)),
        line(k, 1e9) + row(Array.from({ length: k }, () => 1e9)) + row(Array.from({ length: k }, () => 1e9)),
        line(n, 7) + row(Array.from({ length: n }, (_, i) => 10 + (Math.floor(i / 5) % 2) * 6)) + row(Array.from({ length: n }, (_, i) => 13 + (i % 3))),
      ];
    },
    ref: String.raw`int n;
ll c;
cin >> n >> c;
vector<ll> l(n), r(n);
for (auto &x : l) cin >> x;
for (auto &x : r) cin >> x;
ll L = l[0], R = r[0];
for (int i = 1; i < n; i++) {
    ll a = l[i] + min(L + c, R), b = r[i] + min(R + c, L);
    L = a, R = b;
}
cout << min(L, R) << '\n';`,
  },
  {
    slug: 'the-superstitious-shopper',
    title: 'The superstitious shopper',
    level: 'easy',
    tags: ['dynamic programming', 'combinatorics', 'math'],
    text: String.raw`A shopper stands in front of a shelf with $n$ different souvenirs and is willing to buy any selection of them, with one condition: the last digit of the total price has to be the lucky digit $z$.

How many selections of **at least one** souvenir satisfy the shopper? Souvenirs with equal prices are still different souvenirs.`,
    input: String.raw`The first line contains $n$ and $z$. The second line contains the prices $a_1, \dots, a_n$.`,
    output: String.raw`Print the number of selections modulo $1\,000\,000\,007$.`,
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $0 \le z \le 9$
- $1 \le a_i \le 10^9$`,
    editorial: String.raw`Only the last digit of a sum matters, and the last digit of a sum follows from the last digits of its parts. So all selections fall into ten groups, and ten counters are enough.

Let $w_d$ be the number of selections, including the empty one, of the souvenirs seen so far whose total ends in $d$. Start with $w_0 = 1$. A new souvenir with price $a$ is either left on the shelf or added:

$$w'_d = w_d + w_{(d - a) \bmod 10}.$$

Compute the ten new values from the ten old ones, not in place: with a cyclic shift there is no safe order, and in-place updates would buy a souvenir twice. The work is $10n$ steps.

In the end the empty selection has to be removed; its total 0 ends in 0, so subtract 1 only if $z = 0$. That is the case most programs miss, together with the negative remainder that many languages return for $(d - a) \bmod 10$. Dividing $2^n$ by 10 is no answer either, since the groups are generally not equally large.`,
    solve: (s) => {
      const [, z, ...a] = nums(s) as [number, number, ...number[]];
      // Souvenirs with the same last digit d together contribute (1 + x^d)^count modulo x^10 - 1.
      const times = (p: number[], q: number[]) => {
        const out = Array<number>(10).fill(0);
        for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) out[(i + j) % 10] = (out[(i + j) % 10]! + mul(p[i]!, q[j]!)) % P;
        return out;
      };
      let all = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      for (let d = 0; d < 10; d++) {
        let base = Array<number>(10).fill(0);
        base[0]!++;
        base[d]!++;
        for (let e = a.filter((x) => x % 10 === d).length; e; e >>= 1) {
          if (e & 1) all = times(all, base);
          base = times(base, base);
        }
      }
      return String((all[z]! - +(z === 0) + P) % P);
    },
    brute: (s) => {
      const [n, z, ...a] = nums(s) as [number, number, ...number[]];
      let c = 0;
      for (let m = 1; m < 1 << n; m++) c += +(a.reduce((t, x, i) => t + ((m >> i) & 1 ? x : 0), 0) % 10 === z);
      return String(c);
    },
    samples: [
      ['4 5\n5 12 13 20\n', 'The selections are 5; 5 and 20; 12 and 13; 12, 13 and 20.'],
      ['3 0\n4 4 8\n', 'No selection has a total ending in 0. Buying nothing does not count.'],
    ],
    small: (r) => {
      const n = r.int(1, 9);
      return line(n, r.int(0, 9)) + row(r.ints(n, 1, r.pick([5, 40])));
    },
    tests: (r) => {
      const n = 30_000;
      return [
        '1 0\n10\n',
        '1 0\n9\n',
        '3 7\n7 7 7\n',
        '4 0\n5 5 5 5\n',
        line(n, 3) + row(r.ints(n, 1, 1e9)),
        line(n, 0) + row(Array.from({ length: n }, () => 10 * r.int(1, 1e8))),
        line(n, 5) + row(Array.from({ length: n }, () => 5)),
        line(n - 1, 7) + row(Array.from({ length: n - 1 }, () => 2 * r.int(1, 500))),
        line(n - 1, 0) + row(r.ints(n - 1, 1, 99)),
      ];
    },
    ref: String.raw`const ll M = 1000000007;
int n, z;
cin >> n >> z;
array<ll, 10> w{};
w[0] = 1;
while (n--) {
    int a;
    cin >> a;
    a %= 10;
    auto h = w;
    for (int d = 0; d < 10; d++) h[(d + a) % 10] = (h[(d + a) % 10] + w[d]) % M;
    w = h;
}
cout << (w[z] - (z == 0) + M) % M << '\n';`,
  },
  {
    slug: 'the-mechanical-bird',
    title: 'The mechanical bird',
    level: 'medium',
    tags: ['recursion', 'dynamic programming', 'divide and conquer'],
    text: String.raw`A clockmaker's bird sings a longer song every day. The song of day 1 is a single chirp, and the song of day 2 is two chirps, a breath, and one more chirp. From day 3 on, the song of day $n$ consists of the complete song of day $n-2$, then $n$ chirps in one go, then the complete song of day $n-1$, with a breath between the parts.

Written as the numbers of chirps between breaths, the songs are 1, then 2 1, then 1 3 2 1, then 2 1 4 1 3 2 1, and so on. On day $n$ a visitor leaves after exactly $k$ of these groups. How many chirps did the visitor hear?`,
    input: String.raw`The first line contains $t$, the number of visitors. Each of the next $t$ lines contains $n$ and $k$ for one visitor.`,
    output: 'For each visitor print one line with the number of chirps.',
    limits: String.raw`- $1 \le t \le 1000$
- $1 \le n \le 80$
- $1 \le k$, and $k$ is at most the number of groups in the song of day $n$`,
    editorial: String.raw`Song 80 has about $6 \cdot 10^{16}$ groups, so it cannot be written down. But it is described by its parts, and for whole songs two numbers are quickly found from the recipe: the number of groups $G_n = G_{n-2} + 1 + G_{n-1}$ and the number of chirps $C_n = C_{n-2} + n + C_{n-1}$. With $G_0 = C_0 = 0$ the recipe also holds for day 2, and with $G_{-1} = 0$ for day 1.

For a visitor with $(n, k)$ look at where the $k$-th group lies.

- $k \le G_{n-2}$: the visitor hears only a part of the first song, so continue with $(n-2, k)$.
- Otherwise the whole first part and the $n$ chirps are heard. Add $C_{n-2} + n$ and continue with $(n-1,\; k - G_{n-2} - 1)$.

Stop when $k = 0$. Each step lowers $n$, so a visitor takes at most 80 steps.

The two halves have different lengths, so halving $k$ does not work. Expanding songs only as far as needed fails as well, because even the first part can be astronomically long. All values fit into signed 64-bit integers, but not into doubles.`,
    solve: (s) => {
      const [, ...v] = s.trim().split(/\s+/).map(BigInt);
      const G = [0n, 1n];
      const C = [0n, 1n];
      for (let n = 2; n <= 80; n++) {
        G.push(G[n - 2]! + 1n + G[n - 1]!);
        C.push(C[n - 2]! + BigInt(n) + C[n - 1]!);
      }
      // Subtract what is not heard: the last G_n - k groups, seen from the end.
      const tail = (n: number, k: bigint): bigint => {
        if (k <= 0n) return 0n;
        if (k <= G[n - 1]!) return tail(n - 1, k);
        return C[n - 1]! + BigInt(n) + (n > 1 ? tail(n - 2, k - G[n - 1]! - 1n) : 0n);
      };
      const out: bigint[] = [];
      for (let i = 0; i + 1 < v.length; i += 2) {
        const n = Number(v[i]);
        out.push(C[n]! - tail(n, G[n]! - v[i + 1]!));
      }
      return out.join('\n');
    },
    brute: (s) => {
      const [, ...v] = nums(s);
      const song = (n: number): number[] => (n <= 0 ? [] : [...song(n - 2), n, ...song(n - 1)]);
      const out: number[] = [];
      for (let i = 0; i + 1 < v.length; i += 2) out.push(song(v[i]!).slice(0, v[i + 1]).reduce((a, b) => a + b, 0));
      return out.join('\n');
    },
    samples: [['3\n4 4\n4 7\n3 1\n', 'The song of day 4 is 2 1 4 1 3 2 1: the first four groups have 8 chirps, all seven have 14.']],
    small: (r) => {
      const t = r.int(1, 4);
      const G = [0, 1, 2, 4, 7, 12, 20, 33, 54, 88, 143];
      return line(t) + Array.from({ length: t }, () => r.int(1, 10)).map((n) => line(n, r.int(1, G[n]!))).join('');
    },
    tests: (r) => {
      const G = [0n, 1n];
      for (let n = 2; n <= 80; n++) G.push(G[n - 2]! + 1n + G[n - 1]!);
      const any = (n: number) => 1n + ((BigInt(r.int(0, 2 ** 30 - 1)) << 30n) + BigInt(r.int(0, 2 ** 30 - 1))) % G[n]!;
      const many = (f: (i: number) => [number, bigint]) => line(1000) + Array.from({ length: 1000 }, (_, i) => line(...f(i))).join('');
      return [
        '1\n1 1\n',
        '3\n2 1\n2 2\n3 2\n',
        `2\n80 ${G[80]}\n80 1\n`,
        line(80) + Array.from({ length: 80 }, (_, i) => line(i + 1, G[i + 1]!)).join(''),
        many(() => [80, any(80)]),
        many(() => {
          const n = r.int(1, 80);
          return [n, any(n)];
        }),
        many((i) => {
          const n = 3 + (i % 78);
          return [n, G[n - 2]! + BigInt(r.int(0, 2))];
        }),
      ];
    },
    ref: String.raw`vector<ll> G(81), C(81);
G[1] = C[1] = 1;
for (int n = 2; n <= 80; n++) G[n] = G[n - 2] + 1 + G[n - 1], C[n] = C[n - 2] + n + C[n - 1];
int t;
cin >> t;
while (t--) {
    ll n, k, sum = 0;
    cin >> n >> k;
    while (k > 0) {
        ll first = n >= 2 ? G[n - 2] : 0;
        if (k <= first) n -= 2;
        else sum += (n >= 2 ? C[n - 2] : 0) + n, k -= first + 1, n--;
    }
    cout << sum << '\n';
}`,
  },
  {
    slug: 'the-symmetric-avenue',
    title: 'The symmetric avenue',
    level: 'medium',
    tags: ['dynamic programming', 'intervals'],
    text: String.raw`A duke wants the row of $n$ poplars in front of his palace to look the same from both ends: the heights read from left to right must equal the heights read from right to left. Tree $i$ is $h_i$ cm tall.

Trees do not grow on command. The staff can only shorten a tree, which costs 1 coin per centimetre, or remove a tree completely for $R$ coins, after which the others close ranks. What is the lowest cost of a symmetric row? At least one tree has to remain, but the duke does not mind which.`,
    input: String.raw`The first line contains $n$ and $R$. The second line contains $h_1, \dots, h_n$.`,
    output: 'Print the lowest total cost.',
    limits: String.raw`- $1 \le n \le 1500$
- $0 \le R \le 10^9$
- $1 \le h_i \le 10^9$`,
    editorial: String.raw`Look at the outermost trees $l$ and $r$ of the part that still has to be arranged. In the finished row either they are partners, or at least one of them has been removed. If they are partners, the taller one is shortened to the height of the other: shortening both further costs more and helps nobody, since each tree has only one partner. So with $f(l, r)$ as the least cost for the trees from $l$ to $r$,

$$f(l,r) = \min\bigl(|h_l - h_r| + f(l+1, r-1),\; R + f(l+1, r),\; R + f(l, r-1)\bigr),$$

and $f = 0$ for one tree or none. Compute the blocks by increasing length: $O(n^2)$, about a million values, with $O(n)$ memory if only the last two lengths are kept.

A block of one tree is free, so the best plan never needs to remove everything, and the condition that a tree remains takes care of itself.

Pairing $h_i$ with $h_{n+1-i}$ and choosing the cheaper of cutting and removing for each pair is wrong: removing one tree shifts all partners, which can make everything match at once.`,
    solve: (s) => {
      const [n, R, ...h] = nums(s) as [number, number, ...number[]];
      // Align the left part, read forwards, with the right part, read backwards: g[r] for the current l.
      let below = new Float64Array(n + 1); // l + 1
      for (let l = n - 1; l >= 0; l--) {
        const now = new Float64Array(n + 1);
        for (let r = l + 1; r < n; r++) now[r] = Math.min(Math.abs(h[l]! - h[r]!) + (r - 1 > l ? below[r - 1]! : 0), R + below[r]!, R + now[r - 1]!);
        below = now;
      }
      return String(below[n - 1]);
    },
    brute: (s) => {
      const [n, R, ...h] = nums(s) as [number, number, ...number[]];
      let best = Infinity;
      for (let m = 1; m < 1 << n; m++) {
        const kept = h.filter((_, i) => (m >> i) & 1);
        let cost = R * (n - kept.length);
        for (let i = 0; 2 * i < kept.length; i++) cost += Math.abs(kept[i]! - kept.at(-1 - i)!);
        best = Math.min(best, cost);
      }
      return String(best);
    },
    samples: [
      ['5 4\n7 9 3 9 8\n', 'Shorten the last tree by 1.'],
      ['5 4\n20 5 8 9 5\n', 'Remove the first tree and shorten the 9 to 8: $4 + 1 = 5$.'],
    ],
    small: (r) => {
      const n = r.int(1, 9);
      return line(n, r.int(0, 8)) + row(r.ints(n, 1, r.pick([4, 15])));
    },
    tests: (r) => {
      const n = 1500;
      const half = r.ints(n / 2, 1, 1e9);
      const nearly = [...half, ...[...half].reverse()].map((x) => Math.max(1, x - r.int(0, 5)));
      for (const i of [3, 400, 1100]) nearly[i] = r.int(1, 1e9);
      nearly.splice(200, 1);
      return [
        '1 0\n5\n',
        '2 3\n1 9\n',
        '2 1000000000\n1 1000000000\n',
        '4 0\n1 2 3 4\n',
        '6 1\n5 5 5 5 5 5\n',
        line(n, 1e8) + row(r.ints(n, 1, 1e9)),
        line(n - 1, 1000) + row(nearly),
        line(n, 1e9) + row(r.ints(n, 1, 1e9)),
        line(n, 3) + row(r.ints(n, 1, 9)),
        line(n, 40) + row(Array.from({ length: n }, (_, i) => i + 1)),
      ];
    },
    ref: String.raw`int n;
ll R;
cin >> n >> R;
vector<ll> h(n);
for (auto &x : h) cin >> x;
// a: blocks of length len - 2, b: length len - 1, both indexed by their left end.
vector<ll> a(n + 2, 0), b(n + 2, 0), c(n + 2, 0);
for (int len = 2; len <= n; len++) {
    for (int l = 0; l + len <= n; l++) {
        int r = l + len - 1;
        c[l] = min({abs(h[l] - h[r]) + a[l + 1], R + b[l + 1], R + b[l]});
    }
    a = b, b = c;
}
cout << b[0] << '\n';`,
  },
  {
    slug: 'the-mule-and-the-inns',
    title: 'The mule and the inns',
    level: 'medium',
    tags: ['dynamic programming', 'queue', 'sliding window'],
    text: String.raw`A trader leads a mule along an old road of $X$ km. There are $n$ inns on the way; inn $i$ is $x_i$ km from the start, and a night there costs $p_i$ coins.

The mule is stubborn. Every day it walks **at least $A$ and at most $B$ km**, the last day included, and every night except the one after the arrival has to be spent at an inn. What is the least the trader has to pay for the nights on the road?`,
    input: String.raw`The first line contains $n$, $X$, $A$ and $B$. Each of the next $n$ lines contains $x_i$ and $p_i$, ordered by strictly increasing $x_i$.`,
    output: 'Print the smallest total price, or -1 if the journey is impossible.',
    limits: String.raw`- $1 \le n \le 5 \cdot 10^4$
- $2 \le X \le 10^9$
- $1 \le A \le B \le X$
- $0 < x_i < X$
- $1 \le p_i \le 10^9$`,
    editorial: String.raw`Treat the start as an inn with cost 0 at 0 km and the destination as an inn with price 0 at $X$ km. Let $f(i)$ be the least cost of having slept at inn $i$. The night before was spent at an inn $j$ with $x_i - B \le x_j \le x_i - A$, so

$$f(i) = p_i + \min_j f(j) \text{ over this window.}$$

Trying all $j$ can take more than $10^9$ steps. But when $i$ grows, both ends of the window only move to the right. Keep a queue of candidates: an inn enters at the back as soon as it is at least $A$ km behind, and leaves at the front when it is more than $B$ km behind. When $j$ enters, remove all candidates at the back with $f$ not smaller than $f(j)$; they leave the window earlier and are never better. The front is then always the minimum. Every inn enters and leaves once, $O(n)$ altogether. A heap with lazy deletion also works.

Unreachable inns have $f = \infty$ and must not enter the queue. If the destination stays infinite, print -1. Walking as far as possible every day minimises the number of nights, not the price, and because of the lower limit $A$ it can even end in a dead end.`,
    solve: (s) => {
      const [n, X, A, B, ...v] = nums(s) as [number, number, number, number, ...number[]];
      const x = [0, ...Array.from({ length: n }, (_, i) => v[2 * i]!), X];
      const p = [0, ...Array.from({ length: n }, (_, i) => v[2 * i + 1]!), 0];
      // Backwards with a segment tree: cheapest continuation from each inn.
      const size = n + 2;
      const tree = new Float64Array(2 * size).fill(Infinity);
      const set = (i: number, c: number) => {
        tree[i + size] = c;
        for (let k = (i + size) >> 1; k; k >>= 1) tree[k] = Math.min(tree[2 * k]!, tree[2 * k + 1]!);
      };
      const least = (l: number, r: number) => {
        let best = Infinity;
        for (l += size, r += size; l < r; l >>= 1, r >>= 1) {
          if (l & 1) best = Math.min(best, tree[l++]!);
          if (r & 1) best = Math.min(best, tree[--r]!);
        }
        return best;
      };
      set(n + 1, 0);
      let [from, to] = [size, size]; // first inn at distance >= A, first at distance > B
      let c = 0;
      for (let i = n; i >= 0; i--) {
        while (from > i + 1 && x[from - 1]! - x[i]! >= A) from--;
        while (to > i + 1 && x[to - 1]! - x[i]! > B) to--;
        c = p[i]! + (from < to ? least(from, to) : Infinity);
        set(i, c);
      }
      return String(c === Infinity ? -1 : c);
    },
    brute: (s) => {
      const [n, X, A, B, ...v] = nums(s) as [number, number, number, number, ...number[]];
      const go = (at: number): number => {
        let best = X - at >= A && X - at <= B ? 0 : Infinity;
        for (let i = 0; i < n; i++) if (v[2 * i]! - at >= A && v[2 * i]! - at <= B) best = Math.min(best, v[2 * i + 1]! + go(v[2 * i]!));
        return best;
      };
      const c = go(0);
      return String(c === Infinity ? -1 : c);
    },
    samples: [
      ['4 20 5 9\n4 1\n6 7\n9 2\n13 5\n', 'Walk 6, 7 and 7 km and pay $7 + 5 = 12$. The inn at 9 km is cheap, but from there the only inn ahead is too close, and the destination is too far.'],
      ['1 10 1 10\n5 3\n', 'The whole road can be walked in one day.'],
      ['2 10 4 5\n3 1\n7 1\n'],
    ],
    small: (r) => {
      const X = r.int(4, 24);
      const inns = Array.from({ length: X - 1 }, (_, i) => i + 1).filter(() => r.next() < 0.6);
      if (!inns.length) inns.push(1);
      const A = r.int(1, Math.min(X, 6));
      return line(inns.length, X, A, r.int(A, Math.min(X, A + 5))) + inns.map((x) => line(x, r.int(1, 9))).join('');
    },
    tests: (r) => {
      const make = (n: number, gap: () => number, price: (i: number) => number, A: number, B: number) => {
        let x = 0;
        const rows = Array.from({ length: n }, (_, i) => line((x += gap()), price(i)));
        return line(n, x + 1, A, B) + rows.join('');
      };
      return [
        '1 2 1 1\n1 1000000000\n',
        '1 2 2 2\n1 5\n',
        '3 12 3 3\n3 1\n6 1\n9 1\n',
        '3 12 3 3\n3 1\n6 1\n10 1\n',
        '5 100 30 50\n10 1\n20 1\n49 1\n50 9\n70 1\n',
        make(50_000, () => r.int(1, 9), () => r.int(1, 99), 20, 90_000),
        make(8000, () => r.int(1, 9), (i) => 9000 - i, 100, 30_000),
        make(8000, () => r.int(1, 120_000), () => r.int(1, 1e9), 500_000, 2_000_000),
        make(8000, () => 1, () => 1e9, 1, 2),
        make(8000, () => r.int(1, 9), (i) => 1 + (i % 1000), 3000, 3500),
      ];
    },
    ref: String.raw`int n;
ll X, A, B;
cin >> n >> X >> A >> B;
vector<ll> x(n + 2, 0), p(n + 2, 0), f(n + 2, LLONG_MAX);
for (int i = 1; i <= n; i++) cin >> x[i] >> p[i];
x[n + 1] = X;
f[0] = 0;
deque<int> q;
int j = 0;
for (int i = 1; i <= n + 1; i++) {
    for (; x[i] - x[j] >= A; j++) {
        if (f[j] == LLONG_MAX) continue;
        while (!q.empty() && f[q.back()] >= f[j]) q.pop_back();
        q.push_back(j);
    }
    while (!q.empty() && x[i] - x[q.front()] > B) q.pop_front();
    if (!q.empty()) f[i] = f[q.front()] + p[i];
}
cout << (f[n + 1] == LLONG_MAX ? -1 : f[n + 1]) << '\n';`,
  },
  {
    slug: 'side-a-of-the-record',
    title: 'Side A of the record',
    level: 'medium',
    tags: ['knapsack', 'dynamic programming'],
    text: String.raw`A band has recorded $n$ songs. Song $i$ lasts $t_i$ seconds, and test listeners gave it $s_i$ points. The points can be negative, because some songs annoyed people.

Side A of the record must hold **exactly $k$** different songs, and together they must last at least $L$ and at most $H$ seconds. What is the highest possible sum of points for side A?`,
    input: String.raw`The first line contains $n$, $k$, $L$ and $H$. Each of the next $n$ lines contains $t_i$ and $s_i$.`,
    output: 'Print the highest sum, or `impossible` if no choice of $k$ songs has a permitted length.',
    limits: String.raw`- $1 \le k \le n \le 100$, $k \le 20$
- $1 \le L \le H \le 2000$
- $1 \le t_i \le 2000$
- $-10^6 \le s_i \le 10^6$`,
    editorial: String.raw`Two totals have to be controlled, the number of songs and the length, so both belong to the state. Let $f(c, x)$ be the highest sum of points of $c$ songs that last exactly $x$ seconds, and minus infinity if there is no such choice. At first only $f(0,0) = 0$ is possible. For each song, going through $c$ and $x$ downwards so that it is used at most once,

$$f(c, x) = \max\bigl(f(c, x),\; f(c-1, x - t_i) + s_i\bigr).$$

In the end take the best $f(k, x)$ with $L \le x \le H$. The work is $n \cdot k \cdot H$, 4 million steps.

Two details matter here. The length in the state must be exact. The habit "at most $x$ seconds" loses the information needed for the lower limit $L$. And "impossible" must be a real marker, not 0 or -1: with negative points these are legitimate sums, and a choice worth -5 is better than no choice.

Sorting by points and taking the best $k$, then repairing the length by swaps, has no guarantee. All choices together are about $5 \cdot 10^{20}$.`,
    solve: (s) => {
      const [n, k, L, H, ...v] = nums(s) as [number, number, number, number, ...number[]];
      // Sparse tables from length to points, one per number of songs, for the songs from i on.
      const tables: Map<number, number>[] = Array.from({ length: k + 1 }, () => new Map<number, number>());
      tables[0]!.set(0, 0);
      for (let i = n - 1; i >= 0; i--)
        for (let c = Math.min(k, n - i); c >= 1; c--)
          for (const [x, p] of tables[c - 1]!) {
            const y = x + v[2 * i]!;
            if (y > H) continue;
            const old = tables[c]!.get(y);
            if (old === undefined || old < p + v[2 * i + 1]!) tables[c]!.set(y, p + v[2 * i + 1]!);
          }
      let best = -Infinity;
      for (const [x, p] of tables[k]!) if (x >= L && p > best) best = p;
      return best === -Infinity ? 'impossible' : String(best);
    },
    brute: (s) => {
      const [n, k, L, H, ...v] = nums(s) as [number, number, number, number, ...number[]];
      const go = (i: number, c: number, x: number): number => {
        if (i === n) return c === k && x >= L && x <= H ? 0 : -Infinity;
        return Math.max(go(i + 1, c, x), v[2 * i + 1]! + go(i + 1, c + 1, x + v[2 * i]!));
      };
      const best = go(0, 0, 0);
      return best === -Infinity ? 'impossible' : String(best);
    },
    samples: [
      ['4 2 8 10\n3 9\n4 8\n5 1\n6 -2\n', 'The two best songs last only 7 seconds. Songs 1 and 3 last 8 seconds and give 10 points.'],
      ['3 1 5 6\n5 -4\n6 -3\n7 10\n', 'A negative sum is still a valid side A.'],
      ['2 2 1 5\n3 1\n3 1\n'],
    ],
    small: (r) => {
      const n = r.int(1, 8);
      const L = r.int(1, 25);
      return line(n, r.int(1, Math.min(n, 5)), L, L + r.int(0, 6)) + Array.from({ length: n }, () => line(r.int(1, 10), r.int(-9, 9))).join('');
    },
    tests: (r) => {
      const make = (k: number, L: number, H: number, f: (i: number) => [number, number]) => line(100, k, L, H) + Array.from({ length: 100 }, (_, i) => line(...f(i))).join('');
      return [
        '1 1 2000 2000\n2000 -1000000\n',
        '1 1 1 1999\n2000 5\n',
        '3 2 4 4\n2 -1\n2 -1\n2 -5\n',
        make(20, 1900, 2000, () => [r.int(1, 200), r.int(-1e6, 1e6)]),
        make(20, 1999, 1999, () => [2 * r.int(1, 100), r.int(-1e6, 1e6)]),
        make(20, 1000, 2000, () => [r.int(1, 45), r.int(-1e6, -1)]),
        make(20, 1, 2000, () => {
          const t = r.int(20, 200);
          return [t, t * 1000 + r.int(0, 900)];
        }),
        make(10, 1500, 1501, () => [r.int(100, 300), r.int(-1e6, 1e6)]),
        make(1, 700, 800, () => [r.int(1, 2000), r.int(-1e6, 1e6)]),
      ];
    },
    ref: String.raw`int n, k, L, H;
cin >> n >> k >> L >> H;
const int NO = INT_MIN;
vector<vector<int>> f(k + 1, vector<int>(H + 1, NO));
f[0][0] = 0;
for (int i = 0; i < n; i++) {
    int t, s;
    cin >> t >> s;
    for (int c = k; c >= 1; c--)
        for (int x = H; x >= t; x--)
            if (f[c - 1][x - t] != NO) f[c][x] = max(f[c][x], f[c - 1][x - t] + s);
}
int best = *max_element(f[k].begin() + L, f[k].end());
if (best == NO) cout << "impossible\n";
else cout << best << '\n';`,
  },
  {
    slug: 'every-watch-exactly-once',
    title: 'Every watch exactly once',
    level: 'medium',
    tags: ['bitmask dp', 'dynamic programming', 'bit manipulation'],
    text: String.raw`A research station must be watched during $h$ shifts, numbered 1 to $h$. There are $n$ rangers, and each makes a fixed offer: "I take exactly these shifts, all of them, for $p_i$ coins." An offer can be accepted or declined as a whole.

Regulations demand that every shift is covered by **exactly one** ranger; two rangers on the same shift are as forbidden as none. How cheaply can the station be staffed?`,
    input: String.raw`The first line contains $h$ and $n$. Each of the next $n$ lines describes an offer: first $p_i$, then the number $m_i$ of shifts, then the $m_i$ different shifts in increasing order.`,
    output: 'Print the lowest total price, or -1 if no choice of offers works.',
    limits: String.raw`- $1 \le h \le 16$
- $1 \le n \le 300$
- $1 \le p_i \le 10^9$
- $1 \le m_i \le h$`,
    editorial: String.raw`With 300 offers there are $2^{300}$ choices, but only $2^{16} = 65536$ sets of covered shifts, and for the rest of the job only the covered set matters. Write each offer as a bit mask and let $f(S)$ be the lowest price for covering exactly the shifts in $S$, each once.

From $S$ an offer $o$ can be added if it shares no shift with $S$, that is $S \mathbin{\&} o = 0$, and leads to $S \mid o$. Adding an offer makes the mask larger as a number, so going through the masks in increasing order works: $f(S)$ is final when it is used. No offer can be used twice, because it would overlap with itself. That is $2^h \cdot n$, 20 million simple steps.

It can be made faster: some offer has to cover the smallest uncovered shift, so from $S$ only the offers whose **first** shift is that one have to be tried. That also produces every combination in one order only.

The greedy idea, always the lowest price per shift, can get stuck with a hole that nobody covers alone. The version of the problem in which overlaps are allowed has a different answer; the test $S \mathbin{\&} o = 0$ is the whole difference.`,
    solve: (s) => {
      const [h, n, ...v] = nums(s) as [number, number, ...number[]];
      const offers: { p: number; m: number }[][] = Array.from({ length: h }, () => []);
      for (let i = 0, at = 0; i < n; i++) {
        const [p, k] = [v[at]!, v[at + 1]!];
        const shifts = v.slice(at + 2, at + 2 + k);
        offers[shifts[0]! - 1]!.push({ p, m: shifts.reduce((a, x) => a | (1 << (x - 1)), 0) });
        at += 2 + k;
      }
      const full = (1 << h) - 1;
      const memo = new Map<number, number>([[full, 0]]);
      const go = (S: number): number => {
        const known = memo.get(S);
        if (known !== undefined) return known;
        let first = 0;
        while ((S >> first) & 1) first++;
        let best = Infinity;
        for (const { p, m } of offers[first]!) if (!(S & m)) best = Math.min(best, p + go(S | m));
        memo.set(S, best);
        return best;
      };
      const c = go(0);
      return String(c === Infinity ? -1 : c);
    },
    brute: (s) => {
      const [h, n, ...v] = nums(s) as [number, number, ...number[]];
      const offers: [number, number[]][] = [];
      for (let at = 0; offers.length < n; at += 2 + v[at + 1]!) offers.push([v[at]!, v.slice(at + 2, at + 2 + v[at + 1]!)]);
      let best = Infinity;
      for (let c = 0; c < 1 << n; c++) {
        const chosen = offers.filter((_, i) => (c >> i) & 1);
        const all = chosen.flatMap((o) => o[1]);
        if (all.length === h && new Set(all).size === h) best = Math.min(best, chosen.reduce((a, o) => a + o[0], 0));
      }
      return String(best === Infinity ? -1 : best);
    },
    samples: [
      ['4 5\n3 2 1 2\n4 2 2 3\n5 2 3 4\n1 1 4\n2 1 1\n', 'Take offers 2, 4 and 5: shifts 2 3, then 4, then 1 for $4 + 1 + 2 = 7$. Offers 1 and 3 would cost 8.'],
      ['3 2\n5 2 1 2\n5 2 2 3\n', 'Shift 2 would be covered twice.'],
    ],
    small: (r) => {
      const [h, n] = [r.int(1, 5), r.int(1, 8)];
      return (
        line(h, n) +
        Array.from({ length: n }, () => {
          const m = Array.from({ length: h }, (_, i) => i + 1).filter(() => r.next() < 0.45);
          if (!m.length) m.push(r.int(1, h));
          return line(r.int(1, 12), m.length, ...m);
        }).join('')
      );
    },
    tests: (r) => {
      const make = (h: number, n: number, p: number, price: (k: number, i: number) => number, keep: (m: number[]) => boolean = () => true) => {
        const rows: string[] = [];
        while (rows.length < n) {
          const m = Array.from({ length: h }, (_, i) => i + 1).filter(() => r.next() < p);
          if (m.length && keep(m)) rows.push(line(price(m.length, rows.length), m.length, ...m));
        }
        return line(h, n) + rows.join('');
      };
      return [
        '1 1\n1000000000 1 1\n',
        '2 1\n4 1 2\n',
        '2 3\n9 2 1 2\n4 1 1\n6 1 2\n',
        make(16, 300, 0.2, () => r.int(1, 1e9)),
        make(16, 300, 0.12, (k) => k * 1e6 + r.int(0, 1000)),
        make(16, 300, 0.5, () => r.int(1, 1e9)),
        make(16, 300, 0.25, () => r.int(1, 1e9), (m) => !m.includes(9)),
        make(15, 300, 0.25, (k) => k * 1000 + r.int(0, 100), (m) => m.length % 2 === 0),
        make(16, 300, 0.25, (k) => (k === 1 ? 1e9 : r.int(1, 1e6))),
      ];
    },
    ref: String.raw`int h, n;
cin >> h >> n;
vector<ll> f(1 << h, LLONG_MAX);
vector<pair<ll, int>> o(n);
for (auto &[p, m] : o) {
    int k;
    cin >> p >> k;
    while (k--) {
        int x;
        cin >> x;
        m |= 1 << (x - 1);
    }
}
f[0] = 0;
for (int S = 0; S < 1 << h; S++) {
    if (f[S] == LLONG_MAX) continue;
    for (auto &[p, m] : o) if (!(S & m)) f[S | m] = min(f[S | m], f[S] + p);
}
ll r = f[(1 << h) - 1];
cout << (r == LLONG_MAX ? -1 : r) << '\n';`,
  },
  {
    slug: 'not-far-from-the-own-hook',
    title: 'Not far from the own hook',
    level: 'hard',
    tags: ['bitmask dp', 'combinatorics', 'dynamic programming'],
    text: String.raw`In a kindergarten $n$ hooks hang in a row, and the children are numbered so that child $i$ owns hook $i$. One morning everybody was careless: each child hung their coat on some hook at most $K$ places away from their own, and every hook got exactly one coat.

In addition, some children are known not to have used certain hooks. In how many ways can the coats be hanging?`,
    input: String.raw`The first line contains $n$, $K$ and $m$. Each of the next $m$ lines contains two integers $i$ and $j$: child $i$ did not use hook $j$. All these pairs are different and satisfy $|i - j| \le K$.`,
    output: String.raw`Print the number of ways modulo $1\,000\,000\,007$.`,
    limits: String.raw`- $1 \le n \le 10^4$
- $0 \le K \le 4$
- $0 \le m \le 3 \cdot 10^4$`,
    editorial: String.raw`Counting assignments of children to hooks normally needs a set of used hooks, $2^n$ of them. But go through the children in order. When child $i$ chooses, all hooks up to $i - K - 1$ must already be taken, because nobody later can reach them, and no hook beyond $i + K - 1$ can be taken yet, because nobody earlier could reach it. So the set of used hooks differs from "everything on the left" only inside a window of $2K$ hooks.

Store that window as a mask with $2K + 1$ bits, bit $b$ standing for hook $i - K + b$. Child $i$ takes any free bit that is a real hook and not forbidden. Then the window moves on by one place: the lowest bit must be set, otherwise that hook would stay empty forever, and it is shifted out.

Of the masks only those with exactly $K$ taken hooks occur, at most $\binom{8}{4} = 70$ before a choice for $K = 4$, so the time is about $n \cdot 70 \cdot 9$. Hooks to the left of hook 1 count as taken at the start: begin with the lowest $K$ bits set. At the end the mask must again be exactly these $K$ bits.

Inclusion and exclusion over the $m$ pairs is hopeless, and multiplying the numbers of free hooks ignores that children compete.`,
    solve: (s) => {
      const [n, K, m, ...v] = nums(s) as [number, number, number, ...number[]];
      const no = new Set<number>();
      for (let i = 0; i < m; i++) no.add(v[2 * i]! * (n + 1) + v[2 * i + 1]!);
      // Hook by hook instead of child by child: which children near this hook still have their coat in hand?
      let now = new Map<string, number>([['', 1]]);
      for (let hook = 1; hook <= n; hook++) {
        const next = new Map<string, number>();
        for (const [key, ways] of now) {
          const waiting = key ? key.split(',').map(Number) : [];
          if (hook === 1) for (let c = 1; c <= Math.min(n, K); c++) waiting.push(c);
          if (hook + K <= n) waiting.push(hook + K);
          for (const c of waiting) {
            if (no.has(c * (n + 1) + hook)) continue;
            // A child whose last reachable hook this was has to use it.
            if (waiting.some((d) => d !== c && d + K <= hook)) continue;
            const left = waiting.filter((d) => d !== c).join(',');
            next.set(left, ((next.get(left) ?? 0) + ways) % P);
          }
        }
        now = next;
      }
      return String(now.get('') ?? 0);
    },
    brute: (s) => {
      const [n, K, m, ...v] = nums(s) as [number, number, number, ...number[]];
      const no = new Set(Array.from({ length: m }, (_, i) => `${v[2 * i]} ${v[2 * i + 1]}`));
      const used = Array<boolean>(n + 1).fill(false);
      const go = (i: number): number => {
        if (i > n) return 1;
        let c = 0;
        for (let j = 1; j <= n; j++) {
          if (used[j] || Math.abs(i - j) > K || no.has(`${i} ${j}`)) continue;
          used[j] = true;
          c += go(i + 1);
          used[j] = false;
        }
        return c;
      };
      return String(go(1));
    },
    samples: [
      ['3 1 0\n', 'All on their own hooks, or two neighbours swapped: 3 ways.'],
      ['4 2 3\n1 1\n2 2\n4 3\n', 'The hooks of children 1 to 4 can be 2 1 3 4, 2 3 1 4, 3 1 2 4, 3 1 4 2 or 3 4 1 2.'],
    ],
    small: (r) => {
      const [n, K] = [r.int(1, 7), r.int(0, 4)];
      const pairs: string[] = [];
      const p = r.pick([0.05, 0.2]);
      for (let i = 1; i <= n; i++) for (let j = 1; j <= n; j++) if (Math.abs(i - j) <= K && r.next() < p) pairs.push(line(i, j));
      return line(n, K, pairs.length) + pairs.join('');
    },
    tests: (r) => {
      const make = (n: number, K: number, p: number) => {
        const pairs: string[] = [];
        for (let i = 1; i <= n; i++) for (let j = Math.max(1, i - K); j <= Math.min(n, i + K); j++) if (r.next() < p && pairs.length < 30_000) pairs.push(line(i, j));
        return line(n, K, pairs.length) + pairs.join('');
      };
      const own = Array.from({ length: 10_000 }, (_, i) => line(i + 1, i + 1)).join('');
      return ['1 0 0\n', '1 4 1\n1 1\n', '2 4 1\n1 1\n', '9 4 0\n', '10000 0 0\n', '10000 4 0\n', '9999 3 0\n', make(10_000, 4, 0.1), make(10_000, 4, 0.33), make(10_000, 2, 0.02), line(10_000, 1, 10_000) + own, line(10_000, 4, 10_000) + own];
    },
    ref: String.raw`const ll M = 1000000007;
int n, K, m;
cin >> n >> K >> m;
vector<int> no(n + 1, 0);
while (m--) {
    int i, j;
    cin >> i >> j;
    no[i] |= 1 << (j - i + K);
}
int start = (1 << K) - 1;
vector<ll> f(1 << (2 * K + 1), 0), g;
f[start] = 1;
for (int i = 1; i <= n; i++) {
    g.assign(f.size(), 0);
    for (int w = 0; w < (int)f.size(); w++) {
        if (!f[w]) continue;
        for (int b = 0; b <= 2 * K; b++) {
            int j = i - K + b;
            if (j < 1 || j > n || (w >> b & 1) || (no[i] >> b & 1)) continue;
            int to = w | 1 << b;
            if (to & 1) g[to >> 1] = (g[to >> 1] + f[w]) % M;
        }
    }
    swap(f, g);
}
cout << f[start] << '\n';`,
  },
  {
    slug: 'ice-sculptures-at-noon',
    title: 'Ice sculptures at noon',
    level: 'hard',
    tags: ['dynamic programming', 'intervals'],
    text: String.raw`After a winter festival $n$ ice sculptures stand along a straight street, sculpture $i$ at position $x_i$. At noon the sun comes out. Sculpture $i$ is worth $v_i$ coins at noon and loses 1 coin of value per second until it is worth nothing.

At noon you are at position 0 with a refrigerated van, which moves 1 metre per second in either direction. Loading a sculpture that you have reached takes no time and keeps its value from then on. You may drive past sculptures without loading them. How much value can you save at most?`,
    input: String.raw`The first line contains $n$. Each of the next $n$ lines contains $x_i$ and $v_i$. The positions are different and given in metres.`,
    output: 'Print the largest total value in coins.',
    limits: String.raw`- $1 \le n \le 120$
- $-10^9 \le x_i \le 10^9$
- $1 \le v_i \le 10^9$`,
    editorial: String.raw`At any moment the van has seen a contiguous stretch of the street around 0 and stands at one of its ends. So the states are intervals $[l, r]$ of the sorted positions with a side. The trouble is the time: it is too large to be part of the state, and maximising value and minimising time at once does not work.

The way out is to **charge the losses in advance**. Decide at the start how many sculptures will be loaded in total. While $j$ of them are still missing, every second costs $j$ coins, one for each. So let $g(l, r, \text{side}, j)$ be the best result from here on if exactly $j$ more sculptures will be loaded. Driving distance $d$ to the next position outside the interval costs $j \cdot d$; there we either load, gaining the full $v$ and leaving $j - 1$, or drive past and keep $j$. With $j = 0$ nothing more happens. The answer is the best $g$ at the start over all $j$.

A plan that loads something already worthless is charged a negative value for it, but then the same tour with a smaller $j$ is at least as good, so the maximum is right. There are about $n^2/2 \cdot 2 \cdot n$ states, 1.7 million.

Loading everything on the way without choosing $j$ fails as soon as some sculptures have melted.`,
    solve: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const at = Array.from({ length: n }, (_, i) => ({ x: v[2 * i]!, v: v[2 * i + 1]! })).sort((a, b) => a.x - b.x);
      const left = at.filter((a) => a.x < 0).reverse();
      const right = at.filter((a) => a.x > 0);
      const here = at.filter((a) => a.x === 0).reduce((t, a) => t + a.v, 0);
      const [A, B, W] = [left.length, right.length, n + 1];
      // Forwards: best[a][b][side][j] with a positions seen on the left, b on the right and j sculptures still to load.
      const best = new Float64Array((A + 1) * (B + 1) * 2 * W).fill(-Infinity);
      const id = (a: number, b: number, side: number) => (a * (B + 1) + b) * 2 * W + side * W;
      for (let j = 0; j < W; j++) best[j] = 0;
      let answer = 0;
      for (let a = 0; a <= A; a++)
        for (let b = 0; b <= B; b++)
          for (const side of [0, 1]) {
            const from = id(a, b, side);
            const x = side === 0 ? (a ? left[a - 1]!.x : 0) : b ? right[b - 1]!.x : 0;
            answer = Math.max(answer, best[from]!);
            const drive = (goal: { x: number; v: number }, to: number) => {
              for (let j = 1; j < W; j++) {
                const y = best[from + j]! - j * Math.abs(goal.x - x);
                if (y > best[to + j]!) best[to + j] = y;
                if (y + goal.v > best[to + j - 1]!) best[to + j - 1] = y + goal.v;
              }
            };
            if (a < A) drive(left[a]!, id(a + 1, b, 0));
            if (b < B) drive(right[b]!, id(a, b + 1, 1));
          }
      return String(answer + here);
    },
    brute: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const go = (used: number, x: number, t: number): number => {
        let best = 0;
        for (let i = 0; i < n; i++) {
          if ((used >> i) & 1) continue;
          const now = t + Math.abs(v[2 * i]! - x);
          best = Math.max(best, Math.max(0, v[2 * i + 1]! - now) + go(used | (1 << i), v[2 * i]!, now));
        }
        return best;
      };
      return String(go(0, 0, 0));
    },
    samples: [
      ['3\n-2 10\n1 4\n5 9\n', 'Go to 1 (3 coins left), then to -2, which you reach after 4 seconds (6 left): 9 coins. Going to 1 and 5 saves $3 + 4 = 7$, and going to -2 first saves 8, after which the other two have melted by the time you arrive.'],
      ['2\n0 7\n100 99\n', 'The second sculpture is gone before you arrive.'],
    ],
    small: (r) => {
      const n = r.int(1, 6);
      const xs = new Set<number>();
      while (xs.size < n) xs.add(r.int(-9, 9));
      return line(n) + [...xs].map((x) => line(x, r.int(1, r.pick([8, 25])))).join('');
    },
    tests: (r) => {
      const make = (n: number, span: number, value: (x: number) => number) => {
        const xs = new Set<number>();
        while (xs.size < n) xs.add(r.int(-span, span));
        return line(n) + [...xs].map((x) => line(x, value(x))).join('');
      };
      return [
        '1\n0 1000000000\n',
        '1\n1000000000 1000000000\n',
        '2\n-1000000000 5\n1000000000 1000000000\n',
        '4\n-1 6\n1 6\n-3 9\n3 9\n',
        make(120, 60, () => r.int(1, 400)),
        make(120, 1e6, () => r.int(1, 1e7)),
        make(120, 1e6, (x) => Math.abs(x) + r.int(1, 1e6)),
        make(120, 1e9, () => r.int(1, 1e9)),
        make(120, 1000, () => 1e9),
        make(119, 5e6, (x) => (x > 0 ? 2 * x + 1000 : r.int(1, 1e7))),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<pair<ll, ll>> a(n);
for (auto &[x, v] : a) cin >> x >> v;
a.push_back({0, 0});
sort(a.begin(), a.end());
int z = find(a.begin(), a.end(), pair<ll, ll>{0, 0}) - a.begin(), m = n + 1;
const ll NO = -4e18;
// g[l][r][side][j], from long intervals to short ones; j = 0 is worth 0.
vector<vector<array<vector<ll>, 2>>> g(m, vector<array<vector<ll>, 2>>(m));
for (int len = m; len >= 1; len--)
    for (int l = 0; l + len <= m; l++) {
        int r = l + len - 1;
        if (l > z || r < z) continue;
        for (int side = 0; side < 2; side++) {
            auto &t = g[l][r][side];
            t.assign(m + 1, NO);
            t[0] = 0;
            ll x = a[side ? r : l].first;
            for (int j = 1; j <= n; j++) {
                if (l > 0) {
                    auto &u = g[l - 1][r][0];
                    ll y = max(u[j], u[j - 1] == NO ? NO : u[j - 1] + a[l - 1].second);
                    if (y != NO) t[j] = max(t[j], y - j * (x - a[l - 1].first));
                }
                if (r + 1 < m) {
                    auto &u = g[l][r + 1][1];
                    ll y = max(u[j], u[j - 1] == NO ? NO : u[j - 1] + a[r + 1].second);
                    if (y != NO) t[j] = max(t[j], y - j * (a[r + 1].first - x));
                }
            }
        }
    }
cout << *max_element(g[z][z][0].begin(), g[z][z][0].end()) << '\n';`,
  },
  {
    slug: 'a-roster-without-end',
    title: 'A roster without end',
    level: 'hard',
    tags: ['matrix', 'bitmask dp', 'dynamic programming', 'combinatorics'],
    text: String.raw`A hospital draws up a roster for one nurse over $n$ days. Every day is either a working day or a day off. The union has negotiated one rule: in **any $w$ consecutive days** there must be at least $a$ and at most $b$ working days.

How many different rosters obey the rule? If the roster is shorter than $w$ days, the rule does not restrict it.`,
    input: String.raw`One line with the integers $n$, $w$, $a$ and $b$.`,
    output: String.raw`Print the number of rosters modulo $1\,000\,000\,007$.`,
    limits: String.raw`- $1 \le n \le 10^{18}$
- $1 \le w \le 6$
- $0 \le a \le b \le w$`,
    editorial: String.raw`Whether the next day may be a working day depends only on the last $w - 1$ days. Encode them as a mask: at most $2^5 = 32$ states. Adding a day turns state $m$ into the last $w-1$ bits of $2m + d$ and is allowed if the $w$ bits of $2m + d$ contain between $a$ and $b$ ones. For moderate $n$ this is a table with two transitions per state and day.

But $n$ goes up to $10^{18}$. The step from one day to the next is the same every day, a linear map of the 32 numbers. Write it as a matrix $T$, where $T_{m,m'}$ is the number of ways (0 or 1) to go from $m$ to $m'$ in one day. Then $T^k$ counts the ways for $k$ days, and it is computed by repeated squaring with about 60 squarings of $32^3$ steps each.

Start after the first $w - 1$ days: each of the $2^{w-1}$ masks is one possible beginning, with no complete window so far. The answer is the sum of all entries of $T^{\,n-w+1}$. For $n < w$ it is simply $2^n$; that case, and $w = 1$ with its single state, are where programs tend to break.

Reduce after every product, or 32 terms of size $10^{18}$ overflow.`,
    solve: (s) => {
      const [first, ...rest] = s.trim().split(' ') as [string, ...string[]];
      const [w, a, b] = rest.map(Number) as [number, number, number];
      const n = BigInt(first);
      if (n < BigInt(w)) return String(2 ** Number(n));
      // Graph on complete windows of w days; the answer counts walks with n - w steps.
      const ones = (m: number) => m.toString(2).split('1').length - 1;
      const windows = Array.from({ length: 1 << w }, (_, m) => m).filter((m) => ones(m) >= a && ones(m) <= b);
      const k = windows.length;
      const at = new Map(windows.map((m, i) => [m, i]));
      let base = windows.map((m) => {
        const r = Array<number>(k).fill(0);
        for (const d of [0, 1]) {
          const j = at.get(((2 * m) | d) & ((1 << w) - 1));
          if (j !== undefined) r[j] = 1;
        }
        return r;
      });
      // Row vector times matrix powers, so only the squarings are cubic.
      let vec = Array<number>(k).fill(1);
      for (let e = n - BigInt(w); e; e >>= 1n) {
        if (e & 1n) vec = base.map((r) => r.reduce((t, x, j) => (x ? (t + mul(x, vec[j]!)) % P : t), 0));
        if (e > 1n)
          base = base.map((r) => {
            const out = Array<number>(k).fill(0);
            r.forEach((x, i) => {
              if (x) base[i]!.forEach((y, j) => (out[j] = (out[j]! + mul(x, y)) % P));
            });
            return out;
          });
      }
      return String(vec.reduce((x, y) => (x + y) % P, 0));
    },
    brute: (s) => {
      const [n, w, a, b] = nums(s) as [number, number, number, number];
      let count = 0;
      for (let m = 0; m < 1 << n; m++) {
        let ok = true;
        for (let i = 0; i + w <= n && ok; i++) {
          let c = 0;
          for (let j = 0; j < w; j++) c += (m >> (i + j)) & 1;
          ok = c >= a && c <= b;
        }
        count += +ok;
      }
      return String(count);
    },
    samples: [
      ['3 2 1 1\n', 'Working days and days off have to alternate: 2 rosters.'],
      ['4 3 1 2\n', 'No three equal days in a row: 10 rosters.'],
      ['2 5 5 5\n', 'Shorter than a window, so all 4 rosters are fine.'],
    ],
    small: (r) => {
      const w = r.int(1, 6);
      const a = r.int(0, w);
      return line(r.int(1, 11), w, a, r.int(a, w));
    },
    tests: () => [
      '1 1 0 0\n',
      '1000000000000000000 1 0 1\n',
      '1000000000000000000 1 1 1\n',
      '5 6 3 3\n',
      '6 6 3 3\n',
      '1000000000000000000 6 0 6\n',
      '1000000000000000000 6 2 4\n',
      '999999999999999999 6 3 3\n',
      '123456789012345678 5 1 3\n',
      '1000000 4 0 1\n',
      '576460752303423487 6 0 5\n',
    ],
    helpers: String.raw`const ll M = 1000000007;
using Mat = vector<vector<ll>>;
Mat operator*(const Mat &x, const Mat &y) {
    int k = x.size();
    Mat z(k, vector<ll>(k, 0));
    for (int i = 0; i < k; i++)
        for (int j = 0; j < k; j++)
            if (x[i][j]) for (int l = 0; l < k; l++) z[i][l] = (z[i][l] + x[i][j] * y[j][l]) % M;
    return z;
}`,
    ref: String.raw`ll n;
int w, a, b;
cin >> n >> w >> a >> b;
if (n < w) {
    cout << (1LL << n) << '\n';
    return 0;
}
int k = 1 << (w - 1);
Mat T(k, vector<ll>(k, 0)), R = T;
for (int m = 0; m < k; m++) {
    R[m][m] = 1;
    for (int d = 0; d < 2; d++) {
        int x = 2 * m + d, c = __builtin_popcount(x);
        if (c >= a && c <= b) T[m][x & (k - 1)]++;
    }
}
for (ll e = n - w + 1; e; e /= 2) {
    if (e & 1) R = R * T;
    T = T * T;
}
ll sum = 0;
for (auto &x : R) for (ll y : x) sum += y;
cout << sum % M << '\n';`,
  },
];
