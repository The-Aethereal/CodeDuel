import { join, nums } from '../kit';
import { line, type LibraryProblem } from './define';

const row = (xs: readonly (number | string)[]) => `${join(xs)}\n`;
const P = 1_000_000_007;

export const dp2: LibraryProblem[] = [
  {
    slug: 'no-checkout-on-market-days',
    title: 'No checkout on market days',
    level: 'easy',
    tags: ['dynamic programming', 'combinatorics'],
    text: String.raw`A hiker will spend $n$ nights along a coast and wants to split them into stays: some nights in one hostel, then some in the next, and so on. Every stay must last at least 2 and at most 5 nights.

The morning after night $i$ is called morning $i$. On some mornings there is a market, the roads are full, and moving to another hostel is impossible. Morning $n$ is the day of going home, which always works.

In how many ways can the nights be split? Two ways differ if there is a morning on which the hiker moves in one of them only.`,
    input: String.raw`The first line contains $n$ and $m$. The second line contains the $m$ different mornings with a market, in increasing order. If $m = 0$, there is no second line.`,
    output: String.raw`Print the number of ways modulo $1\,000\,000\,007$.`,
    limits: String.raw`- $1 \le n \le 10^5$
- $0 \le m < n$, $m \le 5 \cdot 10^4$
- Market mornings lie between 1 and $n - 1$`,
    editorial: String.raw`Let $f(i)$ be the number of ways to split the first $i$ nights so that a stay ends on morning $i$. The last stay lasted 2, 3, 4 or 5 nights, and these four cases have nothing in common, so

$$f(i) = f(i-2) + f(i-3) + f(i-4) + f(i-5),$$

with $f(0) = 1$ and $f(i) = 0$ for negative $i$. On a market morning no stay can end, so there $f(i) = 0$, whatever the sum says. The answer is $f(n)$. This is one loop with four additions per morning, $O(n)$.

Two details cause wrong answers. $f(0)$ has to be 1: it stands for the empty plan before the first night, which can be continued in exactly one way. And the zeros on market mornings must be written into the table, not subtracted at the end, because every later value builds on them. Reduce after each step; the numbers grow by a constant factor per night.`,
    solve: (s) => {
      const [n, , ...market] = nums(s) as [number, number, ...number[]];
      const closed = new Set(market);
      // Prefix sums over the possible previous mornings.
      const sum = Array<number>(n + 2).fill(0);
      sum[1] = 1;
      let f = 0;
      for (let i = 1; i <= n; i++) {
        f = closed.has(i) ? 0 : (sum[Math.max(0, i - 1)]! - sum[Math.max(0, i - 5)]! + P) % P;
        sum[i + 1] = (sum[i]! + f) % P;
      }
      return String(f);
    },
    brute: (s) => {
      const [n, , ...market] = nums(s) as [number, number, ...number[]];
      const go = (i: number): number => (i === n ? 1 : i > n || market.includes(i) ? 0 : [2, 3, 4, 5].reduce((c, d) => c + go(i + d), 0));
      return String(go(0));
    },
    samples: [
      ['7 1\n3\n', 'The ways are 2+5, 4+3, 5+2, 2+2+3 and 2+3+2. The splits 3+4 and 3+2+2 would need a move on morning 3.'],
      ['1 0\n', 'A single night cannot be a stay.'],
    ],
    small: (r) => {
      const n = r.int(1, 14);
      const m = Array.from({ length: n - 1 }, (_, i) => i + 1).filter(() => r.next() < 0.2);
      return line(n, m.length) + (m.length ? row(m) : '');
    },
    tests: (r) => {
      const make = (n: number, p: number) => {
        const m = Array.from({ length: n - 1 }, (_, i) => i + 1).filter(() => r.next() < p);
        return line(n, m.length) + (m.length ? row(m) : '');
      };
      return ['2 0\n', '5 4\n1 2 3 4\n', '6 5\n1 2 3 4 5\n', '6 0\n', '12 3\n4 5 6\n', '100000 0\n', make(100_000, 0.05), make(100_000, 0.3), make(99_999, 0.0005), line(100_000, 49_999) + row(Array.from({ length: 49_999 }, (_, i) => 2 * i + 1))];
    },
    ref: String.raw`int n, m;
cin >> n >> m;
vector<char> closed(n + 1, 0);
while (m--) {
    int x;
    cin >> x;
    closed[x] = 1;
}
vector<ll> f(n + 1, 0);
f[0] = 1;
for (int i = 1; i <= n; i++) {
    if (closed[i]) continue;
    for (int d = 2; d <= 5; d++) if (i >= d) f[i] += f[i - d];
    f[i] %= 1000000007;
}
cout << f[n] << '\n';`,
  },
  {
    slug: 'the-wooden-railway',
    title: 'The wooden railway',
    level: 'easy',
    tags: ['dynamic programming', 'arrays'],
    text: String.raw`Pieces of a toy railway come out of a box one by one. Each piece has a colour painted on both of its ends. When a piece comes out, Mira either puts it aside for good or attaches it to the **right end** of her track. Two ends may be joined only if their colours are equal, and a piece may be turned round before it is attached. The first piece of the track can be any piece, either way round.

Mira knows the order of all pieces in advance. How many pieces can her track have at most?`,
    input: String.raw`The first line contains $n$. Each of the next $n$ lines contains the two end colours $a_i$ and $b_i$ of a piece, in the order in which they come out.`,
    output: 'Print the largest possible number of pieces in the track.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $1 \le a_i, b_i \le 10^5$`,
    editorial: String.raw`All that matters about a track for the future is the colour of its right end. So for every colour $c$ keep $L_c$, the length of the longest track built so far that ends in $c$, or 0 if there is none. A length of 0 also stands for "start here", which is why no special case for the first piece is needed.

When the piece $(a, b)$ arrives, it can turn a track ending in $a$ into one ending in $b$ and the other way round:

$$L_b \leftarrow \max(L_b,\; L_a + 1), \qquad L_a \leftarrow \max(L_a,\; L_b + 1).$$

Both right-hand sides must use the values from **before** this piece. Doing the two updates one after the other uses the same piece twice, and a single piece $(1, 2)$ would produce a track of length 2. The answer is the largest value of $L$ in the end. Each piece takes constant time.

Comparing every piece with all earlier ones also works in principle, but it is quadratic. Attaching a piece whenever it fits is wrong: it can lead away from a colour that many later pieces share.`,
    solve: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      // Backwards: g[c] is how many of the pieces still to come can follow an end of colour c.
      const g = new Map<number, number>();
      for (let i = n - 1; i >= 0; i--) {
        const [a, b] = [v[2 * i]!, v[2 * i + 1]!];
        const [x, y] = [g.get(a) ?? 0, g.get(b) ?? 0];
        g.set(a, Math.max(x, y + 1));
        g.set(b, Math.max(a === b ? x + 1 : 0, y, x + 1));
      }
      return String([...g.values()].reduce((a, b) => Math.max(a, b)));
    },
    brute: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const go = (i: number, end: number): number => {
        if (i === n) return 0;
        const [a, b] = [v[2 * i]!, v[2 * i + 1]!];
        let best = go(i + 1, end);
        if (end === 0 || end === a) best = Math.max(best, 1 + go(i + 1, b));
        if (end === 0 || end === b) best = Math.max(best, 1 + go(i + 1, a));
        return best;
      };
      return String(go(0, 0));
    },
    samples: [
      ['4\n1 2\n3 2\n3 4\n1 3\n', 'Pieces 1, 2 and 3: the colours run 1-2, 2-3, 3-4. With piece 4 in place of piece 3 it is also 3.'],
      ['2\n5 6\n7 8\n'],
    ],
    small: (r) => {
      const n = r.int(1, 8);
      const c = r.int(2, 5);
      return line(n) + Array.from({ length: n }, () => line(r.int(1, c), r.int(1, c))).join('');
    },
    tests: (r) => {
      const n = 30_000;
      const make = (f: (i: number) => [number, number]) => line(n) + Array.from({ length: n }, (_, i) => line(...f(i))).join('');
      return [
        '1\n1 2\n',
        '1\n4 4\n',
        '3\n7 7\n7 7\n7 7\n',
        '5\n1 2\n1 3\n1 2\n2 1\n1 2\n',
        make((i) => (i % 2 ? [i + 1, i + 2] : [i + 2, i + 1])),
        make(() => [r.int(1, 100_000), r.int(1, 100_000)]),
        make(() => [r.int(1, 200), r.int(1, 200)]),
        make(() => [1, r.int(2, 9)]),
        make((i) => (i < 15_000 ? [1, 1] : [r.int(2, 4), r.int(2, 4)])),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<int> best(100001, 0);
while (n--) {
    int a, b;
    cin >> a >> b;
    int x = best[a], y = best[b];
    best[a] = max(best[a], y + 1);
    best[b] = max(best[b], x + 1);
}
cout << *max_element(best.begin(), best.end()) << '\n';`,
  },
  {
    slug: 'the-restless-skier',
    title: 'The restless skier',
    level: 'medium',
    tags: ['dynamic programming', 'grid'],
    text: String.raw`A freestyle course is a grid of $R$ rows and $C$ columns. The skier starts in the top left cell, finishes in the bottom right cell and moves one cell down or one cell to the right at a time. Every cell visited, including the first and the last one, gives its points.

The jury wants rhythm: more than $K$ moves in a row in the **same direction** disqualify the skier. What is the highest score of a run that is not disqualified?`,
    input: String.raw`The first line contains $R$, $C$ and $K$. Each of the next $R$ lines contains $C$ integers, the points of the cells.`,
    output: 'Print the highest score, or -1 if every run is disqualified.',
    limits: String.raw`- $1 \le R, C \le 200$
- $1 \le K \le 400$
- The points are between 0 and 1000`,
    editorial: String.raw`The best score of a cell alone is not enough: a run that arrives with $K$ moves to the right behind it may be richer but cannot go on in the same way. What helps is to look at **turns**. Let $D(i,j)$ be the best score of a run that stands on $(i,j)$ after finishing a straight stretch of down moves, and $A(i,j)$ the same for a stretch to the right. A stretch down has some length $1 \le \ell \le K$ and must have been preceded by a stretch to the right (or by nothing), so

$$D(i,j) = \max_{1 \le \ell \le K} \bigl( A(i-\ell, j) + \text{points on } (i-\ell+1..i, j) \bigr).$$

Extending $\ell$ one by one keeps the points as a running sum. That is $O(RC \cdot \max(R,C))$, 16 million steps at most. Both tables hold the points of the first cell at the start. An equivalent way is to store the length of the current stretch as part of the state.

The answer is the larger of the two values at the end, or -1 if neither was reached, for example when $R - 1$ is larger than $K \cdot C$. A single cell needs no move at all and is always fine.`,
    solve: (s) => {
      const [R, C, K, ...v] = nums(s) as [number, number, number, ...number[]];
      const cap = Math.min(K, Math.max(R, C));
      // State with the length of the current stretch: down[j][l] and right[l], row by row.
      const down = Array.from({ length: C }, () => Array<number>(cap + 1).fill(-1));
      const lastRight = Array<number>(C).fill(-1); // the same for the cell above, reached by a move to the right
      let last = -1;
      for (let i = 0; i < R; i++) {
        let right = Array<number>(cap + 1).fill(-1);
        let leftBest = -1; // best score of the cell to the left when it was reached by a down move
        for (let j = 0; j < C; j++) {
          const p = v[i * C + j]!;
          const d = down[j]!;
          const rightAbove = lastRight[j]!;
          const nextDown = Array<number>(cap + 1).fill(-1);
          const nextRight = Array<number>(cap + 1).fill(-1);
          if (i + j === 0) {
            lastRight[0] = p;
            leftBest = p;
            last = p;
            continue;
          }
          if (i > 0) {
            if (rightAbove >= 0) nextDown[1] = rightAbove + p;
            for (let l = 2; l <= cap; l++) if (d[l - 1]! >= 0) nextDown[l] = d[l - 1]! + p;
          }
          if (j > 0) {
            if (leftBest >= 0) nextRight[1] = leftBest + p;
            for (let l = 2; l <= cap; l++) if (right[l - 1]! >= 0) nextRight[l] = right[l - 1]! + p;
          }
          down[j] = nextDown;
          right = nextRight;
          leftBest = Math.max(...nextDown);
          lastRight[j] = Math.max(...nextRight);
          last = Math.max(leftBest, lastRight[j]!);
        }
      }
      return String(last);
    },
    brute: (s) => {
      const [R, C, K, ...v] = nums(s) as [number, number, number, ...number[]];
      const go = (i: number, j: number, dir: number, run: number): number => {
        if (i >= R || j >= C || run > K) return -Infinity;
        const p = v[i * C + j]!;
        if (i === R - 1 && j === C - 1) return p;
        return p + Math.max(go(i + 1, j, 1, dir === 1 ? run + 1 : 1), go(i, j + 1, 2, dir === 2 ? run + 1 : 1));
      };
      return String(Math.max(-1, go(0, 0, 0, 0)));
    },
    samples: [
      ['3 3 1\n1 9 9\n1 1 9\n1 5 1\n', 'Directions must alternate. Right, down, right, down collects $1 + 9 + 1 + 9 + 1 = 21$.'],
      ['2 6 2\n0 0 0 0 0 0\n0 0 0 0 0 0\n', 'Two moves right, one down, two right: that reaches only the fifth column.'],
    ],
    small: (r) => {
      const [R, C] = [r.int(1, 5), r.int(1, 5)];
      return line(R, C, r.int(1, 3)) + Array.from({ length: R }, () => row(r.ints(C, 0, 9))).join('');
    },
    tests: (r) => {
      const make = (R: number, C: number, K: number, f: (i: number, j: number) => number) => line(R, C, K) + Array.from({ length: R }, (_, i) => row(Array.from({ length: C }, (_, j) => f(i, j)))).join('');
      return [
        '1 1 1\n7\n',
        '1 4 2\n1 1 1 1\n',
        '1 4 3\n1 1 1 1\n',
        '4 2 1\n1 1\n1 1\n1 1\n1 1\n',
        make(200, 200, 1, () => r.int(0, 9)),
        make(200, 200, 3, (i, j) => (i === 0 || j === 199 ? 1000 : r.int(0, 9))),
        make(200, 200, 400, () => r.int(0, 9)),
        make(200, 200, 60, () => r.int(0, 1000)),
        make(200, 40, 5, () => r.int(0, 100)),
        make(200, 39, 4, () => r.int(0, 100)),
      ];
    },
    ref: String.raw`int R, C, K;
cin >> R >> C >> K;
vector<vector<int>> p(R, vector<int>(C));
for (auto &x : p) for (int &y : x) cin >> y;
const int NO = -1e9;
vector<vector<int>> D(R, vector<int>(C, NO)), A = D;
D[0][0] = A[0][0] = p[0][0];
for (int i = 0; i < R; i++)
    for (int j = 0; j < C; j++) {
        if (i + j == 0) continue;
        int sum = 0;
        for (int l = 1; l <= K && l <= i; l++) sum += p[i - l + 1][j], D[i][j] = max(D[i][j], A[i - l][j] + sum);
        sum = 0;
        for (int l = 1; l <= K && l <= j; l++) sum += p[i][j - l + 1], A[i][j] = max(A[i][j], D[i][j - l] + sum);
    }
int r = max(D[R - 1][C - 1], A[R - 1][C - 1]);
cout << (r < 0 ? -1 : r) << '\n';`,
  },
  {
    slug: 'two-dancers-one-choreography',
    title: 'Two dancers, one choreography',
    level: 'medium',
    tags: ['dynamic programming'],
    text: String.raw`Two dancers were filmed while dancing the same choreography, each at their own uneven pace. The first film has $n$ frames and shows the arm at the angles $a_1, \dots, a_n$; the second has $m$ frames with the angles $b_1, \dots, b_m$.

To compare them, both films are shown side by side. The show starts with the first frame of each film and ends with the last frame of each. In every step at least one film moves on by one frame: both move, or one of them freezes while the other moves. The difference of a show is the sum of $|a_i - b_j|$ over all pairs of frames that are seen together, including the first and the last pair, plus a penalty of $q$ for every step in which a film was frozen.

What is the smallest possible difference?`,
    input: String.raw`The first line contains $n$, $m$ and $q$. The second line contains $a_1, \dots, a_n$ and the third line $b_1, \dots, b_m$.`,
    output: 'Print the smallest difference.',
    limits: String.raw`- $1 \le n, m \le 1500$
- $0 \le q \le 10^6$
- $0 \le a_i, b_j \le 10^6$`,
    editorial: String.raw`A show is a walk through pairs $(i, j)$ from $(1,1)$ to $(n,m)$ that moves by $(1,1)$, $(1,0)$ or $(0,1)$. Everything still to be paid depends only on the current pair, so let $f(i,j)$ be the least difference of a show that has just reached $(i,j)$:

$$f(i,j) = |a_i - b_j| + \min\bigl(f(i-1,j-1),\; f(i-1,j) + q,\; f(i,j-1) + q\bigr).$$

The start is $f(1,1) = |a_1 - b_1|$ and pairs outside the table are infinite. There are at most 2.25 million pairs, each with three candidates; two rows of memory are enough. The answer can reach about $6 \cdot 10^9$, so use 64-bit integers.

It resembles aligning two words, with one important difference: a frame is never skipped. A frozen frame is compared again with every new partner, so its difference is paid again. Setting the border of the table to multiples of $q$, as one does for words, therefore gives wrong answers. Greedily choosing the smallest next difference also fails, since a dear step can open a cheap stretch.`,
    solve: (s) => {
      const [n, m, q, ...v] = nums(s) as [number, number, number, ...number[]];
      // Backwards along the diagonals i + j = const.
      let next = new Float64Array(n + 1).fill(Infinity); // diagonal + 1
      let after = new Float64Array(n + 1).fill(Infinity); // diagonal + 2
      for (let sum = n + m - 2; sum >= 0; sum--) {
        const now = new Float64Array(n + 1).fill(Infinity);
        for (let i = Math.max(0, sum - m + 1); i <= Math.min(n - 1, sum); i++) {
          const rest = sum === n + m - 2 ? 0 : Math.min(after[i + 1]!, next[i + 1]! + q, next[i]! + q);
          now[i] = Math.abs(v[i]! - v[n + sum - i]!) + rest;
        }
        [next, after] = [now, next];
      }
      return String(next[0]);
    },
    brute: (s) => {
      const [n, m, q, ...v] = nums(s) as [number, number, number, ...number[]];
      const go = (i: number, j: number): number => {
        if (i >= n || j >= m) return Infinity;
        const d = Math.abs(v[i]! - v[n + j]!);
        return i === n - 1 && j === m - 1 ? d : d + Math.min(go(i + 1, j + 1), go(i + 1, j) + q, go(i, j + 1) + q);
      };
      return String(go(0, 0));
    },
    samples: [
      ['4 3 1\n10 20 20 50\n10 21 50\n', 'The second film freezes on 21 for one step: $0 + 1 + 1 + 0$ and a penalty of 1.'],
      ['1 3 5\n4\n4 6 1\n', 'The only frame of the first film is compared with all three: $0 + 2 + 3 + 2 \\cdot 5$.'],
    ],
    small: (r) => {
      const [n, m] = [r.int(1, 5), r.int(1, 5)];
      return line(n, m, r.int(0, 4)) + row(r.ints(n, 0, 9)) + row(r.ints(m, 0, 9));
    },
    tests: (r) => {
      const n = 1500;
      const base = Array.from({ length: 1000 }, (_, i) => Math.round(500_000 + 499_000 * Math.sin(i / 40)));
      const stretch = (k: number) => {
        const x: number[] = [];
        for (const y of base) {
          const times = r.int(0, 2);
          for (let t = 0; t < times && x.length < k; t++) x.push(Math.min(1e6, y + r.int(0, 900)));
        }
        while (x.length < k) x.push(base.at(-1)!);
        return x;
      };
      return [
        '1 1 0\n0\n1000000\n',
        '3 3 0\n5 5 5\n5 5 5\n',
        line(n, 1, 1e6) + row(Array<number>(n).fill(1e6)) + '0\n',
        line(n, n, 0) + row(r.ints(n, 0, 1e6)) + row(r.ints(n, 0, 1e6)),
        line(n, n, 300) + row(stretch(n)) + row(stretch(n)),
        line(n, 1100, 5000) + row(stretch(n)) + row(stretch(1100)),
        line(n, n, 1e6) + row(r.ints(n, 0, 1e6)) + row(r.ints(n, 0, 1e6)),
        line(20, n, 7) + row(r.ints(20, 0, 50)) + row(r.ints(n, 0, 50)),
      ];
    },
    ref: String.raw`int n, m;
ll q;
cin >> n >> m >> q;
vector<ll> a(n + 1), b(m + 1);
for (int i = 1; i <= n; i++) cin >> a[i];
for (int i = 1; i <= m; i++) cin >> b[i];
const ll INF = 4e18;
vector<ll> f(m + 1, INF), g(m + 1);
for (int i = 1; i <= n; i++) {
    g[0] = INF;
    for (int j = 1; j <= m; j++) {
        ll best = i == 1 && j == 1 ? 0 : min(f[j - 1], min(f[j], g[j - 1]) + q);
        g[j] = best >= INF ? INF : best + abs(a[i] - b[j]);
    }
    swap(f, g);
}
cout << f[m] << '\n';`,
  },
  {
    slug: 'three-in-a-canoe',
    title: 'Three in a canoe',
    level: 'medium',
    tags: ['bitmask dp', 'dynamic programming'],
    time_ms: 4000,
    text: String.raw`A canoe trip has $n$ guests, and every canoe takes exactly three of them. The guide has noted for each pair of guests how badly they get along: $t_{ij}$, where 0 means perfect friends.

The trouble in a canoe is the **largest** of the three values among its passengers, since one quarrel spoils everything. Divide the guests into $n/3$ canoes so that the sum of the troubles is as small as possible.`,
    input: String.raw`The first line contains $n$. Each of the next $n$ lines contains $n$ integers, the values $t_{ij}$.`,
    output: 'Print the smallest possible sum of troubles.',
    limits: String.raw`- $3 \le n \le 21$, $n$ is divisible by 3
- $0 \le t_{ij} \le 10^6$, $t_{ij} = t_{ji}$, $t_{ii} = 0$`,
    editorial: String.raw`With 21 guests there are about $3.6 \cdot 10^{10}$ ways to fill the canoes, far too many. But after some canoes have been filled, only **which** guests are already seated matters, not how. That is a subset, one of $2^{21}$.

Let $f(S)$ be the least trouble for seating exactly the guests in $S$. From $S$, fill the next canoe. The canoes have no order, so we may insist that the next one contains the guest with the smallest number who is not seated yet: somebody has to travel with that guest anyway. This leaves only the choice of the two companions, at most $\binom{20}{2} = 190$ pairs, instead of all triples, and it also means that most subsets are never reached. Go through the subsets in increasing order as numbers; adding guests makes the number larger, so every value is final when it is used.

Always taking the canoe with the least trouble first is wrong: it can use up the one guest who gets along with two difficult people. Trying all triples from every subset is correct but costs seven times as much.`,
    solve: (s) => {
      const [n, ...t] = nums(s) as [number, ...number[]];
      // Layer by layer: the subsets reachable with k canoes, each with its best value.
      let layer = new Map<number, number>([[0, 0]]);
      for (let k = 0; k < n / 3; k++) {
        const next = new Map<number, number>();
        for (const [m, c] of layer) {
          let i = 0;
          while ((m >> i) & 1) i++;
          for (let a = i + 1; a < n; a++) {
            if ((m >> a) & 1) continue;
            for (let b = a + 1; b < n; b++) {
              if ((m >> b) & 1) continue;
              const x = c + Math.max(t[i * n + a]!, t[i * n + b]!, t[a * n + b]!);
              const to = m | (1 << i) | (1 << a) | (1 << b);
              const old = next.get(to);
              if (old === undefined || x < old) next.set(to, x);
            }
          }
        }
        layer = next;
      }
      return String(layer.get((1 << n) - 1));
    },
    brute: (s) => {
      const [n, ...t] = nums(s) as [number, ...number[]];
      // Seat the guests in every order of canoe numbers.
      const canoes: number[][] = Array.from({ length: n / 3 }, () => []);
      const go = (i: number): number => {
        if (i === n) return canoes.reduce((sum, c) => sum + Math.max(...c.flatMap((x) => c.map((y) => t[x * n + y]!))), 0);
        let best = Infinity;
        for (const c of canoes) {
          if (c.length === 3) continue;
          c.push(i);
          best = Math.min(best, go(i + 1));
          c.pop();
        }
        return best;
      };
      return String(go(0));
    },
    samples: [
      ['6\n0 1 1 1 9 9\n1 0 2 9 9 9\n1 2 0 9 9 9\n1 9 9 0 3 3\n9 9 9 3 0 3\n9 9 9 3 3 0\n', 'Canoes 1 2 3 and 4 5 6 have the troubles 2 and 3.'],
      ['3\n0 4 7\n4 0 5\n7 5 0\n'],
    ],
    small: (r) => {
      const n = r.pick([3, 6, 6, 6, 9]);
      const t = Array.from({ length: n }, () => Array<number>(n).fill(0));
      for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) t[i]![j] = t[j]![i] = r.int(0, 9);
      return line(n) + t.map(row).join('');
    },
    tests: (r) => {
      const make = (n: number, f: (i: number, j: number) => number) => {
        const t = Array.from({ length: n }, () => Array<number>(n).fill(0));
        for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) t[i]![j] = t[j]![i] = f(i, j);
        return line(n) + t.map(row).join('');
      };
      const spot = r.ints(21, 0, 1e6);
      return [
        make(3, () => 0),
        make(6, (i, j) => (i + j) % 5),
        make(9, () => r.int(0, 20)),
        make(21, () => r.int(0, 1e6)),
        make(21, () => 1e6),
        make(21, (i, j) => Math.abs(spot[i]! - spot[j]!)),
        make(21, (i, j) => (i % 7 === j % 7 ? r.int(0, 10) : r.int(5, 1000))),
        make(18, (i, j) => ((i ^ j) & 1 ? 100 : r.int(90, 110))),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<vector<int>> t(n, vector<int>(n));
for (auto &x : t) for (int &y : x) cin >> y;
const int INF = 2e9;
vector<int> f(1 << n, INF);
f[0] = 0;
int all = (1 << n) - 1;
for (int m = 0; m < all; m++) {
    if (f[m] == INF) continue;
    int i = __builtin_ctz(~m);
    for (int a = i + 1; a < n; a++) {
        if (m >> a & 1) continue;
        for (int b = a + 1; b < n; b++) {
            if (m >> b & 1) continue;
            int to = m | 1 << i | 1 << a | 1 << b;
            f[to] = min(f[to], f[m] + max({t[i][a], t[i][b], t[a][b]}));
        }
    }
}
cout << f[all] << '\n';`,
  },
  {
    slug: 'the-last-accordions',
    title: 'The last accordions',
    level: 'medium',
    tags: ['probability', 'dynamic programming'],
    text: String.raw`An instrument maker retires and has $k$ identical accordions left. Exactly $n$ customers will come, one after another. Customer $i$ wants one accordion and offers a whole number of coins, chosen uniformly at random from $l_i, l_i + 1, \dots, h_i$, independently of the others. The maker knows all $l_i$ and $h_i$ in advance but hears an offer only when the customer makes it, and has to accept or refuse it on the spot.

Unsold accordions are worth nothing. What is the expected income if the maker decides as well as possible?`,
    input: String.raw`The first line contains $n$ and $k$. Each of the next $n$ lines contains $l_i$ and $h_i$.`,
    output: String.raw`Print the expected income as a decimal number. An absolute or relative error of at most $10^{-6}$ is accepted.`,
    limits: String.raw`- $1 \le n \le 5000$
- $1 \le k \le 200$
- $0 \le l_i \le h_i \le 10^6$`,
    checker: { type: 'float', tolerance: 1e-6 },
    editorial: String.raw`Think from the end. Let $V(i, j)$ be the expected income from customers $i, \dots, n$ with $j$ accordions left; it is 0 when $i > n$ or $j = 0$.

An offer $x$ from customer $i$ is accepted when $x + V(i+1, j-1) \ge V(i+1, j)$, that is when $x$ is at least the threshold $t = V(i+1,j) - V(i+1,j-1)$. This is what one accordion is worth in the future. So

$$V(i,j) = V(i+1,j) + \mathbb{E}\bigl[\max(0, X_i - t)\bigr].$$

The expectation needs no loop over the offers: with $c$ the smallest integer above $t$ and at least $l_i$, the winning offers $c, \dots, h_i$ form an arithmetic progression, so their sum is (number) times (average). Everything takes $O(nk)$ steps.

Two thresholds that look sensible are wrong: accepting everything above the average offer ignores how many customers are left, and planning to sell to the $k$ customers with the highest averages ignores that a low bidder may be lucky. The value of waiting is an expectation over good decisions, not over average ones.`,
    solve: (s) => {
      const [n, k, ...v] = nums(s) as [number, number, ...number[]];
      let next = new Float64Array(k + 1);
      for (let i = n - 1; i >= 0; i--) {
        const [l, h] = [v[2 * i]!, v[2 * i + 1]!];
        const now = new Float64Array(k + 1);
        for (let j = 1; j <= k; j++) {
          // Offers below the threshold are refused, the others are accepted.
          const [keep, sell] = [next[j]!, next[j - 1]!];
          const from = Math.min(h + 1, Math.max(l, Math.ceil(keep - sell)));
          const accepted = (h - from + 1) / (h - l + 1);
          now[j] = (1 - accepted) * keep + accepted * (sell + (from + h) / 2);
        }
        next = now;
      }
      return next[k]!.toFixed(7);
    },
    brute: (s) => {
      const [n, k, ...v] = nums(s) as [number, number, ...number[]];
      const go = (i: number, j: number): number => {
        if (i === n || j === 0) return 0;
        const [keep, sell] = [go(i + 1, j), go(i + 1, j - 1)];
        let sum = 0;
        for (let x = v[2 * i]!; x <= v[2 * i + 1]!; x++) sum += Math.max(keep, x + sell);
        return sum / (v[2 * i + 1]! - v[2 * i]! + 1);
      };
      return go(0, k).toFixed(7);
    },
    samples: [
      ['2 1\n1 6\n1 6\n', 'The second customer is worth 3.5 on average, so accept 4, 5 or 6 from the first: $\\frac12 \\cdot 5 + \\frac12 \\cdot 3.5$.'],
      ['3 5\n10 20\n0 0\n7 8\n', 'There are enough accordions for everybody: $15 + 0 + 7.5$.'],
    ],
    small: (r) => {
      const n = r.int(1, 7);
      return line(n, r.int(1, 4)) + Array.from({ length: n }, () => r.int(0, 9)).map((l) => line(l, l + r.int(0, 9))).join('');
    },
    tests: (r) => {
      const make = (n: number, k: number, f: (i: number) => [number, number]) => line(n, k) + Array.from({ length: n }, (_, i) => line(...f(i))).join('');
      return [
        '1 1\n0 0\n',
        '1 200\n0 1000000\n',
        '4 2\n5 5\n6 6\n7 7\n8 8\n',
        make(5000, 1, () => [0, 1e6]),
        make(5000, 200, () => [0, 1e6]),
        make(5000, 200, () => {
          const l = r.int(0, 999_000);
          return [l, r.int(l, 1e6)];
        }),
        make(5000, 150, (i) => [Math.floor(i / 10), Math.floor(i / 10) + 300]),
        make(5000, 150, (i) => [900_000 - 100 * i, 1_000_000 - 100 * i]),
        make(150, 200, () => [0, r.int(0, 9)]),
      ];
    },
    ref: String.raw`int n, k;
cin >> n >> k;
vector<ll> l(n), h(n);
for (int i = 0; i < n; i++) cin >> l[i] >> h[i];
vector<double> V(k + 1, 0);
for (int i = n - 1; i >= 0; i--)
    for (int j = k; j >= 1; j--) {
        double t = V[j] - V[j - 1];
        ll c = max(l[i], (ll)floor(t) + 1);
        if (c > h[i]) continue;
        double count = h[i] - c + 1;
        V[j] += count / (h[i] - l[i] + 1) * ((c + h[i]) / 2.0 - t);
    }
printf("%.7f\n", V[k]);`,
  },
  {
    slug: 'storeys-of-a-sandcastle',
    title: 'Storeys of a sandcastle',
    level: 'medium',
    tags: ['dynamic programming', 'combinatorics', 'math'],
    text: String.raw`Children build a sandcastle with exactly $n$ buckets of sand. It has one or more storeys, and each storey takes a whole number of buckets, at least one. For the castle to stand, every storey must take **at least $d$ buckets fewer** than the storey directly below it.

How many different castles are there? A castle is described by the numbers of buckets of its storeys from bottom to top.`,
    input: String.raw`One line with the integers $n$ and $d$.`,
    output: String.raw`Print the number of castles modulo $1\,000\,000\,007$.`,
    limits: String.raw`- $1 \le n \le 5 \cdot 10^4$
- $1 \le d \le 100$`,
    editorial: String.raw`A table over (buckets left, size of the last storey) has $n^2$ entries, which is too much. The way out is that a castle cannot be high: with $k$ storeys it needs at least $1 + (1+d) + (1+2d) + \dots = k + d\frac{k(k-1)}{2}$ buckets, so $k$ is at most about $\sqrt{2n}$, 316 here.

Count the castles for each height $k$. Remove the minimal castle of that height. What remains is $r = n - k - d\frac{k(k-1)}{2}$ buckets, spread over the storeys so that a lower storey never gets fewer extra buckets than a higher one. These are the ways to write $r$ as a sum of at most $k$ parts, and reading the picture sideways, as the sums with parts of size at most $k$.

Those numbers come from the coin table: start with $p(0) = 1$, and for $k = 1, 2, \dots$ add the coin $k$ by $p(r) \mathrel{+}= p(r - k)$ in increasing order of $r$. After coin $k$ add the entry for this height to the answer. The total is $O(n\sqrt{n})$.

The classic slip is to count orders of the storeys: with coins as the **outer** loop every multiset is counted once.`,
    solve: (s) => {
      const [n, d] = nums(s) as [number, number];
      // g_k(m): castles with k storeys and m buckets. Either the top storey is 1, or take one bucket off every storey.
      let g = new Int32Array(n + 1);
      let sum = 0;
      g[0] = 1;
      for (let k = 1; k + (d * k * (k - 1)) / 2 <= n; k++) {
        const h = new Int32Array(n + 1);
        const cut = 1 + d * (k - 1);
        for (let m = k; m <= n; m++) h[m] = (h[m - k]! + (m >= cut ? g[m - cut]! : 0)) % P;
        g = h;
        sum = (sum + g[n]!) % P;
      }
      return String(sum);
    },
    brute: (s) => {
      const [n, d] = nums(s) as [number, number];
      const go = (left: number, most: number): number => {
        if (left === 0) return 1;
        let c = 0;
        for (let x = 1; x <= Math.min(left, most); x++) c += go(left - x, x - d);
        return c;
      };
      return String(go(n, n));
    },
    samples: [
      ['7 2\n', 'The castles are 7, 6+1 and 5+2. In 4+3 the upper storey is too big, and 4+2+1 breaks the rule at the top.'],
      ['3 1\n'],
    ],
    small: (r) => line(r.int(1, 45), r.int(1, 6)),
    tests: () => ['1 1\n', '2 1\n', '100 100\n', '102 100\n', '10 3\n', '50000 1\n', '50000 2\n', '49999 7\n', '50000 100\n', '777 1\n', '31416 3\n'],
    ref: String.raw`const int M = 1000000007;
ll n, d;
cin >> n >> d;
vector<int> p(n + 1, 0);
p[0] = 1;
ll sum = 0;
for (ll k = 1; k + d * k * (k - 1) / 2 <= n; k++) {
    for (int r = k; r <= n; r++) if ((p[r] += p[r - k]) >= M) p[r] -= M;
    sum += p[n - k - d * k * (k - 1) / 2];
}
cout << sum % M << '\n';`,
  },
  {
    slug: 'the-serial-number-collector',
    title: 'The serial number collector',
    level: 'hard',
    tags: ['digit dp', 'dynamic programming', 'math'],
    text: String.raw`A collector buys banknotes with beautiful serial numbers. A number is beautiful if no two **neighbouring** digits are equal and its digit sum is divisible by $q$. Serial numbers are written without leading zeros.

The collector pays for each note as many cents as its serial number says. What do all beautiful numbers from $l$ to $r$ cost together?`,
    input: String.raw`One line with the integers $l$, $r$ and $q$.`,
    output: String.raw`Print the sum of all beautiful numbers $x$ with $l \le x \le r$, modulo $1\,000\,000\,007$.`,
    limits: String.raw`- $1 \le l \le r \le 10^{18}$
- $1 \le q \le 150$`,
    editorial: String.raw`Let $S(x)$ be the wanted sum over the beautiful numbers up to $x$; the answer is $S(r) - S(l-1)$.

Choose the digits from the left. For the rest of the number only the last digit and the digit sum modulo $q$ matter. For a state with $k$ digits still to choose, store **two** values: the number $c$ of ways to finish, and the sum $s$ of the values formed by those last $k$ digits. If the next digit is $d$ and the state after it has $(c', s')$, this choice contributes $c'$ to the count and

$$c' \cdot d \cdot 10^{k-1} + s'$$

to the sum, because $d$ stands at the same place in all $c'$ numbers. That is the whole trick for sums instead of counts.

Numbers that are still equal to $x$ in all digits so far are followed separately, one path of 19 digits. Leading zeros need care: 0 followed by 0 is allowed while the number has not started, and the first non-zero digit has no left neighbour. The state "not started" as an eleventh last digit solves both.

There are about $19 \cdot 11 \cdot q$ states with 10 choices each. Forgetting that the count has to be reduced as well before multiplying overflows even 64 bits.`,
    solve: (s) => {
      const [a, b, c] = s.trim().split(' ') as [string, string, string];
      const q = +c;
      // Left to right: how many prefixes end in a state, and the sum of their values.
      const upTo = (x: string) => {
        let count = new Float64Array(11 * q);
        let sum = new Float64Array(11 * q);
        let tight: { last: number; rest: number; value: number } | undefined = { last: 10, rest: 0, value: 0 };
        for (const ch of x) {
          const cap: number = +ch;
          const [c2, s2] = [new Float64Array(11 * q), new Float64Array(11 * q)];
          const put = (last: number, rest: number, n: number, v: number, d: number) => {
            if (d === last) return;
            const to = (last === 10 && d === 0 ? 10 : d) * q + ((rest + d) % q);
            c2[to] = (c2[to]! + n) % P;
            s2[to] = (s2[to]! + v * 10 + n * d) % P;
          };
          for (let last = 0; last <= 10; last++)
            for (let rest = 0; rest < q; rest++) {
              const n = count[last * q + rest]!;
              if (n || sum[last * q + rest]) for (let d = 0; d < 10; d++) put(last, rest, n, sum[last * q + rest]!, d);
            }
          if (tight) {
            for (let d = 0; d < cap; d++) put(tight.last, tight.rest, 1, tight.value, d);
            tight = tight.last === cap ? undefined : { last: cap, rest: (tight.rest + cap) % q, value: (tight.value * 10 + cap) % P };
          }
          [count, sum] = [c2, s2];
        }
        let total = tight && tight.rest === 0 ? tight.value : 0;
        for (let last = 0; last < 10; last++) total += sum[last * q]!;
        return total % P;
      };
      const below = BigInt(a) - 1n;
      return String((upTo(b) - (below ? upTo(String(below)) : 0) + P) % P);
    },
    brute: (s) => {
      const [l, r, q] = nums(s) as [number, number, number];
      let sum = 0;
      for (let x = l; x <= r; x++) {
        const t = String(x);
        if (!/(.)\1/.test(t) && [...t].reduce((a, d) => a + +d, 0) % q === 0) sum += x;
      }
      return String(sum % P);
    },
    samples: [
      ['1 40 5\n', 'The beautiful numbers are 5, 14, 19, 23, 28, 32 and 37. Their sum is 158.'],
      ['100 111 1\n', 'Only 101 to 109 have no equal neighbours.'],
    ],
    small: (r) => {
      const a = r.int(1, r.pick([50, 1200, 100_000]));
      return line(a, a + r.int(0, r.pick([10, 500, 3000])), r.int(1, 12));
    },
    tests: () => [
      '1 1 1\n',
      '11 11 2\n',
      '1 1000000000000000000 1\n',
      '1 1000000000000000000 150\n',
      '1000000000000000000 1000000000000000000 1\n',
      '123456789012345678 987654321098765432 9\n',
      '1 999999999999999999 97\n',
      '989898989898989898 989898989898989898 51\n',
      '101010101010101010 909090909090909090 81\n',
      '99999999999 100000000001 7\n',
    ],
    helpers: String.raw`const ll M = 1000000007;
int q;
ll p10[20];
bool known[20][11][150];
pair<ll, ll> memo[20][11][150];
// k digits to go, last digit (10: not started), digit sum so far: number of ways and sum of the rest.
pair<ll, ll> go(int k, int last, int rest) {
    if (k == 0) return {rest == 0, 0};
    if (known[k][last][rest]) return memo[k][last][rest];
    ll c = 0, s = 0;
    for (int d = 0; d < 10; d++) {
        if (d == last) continue;
        auto [x, y] = go(k - 1, last == 10 && d == 0 ? 10 : d, (rest + d) % q);
        c += x;
        s = (s + x * d % M * p10[k - 1] + y) % M;
    }
    known[k][last][rest] = true;
    return memo[k][last][rest] = {c % M, s};
}
ll below(ll x) {
    string t = to_string(x);
    int n = t.size(), last = 10, rest = 0;
    ll prefix = 0, sum = 0;
    for (int i = 0; i < n; i++) {
        int k = n - 1 - i;
        for (int d = 0; d < t[i] - '0'; d++) {
            if (d == last) continue;
            auto [c, s] = go(k, last == 10 && d == 0 ? 10 : d, (rest + d) % q);
            sum = (sum + (prefix * 10 + d) % M * p10[k] % M * c + s) % M;
        }
        if (t[i] - '0' == last) return sum;
        last = t[i] - '0', rest = (rest + last) % q, prefix = (prefix * 10 + last) % M;
    }
    return sum;
}`,
    ref: String.raw`ll l, r;
cin >> l >> r >> q;
p10[0] = 1;
for (int i = 1; i < 20; i++) p10[i] = p10[i - 1] * 10 % M;
cout << (below(r + 1) - below(l) + M) % M << '\n';`,
  },
  {
    slug: 'stale-news',
    title: 'Stale news',
    level: 'hard',
    tags: ['knapsack', 'greedy', 'sorting', 'dynamic programming'],
    text: String.raw`A reporter has $n$ stories in mind and $T$ minutes until the paper is printed. Writing story $i$ takes $t_i$ minutes without a break. News gets stale: if the story is finished $x$ minutes after the start of the shift, it is worth $v_i - d_i \cdot x$ coins, which may even be negative.

The reporter chooses which stories to write and in which order, one at a time, and all of them must be finished within the $T$ minutes. How many coins can be earned at most?`,
    input: String.raw`The first line contains $n$ and $T$. Each of the next $n$ lines contains $t_i$, $v_i$ and $d_i$.`,
    output: 'Print the largest possible total worth. Writing nothing is allowed and earns 0.',
    limits: String.raw`- $1 \le n \le 1000$
- $1 \le T \le 5000$
- $1 \le t_i \le 5000$
- $1 \le v_i \le 10^9$
- $0 \le d_i \le 10^5$`,
    editorial: String.raw`Two decisions are mixed here, which stories and which order. First fix the set and look at two stories $i$ and $j$ written one directly after the other. Whatever stands before or after them is not affected by their order. Writing $i$ first makes $j$ later by $t_i$ minutes and costs $t_i d_j$; the other order costs $t_j d_i$. So $i$ belongs first when $t_i d_j < t_j d_i$, that is when $t_i / d_i$ is smaller. Any order can be improved by such swaps until it is sorted, so for **every** set the sorted order is best.

Now the order is known in advance, and a plain knapsack over the elapsed time remains. Sort all stories by this rule and let $f(x)$ be the best worth with exactly $x$ minutes used. Story $i$ gives $f(x) = \max\bigl(f(x), f(x - t_i) + v_i - d_i x\bigr)$, with $x$ going downwards. The answer is the largest $f(x)$. This takes $O(nT)$.

Compare by cross multiplication, which also handles $d_i = 0$ (last). Without sorting, the table silently assumes the input order. Note that $f$ must mean exactly $x$ minutes: "at most $x$" would charge the wrong delay.`,
    solve: (s) => {
      const [n, T, ...v] = nums(s) as [number, number, ...number[]];
      const jobs = Array.from({ length: n }, (_, i) => ({ t: v[3 * i]!, v: v[3 * i + 1]!, d: v[3 * i + 2]! }));
      // From the last story to the first: g[x] is the best that can still be earned when x minutes are gone.
      jobs.sort((a, b) => b.t * a.d - a.t * b.d);
      const g = new Float64Array(T + 1);
      for (const j of jobs) for (let x = 0; x + j.t <= T; x++) g[x] = Math.max(g[x]!, j.v - j.d * (x + j.t) + g[x + j.t]!);
      return String(g[0]);
    },
    brute: (s) => {
      const [n, T, ...v] = nums(s) as [number, number, ...number[]];
      const go = (used: number, x: number): number => {
        let best = 0;
        for (let i = 0; i < n; i++) {
          const end = x + v[3 * i]!;
          if (!((used >> i) & 1) && end <= T) best = Math.max(best, v[3 * i + 1]! - v[3 * i + 2]! * end + go(used | (1 << i), end));
        }
        return best;
      };
      return String(go(0, 0));
    },
    samples: [
      ['3 10\n4 50 2\n2 30 5\n5 20 9\n', 'Write story 2 first, worth $30 - 10$, then story 1, worth $50 - 12$: 58 coins. The other order gives only 42. Story 3 is stale before it is finished.'],
      ['2 3\n4 100 0\n3 5 2\n', 'Story 1 does not fit, and story 2 would be worth -1.'],
    ],
    small: (r) => {
      const n = r.int(1, 5);
      return line(n, r.int(1, 18)) + Array.from({ length: n }, () => line(r.int(1, 6), r.int(1, 40), r.int(0, 6))).join('');
    },
    tests: (r) => {
      const make = (n: number, T: number, f: (i: number) => [number, number, number]) => line(n, T) + Array.from({ length: n }, (_, i) => line(...f(i))).join('');
      return [
        '1 1\n1 1 0\n',
        '1 5000\n5000 1000000000 100000\n',
        '3 6\n2 10 0\n2 10 0\n2 10 1\n',
        make(1000, 5000, () => [r.int(1, 5000), r.int(1, 1e9), r.int(0, 1e5)]),
        make(1000, 5000, () => [r.int(1, 30), r.int(1e8, 5e8), r.int(0, 1e5)]),
        make(1000, 5000, (i) => [1 + (i % 17), 1e6 + r.int(0, 1e5), 1000 - i]),
        make(1000, 5000, () => [r.int(1, 9), 1e9, r.int(99_000, 1e5)]),
        make(1000, 5000, () => [r.int(1, 40), r.int(1, 5000), r.int(0, 3)]),
        make(1000, 4999, () => [2, r.int(1, 100), 0]),
      ];
    },
    ref: String.raw`int n, T;
cin >> n >> T;
vector<array<ll, 3>> a(n);
for (auto &x : a) cin >> x[0] >> x[1] >> x[2];
sort(a.begin(), a.end(), [](auto &x, auto &y) { return x[0] * y[2] < y[0] * x[2]; });
const ll NO = -4e18;
vector<ll> f(T + 1, NO);
f[0] = 0;
for (auto &[t, v, d] : a)
    for (int x = T; x >= t; x--) if (f[x - t] != NO) f[x] = max(f[x], f[x - t] + v - d * x);
cout << *max_element(f.begin(), f.end()) << '\n';`,
  },
  {
    slug: 'contrast-on-the-gallery-wall',
    title: 'Contrast on the gallery wall',
    level: 'hard',
    tags: ['dynamic programming', 'fenwick tree', 'segment tree'],
    text: String.raw`A photographer has $n$ prints in the order in which they were taken. Print $i$ has brightness $b_i$, and critics would give it $s_i$ stars. For an exhibition the photographer picks some of the prints and hangs them in a row **in the order in which they were taken**.

Prints of similar brightness look dull side by side, so the brightness of any two prints hanging directly next to each other must differ by at least $D$. How many stars can the exhibition collect at most?`,
    input: String.raw`The first line contains $n$ and $D$. The second line contains $b_1, \dots, b_n$. The third line contains $s_1, \dots, s_n$.`,
    output: 'Print the largest possible sum of stars.',
    limits: String.raw`- $1 \le n \le 10^5$
- $0 \le D \le 10^9$
- $1 \le b_i, s_i \le 10^9$`,
    editorial: String.raw`Let $f(i)$ be the best sum of an exhibition whose last print is $i$. The print before it, if any, is an earlier print $j$ with $b_j \le b_i - D$ or $b_j \ge b_i + D$:

$$f(i) = s_i + \max\bigl(0,\; \max_{b_j \le b_i - D} f(j),\; \max_{b_j \ge b_i + D} f(j)\bigr), \quad j < i.$$

Testing all $j$ needs $5 \cdot 10^9$ steps. But the condition splits the brightness axis into a lower and an upper part, and for each part only the maximum is wanted. Process the prints in order and store $f(j)$ at the position of $b_j$ among the sorted brightness values. Then the first maximum is over a prefix and the second over a suffix.

Values are only ever added and maxima only grow, so a Fenwick tree for prefix maxima is enough, together with a second one built on the reversed axis. A segment tree works as well. Binary search finds the borders of the two parts. The total is $O(n \log n)$.

Remembering only the best exhibition so far is not enough, since it may end in the wrong brightness, and with $D = 0$ both parts overlap, which does no harm for a maximum. The sum can reach $10^{14}$.`,
    solve: (s) => {
      const [n, D, ...v] = nums(s) as [number, number, ...number[]];
      const values = [...new Set(v.slice(0, n))].sort((a, b) => a - b);
      const at = new Map(values.map((x, i) => [x, i]));
      const size = values.length;
      const tree = new Float64Array(2 * size);
      const query = (l: number, r: number) => {
        let best = 0;
        for (l += size, r += size; l < r; l >>= 1, r >>= 1) {
          if (l & 1) best = Math.max(best, tree[l++]!);
          if (r & 1) best = Math.max(best, tree[--r]!);
        }
        return best;
      };
      const firstAtLeast = (x: number) => {
        let [lo, hi] = [0, size];
        while (lo < hi) {
          const m = (lo + hi) >> 1;
          if (values[m]! >= x) hi = m;
          else lo = m + 1;
        }
        return lo;
      };
      for (let i = 0; i < n; i++) {
        const b = v[i]!;
        const f = v[n + i]! + Math.max(query(0, firstAtLeast(b - D + 1)), query(firstAtLeast(b + D), size));
        for (let k = at.get(b)! + size; k > 0 && tree[k]! < f; k >>= 1) tree[k] = f;
      }
      return String(size === 1 ? tree[1] : Math.max(tree[1]!, ...[2, 3].map((k) => tree[k] ?? 0)));
    },
    brute: (s) => {
      const [n, D, ...v] = nums(s) as [number, number, ...number[]];
      let best = 0;
      for (let m = 1; m < 1 << n; m++) {
        let [sum, last] = [0, -Infinity];
        for (let i = 0; i < n && sum >= 0; i++)
          if ((m >> i) & 1) {
            sum = Math.abs(v[i]! - last) >= D ? sum + v[n + i]! : -Infinity;
            last = v[i]!;
          }
        best = Math.max(best, sum);
      }
      return String(best);
    },
    samples: [
      ['5 3\n5 6 2 4 9\n4 5 1 3 2\n', 'Hang prints 2, 3 and 5 with brightness 6, 2 and 9: $5 + 1 + 2 = 8$. Print 4 has more stars than print 3, but its brightness 4 is too close to 6.'],
      ['3 10\n1 5 9\n7 8 7\n', 'No two prints can hang side by side.'],
    ],
    small: (r) => {
      const n = r.int(1, 8);
      return line(n, r.int(0, 6)) + row(r.ints(n, 1, 12)) + row(r.ints(n, 1, 9));
    },
    tests: (r) => {
      const n = 100_000;
      const k = 8000;
      return [
        '1 1000000000\n1\n1000000000\n',
        '4 0\n3 3 3 3\n1 2 3 4\n',
        '4 1\n3 3 3 3\n1 2 3 4\n',
        '6 5\n1 6 11 6 1 12\n1 1 1 1 1 1\n',
        line(n, 4000) + row(r.ints(n, 1, 9999)) + row(r.ints(n, 1, 9)),
        line(k, 3e8) + row(r.ints(k, 1, 1e9)) + row(r.ints(k, 1, 1e9)),
        line(k, 1) + row(Array.from({ length: k }, (_, i) => 1 + (i >> 1))) + row(r.ints(k, 1, 1e9)),
        line(k, 6e8) + row(r.ints(k, 1, 1e9)) + row(Array.from({ length: k }, () => 1e9)),
      ];
    },
    ref: String.raw`int n;
ll D;
cin >> n >> D;
vector<ll> b(n), s(n);
for (auto &x : b) cin >> x;
for (auto &x : s) cin >> x;
vector<ll> v = b;
sort(v.begin(), v.end());
v.erase(unique(v.begin(), v.end()), v.end());
int m = v.size();
vector<ll> low(m + 1, 0), high(m + 1, 0);
auto put = [&](vector<ll> &t, int i, ll x) { for (; i <= m; i += i & -i) t[i] = max(t[i], x); };
auto get = [&](vector<ll> &t, int i) { ll x = 0; for (; i > 0; i -= i & -i) x = max(x, t[i]); return x; };
ll best = 0;
for (int i = 0; i < n; i++) {
    int below = upper_bound(v.begin(), v.end(), b[i] - D) - v.begin();
    int above = v.end() - lower_bound(v.begin(), v.end(), b[i] + D);
    ll f = s[i] + max(get(low, below), get(high, above));
    int at = lower_bound(v.begin(), v.end(), b[i]) - v.begin();
    put(low, at + 1, f), put(high, m - at, f);
    best = max(best, f);
}
cout << best << '\n';`,
  },
];
