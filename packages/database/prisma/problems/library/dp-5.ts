import { join, nums } from '../kit';
import { line, type LibraryProblem } from './define';

const row = (xs: readonly (number | string)[]) => `${join(xs)}\n`;
const P = 1_000_000_007;

export const dp5: LibraryProblem[] = [
  {
    slug: 'a-voice-for-two-nights',
    title: 'A voice for two nights',
    level: 'easy',
    tags: ['dynamic programming', 'arrays'],
    text: String.raw`An opera singer has offers for $n$ evenings in a row; evening $i$ pays $a_i$ coins. After a free evening the voice is fresh and earns the full fee. On the second evening in a row the singer is hoarse and earns only **half** the fee, rounded down. A third evening in a row is out of the question.

Before the first evening the voice is fresh. How much can the singer earn at most?`,
    input: String.raw`The first line contains $n$. The second line contains $a_1, \dots, a_n$.`,
    output: 'Print the largest possible total.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $1 \le a_i \le 10^9$`,
    editorial: String.raw`What may happen tomorrow depends on how many evenings in a row the singer has just sung: 0, 1 or 2. So keep the best total for each of the three situations and update them evening by evening:

- free today: $F' = \max(F, S, H)$, whatever happened yesterday,
- fresh today: $S' = F + a_i$, only after a free evening,
- hoarse today: $H' = S + \lfloor a_i / 2 \rfloor$, only after a fresh one.

All three use yesterday's values, so compute them together. Start with $F = 0$ and the other two impossible. The answer is the largest of the three after the last evening, in $O(n)$ time.

Singing every second evening is not enough: for 9, 10, 1, 1, 9 it brings $9 + 1 + 9 = 19$, while a hoarse second evening makes it 23. Picking the largest fees first fails too, because singing on evening $i$ fresh requires evening $i-1$ to be free, which may throw away nearly as much. Forgetting that a hoarse evening must be followed by a free one gives totals that are too large.`,
    solve: (s) => {
      const [n, ...a] = nums(s) as [number, ...number[]];
      // f[i]: best for the evenings from i on with a fresh voice. A block of one or two evenings, then a free one.
      const f = Array<number>(n + 4).fill(0);
      for (let i = n - 1; i >= 0; i--) f[i] = Math.max(f[i + 1]!, a[i]! + f[i + 2]!, i + 1 < n ? a[i]! + Math.floor(a[i + 1]! / 2) + f[i + 3]! : 0);
      return String(f[0]);
    },
    brute: (s) => {
      const [n, ...a] = nums(s) as [number, ...number[]];
      let best = 0;
      for (let m = 0; m < 1 << n; m++) {
        if (m & (m >> 1) & (m >> 2)) continue;
        let sum = 0;
        for (let i = 0; i < n; i++) if ((m >> i) & 1) sum += i && (m >> (i - 1)) & 1 ? Math.floor(a[i]! / 2) : a[i]!;
        best = Math.max(best, sum);
      }
      return String(best);
    },
    samples: [
      ['5\n9 10 1 1 9\n', 'Sing on evenings 1, 2 and 5 for $9 + 5 + 9 = 23$.'],
      ['3\n5 5 5\n', 'Evenings 1 and 3 bring 10. All three in a row are not allowed.'],
    ],
    small: (r) => {
      const n = r.int(1, 10);
      return line(n) + row(r.ints(n, 1, 12));
    },
    tests: (r) => {
      const n = 30_000;
      return [
        '1\n1\n',
        '2\n1 1\n',
        '2\n3 100\n',
        '6\n7 7 7 7 7 7\n',
        '7\n1 8 9 1 1 9 8\n',
        line(n) + row(r.ints(n, 1, 1e9)),
        line(n - 1) + row(Array.from({ length: n - 1 }, () => 1e9)),
        line(n) + row(Array.from({ length: n }, (_, i) => [60, 90, 1][i % 3]! + r.int(0, 40))),
        line(n) + row(Array.from({ length: n }, (_, i) => 1 + (i % 100))),
      ];
    },
    ref: String.raw`int n;
cin >> n;
const ll NO = -4e18;
ll F = 0, S = NO, H = NO;
while (n--) {
    ll a;
    cin >> a;
    ll f = max({F, S, H}), s = F + a, h = S == NO ? NO : S + a / 2;
    F = f, S = s, H = h;
}
cout << max({F, S, H}) << '\n';`,
  },
  {
    slug: 'a-meal-along-the-street',
    title: 'A meal along the street',
    level: 'easy',
    tags: ['dynamic programming', 'strings', 'combinatorics'],
    text: String.raw`The stalls of a night market stand along one street, and you walk past them once, from the first to the last. Each stall sells one thing: a soup (S), a main dish (M) or a dessert (D).

A proper meal consists of exactly one soup, then **one or more** main dishes, then at most one dessert, bought in this order while walking. In how many ways can you choose the stalls of a proper meal?`,
    input: 'One line with a string of the letters S, M and D, the stalls in walking order.',
    output: String.raw`Print the number of ways modulo $1\,000\,000\,007$.`,
    limits: 'The string has between 1 and $10^5$ letters.',
    editorial: String.raw`Follow how far the meal has come. Let $s$ be the number of ways to have bought just a soup so far, $m$ the number of ways to have a soup and at least one main dish, and $d$ the number of ways to have a complete meal with dessert. Each stall can be used or passed, and it changes one counter:

- at S: $s \mathrel{+}= 1$, a new meal starts,
- at M: $m \mathrel{+}= m + s$, since the dish extends every meal that already has main dishes, or is the first one after a soup,
- at D: $d \mathrel{+}= m$.

Passing a stall leaves all counts as they are, which is why values are added and not replaced. A meal may end with or without dessert, so the answer is $m + d$. One pass, constant memory.

The typical mistake is $m \mathrel{+}= s$ at a main dish, which allows only one main dish per meal. Multiplying the numbers of soups, mains and desserts ignores the order along the street. Choosing first and last stalls and counting subsets of main dishes in between is right in principle but quadratic.`,
    solve: (s) => {
      // From the end of the street: desserts still ahead, and ways to finish a meal that already has its soup.
      let [desserts, finish, meals] = [0, 0, 0];
      for (const c of [...s.trim()].reverse()) {
        if (c === 'D') desserts++;
        else if (c === 'M') finish = (2 * finish + 1 + desserts) % P;
        else meals = (meals + finish) % P;
      }
      return String(meals);
    },
    brute: (s) => {
      const t = s.trim();
      let c = 0;
      for (let m = 1; m < 1 << t.length; m++) c += +/^SM+D?$/.test([...t].filter((_, i) => (m >> i) & 1).join(''));
      return String(c);
    },
    samples: [
      ['SMMD\n', 'Three choices of main dishes, each with or without the dessert.'],
      ['SMDSM\n', 'The first soup goes with the first M, the second M, both, or the first M and the dessert. The second soup goes only with the second M.'],
      ['MSD\n'],
    ],
    small: (r) => `${r.string(r.int(1, 10), r.pick(['SMD', 'SMMMD', 'SSMMDD']))}\n`,
    tests: (r) => ['S\n', 'SM\n', 'DMS\n', 'SSMMDD\n', 'SMDMDSMMD\n', `${r.string(100_000, 'SMD')}\n`, `S${'M'.repeat(99_998)}D\n`, `${'S'.repeat(33_333)}${'M'.repeat(33_334)}${'D'.repeat(33_333)}\n`, `${'S'.repeat(50_000)}M${'D'.repeat(49_999)}\n`, `${'D'.repeat(50_000)}${'S'.repeat(50_000)}\n`],
    ref: String.raw`const ll M = 1000000007;
string t;
cin >> t;
ll s = 0, m = 0, d = 0;
for (char c : t) {
    if (c == 'S') s++;
    else if (c == 'M') m = (2 * m + s) % M;
    else d = (d + m) % M;
}
cout << (m + d) % M << '\n';`,
  },
  {
    slug: 'a-very-cheap-umbrella',
    title: 'A very cheap umbrella',
    level: 'medium',
    tags: ['dynamic programming', 'grid'],
    text: String.raw`The old town is a grid of $R$ rows and $C$ columns of squares, and it is raining. You walk from the top left square to the bottom right one, each time one square down or one square to the right. Every square you stand on, including the first and the last, soaks you with $w_{ij}$ millilitres of water.

In your bag is a very cheap umbrella. You can open it once, on any square. It keeps you completely dry on that square and on the next $k - 1$ squares of your walk, and then it falls apart. How wet do you get at least?`,
    input: String.raw`The first line contains $R$, $C$ and $k$. Each of the next $R$ lines contains $C$ integers $w_{ij}$.`,
    output: 'Print the smallest possible number of millilitres.',
    limits: String.raw`- $1 \le R, C \le 200$
- $1 \le k \le 50$
- $0 \le w_{ij} \le 1000$`,
    editorial: String.raw`The square alone does not describe the situation: two people on the same square, one with a fresh umbrella and one with a broken one, have different futures. So add the state of the umbrella: still in the bag, open with $u$ dry squares used up ($1 \le u \le k$). After the $k$-th dry square it is broken, which is one more state, or the state $u = k$ kept for the rest of the walk.

Let $f(i, j, u)$ be the least water after standing on $(i,j)$. With $b(u)$ as the smaller of the values from the square above and the square to the left:

- $u = 0$ (in the bag): $b(0) + w_{ij}$,
- $u = 1$: $b(0)$, opened here,
- $1 < u \le k$: $b(u-1)$, still dry,
- broken: the smaller of $b(k)$ and $b(\text{broken})$, plus $w_{ij}$.

The answer is the least value over all states in the last corner, since the umbrella may still be open there. That is $RCk$ states, 2 million, with constant work each.

Finding the driest walk first and then covering its worst $k$ squares is wrong: with an umbrella it can pay to walk straight through the worst cloudburst.`,
    solve: (s) => {
      const [R, C, k, ...w] = nums(s) as [number, number, number, ...number[]];
      // States: 0 in the bag, 1..k dry squares used, k + 1 broken.
      let above: number[][] = Array.from({ length: C }, () => Array<number>(k + 2).fill(Infinity));
      for (let i = 0; i < R; i++) {
        const now: number[][] = [];
        for (let j = 0; j < C; j++) {
          const x = w[i * C + j]!;
          const from = Array.from({ length: k + 2 }, (_, u) => (i + j === 0 ? (u ? Infinity : 0) : Math.min(above[j]![u]!, j ? now[j - 1]![u]! : Infinity)));
          now.push(from.map((y, u) => (u === 0 ? y + x : u <= k ? from[u - 1]! : Math.min(from[k]!, y) + x)));
        }
        above = now;
      }
      return String(Math.min(...above[C - 1]!));
    },
    brute: (s) => {
      const [R, C, k, ...w] = nums(s) as [number, number, number, ...number[]];
      let best = Infinity;
      const go = (i: number, j: number, seen: number[]) => {
        if (i >= R || j >= C) return;
        const all = [...seen, w[i * C + j]!];
        if (i === R - 1 && j === C - 1) all.forEach((_, a) => (best = Math.min(best, all.reduce((t, x, b) => t + (b >= a && b < a + k ? 0 : x), 0))));
        go(i + 1, j, all);
        go(i, j + 1, all);
      };
      go(0, 0, []);
      return String(best);
    },
    samples: [
      ['3 3 1\n1 9 1\n3 9 1\n3 3 1\n', 'Without an umbrella the way down the left side is the driest (11), and the umbrella makes it 8. Along the top it would be 13, but the umbrella takes away the 9 and leaves 4.'],
      ['1 4 10\n5 5 5 5\n', 'The umbrella survives the whole walk.'],
    ],
    small: (r) => {
      const [R, C] = [r.int(1, 4), r.int(1, 4)];
      return line(R, C, r.int(1, 5)) + Array.from({ length: R }, () => row(r.ints(C, 0, 9))).join('');
    },
    tests: (r) => {
      const make = (R: number, C: number, k: number, f: (i: number, j: number) => number) => line(R, C, k) + Array.from({ length: R }, (_, i) => row(Array.from({ length: C }, (_, j) => f(i, j)))).join('');
      return [
        '1 1 1\n1000\n',
        '1 2 1\n3 4\n',
        '2 2 3\n9 9\n9 9\n',
        make(200, 200, 50, () => r.int(0, 9)),
        make(200, 200, 50, () => r.int(0, 1000)),
        make(200, 200, 20, (i, j) => (i + j >= 190 && i + j < 210 ? 1000 : r.int(0, 9))),
        make(200, 200, 30, (i, j) => (Math.abs(i - 100) < 15 && Math.abs(j - 100) > 3 ? 500 : r.int(0, 9))),
        make(200, 1, 50, () => r.int(0, 1000)),
        make(13, 200, 1, () => r.int(0, 50)),
      ];
    },
    ref: String.raw`int R, C, k;
cin >> R >> C >> k;
const int INF = 1e9;
vector<vector<int>> w(R, vector<int>(C)), A(R, vector<int>(C, INF)), B = A;
for (auto &x : w) for (int &y : x) cin >> y;
int best = INF;
// A: umbrella unused. B: standing on the last dry square, or later.
for (int i = 0; i < R; i++)
    for (int j = 0; j < C; j++) {
        int a = i + j ? INF : 0, b = INF;
        if (i) a = min(a, A[i - 1][j]), b = min(b, B[i - 1][j]);
        if (j) a = min(a, A[i][j - 1]), b = min(b, B[i][j - 1]);
        A[i][j] = a + w[i][j];
        B[i][j] = min(B[i][j], b + w[i][j]);
        // Open it here and stay dry until k - 1 squares further.
        if (R - 1 - i + C - 1 - j <= k - 1) best = min(best, a);
        for (int down = 0; down < k; down++) {
            int x = i + down, y = j + k - 1 - down;
            if (x < R && y < C) B[x][y] = min(B[x][y], a);
        }
    }
cout << min(best, B[R - 1][C - 1]) << '\n';`,
  },
  {
    slug: 'the-watchmakers-tray',
    title: "The watchmaker's tray",
    level: 'medium',
    tags: ['dynamic programming', 'number theory'],
    text: String.raw`Gears lie in a row on a watchmaker's tray; gear $i$ has $z_i$ teeth. For a show piece the watchmaker goes along the row once from left to right and picks up some of the gears, mounting each one next to the gear picked just before.

The mechanism only works if the number of teeth of every gear is a **multiple** of the number of teeth of the gear picked just before it; equal numbers are fine. How many teeth can the show piece have in total?`,
    input: String.raw`The first line contains $n$. The second line contains $z_1, \dots, z_n$ from left to right.`,
    output: 'Print the largest possible total number of teeth.',
    limits: String.raw`- $1 \le n \le 10^5$
- $1 \le z_i \le 10^5$`,
    editorial: String.raw`Let $f$ of a gear be the largest total of a show piece that ends with this gear. The gear before it must stand further left and have a number of teeth that divides $z_i$. Among all gears with the same number of teeth only the best total matters, so keep a table indexed by **teeth**: $T_d$ is the largest total of a piece ending with a gear of $d$ teeth so far. Then for each gear from left to right

$$T_{z} \leftarrow z + \max_{d \mid z} T_d,$$

with 0 if no divisor has occurred. Since $z$ divides itself, equal gears are covered and the new value is always larger than the old one.

The divisors of $z$ are found in pairs $(d, z/d)$ by testing $d$ up to $\sqrt z \approx 316$. That is at most $3 \cdot 10^7$ steps. Alternatively prepare the divisor lists of all numbers with a sieve; a number below $10^5$ has at most 128 divisors.

Comparing every gear with all earlier ones needs $5 \cdot 10^9$ divisions. Sorting the gears first is wrong, because the order on the tray is fixed. The total can reach $10^{10}$, more than 32 bits.`,
    solve: (s) => {
      const [, ...z] = nums(s) as [number, ...number[]];
      const top = z.reduce((a, b) => Math.max(a, b), 0);
      // Divisor lists by a sieve over the values that occur.
      const divisors: number[][] = Array.from({ length: top + 1 }, () => []);
      for (const d of new Set(z)) for (let x = d; x <= top; x += d) divisors[x]!.push(d);
      const T = Array<number>(top + 1).fill(0);
      for (const x of z) {
        let best = 0;
        for (const d of divisors[x]!) if (T[d]! > best) best = T[d]!;
        T[x] = best + x;
      }
      return String(T.reduce((a, b) => Math.max(a, b), 0));
    },
    brute: (s) => {
      const [n, ...z] = nums(s) as [number, ...number[]];
      const go = (i: number, last: number): number => (i === n ? 0 : Math.max(go(i + 1, last), z[i]! % last === 0 ? z[i]! + go(i + 1, z[i]!) : 0));
      return String(go(0, 1));
    },
    samples: [
      ['6\n4 3 6 8 9 12\n', 'Pick 3, 6 and 12 for 21 teeth. The gears 4, 8 give 12, and 4, 12 give 16.'],
      ['3\n10 5 2\n', 'Multiples have to come later in the row, so one gear is all that works.'],
    ],
    small: (r) => {
      const n = r.int(1, 9);
      return line(n) + row(r.ints(n, 1, r.pick([6, 24])));
    },
    tests: (r) => {
      const smooth = [1, 2, 4, 6, 12, 24, 48, 60, 120, 240, 360, 720, 5040, 10_080, 20_160, 30_240, 50_400, 55_440, 83_160, 98_280];
      return [
        '1\n1\n',
        '4\n7 7 7 7\n',
        '5\n16 8 4 2 1\n',
        line(100_000) + row(r.ints(100_000, 50_000, 99_999)),
        line(20_000) + row(r.ints(20_000, 1, 100)),
        line(20_000) + row(Array.from({ length: 20_000 }, () => r.pick(smooth))),
        line(20_000) + row(Array.from({ length: 20_000 }, (_, i) => i + 1)),
        line(15_000) + row(Array.from({ length: 15_000 }, () => 1e5)),
        line(15_000) + row(Array.from({ length: 15_000 }, (_, i) => (i % 2 ? 99_991 : 1 + (i >> 1)))),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<ll> T(100001, 0);
while (n--) {
    int z;
    cin >> z;
    ll best = 0;
    for (int d = 1; d * d <= z; d++) if (z % d == 0) best = max({best, T[d], T[z / d]});
    T[z] = best + z;
}
cout << *max_element(T.begin(), T.end()) << '\n';`,
  },
  {
    slug: 'crossing-out-digits',
    title: 'Crossing out digits',
    level: 'medium',
    tags: ['dynamic programming', 'greedy', 'number theory'],
    text: String.raw`A clerk has a strip of paper with a long row of digits and needs a file number. The rules of the office: the file number has exactly $k$ digits, it does not begin with 0, and it is divisible by $m$. The clerk gets it by crossing out digits on the strip; the ones that remain are read from left to right.

What is the **smallest** file number that can be made?`,
    input: String.raw`The first line contains $k$ and $m$. The second line contains the strip, a string of digits.`,
    output: 'Print the smallest file number, or -1 if there is none.',
    limits: String.raw`- The strip has $n$ digits, $1 \le n \le 100$
- $1 \le k \le n$
- $1 \le m \le 100$`,
    editorial: String.raw`All candidates have $k$ digits, so the smallest number is the lexicographically smallest one, and it can be built from the left: always take the smallest digit **from which the goal can still be reached**.

What "still reachable" depends on: the place on the strip, the number of digits still needed, and the remainder of the number so far. Let $\text{ok}(i, c, r)$ say whether $c$ more digits chosen from position $i$ on can turn remainder $r$ into 0. Either digit $i$ is crossed out, giving $\text{ok}(i+1, c, r)$, or it is kept, giving $\text{ok}(i+1, c-1, (10r + d_i) \bmod m)$. The table has $n \cdot k \cdot m$ entries, a million, each found in constant time from the end of the strip.

Then build the answer. For each digit $d = 0, 1, \dots, 9$ (from 1 for the first place) look at its **first** occurrence from the current position on; a later occurrence leaves a shorter rest of the strip and can do nothing more. Take the first $d$ whose entry says yes.

Removing large digits greedily gives the smallest number without the condition on $m$, and repairing it afterwards does not work. The result has up to 100 digits, so handle it as text.`,
    solve: (s) => {
      const [k, m, strip] = s.trim().split(/\s+/) as [string, string, string];
      const [K, M] = [+k, +m];
      // best[c][r]: smallest number with c digits and remainder r from the digits read so far.
      const best: (string | undefined)[][] = Array.from({ length: K + 1 }, () => Array<string | undefined>(M).fill(undefined));
      for (const ch of strip) {
        for (let c = K - 1; c >= 1; c--)
          for (let r = 0; r < M; r++) {
            const x = best[c]![r];
            if (x === undefined) continue;
            const to = (10 * r + +ch) % M;
            const old = best[c + 1]![to];
            if (old === undefined || x + ch < old) best[c + 1]![to] = x + ch;
          }
        if (ch !== '0') {
          const old = best[1]![+ch % M];
          if (old === undefined || ch < old) best[1]![+ch % M] = ch;
        }
      }
      return best[K]![0] ?? '-1';
    },
    brute: (s) => {
      const [k, m, strip] = s.trim().split(/\s+/) as [string, string, string];
      let best = Infinity;
      for (let mask = 1; mask < 1 << strip.length; mask++) {
        const x = [...strip].filter((_, i) => (mask >> i) & 1).join('');
        if (x.length === +k && !x.startsWith('0') && +x % +m === 0) best = Math.min(best, +x);
      }
      return String(best === Infinity ? -1 : best);
    },
    samples: [
      ['3 4\n9042816\n', 'The number 216 is made of the digits 2, 1 and 6. Smaller candidates like 016 begin with 0.'],
      ['2 7\n1234\n', 'Of 12, 13, 14, 23, 24 and 34 only 14 is divisible by 7.'],
      ['2 5\n5432\n'],
    ],
    small: (r) => {
      const n = r.int(1, 10);
      return line(r.int(1, Math.min(n, 5)), r.int(1, 13)) + `${r.string(n, r.pick(['0123456789', '0012']))}\n`;
    },
    tests: (r) => {
      const d = '0123456789';
      return [
        '1 1\n0\n',
        '1 5\n70\n',
        '3 100\n0010200\n',
        '100 1\n' + `${r.string(100, '123456789')}\n`,
        line(50, 97) + `${r.string(100, d)}\n`,
        line(90, 89) + `${r.string(99, '123456789')}9\n`,
        line(30, 100) + `${r.string(99, '123456789')}5\n`,
        line(95, 64) + `${r.string(100, '2468')}\n`,
        line(20, 83) + `${'98'.repeat(40)}${r.string(20, d)}\n`,
        line(60, 91) + `${'0'.repeat(20)}${r.string(80, '5678')}\n`,
        line(40, 10) + `${r.string(70, '123')}0${r.string(29, '456')}\n`,
      ];
    },
    ref: String.raw`int k, m;
string t;
cin >> k >> m >> t;
int n = t.size();
vector<vector<vector<char>>> ok(n + 1, vector<vector<char>>(k + 1, vector<char>(m, 0)));
ok[n][0][0] = 1;
for (int i = n - 1; i >= 0; i--)
    for (int c = 0; c <= k; c++)
        for (int r = 0; r < m; r++) {
            ok[i][c][r] = ok[i + 1][c][r];
            if (c) ok[i][c][r] |= ok[i + 1][c - 1][(10 * r + t[i] - '0') % m];
        }
string out;
int at = 0, r = 0;
for (int c = k; c > 0; c--) {
    bool found = false;
    for (char d = c == k ? '1' : '0'; d <= '9' && !found; d++) {
        size_t p = t.find(d, at);
        if (p == string::npos) continue;
        int q = (10 * r + d - '0') % m;
        if (ok[p + 1][c - 1][q]) out += d, at = p + 1, r = q, found = true;
    }
    if (!found) {
        cout << "-1\n";
        return 0;
    }
}
cout << out << '\n';`,
  },
  {
    slug: 'two-lifts-one-porter',
    title: 'Two lifts, one porter',
    level: 'medium',
    tags: ['dynamic programming'],
    text: String.raw`A hotel has two lifts, both on floor 1 at the start of the day. The porter has a list of $n$ trips and does them **in the given order**, one after the other: trip $i$ picks up luggage on floor $a_i$ and brings it to floor $b_i$ in one lift. For each trip the porter chooses which lift comes; it drives from wherever it stands to $a_i$ and then to $b_i$, and stays there. The other lift does not move meanwhile.

Electricity is paid per floor travelled, by either lift, loaded or empty. What is the smallest number of floors travelled in total?`,
    input: String.raw`The first line contains $n$ and $F$, the number of floors. Each of the next $n$ lines contains $a_i$ and $b_i$.`,
    output: 'Print the smallest total number of floors travelled.',
    limits: String.raw`- $1 \le n \le 5000$
- $2 \le F \le 1000$
- $1 \le a_i, b_i \le F$, $a_i \ne b_i$`,
    editorial: String.raw`After trip $i$ one lift stands on floor $b_i$, whichever it was. The only unknown is where the **other** one stands, so a state is just one number: let $f(y)$ be the least number of floors so far if the other lift is on floor $y$. The lifts are identical, so it does not matter which is which.

For the next trip from $a$ to $b$, with the last lift on floor $p$, there are two choices:

- the same lift comes: cost $|p - a| + |a - b|$, the other one stays on $y$,
- the other lift comes: cost $|y - a| + |a - b|$, and now the lift on $p$ is the one left behind, so the new state is $p$.

All states move to themselves with a common extra cost, except that state $p$ also gets the best value of the second kind. That is $O(F)$ per trip, 5 million steps in total. At the start $p = 1$ and only $f(1) = 0$ is possible.

Calling the nearer lift each time is the obvious rule and it is wrong: a slightly longer drive now can leave the lifts well spread for many later trips. Storing both positions works too, but with $F^2$ states per trip it does a thousand times too much.`,
    solve: (s) => {
      const [n, , ...v] = nums(s) as [number, number, ...number[]];
      // go[j]: least cost when trip j is the first one after a change of lift; the other lift rests where trip j - 1 ended.
      const a = (i: number) => v[2 * i]!;
      const b = (i: number) => (i < 0 ? 1 : v[2 * i + 1]!);
      const run = Array<number>(n + 1).fill(0); // floors when one lift does trips 0..i-1 in a row
      for (let i = 0; i < n; i++) run[i + 1] = run[i]! + Math.abs(b(i - 1) - a(i)) + Math.abs(a(i) - b(i));
      const go = Array<number>(n).fill(Infinity);
      go[0] = run[1]!;
      let best = run[n]!;
      for (let i = 0; i < n; i++) {
        // Trips i..j-1 by one lift, trip j by the other, which rests on b(i - 1).
        for (let j = i + 1; j < n; j++) {
          const c = go[i]! + run[j]! - run[i + 1]! + Math.abs(b(i - 1) - a(j)) + Math.abs(a(j) - b(j));
          if (c < go[j]!) go[j] = c;
        }
        best = Math.min(best, go[i]! + run[n]! - run[i + 1]!);
      }
      return String(best);
    },
    brute: (s) => {
      const [n, , ...v] = nums(s) as [number, number, ...number[]];
      const go = (i: number, x: number, y: number): number => {
        if (i === n) return 0;
        const [a, b] = [v[2 * i]!, v[2 * i + 1]!];
        return Math.abs(a - b) + Math.min(Math.abs(x - a) + go(i + 1, b, y), Math.abs(y - a) + go(i + 1, x, b));
      };
      return String(go(0, 1, 1));
    },
    samples: [
      ['4 10\n1 9\n2 1\n9 8\n1 3\n', 'One lift does trips 1 and 3 and stays upstairs: $8 + 1 = 9$ floors. The other does trips 2 and 4: $1 + 1 + 2 = 4$.'],
      ['1 5\n3 2\n', 'Two floors up, one down.'],
    ],
    small: (r) => {
      const [n, F] = [r.int(1, 8), r.int(2, 12)];
      return (
        line(n, F) +
        Array.from({ length: n }, () => {
          const a = r.int(1, F);
          return line(a, ((a + r.int(0, F - 2)) % F) + 1);
        }).join('')
      );
    },
    tests: (r) => {
      const make = (n: number, F: number, f: (i: number) => [number, number]) => line(n, F) + Array.from({ length: n }, (_, i) => line(...f(i))).join('');
      const any = (lo: number, hi: number): [number, number] => {
        const a = r.int(lo, hi);
        return [a, lo + ((a - lo + r.int(1, hi - lo)) % (hi - lo + 1))];
      };
      return [
        '1 2\n1 2\n',
        '2 1000\n1000 1\n1000 1\n',
        '5 100\n40 50\n60 70\n45 40\n61 65\n50 45\n',
        make(5000, 1000, () => any(1, 1000)),
        make(5000, 1000, () => (r.next() < 0.5 ? any(1, 60) : any(900, 1000))),
        make(5000, 1000, (i) => (i % 7 === 0 ? any(400, 600) : i % 2 ? any(1, 100) : any(800, 1000))),
        make(5000, 2, (i) => (i % 3 ? [1, 2] : [2, 1])),
        make(5000, 1000, (i) => [1 + (i % 999), 2 + (i % 999)]),
        make(4999, 30, () => any(1, 30)),
      ];
    },
    ref: String.raw`int n, F;
cin >> n >> F;
const ll INF = 4e18;
vector<ll> f(F + 1, INF);
f[1] = 0;
int p = 1;
while (n--) {
    int a, b;
    cin >> a >> b;
    ll other = INF;
    for (int y = 1; y <= F; y++) {
        if (f[y] == INF) continue;
        other = min(other, f[y] + abs(y - a) + abs(a - b));
        f[y] += abs(p - a) + abs(a - b);
    }
    f[p] = min(f[p], other);
    p = b;
}
cout << *min_element(f.begin(), f.end()) << '\n';`,
  },
  {
    slug: 'never-what-they-just-took',
    title: 'Never what they just took',
    level: 'medium',
    tags: ['game theory', 'dynamic programming'],
    text: String.raw`Two heirs settle an estate with a row of $n$ open envelopes. Envelope $i$ is worth $a_i$ coins, which is negative if it contains a bill. The heirs take turns. In a turn an heir takes the first 1, 2 or 3 envelopes from the front of the row, but **never as many as the other heir took in the turn just before**.

An heir who has a legal move must make one. The settlement ends when the heir whose turn it is has no legal move; envelopes still lying there go to charity. Both heirs want to make the difference between their own total and the other's as large as possible.

What is the first heir's total minus the second heir's total?`,
    input: String.raw`The first line contains $n$. The second line contains $a_1, \dots, a_n$ from the front to the back.`,
    output: 'Print the difference, which may be negative.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $-10^9 \le a_i \le 10^9$`,
    editorial: String.raw`The future of the game depends on how many envelopes are gone and on the size of the last move, nothing else. Let $g(i, q)$ be the best difference, seen from the heir **whose turn it is**, when the first $i$ envelopes are gone and the other heir has just taken $q$ of them ($q = 0$ at the start).

Taking $t \ne q$ envelopes, $1 \le t \le 3$ and $i + t \le n$, brings their sum. After that the roles are swapped, and the other heir's best difference counts against us:

$$g(i, q) = \max_{t \ne q} \bigl( a_{i+1} + \dots + a_{i+t} - g(i + t, t) \bigr).$$

If no $t$ is legal, $g(i, q) = 0$. Fill the table from the back; there are $4n$ states with at most three moves each. The answer is $g(0, 0)$.

Two traps: "no legal move" also happens with envelopes left, for example one envelope after a move of size 1. And since moves are compulsory, an heir may have to accept bills, so do not add 0 as an option when a legal move exists. Taking the largest sum available in each turn fails, because it can hand the other heir a treasure.`,
    solve: (s) => {
      const [n, ...a] = nums(s) as [number, ...number[]];
      // Always from the first heir's point of view: one table where the first maximises, one where the second minimises.
      const first = Array.from({ length: 4 }, () => Array<number>(n + 4).fill(0));
      const second = Array.from({ length: 4 }, () => Array<number>(n + 4).fill(0));
      for (let i = n - 1; i >= 0; i--)
        for (let q = 0; q < 4; q++) {
          let [hi, lo, sum] = [-Infinity, Infinity, 0];
          for (let t = 1; t <= 3 && i + t <= n; t++) {
            sum += a[i + t - 1]!;
            if (t === q) continue;
            hi = Math.max(hi, second[t]![i + t]! + sum);
            lo = Math.min(lo, first[t]![i + t]! - sum);
          }
          first[q]![i] = hi === -Infinity ? 0 : hi;
          second[q]![i] = lo === Infinity ? 0 : lo;
        }
      return String(first[0]![0]);
    },
    brute: (s) => {
      const [, ...a] = nums(s) as [number, ...number[]];
      const go = (rest: number[], q: number): number => {
        const moves = [1, 2, 3].filter((t) => t !== q && t <= rest.length);
        if (!moves.length) return 0;
        return Math.max(...moves.map((t) => rest.slice(0, t).reduce((x, y) => x + y, 0) - go(rest.slice(t), t)));
      };
      return String(go(a, 0) + 0);
    },
    samples: [
      ['4\n5 3 4 1\n', 'Taking three envelopes brings 12, and the other heir gets the last one. After taking only the 5, the other heir would take the remaining three for 8.'],
      ['2\n-4 -9\n', 'The first heir takes one bill. The other heir may not take one and is finished.'],
    ],
    small: (r) => {
      const n = r.int(1, 9);
      return line(n) + row(r.ints(n, r.pick([-9, 1]), 9));
    },
    tests: (r) => {
      const n = 30_000;
      return [
        '1\n-7\n',
        '3\n-1 -1 -1\n',
        '6\n1 1 1 1 1 1\n',
        '7\n2 -5 9 -1 -1 8 -3\n',
        line(n) + row(r.ints(n, -1e9, 1e9)),
        line(9000) + row(r.ints(9000, 1, 1e9)),
        line(9000) + row(r.ints(9000, -1e9, -1)),
        line(n - 1) + row(Array.from({ length: n - 1 }, (_, i) => (i % 5 === 3 ? 100 : -10) + r.int(-9, 9))),
        line(9998) + row(Array.from({ length: 9998 }, () => 1e9)),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<ll> a(n);
for (auto &x : a) cin >> x;
vector<array<ll, 4>> g(n + 1);
g[n] = {0, 0, 0, 0};
for (int i = n - 1; i >= 0; i--)
    for (int q = 0; q < 4; q++) {
        ll best = LLONG_MIN, sum = 0;
        for (int t = 1; t <= 3 && i + t <= n; t++) {
            sum += a[i + t - 1];
            if (t != q) best = max(best, sum - g[i + t][t]);
        }
        g[i][q] = best == LLONG_MIN ? 0 : best;
    }
cout << g[0][0] << '\n';`,
  },
  {
    slug: 'rooms-at-the-shelter',
    title: 'Rooms at the shelter',
    level: 'hard',
    tags: ['bitmask dp', 'dynamic programming'],
    text: String.raw`An animal shelter moves into a new building and may divide it into any number of rooms. There are $n$ animals; animal $i$ needs $s_i$ square metres. Some pairs of animals fight and must not share a room.

To be fair, all animals in a room get the same space, as much as the **neediest** animal in that room requires. So a room with $c$ animals has an area of $c$ times the largest $s_i$ among them. Every room also costs $q$ square metres for its door and walls. What is the smallest total area?`,
    input: String.raw`The first line contains $n$, $m$ and $q$. The second line contains $s_1, \dots, s_n$. Each of the next $m$ lines contains two different animals that fight. No pair is listed twice.`,
    output: 'Print the smallest total area.',
    limits: String.raw`- $1 \le n \le 16$
- $0 \le m \le \frac{n(n-1)}{2}$
- $0 \le q \le 10^9$
- $1 \le s_i \le 10^9$`,
    editorial: String.raw`The number of ways to split 16 animals into groups is about $10^{10}$. But the cost of a group depends only on the group, so think in subsets twice: which animals are **already housed**, and which form the **next room**.

First compute for every subset $G$ whether it is free of fights and what it costs. If $x$ is an animal in $G$, then $G$ is peaceful exactly when $G \setminus x$ is and $x$ fights with nobody in it, which one bit operation tells. The largest need is found the same way. Then

$$f(S) = \min_{G \subseteq S,\; G \text{ peaceful}} \bigl( f(S \setminus G) + \text{cost}(G) \bigr).$$

The subsets of a mask $S$ are listed by $G \leftarrow (G - 1) \mathbin{\&} S$. Over all $S$ that makes $3^n = 43$ million pairs, because each animal is in $G$, in $S$ but not in $G$, or outside $S$. Insisting that $G$ contains the largest-numbered animal of $S$ removes a third to a half of the work. Testing all pairs of masks would take $4^n$, over 4 billion.

Sorting by need and cutting the sorted list into rooms is optimal without fights, but a single fighting pair can force the groups to interleave. Colouring with as few rooms as possible is a different goal when $q$ is small. Use 64-bit integers.`,
    solve: (s) => {
      const [n, m, q, ...v] = nums(s) as [number, number, number, ...number[]];
      // Animals from the neediest down: the first one in a room sets its price.
      const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => v[b]! - v[a]!);
      const place = new Map(order.map((a, i) => [a, i]));
      const foes = Array<number>(n).fill(0);
      for (let i = 0; i < m; i++) {
        const [a, b] = [place.get(v[n + 2 * i]! - 1)!, place.get(v[n + 2 * i + 1]! - 1)!];
        foes[a]! |= 1 << b;
        foes[b]! |= 1 << a;
      }
      const f = new Float64Array(1 << n).fill(-1);
      f[(1 << n) - 1] = 0;
      const solve = (S: number): number => {
        if (f[S]! >= 0) return f[S]!;
        let i = 0;
        while ((S >> i) & 1) i++;
        const need = v[order[i]!]!;
        let best = Infinity;
        // Add further animals to this room in increasing order.
        const room = (from: number, housed: number, bad: number, cost: number) => {
          best = Math.min(best, cost + solve(housed));
          for (let j = from; j < n; j++) if (!(((housed | bad) >> j) & 1)) room(j + 1, housed | (1 << j), bad | foes[j]!, cost + need);
        };
        room(i + 1, S | (1 << i), foes[i]!, q + need);
        f[S] = best;
        return best;
      };
      return String(solve(0));
    },
    brute: (s) => {
      const [n, m, q, ...v] = nums(s) as [number, number, number, ...number[]];
      const foes = new Set(Array.from({ length: m }, (_, i) => [v[n + 2 * i]! - 1, v[n + 2 * i + 1]! - 1]).flatMap(([a, b]) => [`${a} ${b}`, `${b} ${a}`]));
      const rooms: number[][] = [];
      const go = (i: number): number => {
        if (i === n) return rooms.reduce((t, r) => t + q + r.length * Math.max(...r.map((x) => v[x]!)), 0);
        let best = Infinity;
        for (const r of [...rooms]) {
          if (r.some((x) => foes.has(`${x} ${i}`))) continue;
          r.push(i);
          best = Math.min(best, go(i + 1));
          r.pop();
        }
        rooms.push([i]);
        best = Math.min(best, go(i + 1));
        rooms.pop();
        return best;
      };
      return String(go(0));
    },
    samples: [
      ['4 1 5\n9 8 2 3\n1 2\n', 'Animals 1 and 2 fight. Rooms 1, 2 and 3 4 take $(5 + 9) + (5 + 8) + (5 + 6) = 38$. Animals 2, 3 and 4 in one room would take $5 + 3 \\cdot 8 = 29$ instead of $13 + 11$.'],
      ['3 0 100\n1 5 2\n', 'One room for all: $100 + 3 \\cdot 5$.'],
    ],
    small: (r) => {
      const n = r.int(1, 6);
      const pairs: string[] = [];
      const p = r.pick([0, 0.3, 0.6]);
      for (let i = 1; i <= n; i++) for (let j = i + 1; j <= n; j++) if (r.next() < p) pairs.push(r.next() < 0.5 ? line(i, j) : line(j, i));
      return line(n, pairs.length, r.int(0, 15)) + row(r.ints(n, 1, 12)) + pairs.join('');
    },
    tests: (r) => {
      const make = (n: number, q: number, p: number, f: (i: number) => number) => {
        const pairs: string[] = [];
        for (let i = 1; i <= n; i++) for (let j = i + 1; j <= n; j++) if (r.next() < p) pairs.push(line(i, j));
        return line(n, pairs.length, q) + row(Array.from({ length: n }, (_, i) => f(i))) + pairs.join('');
      };
      return [
        '1 0 0\n1000000000\n',
        '2 1 1000000000\n1000000000 1000000000\n1 2\n',
        make(16, 1e9, 1, () => r.int(1, 1e9)),
        make(16, 5e8, 0, () => r.int(1, 1e9)),
        make(16, 1e9, 0.3, () => r.int(1, 1e9)),
        make(16, 3e8, 0.5, () => r.int(1, 1e9)),
        make(16, 40, 0.25, (i) => 100 - 5 * i),
        make(16, 1e9, 0.15, () => 1),
        make(15, 0, 0.4, () => r.int(1, 5)),
      ];
    },
    ref: String.raw`int n, m;
ll q;
cin >> n >> m >> q;
vector<ll> s(n);
vector<int> foe(n, 0);
for (auto &x : s) cin >> x;
while (m--) {
    int a, b;
    cin >> a >> b;
    a--, b--;
    foe[a] |= 1 << b, foe[b] |= 1 << a;
}
const ll INF = 4e18;
int all = 1 << n;
vector<char> calm(all, 1);
vector<ll> big(all, 0), cost(all, INF), f(all, INF);
for (int g = 1; g < all; g++) {
    int x = __builtin_ctz(g), rest = g & (g - 1);
    calm[g] = calm[rest] && !(foe[x] & rest);
    big[g] = max(big[rest], s[x]);
    if (calm[g]) cost[g] = q + __builtin_popcount(g) * big[g];
}
f[0] = 0;
for (int S = 1; S < all; S++) {
    int top = 1 << (31 - __builtin_clz(S)), low = S ^ top;
    for (int g = low;; g = (g - 1) & low) {
        if (calm[g | top]) f[S] = min(f[S], f[low ^ g] + cost[g | top]);
        if (!g) break;
    }
}
cout << f[all - 1] << '\n';`,
  },
  {
    slug: 'a-path-for-wheelchairs',
    title: 'A path for wheelchairs',
    level: 'hard',
    tags: ['dynamic programming', 'queue', 'sliding window'],
    text: String.raw`A park path consists of $n$ stone slabs in a row; the top of slab $i$ is $h_i$ mm above the ground. For wheelchairs the heights of any two neighbouring slabs may differ by at most $d$ mm.

Slabs can be raised or lowered by whole millimetres. Changing slab $i$ by 1 mm in either direction costs $c_i$ coins, because the slabs are not equally heavy. The final heights must lie between 0 and $H$. What is the lowest cost of a path fit for wheelchairs?`,
    input: String.raw`The first line contains $n$, $d$ and $H$. The second line contains $h_1, \dots, h_n$. The third line contains $c_1, \dots, c_n$.`,
    output: 'Print the lowest total cost.',
    limits: String.raw`- $1 \le n \le 2000$
- $0 \le d \le H \le 2000$
- $0 \le h_i \le H$
- $1 \le c_i \le 10^6$`,
    editorial: String.raw`Go along the path and fix the final heights one by one. What the next slab needs to know is only the final height of the current one, so let $f_i(y)$ be the least cost for the first $i$ slabs if slab $i$ ends at height $y$:

$$f_i(y) = c_i \cdot |h_i - y| + \min_{|z - y| \le d} f_{i-1}(z).$$

There are $n (H+1) = 4$ million states. Searching the minimum over up to $2d + 1$ heights for each of them makes $10^{10}$ steps. But for $y = 0, 1, \dots, H$ the ranges $[y-d, y+d]$ slide over the same row, so all minima of a row are found together in $O(H)$: keep a queue of candidate heights with increasing values. A new height enters at the back and first removes all candidates there that are not smaller; candidates below $y - d$ leave at the front, and the front is the minimum. The total is $O(nH)$, and two rows of memory suffice.

Repairing steps from left to right, moving the slab that is cheaper to move, is wrong: a change spreads further along the path, and several cheap slabs may have to follow. Moving only one side of each step is a local view of a global problem. Costs reach $4 \cdot 10^{12}$.`,
    solve: (s) => {
      const [n, d, H, ...v] = nums(s) as [number, number, number, ...number[]];
      const W = 2 * d + 1;
      const size = H + 1 + 2 * d;
      let f = new Float64Array(H + 1);
      const pad = new Float64Array(size);
      const [pre, suf] = [new Float64Array(size), new Float64Array(size)];
      for (let i = 0; i < n; i++) {
        // Window minima from prefix and suffix minima of blocks of length 2d + 1.
        pad.fill(Infinity);
        pad.set(f, d);
        for (let k = 0; k < size; k++) pre[k] = k % W ? Math.min(pre[k - 1]!, pad[k]!) : pad[k]!;
        for (let k = size - 1; k >= 0; k--) suf[k] = k === size - 1 || k % W === W - 1 ? pad[k]! : Math.min(suf[k + 1]!, pad[k]!);
        const g = new Float64Array(H + 1);
        for (let y = 0; y <= H; y++) g[y] = Math.min(suf[y]!, pre[y + 2 * d]!) + v[n + i]! * Math.abs(v[i]! - y);
        f = g;
      }
      return String(f.reduce((a, b) => Math.min(a, b), Infinity));
    },
    brute: (s) => {
      const [n, d, H, ...v] = nums(s) as [number, number, number, ...number[]];
      const go = (i: number, last: number): number => {
        if (i === n) return 0;
        let best = Infinity;
        for (let y = 0; y <= H; y++) if (i === 0 || Math.abs(y - last) <= d) best = Math.min(best, v[n + i]! * Math.abs(v[i]! - y) + go(i + 1, y));
        return best;
      };
      return String(go(0, 0));
    },
    samples: [
      ['4 2 20\n5 6 12 11\n3 1 4 9\n', 'Raise the first two slabs to 8 and 10 for $9 + 4 = 13$ coins.'],
      ['3 0 9\n4 7 4\n1 1 1\n', 'All slabs must be level. Lower the middle one.'],
    ],
    small: (r) => {
      const [n, H] = [r.int(1, 5), r.int(0, 6)];
      return line(n, r.int(0, Math.min(H, 3)), H) + row(r.ints(n, 0, H)) + row(r.ints(n, 1, 5));
    },
    tests: (r) => {
      const n = 2000;
      const make = (d: number, H: number, h: (i: number) => number, c: (i: number) => number) => line(n, d, H) + row(Array.from({ length: n }, (_, i) => h(i))) + row(Array.from({ length: n }, (_, i) => c(i)));
      return [
        '1 0 0\n0\n5\n',
        '2 3 10\n0 10\n1000000 1\n',
        '3 2000 2000\n0 2000 0\n1 1 1\n',
        make(500, 2000, () => r.int(0, 2000), () => r.int(1, 1e6)),
        make(1, 2000, () => r.int(0, 2000), () => r.int(1, 1e6)),
        make(0, 2000, () => r.int(0, 2000), () => r.int(1, 1e6)),
        make(1000, 2000, (i) => (i % 2) * 2000, () => 1e6),
        make(30, 2000, (i) => Math.round(1000 + 990 * Math.sin(i / 15)), () => r.int(1, 100)),
        make(700, 1999, (i) => (i % 3 ? 1999 : 0), (i) => 1 + ((i * 7919) % 1000)),
      ];
    },
    ref: String.raw`int n, d, H;
cin >> n >> d >> H;
vector<ll> h(n), c(n), f(H + 1, 0), g(H + 1);
for (auto &x : h) cin >> x;
for (auto &x : c) cin >> x;
vector<int> q(H + 1);
for (int i = 0; i < n; i++) {
    int head = 0, tail = 0, next = 0;
    for (int y = 0; y <= H; y++) {
        for (; next <= H && next <= y + d; next++) {
            while (tail > head && f[q[tail - 1]] >= f[next]) tail--;
            q[tail++] = next;
        }
        while (q[head] < y - d) head++;
        g[y] = f[q[head]] + c[i] * abs(h[i] - y);
    }
    swap(f, g);
}
cout << *min_element(f.begin(), f.end()) << '\n';`,
  },
  {
    slug: 'dictated-without-a-pause',
    title: 'Dictated without a pause',
    level: 'hard',
    tags: ['dynamic programming', 'strings', 'string matching'],
    text: String.raw`A surveyor reads the numbers from a tide gauge over the telephone. The water is rising, so each number is **strictly larger** than the one before. Unfortunately the surveyor speaks without a pause, and the assistant ends up with one long string of digits.

The numbers were positive and spoken without leading zeros. What is the largest number of readings the string can consist of?`,
    input: 'One line with the string of digits. It does not begin with 0.',
    output: 'Print the largest possible number of readings.',
    limits: 'The string has between 1 and 2500 digits.',
    editorial: String.raw`The last number read so far decides what may follow, and it is given by where it ends and how long it is. Let $f(i, \ell)$ be the most readings in the first $i$ digits if the last one has $\ell$ digits. It starts at $j = i - \ell$, where the digit must not be 0. The reading before it ends at $j$ and

- is shorter: then it is smaller, whatever the digits. We need the largest $f(j, \ell')$ with $\ell' < \ell$;
- or has the same length $\ell$ and is smaller in lexicographic order.

For the first kind store running maxima $g(j, \ell) = \max_{\ell' \le \ell} f(j, \ell')$, so one lookup is enough. For the second kind the numbers starting at $j - \ell$ and $j$ have to be compared quickly. Precompute $\text{lcp}(a, b)$, the length of the common beginning of the suffixes at $a$ and $b$: it is 0 if the first digits differ and $1 + \text{lcp}(a+1, b+1)$ otherwise. If it is at least $\ell$, the numbers are equal, which is not allowed; otherwise the first different digit decides.

Everything is $O(n^2)$, about 6 million entries. The answer is $g(n, n)$, at least 1, since the whole string may be one number.

Cutting off the shortest larger number each time is wrong: in 12134 it reads 1, 2, 13 and is left with a 4, while 1, 2, 134 uses all digits. Trying all previous lengths costs a factor $n$ too much.`,
    solve: (s) => {
      const t = s.trim();
      const n = t.length;
      const w = n + 2;
      // From the right: best[i][len] is the most readings in the suffix at i when the first has at least len digits.
      const best = new Int16Array(w * w).fill(-1);
      const sign = new Int8Array(w * w); // 1 if the number at i of this length is smaller than the next one of the same length
      for (let len = 1; 2 * len <= n; len++) {
        // Slide the pair of windows from right to left and keep the nearest place where they differ.
        let at = -1;
        for (let i = n - len - 1; i >= 0; i--) {
          if (t[i] !== t[i + len]) at = i;
          if (i + 2 * len <= n && at >= 0 && at < i + len) sign[i * w + len] = t[at]! < t[at + len]! ? 1 : 0;
        }
      }
      const exact = new Int16Array(w * w).fill(-1);
      for (let i = n - 1; i >= 0; i--) {
        if (t[i] === '0') continue;
        for (let len = n - i; len >= 1; len--) {
          const j = i + len;
          let x = -1;
          if (j === n) x = 1;
          else {
            const longer = best[j * w + len + 1]!;
            if (longer > 0) x = longer + 1;
            if (sign[i * w + len] && exact[j * w + len]! > 0) x = Math.max(x, exact[j * w + len]! + 1);
          }
          exact[i * w + len] = x;
          best[i * w + len] = Math.max(x, best[i * w + len + 1]!);
        }
      }
      return String(best[1]);
    },
    brute: (s) => {
      const t = s.trim();
      const go = (i: number, last: number): number => {
        if (i === t.length) return 0;
        let best = -Infinity;
        if (t[i] !== '0') for (let j = i + 1; j <= t.length; j++) if (+t.slice(i, j) > last) best = Math.max(best, 1 + go(j, +t.slice(i, j)));
        return best;
      };
      return String(go(0, 0));
    },
    samples: [
      ['1213141\n', 'For example 1, 2, 13, 141: four readings. After 1, 2, 13 and 14 the last digit 1 would be left over.'],
      ['5004\n', 'Neither 004 nor 04 is a number, and 4 is smaller than 500.'],
      ['777\n', 'Readings must grow, so 7, 77.'],
    ],
    small: (r) => `${r.int(1, 9)}${r.string(r.int(0, 10), r.pick(['0123456789', '01', '12', '129']))}\n`,
    tests: (r) => {
      const count = (from: number, n: number, step: () => number) => {
        let [t, x] = ['', from];
        for (; t.length < n; x += step()) t += String(x);
        return `${t.slice(0, n)}\n`;
      };
      return [
        '1\n',
        '10\n',
        '1111111111\n',
        '9876543210\n',
        `${'1'.repeat(2500)}\n`,
        count(1, 2500, () => 1),
        count(1, 2500, () => r.int(1, 40)),
        `${r.string(2500, '123456789')}\n`,
        `9${'0'.repeat(2498)}1\n`,
        `${'12'.repeat(1249)}13\n`,
        `${'1'.repeat(1249)}2${'1'.repeat(1250)}\n`,
        `1${r.string(2499, '01')}\n`,
        count(1000, 2499, () => 1),
      ];
    },
    ref: String.raw`string t;
cin >> t;
int n = t.size();
vector<vector<short>> lcp(n + 2, vector<short>(n + 2, 0)), g(n + 1, vector<short>(n + 1, -1)), f = g;
for (int a = n - 1; a >= 0; a--)
    for (int b = n - 1; b > a; b--) if (t[a] == t[b]) lcp[a][b] = lcp[a + 1][b + 1] + 1;
for (int i = 1; i <= n; i++)
    for (int l = 1; l <= i; l++) {
        int j = i - l;
        g[i][l] = g[i][l - 1];
        if (t[j] == '0') continue;
        int x = -1;
        if (j == 0) x = 1;
        else {
            int s = g[j][min(j, l - 1)];
            if (s > 0) x = s + 1;
            if (j >= l && f[j][l] > 0) {
                int c = lcp[j - l][j];
                if (c < l && t[j - l + c] < t[j + c]) x = max(x, f[j][l] + 1);
            }
        }
        f[i][l] = x;
        g[i][l] = max<int>(g[i][l], x);
    }
cout << g[n][n] << '\n';`,
  },
];
