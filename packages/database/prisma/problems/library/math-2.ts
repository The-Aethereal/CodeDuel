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
const factorials = (n: number) => {
  const f = [1];
  for (let i = 1; i <= n; i++) f.push(mul(f[i - 1]!, i));
  return f;
};
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

export const math2: LibraryProblem[] = [
  {
    slug: 'the-clumsy-safe',
    title: 'The clumsy safe',
    level: 'easy',
    tags: ['math', 'game theory', 'ad hoc'],
    text: String.raw`An old safe has $n$ levers, each of which is either up or down. It opens when all levers are up. Its mechanism is clumsy: in one move you have to flip **exactly** $k$ different levers at the same time, no more and no fewer. You choose which ones, and you may make as many moves as you like, also none.

At the moment $t$ of the $n$ levers are down. Can the safe be opened?`,
    input: String.raw`The first line contains the number of safes $q$. Each of the next $q$ lines describes one safe with three integers $n$, $t$ and $k$.`,
    output: 'For each safe print a line with `YES` or `NO`.',
    limits: String.raw`- $1 \le q \le 10^4$
- $1 \le n \le 10^9$
- $0 \le t \le n$
- $1 \le k \le n$`,
    editorial: String.raw`If $t = 0$, the safe is open already. If $k = n$, a move always flips everything, so it works only for $t = n$ (one move).

Now let $k < n$. Two moves that share $k - 1$ levers and differ in one flip just two levers in total: the one only in the first move and the one only in the second. Such a pair of moves can be aimed at any two levers. So two levers that are down can always be raised together, and only the parity of $t$ matters.

If $t$ is even, raise them two at a time. If $t$ is odd and $k$ is odd, one move changes the parity, and then the first case applies. If $t$ is odd and $k$ is even, every move changes the number of levers down by an even amount, so it stays odd and never reaches 0.

The special case $k = n$ is what most first attempts miss: the pair of moves above needs a lever outside the first move. Searching over all states is impossible for $n$ up to $10^9$.`,
    solve: (s) => {
      const [q, ...v] = nums(s) as [number, ...number[]];
      return Array.from({ length: q }, (_, i) => {
        const [n, t, k] = v.slice(3 * i, 3 * i + 3) as [number, number, number];
        return t === 0 || t === k || (k < n && (k % 2 === 1 || t % 2 === 0)) ? 'YES' : 'NO';
      }).join('\n');
    },
    brute: (s) => {
      const [q, ...v] = nums(s) as [number, ...number[]];
      return Array.from({ length: q }, (_, i) => {
        const [n, t, k] = v.slice(3 * i, 3 * i + 3) as [number, number, number];
        const seen = new Set([t]);
        for (const x of seen) for (let up = 0; up <= k; up++) if (up <= x && k - up <= n - x) seen.add(x - up + (k - up));
        return seen.has(0) ? 'YES' : 'NO';
      }).join('\n');
    },
    samples: [
      ['4\n5 2 3\n4 1 2\n3 3 3\n3 2 3\n', 'First safe: with levers 1 and 2 down, flip 1, 3, 4 and then 2, 3, 4. Second safe: the number of levers that are down always stays odd. The third one opens with a single move, but the fourth just switches between 2 and 1 levers down.'],
    ],
    small: (r) => {
      const q = r.int(1, 6);
      return line(q) + Array.from({ length: q }, () => {
        const n = r.int(1, 8);
        return line(n, r.int(0, n), r.int(1, n));
      }).join('');
    },
    tests: (r) => {
      const make = (rows: number[][]) => line(rows.length) + rows.map((x) => line(...x)).join('');
      const all = (lo: number, hi: number) => {
        const rows: number[][] = [];
        for (let n = lo; n <= hi; n++) for (let t = 0; t <= n; t++) for (let k = 1; k <= n; k++) rows.push([n, t, k]);
        return make(rows);
      };
      const random = (q: number, lo: number) => make(Array.from({ length: q }, () => {
        const n = r.int(lo, 1e9);
        return [n, r.int(0, n), r.int(0, 3) ? r.int(1, n) : n - r.int(0, 1)];
      }));
      return ['1\n1 0 1\n', '1\n1 1 1\n', '2\n1000000000 999999999 1000000000\n1000000000 999999999 999999998\n', all(1, 6), all(7, 16), random(200, 2), random(10_000, 9e8)];
    },
    ref: String.raw`int q;
cin >> q;
while (q--) {
    ll n, t, k;
    cin >> n >> t >> k;
    bool ok;
    if (k == n) ok = t == 0 || t == n;
    else ok = !(t & 1) || (k & 1);
    cout << (ok ? "YES" : "NO") << '\n';
}`,
  },
  {
    slug: 'clicks-of-the-odometer',
    title: 'Clicks of the odometer',
    level: 'easy',
    tags: ['math', 'number theory'],
    text: String.raw`The odometer of a vintage car is a row of wheels with the digits 0 to 9, more than enough of them for any distance. After every kilometre the last wheel moves on by one digit. Whenever a wheel goes from 9 to 0, the next wheel to the left moves on by one digit as well.

Each wheel that moves on by one digit makes one click. From $1299$ to $1300$ you hear three clicks. How many clicks are there in total while the odometer goes from $a$ to $b$?`,
    input: 'One line with two integers $a$ and $b$, without leading zeros.',
    output: 'Print the number of clicks.',
    limits: String.raw`- $0 \le a \le b \le 10^{15}$`,
    editorial: String.raw`Counting kilometre by kilometre takes up to $10^{15}$ steps. Count wheel by wheel instead, since there are only 16 that matter.

The last wheel moves every kilometre, the second to last every 10 kilometres, and the wheel for the value $10^i$ moves each time the reading reaches a multiple of $10^i$. Starting from zero, that has happened $\lfloor b / 10^i \rfloor$ times by reading $b$. So between $a$ and $b$ the wheel clicks $\lfloor b/10^i \rfloor - \lfloor a/10^i \rfloor$ times, and the answer is the sum over all $i$ until $10^i > b$.

A tempting shortcut is $\lfloor (b-a)/10^i \rfloor$, but it ignores where the journey starts: from 9 to 10 the second wheel clicks although only one kilometre was driven. Another way to see the sum: for one reading $x$ it equals $(10x - D(x))/9$, where $D(x)$ is the digit sum. The result is at most about $1.1 \cdot 10^{15}$, which needs 64 bits.`,
    solve: (s) => {
      let [a, b] = nums(s) as [number, number];
      let c = 0;
      for (; b; a = Math.floor(a / 10), b = Math.floor(b / 10)) c += b - a;
      return String(c);
    },
    brute: (s) => {
      const [a, b] = nums(s) as [number, number];
      let c = 0;
      for (let x = a; x < b; x++) c += 1 + /9*$/.exec(String(x))![0].length;
      return String(c);
    },
    samples: [
      ['1299 1300\n', 'The last three wheels move.'],
      ['8 21\n', 'The last wheel clicks 13 times, the one before it twice: at 10 and at 20.'],
      ['500 500\n'],
    ],
    small: (r) => {
      const a = r.int(0, 1200);
      return line(a, a + r.int(0, 300));
    },
    tests: (r) => ['0 0\n', '9 10\n', '0 1000000000000000\n', '999999999999999 1000000000000000\n', '1 999999999999999\n', '99999 100000\n', '1000000000000000 1000000000000000\n', line(r.int(1, 1e14), r.int(9e14, 1e15)), line(r.int(1, 1e9), r.int(1e9, 1e10)), '899999999999 900000000000\n'],
    ref: String.raw`ll a, b;
cin >> a >> b;
auto f = [](ll x) {
    ll digits = 0;
    for (ll y = x; y; y /= 10) digits += y % 10;
    return (x - digits) / 9 + x;
};
cout << f(b) - f(a) << '\n';`,
  },
  {
    slug: 'the-soaked-terrace',
    title: 'The soaked terrace',
    level: 'easy',
    tags: ['geometry', 'math', 'two pointers'],
    text: String.raw`A huge terrace is paved with square tiles of 1 by 1 metre. A sprinkler stands exactly at a point where four tiles meet. It wets everything within a distance of $R$ metres, including the edge of this circle.

How many tiles become completely wet? The terrace reaches further than the sprinkler in every direction.`,
    input: 'One line with the integer $R$.',
    output: 'Print the number of tiles that are completely wet.',
    limits: String.raw`- $1 \le R \le 10^6$`,
    editorial: String.raw`Put the sprinkler at the origin. By symmetry it is enough to count one quarter and multiply by 4. A tile there has its far corner at $(x, y)$ with $x, y \ge 1$, and the whole tile is wet exactly when this farthest point is: $x^2 + y^2 \le R^2$.

Checking all pairs takes $R^2 = 10^{12}$ steps. But for a fixed column $x$ the wet tiles are the lowest ones, and there are $\lfloor \sqrt{R^2 - x^2} \rfloor$ of them. A loop over $x$ gives the answer in $O(R)$.

Be careful with floating point: if the square root of a perfect square comes out slightly too small, a tile is lost. This matters for right triangles such as $3, 4, 5$, where the corner lies exactly on the circle. Use an integer square root or correct the result by one if needed. You can also avoid roots altogether: as $x$ grows, $y$ only shrinks, so a second pointer that walks down costs $O(R)$ in total. The answer is close to $\pi R^2$ and does not fit into 32 bits.`,
    solve: (s) => {
      const R = Number(s);
      let c = 0;
      for (let x = 1; x < R; x++) {
        const d = R * R - x * x;
        let y = Math.round(Math.sqrt(d));
        while (y * y > d) y--;
        c += y;
      }
      return String(4 * c);
    },
    brute: (s) => {
      const R = Number(s);
      let c = 0;
      for (let x = -R; x < R; x++)
        for (let y = -R; y < R; y++) if ([[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]].every(([u, v]) => u! * u! + v! * v! <= R * R)) c++;
      return String(c);
    },
    samples: [
      ['2\n', 'Only the four tiles that touch the sprinkler: their far corners are about 1.41 metres away.'],
      ['5\n', 'In each quarter the columns contain 4, 4, 4 and 3 tiles. The corners at (3, 4) and (4, 3) lie exactly on the circle.'],
    ],
    small: (r) => line(r.int(1, 45)),
    tests: () => ['1\n', '3\n', '25\n', '65\n', '1000\n', '32045\n', '999999\n', '1000000\n', '801125\n'],
    ref: String.raw`ll r, c = 0;
cin >> r;
ll y = r;
for (ll x = 1; x <= r; x++) {
    while (x * x + y * y > r * r) y--;
    c += y;
}
cout << 4 * c << '\n';`,
  },
  {
    slug: 'the-last-number-on-the-blackboard',
    title: 'The last number on the blackboard',
    level: 'easy',
    tags: ['game theory', 'math'],
    text: String.raw`There are $n$ numbers on a blackboard. Ada and Ben take turns, and Ada begins. In a turn the player wipes out any two numbers $x$ and $y$ and writes one new number instead: either their sum $x + y$ or their distance $|x - y|$, whichever the player prefers.

The game ends when a single number is left. Ada wins if it is even, Ben wins if it is odd. Who wins if both play as well as possible?`,
    input: String.raw`The first line contains $n$. The second line contains the numbers $a_1, \dots, a_n$ on the blackboard.`,
    output: 'Print `Ada` or `Ben`.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $0 \le a_i \le 10^9$`,
    editorial: String.raw`The game looks as if it needed a strategy, but look at what a turn does to the parity. The sum $x + y$ and the distance $|x - y|$ differ by $2 \min(x, y)$, an even number, so both choices have the same parity. And this is the parity by which $x$ and $y$ together contributed to the total of the board. So the parity of the sum of **all** numbers on the board never changes, whatever anybody does.

At the end the only number left is the whole sum. Ada therefore wins exactly when the initial sum is even, or in other words when the number of odd values is even.

Neither the number of turns nor who makes the last one matters; an argument about "the last player decides" is the typical trap here. With $n = 1$ no turn is made and the rule still holds. Add up only the parities, or use 64 bits: the full sum can reach $3 \cdot 10^{13}$.`,
    solve: (s) => (nums(s).slice(1).reduce((a, b) => Math.abs(a - b), 0) % 2 ? 'Ben' : 'Ada'),
    brute: (s) => {
      // True if the player to move can reach the parity `want`.
      const wins = (a: number[], want: number): boolean => {
        if (a.length === 1) return a[0]! % 2 === want;
        for (let i = 0; i < a.length; i++)
          for (let j = 0; j < i; j++) {
            const rest = a.filter((_, k) => k !== i && k !== j);
            for (const x of [a[i]! + a[j]!, Math.abs(a[i]! - a[j]!)]) if (rest.length ? !wins([...rest, x], 1 - want) : x % 2 === want) return true;
          }
        return false;
      };
      return wins(nums(s).slice(1), 0) ? 'Ada' : 'Ben';
    },
    samples: [
      ['3\n4 7 2\n', 'If Ada replaces 4 and 2 by 6, Ben can only make 13 or 1. Her other turns do not help either.'],
      ['4\n3 5 0 2\n'],
    ],
    small: (r) => {
      const n = r.int(1, 4);
      return line(n) + line(...r.ints(n, 0, 6));
    },
    tests: (r) => {
      const n = 30_000;
      const a = r.ints(n, 0, 1e9);
      const b = [...a];
      b[17] = b[17]! ^ 1;
      return ['1\n0\n', '1\n1000000000\n', '1\n999999999\n', '2\n1 1\n', '2\n1000000000 999999999\n', '5\n1 1 1 1 1\n', '6\n2 4 6 8 10 11\n', line(n) + line(...a), line(n) + line(...b), line(n - 1) + line(...Array.from({ length: n - 1 }, () => 999_999_999))];
    },
    ref: String.raw`int n, odd = 0;
cin >> n;
while (n--) {
    int a;
    cin >> a;
    odd += a & 1;
}
cout << (odd % 2 ? "Ben" : "Ada") << '\n';`,
  },
  {
    slug: 'no-digit-twice-in-a-row',
    title: 'No digit twice in a row',
    level: 'medium',
    tags: ['greedy', 'constructive', 'math'],
    text: String.raw`A locksmith engraves serial numbers on padlocks. A serial number is a positive integer without leading zeros in which **no two neighbouring digits are equal**, because the machine would smear them. Equal digits that are not neighbours are fine.

A customer wants a padlock whose digits add up to exactly $s$. What is the smallest serial number that will do?`,
    input: 'One line with the integer $s$.',
    output: 'Print the smallest serial number. It always exists.',
    limits: String.raw`- $1 \le s \le 10^5$`,
    editorial: String.raw`A number with fewer digits is smaller, so first find the length. The largest digit sum without equal neighbours comes from $9898\dots$, so $m$ digits give at most $9 \lceil m/2 \rceil + 8 \lfloor m/2 \rfloor$. Take the smallest $m$ for which this is at least $s$.

Then choose digits from left to right, always the smallest one with which the rest can still be completed. Suppose digit $d$ was just placed, $k$ places are free and the sum still needed is $r$. If $d \ne 9$, the rest can start with 9 and reaches the maximum above; if $d = 9$, it has to start with 8, and the maximum is $8 \lceil k/2 \rceil + 9 \lfloor k/2 \rfloor$. For $k \ge 2$ every sum from 1 up to this maximum can be reached. For $k = 1$ the last digit is $r$ itself, so we need $r \le 9$ and $r \ne d$. This exception is easy to overlook: for $s = 25$ the prefix 8 leaves 17 for two digits, which must be 98 and not 89.

The number has up to about 11800 digits, so print it as a string. Filling up with 9s from the right, as one does without the neighbour rule, fails at the first repeated digit. The time is $O(10 m)$.`,
    solve: (s) => {
      let r = Number(s);
      const max = (k: number, afterNine: boolean) => 9 * Math.ceil(k / 2) + 8 * Math.floor(k / 2) - (afterNine && k % 2 ? 1 : 0);
      let m = 1;
      while (max(m, false) < r) m++;
      let out = '';
      let last = -1;
      for (let k = m - 1; k >= 0; k--) {
        for (let d = k === m - 1 ? 1 : 0; d <= 9; d++) {
          const rest = r - d;
          if (d === last || rest < 0) continue;
          if (k === 0 ? rest === 0 : k === 1 ? rest <= 9 && rest !== d : rest >= 1 && rest <= max(k, d === 9)) {
            out += d;
            last = d;
            r = rest;
            break;
          }
        }
      }
      return out;
    },
    brute: (s) => {
      const want = Number(s);
      for (let x = 1; ; x++) {
        const d = String(x);
        if (!/(.)\1/.test(d) && [...d].reduce((a, c) => a + Number(c), 0) === want) return d;
      }
    },
    samples: [
      ['18\n', '99 has two equal neighbours, so three digits are needed.'],
      ['7\n'],
      ['25\n', '799 and 889 are smeared. 898 is the smallest number that works.'],
    ],
    small: (r) => line(r.int(1, 43)),
    tests: () => ['1\n', '9\n', '10\n', '17\n', '34\n', '35\n', '51\n', '52\n', '8500\n', '99999\n', '100000\n', '99994\n', '99960\n', '77777\n'],
    ref: String.raw`int s;
cin >> s;
int len = 1;
while ((len + 1) / 2 * 9 + len / 2 * 8 < s) len++;
// Only the first digits can deviate from 9 and 8 taking turns.
int head = min(len, 3), from = head == 1 ? 1 : head == 2 ? 10 : 100;
string best;
for (int x = from; x < from * 10; x++) {
    string p = to_string(x);
    int sum = 0;
    bool ok = true;
    for (int i = 0; i < head; i++) {
        sum += p[i] - '0';
        if (i && p[i] == p[i - 1]) ok = false;
    }
    int k = len - head;
    for (char first : {'8', '9'}) {
        int other = '8' + '9' - first;
        int total = sum + (k + 1) / 2 * (first - '0') + k / 2 * (other - '0');
        if (!ok || total != s || (k && p.back() == first)) continue;
        string t = p;
        for (int i = 0; i < k; i++) t += i % 2 ? (char)other : first;
        if (best.empty() || t < best) best = t;
    }
}
cout << best << '\n';`,
  },
  {
    slug: 'the-card-that-comes-up',
    title: 'The card that comes up',
    level: 'medium',
    tags: ['number theory', 'math'],
    text: String.raw`A shuffling machine takes a deck of $n$ cards, $n$ even, and splits it into the upper and the lower half. Then it interleaves the halves perfectly, beginning with the **lower** half: the first card of the lower half ends up on top, below it the first card of the upper half, then the second card of the lower half, and so on.

The cards are numbered $1$ to $n$ from top to bottom before the machine starts. After $k$ such shuffles, which card is at place $p$ from the top?`,
    input: 'One line with three integers $n$, $k$ and $p$.',
    output: 'Print the number of the card at place $p$.',
    limits: String.raw`- $2 \le n \le 10^9$, $n$ is even
- $0 \le k \le 10^{18}$
- $1 \le p \le n$`,
    editorial: String.raw`Follow one card. A card at place $i \le n/2$ of the upper half moves to place $2i$. A card at place $i = n/2 + j$ of the lower half moves to $2j - 1 = 2i - (n + 1)$. Both cases are the same rule: place $i$ becomes $2i \bmod (n+1)$.

After $k$ shuffles card $c$ is at place $2^k c \bmod (n+1)$. We need the opposite direction: $c \equiv 2^{-k} p$. Since $n + 1$ is odd, 2 has an inverse modulo $n + 1$, namely $(n+2)/2$, because twice that is $n + 2 \equiv 1$. So $c = p \cdot \left(\frac{n+2}{2}\right)^k \bmod (n+1)$, with fast exponentiation in $O(\log k)$. All products stay below $10^{18}$ or a little more and fit into 64 bits.

Computing $2^k p$ is the classic slip: that is the place of card $p$, not the card at place $p$. Note that $n+1$ need not be prime, so an inverse by Fermat's theorem is wrong here. Finding the period by simulation takes up to $n$ shuffles.`,
    solve: (s) => {
      const [n, k, p] = s.trim().split(' ').map(BigInt) as [bigint, bigint, bigint];
      const m = n + 1n;
      // By Euler's theorem 2^(-k) = 2^(phi - k mod phi).
      let [phi, rest] = [Number(m), Number(m)];
      for (let q = 3; rest > 1; q += 2) {
        if (q * q > rest) q = rest;
        if (rest % q) continue;
        phi = (phi / q) * (q - 1);
        while (rest % q === 0) rest /= q;
      }
      let e = BigInt(phi) - (k % BigInt(phi));
      let c = p;
      for (let b = 2n; e; e >>= 1n, b = (b * b) % m) if (e & 1n) c = (c * b) % m;
      return String(c);
    },
    brute: (s) => {
      const [n, k, p] = nums(s) as [number, number, number];
      let deck = Array.from({ length: n }, (_, i) => i + 1);
      for (let i = 0; i < k; i++) deck = deck.map((_, j) => (j % 2 ? deck[(j - 1) / 2]! : deck[n / 2 + j / 2]!));
      return String(deck[p - 1]);
    },
    samples: [
      ['6 1 1\n', 'The deck 1 2 3 4 5 6 becomes 4 1 5 2 6 3.'],
      ['6 2 5\n', 'The second shuffle gives 2 4 6 1 3 5.'],
    ],
    small: (r) => {
      const n = 2 * r.int(1, 12);
      return line(n, r.int(0, 40), r.int(1, n));
    },
    tests: () => ['2 0 1\n', '2 1 1\n', '2 1000000000000000000 2\n', '1000000000 1000000000000000000 1\n', '1000000000 999999999999999999 1000000000\n', '999999936 999999999999999989 123456789\n', '536870910 29 536870909\n', '999999930 0 5\n', '906150256 987654321987654321 453075128\n', '52 8 17\n'],
    ref: String.raw`ll n, k, p;
cin >> n >> k >> p;
ll m = n + 1, b = (n + 2) / 2;
for (; k; k >>= 1, b = b * b % m) if (k & 1) p = p * b % m;
cout << p << '\n';`,
  },
  {
    slug: 'elbow-room',
    title: 'Elbow room',
    level: 'medium',
    tags: ['combinatorics', 'math'],
    text: String.raw`An exam takes place at one big round table with $n$ numbered chairs. The $k$ candidates must not be able to copy: going around the table from any candidate to the next one, there have to be **at least** $d$ empty chairs in between. This also holds for the gap across the end of the numbering, between the last chairs and the first ones. If there is only one candidate, any chair is fine.

In how many ways can the $k$ occupied chairs be chosen? Who sits on which of them does not matter.`,
    input: 'One line with three integers $n$, $k$ and $d$.',
    output: String.raw`Print the number of ways modulo $1\,000\,000\,007$.`,
    limits: String.raw`- $1 \le k \le n \le 10^6$
- $0 \le d \le n$`,
    editorial: String.raw`For $k = 1$ the answer is $n$. Let $k \ge 2$.

First cut the circle at an occupied chair. If a candidate sits on chair 1, the $k$ gaps after the candidates sum to $n - k$ and each is at least $d$. Take $d$ chairs away from each gap; what is left is $n - k - kd$ chairs, spread freely over $k$ gaps: $\binom{n - kd - 1}{k - 1}$ ways, and 0 if $k(d+1) > n$.

Now count pairs of an arrangement and one of its candidates. There are $n$ chairs for the marked candidate and then the number above for the rest. Every arrangement was counted $k$ times, once for each candidate, so the answer is

$$\frac{n}{k} \binom{n - kd - 1}{k - 1}.$$

Precompute factorials and divide by $k$ with the modular inverse. The division works because $k$ is smaller than the prime.

Solving the problem for a straight row, $\binom{n - (k-1)d}{k}$, forgets the gap across the end. And the formula breaks for $k = 1$ with a large $d$, where the only gap is the way back to the same candidate.`,
    solve: (s) => {
      const [n, k, d] = nums(s) as [number, number, number];
      if (k === 1) return String(n);
      if (k * (d + 1) > n) return '0';
      const f = factorials(n);
      const top = n - k * d - 1;
      return String(mul(mul(n, f[top]!), pow(mul(k, mul(f[k - 1]!, f[top - k + 1]!)), P - 2)));
    },
    brute: (s) => {
      const [n, k, d] = nums(s) as [number, number, number];
      let c = 0;
      for (let m = 0; m < 1 << n; m++) {
        const on = Array.from({ length: n }, (_, i) => i).filter((i) => (m >> i) & 1);
        if (on.length === k && (k === 1 || on.every((x, i) => (i + 1 < k ? on[i + 1]! : on[0]! + n) - x - 1 >= d))) c++;
      }
      return String(c);
    },
    samples: [
      ['6 2 1\n', 'Of the 15 pairs of chairs, 6 are neighbours; chairs 6 and 1 are one of these pairs.'],
      ['7 3 2\n', 'Three candidates with two empty chairs after each would need 9 chairs.'],
      ['5 1 5\n'],
    ],
    small: (r) => {
      const n = r.int(1, 10);
      return line(n, r.int(1, Math.min(n, 5)), r.int(0, r.pick([1, 2, 3, n])));
    },
    tests: (r) => ['1 1 1\n', '1000000 1000000 0\n', '1000000 1 1000000\n', '1000000 500000 1\n', '1000000 500000 2\n', '1000000 1000 700\n', '999999 333333 2\n', '1000000 2 499999\n', '1000000 400000 0\n', line(r.int(9e5, 1e6), 12_345, 60), '20 4 3\n'],
    helpers: String.raw`const ll M = 1000000007;
ll power(ll a, ll e) {
    ll r = 1;
    for (; e; e >>= 1, a = a * a % M) if (e & 1) r = r * a % M;
    return r;
}`,
    ref: String.raw`ll n, k, d;
cin >> n >> k >> d;
if (k == 1) {
    cout << n << '\n';
    return 0;
}
vector<ll> f(n + 1, 1);
for (int i = 1; i <= n; i++) f[i] = f[i - 1] * i % M;
auto choose = [&](ll a, ll b) -> ll {
    if (a < 0 || b < 0 || b > a) return 0;
    return f[a] * power(f[b] * f[a - b] % M, M - 2) % M;
};
// A candidate and the d chairs after him form a block. No block crosses the cut, or one does in d ways.
cout << (choose(n - k * d, k) + d % M * choose(n - k * d - 1, k - 1)) % M << '\n';`,
  },
  {
    slug: 'the-iron-ring-puzzle',
    title: 'The iron ring puzzle',
    level: 'medium',
    tags: ['bit manipulation', 'recursion', 'math'],
    text: String.raw`A blacksmith's puzzle consists of $n$ iron rings on a bar, numbered $1$ to $n$. Each ring is either on the bar or off it. In one move you take a single ring off or put it back on, but the rings block each other:

- ring 1 can always be moved;
- ring $i \ge 2$ can be moved only if ring $i - 1$ is **on** and rings $1, \dots, i-2$ are all **off**.

You find the puzzle in one state and want to leave it in another one. How many moves do you need at least?`,
    input: 'Two lines with $n$ characters each, the current state and the desired one. The $i$-th character stands for ring $i$: `1` means on the bar, `0` means off.',
    output: 'Print the smallest number of moves. Every state can be reached from every other one.',
    limits: String.raw`- $1 \le n \le 60$`,
    editorial: String.raw`In every state at most two moves are possible: ring 1, and the ring right after the first ring that is on. So the states form a graph where nobody has more than two neighbours. As it is connected, it is a single path, and the answer is the distance between two places on it.

One end is the state with all rings off, where only ring 1 moves. Let $D$ be the distance of a state from this end. If the highest ring that is on is ring $h$, then on the way from the empty state ring $h$ had to go on once, which needs ring $h-1$ alone on the bar. The states without ring $h$ and above are the first $2^{h-1}$ places of the path, and those with ring $h$ follow in **reverse** order of the other rings: $D = 2^h - 1 - D'$, where $D'$ belongs to the state without ring $h$.

So $D$ is an alternating sum of $2^h - 1$ over the rings that are on, starting from the highest. This is the Gray code, read backwards. The answer is $|D(\text{current}) - D(\text{desired})|$, below $2^{60}$.

Breadth first search over $2^n$ states ends around $n = 22$, and reading the states as plain binary numbers gives a wrong order.`,
    solve: (s) => {
      const D = (state: string) => {
        let d = 0n;
        for (let i = 0; i < state.length; i++) if (state[i] === '1') d = (1n << BigInt(i + 1)) - 1n - d;
        return d;
      };
      const [a, b] = s.trim().split('\n').map(D) as [bigint, bigint];
      return String(a > b ? a - b : b - a);
    },
    brute: (s) => {
      const [a, b] = s.trim().split('\n') as [string, string];
      const dist = new Map([[a, 0]]);
      for (const [x, d] of dist) {
        if (x === b) return String(d);
        for (let i = 0; i < x.length; i++) {
          if (i && (x[i - 1] === '0' || x.slice(0, i - 1).includes('1'))) continue;
          const y = x.slice(0, i) + (x[i] === '1' ? '0' : '1') + x.slice(i + 1);
          if (!dist.has(y)) dist.set(y, d + 1);
        }
      }
      return 'unreachable';
    },
    samples: [
      ['111\n000\n', 'Take off ring 1, then ring 3, put ring 1 on again, then take off ring 2 and finally ring 1.'],
      ['001\n011\n', 'Ring 2 can only be moved while ring 1 is on, so put it on, move ring 2, and take ring 1 off.'],
    ],
    small: (r) => {
      const n = r.int(1, 7);
      return line(r.string(n, '01')) + line(r.string(n, '01'));
    },
    tests: (r) => {
      const pair = (a: string, b: string) => line(a) + line(b);
      const o = (n: number) => '0'.repeat(n);
      return ['1\n1\n', '0\n1\n', pair('1'.repeat(60), o(60)), pair(o(60), o(59) + '1'), pair(o(58) + '11', o(59) + '1'), pair(r.string(60, '01'), r.string(60, '01')), pair(r.string(59, '01'), r.string(59, '01')), pair(r.string(40, '01'), r.string(40, '01')), pair('10'.repeat(30), '01'.repeat(30)), pair('1'.repeat(25), o(25))];
    },
    ref: String.raw`string a, b;
cin >> a >> b;
auto place = [](const string &s) {
    ll d = 0;
    int bit = 0;
    for (int i = (int)s.size() - 1; i >= 0; i--) {
        bit ^= s[i] - '0';
        d = 2 * d + bit;
    }
    return d;
};
cout << llabs(place(a) - place(b)) << '\n';`,
  },
  {
    slug: 'cakes-on-a-turntable',
    title: 'Cakes on a turntable',
    level: 'hard',
    tags: ['combinatorics', 'number theory', 'math'],
    text: String.raw`A confectioner cuts round cakes into $n$ equal slices and puts exactly one topping on each slice. For every cake she uses the same amounts: $a$ slices get a strawberry, $b$ slices a walnut and $c$ slices a cherry, with $a + b + c = n$.

Her cakes stand on a turntable, so two cakes that differ only by a rotation count as the same design. A mirror image is usually a different design, because a cake cannot be turned over.

How many different designs are there?`,
    input: 'One line with three integers $a$, $b$ and $c$.',
    output: String.raw`Print the number of designs modulo $1\,000\,000\,007$.`,
    limits: String.raw`- $0 \le a, b, c$
- $1 \le a + b + c \le 10^6$`,
    editorial: String.raw`Without rotations there are $\frac{n!}{a!\,b!\,c!}$ cakes. Dividing by $n$ is right only if every cake has $n$ different rotations, and cakes with a repeating pattern have fewer.

Burnside's lemma repairs this: the number of designs is the average, over all $n$ rotations, of the number of cakes that the rotation leaves unchanged. A rotation by $j$ slices splits the slices into $g = \gcd(n, j)$ cycles of length $d = n/g$, and an unchanged cake has the same topping along each cycle. So $d$ must divide $a$, $b$ and $c$, and we distribute the toppings over the $n/d$ cycles in $\frac{(n/d)!}{(a/d)!\,(b/d)!\,(c/d)!}$ ways. There are $\varphi(d)$ rotations with cycles of length $d$. The answer is

$$\frac1n \sum_{d \mid \gcd(a,b,c)} \varphi(d) \, \frac{(n/d)!}{(a/d)!\,(b/d)!\,(c/d)!}.$$

With precomputed factorials every term takes a few inversions, and there are only few divisors. Division by $n$ is a modular inverse, allowed because $n$ is smaller than the prime. A typical mistake is to sum over the divisors of $n$ instead of those of the gcd, and another to forget the factor $\varphi(d)$.`,
    solve: (s) => {
      const [a, b, c] = nums(s) as [number, number, number];
      const n = a + b + c;
      const f = factorials(n);
      const g = gcd(a, gcd(b, c));
      let sum = 0;
      for (let d = 1; d <= g; d++) {
        if (g % d) continue;
        let phi = 0;
        for (let i = 1; i <= d; i++) if (gcd(i, d) === 1) phi++;
        const ways = mul(f[n / d]!, pow(mul(f[a / d]!, mul(f[b / d]!, f[c / d]!)), P - 2));
        sum = (sum + mul(phi, ways)) % P;
      }
      return String(mul(sum, pow(n, P - 2)));
    },
    brute: (s) => {
      const left = nums(s);
      const n = left.reduce((x, y) => x + y, 0);
      const seen = new Set<string>();
      const go = (t: string) => {
        if (t.length === n) seen.add(Array.from({ length: n }, (_, i) => t.slice(i) + t.slice(0, i)).sort()[0]!);
        for (let i = 0; i < 3; i++) {
          if (!left[i]) continue;
          left[i]!--;
          go(t + i);
          left[i]!++;
        }
      };
      go('');
      return String(seen.size);
    },
    samples: [
      ['2 2 0\n', 'The two strawberries are next to each other or opposite each other.'],
      ['1 1 1\n', 'Going clockwise, the cherry follows the strawberry or the walnut does.'],
      ['2 2 2\n', 'There are 90 cakes without rotations. The 6 that repeat after three slices form 2 designs, the other 84 form 14.'],
    ],
    small: (r) => {
      const k = r.pick([1, 1, 2, 3]);
      const v = r.ints(3, 0, k === 1 ? 3 : k === 2 ? 1 : 1).map((x) => x * k);
      if (v[0]! + v[1]! + v[2]! === 0) v[r.int(0, 2)] = r.int(1, 7);
      return line(...v);
    },
    tests: () => ['1 0 0\n', '0 1000000 0\n', '500000 500000 0\n', '333333 333333 333333\n', '360360 360360 0\n', '240240 240240 480480\n', '333334 333333 333333\n', '4 6 8\n', '720720 0 180180\n', '1 999998 1\n', '262144 262144 262144\n'],
    helpers: String.raw`const ll M = 1000000007;
ll power(ll a, ll e) {
    ll r = 1;
    for (; e; e >>= 1, a = a * a % M) if (e & 1) r = r * a % M;
    return r;
}
int mobius(int x) {
    int m = 1;
    for (int p = 2; p * p <= x; p++) if (x % p == 0) {
        x /= p;
        if (x % p == 0) return 0;
        m = -m;
    }
    return x > 1 ? -m : m;
}`,
    ref: String.raw`int a, b, c;
cin >> a >> b >> c;
int n = a + b + c, g = __gcd(a, __gcd(b, c));
vector<ll> f(n + 1, 1);
for (int i = 1; i <= n; i++) f[i] = f[i - 1] * i % M;
map<int, ll> cakes;
for (int d = 1; d <= g; d++) if (g % d == 0) cakes[d] = f[n / d] * power(f[a / d] * f[b / d] % M * f[c / d] % M, M - 2) % M;
// Designs whose shortest repeating piece has exactly n / d slices.
ll total = 0;
for (auto [d, x] : cakes) {
    ll exact = 0;
    for (auto [e, y] : cakes) if (e % d == 0) exact += mobius(e / d) * y;
    exact = (exact % M + M) % M;
    total = (total + exact * power(n / d, M - 2)) % M;
}
cout << total << '\n';`,
  },
  {
    slug: 'towels-on-the-pier',
    title: 'Towels on the pier',
    level: 'hard',
    tags: ['game theory', 'dynamic programming', 'bit manipulation'],
    text: String.raw`A narrow pier has $n$ places in a row, and some of them are already covered by towels. Two rival families now take turns spreading one towel each on a free place. Out of politeness nobody ever chooses a place right next to a place with a towel, no matter whose it is. The family that cannot spread another towel loses and has to buy ice cream for all.

Your family moves first, and both sides play perfectly. How many of your possible first moves are winning, that is, leave the others without any way to avoid buying the ice cream?`,
    input: 'One line with a string of length $n$: `T` for a place with a towel, `.` for a free place. No two towels are next to each other.',
    output: 'Print the number of winning first moves. If you cannot win, or cannot move at all, print 0.',
    limits: String.raw`- $1 \le n \le 10^4$`,
    editorial: String.raw`A free place next to a towel is useless, so remove it. What remains are separate stretches of usable places. A towel on a stretch of length $L$ takes its place and both neighbours away and splits the rest into two stretches with $x + y = L - 3$ places, or leaves one stretch of $L - 2$ places if it lies at the end ($L = 1$ simply vanishes). Stretches never influence each other again.

So the position is a sum of independent games, and by the Sprague-Grundy theorem each stretch acts like a pile in Nim. Its Grundy number $G(L)$ is the smallest non-negative integer missing among $G(x) \oplus G(y)$ over all moves. Computing all values takes $O(n^2)$, about $5 \cdot 10^7$ simple steps when symmetric moves are skipped; for long stretches the values even repeat with period 34.

Let $X$ be the XOR of all stretches. A move that turns a stretch of length $L$ into $x$ and $y$ wins exactly when $X \oplus G(L) \oplus G(x) \oplus G(y) = 0$. Test every usable place in $O(1)$ each. If $X = 0$, no move passes the test.

Parity arguments about the number of towels that still fit fail, because this number depends on the moves.`,
    solve: (s) => {
      const pier = s.trim();
      const n = pier.length;
      const known = 400;
      const G = [0];
      for (let L = 1; L <= n; L++) {
        // Dawson's Kayles: the values repeat with period 34 after a short start.
        if (L > known) {
          G.push(G[L - 34]!);
          continue;
        }
        const seen = new Set<number>();
        for (let i = 0; i < L; i++) seen.add(G[Math.max(0, i - 1)]! ^ G[Math.max(0, L - i - 2)]!);
        let g = 0;
        while (seen.has(g)) g++;
        G.push(g);
      }
      const usable = [...pier].map((c, i) => c === '.' && pier[i - 1] !== 'T' && pier[i + 1] !== 'T');
      const runs: number[] = [];
      let run = 0;
      for (let i = 0; i <= n; i++) {
        if (usable[i]) run++;
        else if (run) {
          runs.push(run);
          run = 0;
        }
      }
      const X = runs.reduce((x, L) => x ^ G[L]!, 0);
      let c = 0;
      for (const L of runs) for (let i = 0; i < L; i++) if ((X ^ G[L]! ^ G[Math.max(0, i - 1)]! ^ G[Math.max(0, L - i - 2)]!) === 0) c++;
      return String(c);
    },
    brute: (s) => {
      const memo = new Map<string, number>();
      const wins = (p: string): number => {
        const known = memo.get(p);
        if (known !== undefined) return known;
        let c = 0;
        for (let i = 0; i < p.length; i++) if (p[i] === '.' && p[i - 1] !== 'T' && p[i + 1] !== 'T' && wins(`${p.slice(0, i)}T${p.slice(i + 1)}`) === 0) c++;
        memo.set(p, c);
        return c;
      };
      return String(wins(s.trim()));
    },
    samples: [
      ['...\n', 'Only the middle place wins at once. After a towel at either end the others take the opposite end.'],
      ['....\n', 'Whatever you do, one more towel fits, and then no other.'],
      ['.T.....\n', 'Places 4 to 7 are usable, which is the situation of the second example.'],
    ],
    small: (r) => {
      let p = '';
      const n = r.int(1, 13);
      const dense = r.int(2, 9);
      while (p.length < n) p += !p.endsWith('T') && r.int(0, dense) === 0 ? 'T' : '.';
      return line(p);
    },
    tests: (r) => {
      const make = (n: number, gap: () => number) => {
        let p = '';
        while (p.length < n) p += '.'.repeat(gap()) + 'T';
        return line(p.slice(0, n));
      };
      return ['.\n', 'T\n', '.T.\n', line('.'.repeat(10_000)), line('.'.repeat(9999)), line('.'.repeat(5000) + 'T' + '.'.repeat(4999)), make(10_000, () => r.int(1, 60)), make(9998, () => r.int(1, 5)), make(9000, () => r.int(1, 1500)), make(300, () => r.int(3, 40)), make(10_000, () => 1)];
    },
    ref: String.raw`string s;
cin >> s;
int n = s.size();
vector<int> g(n + 3), seen(1024, -1);
for (int len = 1; len <= n; len++) {
    for (int i = 0; 2 * i <= len; i++) {
        int l = max(0, i - 1), r = max(0, len - i - 2);
        if (i < len) seen[g[l] ^ g[r]] = len;
    }
    while (seen[g[len]] == len) g[len]++;
}
auto ok = [&](int i) { return i >= 0 && i < n && s[i] == '.' && (i == 0 || s[i - 1] != 'T') && (i + 1 == n || s[i + 1] != 'T'); };
vector<int> from(n), len(n);
int all = 0;
for (int i = 0; i < n; i++) {
    if (!ok(i)) continue;
    int j = i;
    while (ok(j)) j++;
    for (int k = i; k < j; k++) from[k] = i, len[k] = j - i;
    all ^= g[j - i];
    i = j;
}
int wins = 0;
for (int i = 0; i < n; i++) {
    if (!len[i]) continue;
    int l = i - from[i], r = len[i] - 1 - l;
    if ((all ^ g[len[i]] ^ g[max(0, l - 1)] ^ g[max(0, r - 1)]) == 0) wins++;
}
cout << wins << '\n';`,
  },
];
