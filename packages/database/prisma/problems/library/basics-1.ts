import { join, nums } from '../kit';
import { line, type LibraryProblem } from './define';

/** String.raw that also accepts escaped backticks. */
const md = (s: TemplateStringsArray) => String.raw(s).replaceAll('\\`', '`');
const words = (s: string) => s.trim().split(/\s+/);
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export const basics1: LibraryProblem[] = [
  {
    slug: 'the-split-flap-board',
    title: 'The split-flap board',
    level: 'easy',
    tags: ['strings', 'implementation'],
    text: md`An old station board shows one character per flap. Every flap carries the same loop of 27 faces in this order: blank (written \`.\`), then \`A\`, \`B\`, ..., \`Z\`, and after \`Z\` comes the blank again. Flaps can only turn **forwards**, one face per second.

When the text changes, all flaps that show a wrong character start turning at the same moment, and each one stops as soon as it shows the right character. After how many seconds is the whole board still, and how many flaps are turning during the very last second?`,
    input: md`The first line contains the text shown now, the second line the text to show next. Both have the same length and consist of \`A\` to \`Z\` and \`.\`.`,
    output: 'Two integers: the number of seconds and the number of flaps that turn in the last second. If nothing has to turn, print `0 0`.',
    limits: String.raw`- The length of the texts is between $1$ and $3 \cdot 10^4$`,
    editorial: md`Number the faces from 0 (blank) to 26 (\`Z\`). A flap that goes from face $x$ to face $y$ needs $(y - x) \bmod 27$ seconds. The flaps do not wait for each other, so the board is still after the **largest** of these times, and the flaps that turn in the last second are exactly those that need this largest time.

Two details decide the verdict. The difference can be negative, and in many languages the remainder is then negative as well, so compute $(y - x + 27) \bmod 27$. And when the largest time is 0, every flap "ties" for it although none of them turns, so this case has to print \`0 0\`.

Taking the shorter way round, $\min(d, 27 - d)$, is the usual misreading: these flaps never turn back. One pass over the text is enough, so the running time is $O(n)$.`,
    solve: (s) => {
      const loop = '.ABCDEFGHIJKLMNOPQRSTUVWXYZ.';
      const [a, b] = words(s) as [string, string];
      let turning = [...a].map((c, i) => [c, b[i]!] as const).filter(([x, y]) => x !== y);
      let [seconds, last] = [0, 0];
      while (turning.length) {
        seconds++;
        last = turning.length;
        turning = turning.map(([x, y]) => [loop[loop.indexOf(x) + 1]!, y] as const).filter(([x, y]) => x !== y);
      }
      return `${seconds} ${last}`;
    },
    samples: [
      ['ROME.\nPARIS\n', 'The flaps need 25, 13, 5, 4 and 19 seconds, so only the first one turns in second 25.'],
      ['B.A\nAZ.\n', 'All three flaps need 26 seconds.'],
    ],
    small: (r) => {
      const n = r.int(1, 5);
      const abc = r.pick(['.AZ', '.ABCDEFGHIJKLMNOPQRSTUVWXYZ']);
      return `${r.string(n, abc)}\n${r.string(n, abc)}\n`;
    },
    tests: (r) => {
      const all = '.ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      const n = 30_000;
      const same = r.string(n, all);
      return [
        '.\n.\n', 'Z\n.\n', 'A\nZ\n', 'HELLO\nHELLO\n', 'AAAB\nAAAA\n',
        `${same}\n${same.slice(0, -1)}${same.endsWith('Q') ? 'R' : 'Q'}\n`,
        `${r.string(n, all)}\n${r.string(n, all)}\n`,
        `${r.string(n, 'ABC')}\n${r.string(n, 'DEF')}\n`,
      ];
    },
    ref: String.raw`string a, b;
cin >> a >> b;
auto face = [](char c) { return c == '.' ? 0 : c - 'A' + 1; };
int best = 0, cnt = 0;
for (size_t i = 0; i < a.size(); i++) {
    int d = (face(b[i]) - face(a[i]) + 27) % 27;
    if (d > best) best = d, cnt = 0;
    if (d == best && d > 0) cnt++;
}
cout << best << ' ' << cnt << '\n';`,
  },
  {
    slug: 'between-two-flashes',
    title: 'Between two flashes',
    level: 'easy',
    tags: ['strings', 'arrays'],
    text: md`A lighthouse repeats the same programme all night long, without a pause between one round and the next. The programme is written as a string with one character per second: \`#\` when the lamp is lit and \`.\` when it is dark.

A sailor wants to know the longest time, in seconds, that she can be left in the dark without a break.`,
    input: 'One line with the programme.',
    output: md`The length of the longest unbroken darkness: \`0\` if the lamp is never dark, and \`-1\` if it is never lit.`,
    limits: String.raw`- The programme has between $1$ and $5 \cdot 10^4$ characters`,
    editorial: md`Inside one round this is the longest run of dots. But the end of a round is followed by its beginning, so dots at the end and dots at the start belong to the same darkness: \`..#.\` has a darkness of 3 seconds, not 2.

An easy way to deal with a loop is to write the programme down twice and to look for the longest run in the doubled string. Any darkness crosses the border between two rounds at most once, because every round contains at least one flash, so two copies are enough. Without any flash the darkness never ends and the doubled string would report $2n$, which is why \`-1\` is checked first.

Another way: start reading right after some flash and go once around. Then no run is cut at all. Both take $O(n)$. Adding the leading and trailing dots by hand also works, but it is easy to forget to compare the sum with the runs in the middle.`,
    solve: (s) => {
      const p = s.trim();
      if (!p.includes('#')) return '-1';
      return String(Math.max(...(p + p).split('#').map((d) => d.length)));
    },
    samples: [
      ['..#...#..\n', 'The two dots at the end run into the two at the start of the next round.'],
      ['##\n'],
    ],
    small: (r) => `${r.string(r.int(1, 9), r.pick(['.#', '...#', '##.']))}\n`,
    tests: (r) => {
      const n = 50_000;
      return [
        '#\n', '.\n', '......\n', '.#\n', '#....#\n', '..#.....#..\n',
        `${r.string(n, '.#')}\n`, `${r.string(n, `${'.'.repeat(400)}#`)}\n`, `${'.'.repeat(n)}\n`, `${'.'.repeat(24_000)}#${'.'.repeat(25_999)}\n`,
      ];
    },
    ref: String.raw`string s;
cin >> s;
int n = s.size();
size_t first = s.find('#');
if (first == string::npos) {
    cout << -1 << '\n';
    return 0;
}
int best = 0, run = 0;
for (int k = 1; k <= n; k++) {
    if (s[(first + k) % n] == '.') best = max(best, ++run);
    else run = 0;
}
cout << best << '\n';`,
  },
  {
    slug: 'whose-flag-fell',
    title: 'Whose flag fell?',
    level: 'easy',
    tags: ['simulation', 'arrays'],
    text: md`Two chess players start with $T$ seconds each on the clock. White makes the first move and then they alternate. While a player thinks, only that player's clock runs. After every completed move the player who made it gets $d$ extra seconds.

A player whose move takes **more** seconds than are left on their clock loses on the spot; using up exactly the time that is left is still fine. The game ends right there, even if the record contains more moves.

Who ran out of time, and on which move?`,
    input: String.raw`The first line contains $n$, $T$ and $d$. The second line contains $t_1, \dots, t_n$, where $t_i$ is the number of seconds spent on move $i$. White makes moves $1, 3, 5, \dots$ and Black makes moves $2, 4, 6, \dots$`,
    output: md`If somebody runs out of time, print \`White\` or \`Black\` (the player who lost) and the number of the move. Otherwise print the seconds left for White and for Black after the last move.`,
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $1 \le T \le 10^9$, $0 \le d \le 10^6$
- $0 \le t_i \le 10^6$`,
    editorial: String.raw`Keep two numbers, one clock per player, and play the moves in order. For move $i$ choose the clock by the parity of $i$, compare $t_i$ with it, and only then subtract $t_i$ and add $d$.

The order of these steps is the whole problem. If the bonus is added before the comparison, a player is saved by seconds that they did not have yet. If the comparison is $t_i \ge$ clock, a player who uses exactly the remaining time loses unfairly. And the game must stop at the first failure: a later move by the opponent does not matter any more.

The clocks stay below $10^9 + 3 \cdot 10^4 \cdot 10^6 = 3.1 \cdot 10^{10}$, which does not fit into 32 bits. The simulation takes $O(n)$.`,
    solve: (s) => {
      const [n, T, d, ...t] = nums(s) as [number, number, number, ...number[]];
      // Move j (from 0) of a player fails when all their thinking so far exceeds T + j * d.
      const look = (first: number) => {
        let used = 0;
        let j = 0;
        for (let i = first; i < n; i += 2, j++) {
          used += t[i]!;
          if (used > T + j * d) return { at: i + 1, left: 0 };
        }
        return { at: Infinity, left: T + j * d - used };
      };
      const [w, b] = [look(0), look(1)];
      if (w.at < b.at) return `White ${w.at}`;
      if (b.at < Infinity) return `Black ${b.at}`;
      return `${w.left} ${b.left}`;
    },
    samples: [
      ['6 10 2\n7 3 5 10 1 1\n', 'White has 10, then 3 + 2 = 5, then 0 + 2 = 2 seconds. Black has 10, then 7 + 2 = 9, and move 4 needs 10.'],
      ['3 5 0\n5 1 0\n', 'White uses exactly the time that is left and stays in the game.'],
    ],
    small: (r) => {
      const n = r.int(1, 8);
      return line(n, r.int(1, 10), r.int(0, 3)) + line(...r.ints(n, 0, 6));
    },
    tests: (r) => {
      const n = 30_000;
      return [
        '1 1 0\n2\n', '1 1 5\n1\n', '2 3 100\n3 4\n', '4 5 1\n5 5 2 1\n', '3 10 5\n10 0 5\n',
        line(n, 1e9, 1e6) + line(...r.ints(n, 0, 1e6)),
        line(n, 1e6, 500_000) + line(...r.ints(n, 0, 1e6)),
        line(n, 1e9, 0) + line(...r.ints(n, 0, 130_000)),
        line(n, 5e8, 100) + line(...Array.from({ length: n }, (_, i) => (i % 2 ? 40_000 : 100))),
      ];
    },
    ref: String.raw`ll n, T, d;
cin >> n >> T >> d;
ll clock[2] = {T, T};
for (int i = 0; i < n; i++) {
    ll t;
    cin >> t;
    if (t > clock[i % 2]) {
        cout << (i % 2 ? "Black " : "White ") << i + 1 << '\n';
        return 0;
    }
    clock[i % 2] += d - t;
}
cout << clock[0] << ' ' << clock[1] << '\n';`,
  },
  {
    slug: 'a-fair-swap-of-stamps',
    title: 'A fair swap of stamps',
    level: 'easy',
    tags: ['hash table', 'greedy'],
    text: String.raw`Ada and Ben collect stamps; stamps with the same number show the same picture. They swap one stamp for one stamp, and a swap is fair when **both** of them receive a picture that they do not own at that moment. Nobody ever gives away the last copy of a picture.

How many fair swaps can they make, one after another?`,
    input: String.raw`The first line contains $n$ and $m$. The second line contains the $n$ stamps of Ada, the third line the $m$ stamps of Ben.`,
    output: 'The largest possible number of fair swaps.',
    limits: String.raw`- $1 \le n, m \le 2 \cdot 10^4$
- The numbers on the stamps are between $1$ and $10^9$`,
    editorial: String.raw`Which stamps can Ada ever give? The picture must be one she owns at least twice and Ben does not own at all. Call the number of such **pictures** $x$, and let $y$ be the same number with the roles exchanged.

Each of these pictures can be used only once: after the swap Ben owns it, so a third or fourth copy is worthless. A swap also creates no new chances, because the stamp somebody receives is a single copy and the other side still owns that picture. So $x$ and $y$ just go down by one with every swap, and the answer is $\min(x, y)$.

Count the copies in two hash maps, then go over the **different** pictures. Counting stamps instead of pictures is the classic mistake: five copies of the same picture allow one swap, not four. The time is $O(n + m)$, or $O(n \log n)$ with sorting.`,
    solve: (s) => {
      const [n, , ...v] = nums(s) as [number, number, ...number[]];
      const count = (xs: number[]) => {
        const m = new Map<number, number>();
        for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1);
        return m;
      };
      const [a, b] = [count(v.slice(0, n)), count(v.slice(n))];
      const spare = (p: Map<number, number>, q: Map<number, number>) => [...p].filter(([x, c]) => c > 1 && !q.has(x)).length;
      return String(Math.min(spare(a, b), spare(b, a)));
    },
    brute: (s) => {
      const [n, , ...v] = nums(s) as [number, number, ...number[]];
      const go = (a: number[], b: number[]): number => {
        let best = 0;
        for (const x of new Set(a)) {
          for (const y of new Set(b)) {
            if (b.includes(x) || a.includes(y) || a.indexOf(x) === a.lastIndexOf(x) || b.indexOf(y) === b.lastIndexOf(y)) continue;
            best = Math.max(best, 1 + go([...a.toSpliced(a.indexOf(x), 1), y], [...b.toSpliced(b.indexOf(y), 1), x]));
          }
        }
        return best;
      };
      return String(go(v.slice(0, n), v.slice(n)));
    },
    samples: [
      ['7 5\n1 1 1 2 2 3 3\n3 4 4 5 5\n', 'Ada can offer pictures 1 and 2 (Ben already has 3), Ben can offer 4 and 5. The third copy of 1 does not help.'],
      ['3 2\n8 8 8\n9 7\n', 'Ben has nothing to spare.'],
    ],
    small: (r) => {
      const [n, m] = [r.int(1, 7), r.int(1, 7)];
      const cut = r.int(1, 6);
      return line(n, m) + line(...r.ints(n, 1, cut)) + line(...r.ints(m, r.int(1, cut), 6));
    },
    tests: (r) => {
      const n = 20_000;
      const make = (a: number[], b: number[]) => line(a.length, b.length) + line(...a) + line(...b);
      return [
        '1 1\n1\n1\n', '2 2\n1 1\n1 1\n', '2 2\n1 1\n2 2\n', '6 2\n5 5 5 5 5 5\n6 6\n', '4 5\n1 1 2 2\n2 3 3 3 3\n',
        make(r.ints(n, 1, 14_000), r.ints(n, 7000, 21_000)),
        make(r.ints(n, 1, 10_000), r.ints(n, 10_001, 17_000)),
        make(r.ints(n, 1, 1e9), r.ints(n, 1, 1e9)),
        make(Array.from({ length: n }, (_, i) => 1e9 - (i >> 1)), Array.from({ length: n }, (_, i) => 1 + (i >> 1))),
      ];
    },
    ref: String.raw`int n, m;
cin >> n >> m;
vector<int> a(n), b(m);
for (auto &x : a) cin >> x;
for (auto &x : b) cin >> x;
sort(a.begin(), a.end());
sort(b.begin(), b.end());
auto spare = [](const vector<int> &p, const vector<int> &q) {
    int c = 0;
    for (size_t i = 0; i + 1 < p.size(); i++)
        if (p[i] == p[i + 1] && (i == 0 || p[i - 1] != p[i]) && !binary_search(q.begin(), q.end(), p[i])) c++;
    return c;
};
cout << min(spare(a, b), spare(b, a)) << '\n';`,
  },
  {
    slug: 'night-shift-pay',
    title: 'Night shift pay',
    level: 'easy',
    tags: ['parsing', 'simulation', 'implementation'],
    text: md`A hospital pays by the minute, and every minute between \`22:00\` and \`06:00\` counts **double**. A shift is written with its start and its end on a 24-hour clock. If the end is earlier on the clock than the start, the shift ended on the next day.

A nurse hands in the list of all shifts of the month. How many paid minutes is that in total?`,
    input: md`The first line contains $n$. Each of the next $n$ lines contains the start and the end of a shift in the form \`HH:MM HH:MM\`, with hours from \`00\` to \`23\`. Start and end are never equal, so every shift is shorter than 24 hours.`,
    output: 'The number of paid minutes.',
    limits: String.raw`- $1 \le n \le 2000$`,
    editorial: md`Turn each time into minutes since midnight. If the end is smaller than the start, add 1440 to it. Then walk through the minutes $m$ from start to end (without the end itself) and add 2 when the clock time $m \bmod 1440$ is before 360 or at least 1320, and 1 otherwise. That is at most $2000 \cdot 1440$ steps.

The walk avoids the real difficulty, which is the number of cases: a shift can lie inside the night, contain a whole night, or touch two different nights, as \`05:00 23:00\` does. Formulas that subtract one overlap usually forget that last one.

If the list were much longer, a prefix sum over the 2880 minutes of two days would answer every shift with a single subtraction: let $P_m$ be the pay for the first $m$ minutes, then a shift costs $P_{end} - P_{start}$.`,
    solve: (s) => {
      const [, ...t] = words(s);
      const at = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3));
      let paid = 0;
      for (let i = 0; i < t.length; i += 2) {
        const a = at(t[i]!);
        let b = at(t[i + 1]!);
        if (b < a) b += 1440;
        paid += b - a;
        // Nights as intervals on a two-day axis.
        for (const [x, y] of [[0, 360], [1320, 1800], [2760, 2880]] as const) paid += Math.max(0, Math.min(b, y) - Math.max(a, x));
      }
      return String(paid);
    },
    samples: [
      ['2\n20:30 23:00\n05:50 06:10\n', 'The first shift has 90 normal and 60 double minutes, the second one 10 of each: $210 + 30$.'],
      ['1\n21:00 07:00\n', 'One hour, a whole night that counts double, and one more hour.'],
    ],
    small: (r) => {
      const n = r.int(1, 3);
      return line(n) + Array.from({ length: n }, () => {
        const a = r.int(0, 1439);
        return `${hhmm(a)} ${hhmm((a + r.int(1, 1439)) % 1440)}\n`;
      }).join('');
    },
    tests: (r) => {
      const make = (n: number, len: () => number) => line(n) + Array.from({ length: n }, () => {
        const a = r.int(0, 1439);
        return `${hhmm(a)} ${hhmm((a + len()) % 1440)}\n`;
      }).join('');
      return [
        '1\n22:00 06:00\n', '1\n06:00 22:00\n', '1\n05:00 23:00\n', '1\n00:00 23:59\n', '1\n12:01 12:00\n', '2\n23:59 00:00\n00:00 00:01\n', '1\n03:00 02:59\n',
        make(2000, () => r.int(1, 1439)), make(2000, () => r.int(1, 30)), make(2000, () => r.int(1300, 1439)),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<ll> p(2881);
for (int m = 0; m < 2880; m++) {
    int h = m / 60 % 24;
    p[m + 1] = p[m] + (h >= 22 || h < 6 ? 2 : 1);
}
ll total = 0;
while (n--) {
    int h1, m1, h2, m2;
    char c;
    cin >> h1 >> c >> m1 >> h2 >> c >> m2;
    int a = h1 * 60 + m1, b = h2 * 60 + m2;
    if (b < a) b += 1440;
    total += p[b] - p[a];
}
cout << total << '\n';`,
  },
  {
    slug: 'hidden-in-the-group-photo',
    title: 'Hidden in the group photo',
    level: 'easy',
    tags: ['arrays'],
    text: String.raw`A choir stands in a single line. One camera is placed at the left end and another one at the right end, both looking along the line. A camera sees a singer only if that singer is **strictly taller** than everybody between the camera and the singer.

How many singers appear in neither picture?`,
    input: String.raw`The first line contains $n$. The second line contains the heights $h_1, \dots, h_n$ from left to right.`,
    output: 'The number of singers whom no camera sees.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $1 \le h_i \le 10^9$`,
    editorial: String.raw`The left camera sees singer $i$ exactly when $h_i$ is larger than the maximum of $h_1, \dots, h_{i-1}$. So one pass from the left with a running maximum finds everybody in the first picture, and a pass from the right does the same for the second picture. Mark the singers in both passes and count those without a mark. This takes $O(n)$.

Adding the two counts and subtracting them from $n$ needs care, because somebody can be in both pictures. That can only be a singer of the greatest height: a shorter one has a tallest singer on one side who hides them from that camera. If the greatest height occurs once, that singer is counted twice. If it occurs several times, the left camera sees the first of them, the right camera the last, and nobody is counted twice.

Comparing every singer with everybody else takes $O(n^2)$ steps, about $10^9$, and is too slow.`,
    solve: (s) => {
      const [n, ...h] = nums(s) as [number, ...number[]];
      const seen = new Uint8Array(n);
      for (let i = 0, top = 0; i < n; i++) if (h[i]! > top) [seen[i], top] = [1, h[i]!];
      for (let i = n - 1, top = 0; i >= 0; i--) if (h[i]! > top) [seen[i], top] = [1, h[i]!];
      return String(seen.filter((x) => x === 0).length);
    },
    brute: (s) => {
      const [, ...h] = nums(s);
      return String(h.filter((x, i) => h.slice(0, i).some((y) => y >= x) && h.slice(i + 1).some((y) => y >= x)).length);
    },
    samples: [
      ['7\n3 5 4 5 2 2 1\n', 'The left camera sees 3 and the first 5. The right camera sees 1, the last 2 and the second 5. The 4 and the first 2 are hidden.'],
      ['3\n1 9 1\n'],
    ],
    small: (r) => {
      const n = r.int(1, 9);
      return line(n) + line(...r.ints(n, 1, r.int(1, 8)));
    },
    tests: (r) => {
      const n = 30_000;
      const hill = Array.from({ length: n }, (_, i) => Math.min(i, n - 1 - i) + 1);
      return [
        '1\n5\n', '2\n4 4\n', '5\n2 2 2 2 2\n', '5\n5 1 2 3 5\n', '6\n1 2 3 4 5 6\n',
        line(n) + line(...hill), line(n) + line(...hill.map((x) => n - x)), line(n) + line(...r.ints(n, 1, 1e9)), line(n) + line(...r.ints(n, 1, 3)),
        line(n) + line(...Array.from({ length: n }, (_, i) => n - i)),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<int> h(n);
for (auto &x : h) cin >> x;
int seen = 0, top = 0;
for (int x : h) if (x > top) top = x, seen++;
int tallest = top, copies = count(h.begin(), h.end(), tallest);
top = 0;
for (int i = n - 1; i >= 0; i--) if (h[i] > top) top = h[i], seen++;
cout << n - (seen - (copies == 1)) << '\n';`,
  },
  {
    slug: 'the-radio-dial',
    title: 'The radio dial',
    level: 'easy',
    tags: ['arrays', 'greedy'],
    text: String.raw`The tuning dial of a radio is a circle with $m$ marks, numbered $0$ to $m - 1$; mark $m - 1$ is next to mark $0$. Turning from one mark to a neighbouring one costs one click, in either direction.

Nora has a list of stations that she wants to hear in the given order, and she always turns the shorter way. The dial already points at the first station that she is going to hear. Today she has time to **leave out at most one** station of the list, whichever she likes. What is the smallest total number of clicks?`,
    input: String.raw`The first line contains $n$ and $m$. The second line contains the marks $s_1, \dots, s_n$ of the stations in the order of the list.`,
    output: 'The smallest possible number of clicks.',
    limits: String.raw`- $2 \le n \le 3 \cdot 10^4$
- $2 \le m \le 10^9$
- $0 \le s_i < m$`,
    editorial: String.raw`With $x = |a - b|$, the way between marks $a$ and $b$ costs $c(a, b) = \min(x, m - x)$. Let $S$ be the cost of the full list.

Leaving out station $i$ in the middle removes two legs and adds one: it saves $c(s_{i-1}, s_i) + c(s_i, s_{i+1}) - c(s_{i-1}, s_{i+1})$. A detour is never shorter than the direct way, so this is never negative. Leaving out the first or the last station removes just one leg, because the dial starts at the first station that is heard. The answer is $S$ minus the largest saving, found in $O(n)$.

Recomputing the total for each candidate costs $O(n^2)$ and is too slow. Dropping the station with the longest leg is wrong: if the next station lies even further in the same direction, nothing is saved. The total can reach $3 \cdot 10^4 \cdot 5 \cdot 10^8$, so use 64 bits.`,
    solve: (s) => {
      const [n, m, ...a] = nums(s) as [number, number, ...number[]];
      const c = (i: number, j: number) => Math.min(Math.abs(a[i]! - a[j]!), m - Math.abs(a[i]! - a[j]!));
      // Cheapest way to be at station i with nothing left out yet, or with one station left out.
      let [none, one] = [0, Infinity];
      let before = 0;
      for (let i = 1; i < n; i++) {
        const skip = i === 1 ? 0 : before + c(i - 2, i);
        [before, one, none] = [none, Math.min(one + c(i - 1, i), skip), none + c(i - 1, i)];
      }
      return String(Math.min(none, one, before));
    },
    brute: (s) => {
      const [, m, ...a] = nums(s) as [number, number, ...number[]];
      const cost = (b: number[]) => b.slice(1).reduce((t, x, i) => t + Math.min(Math.abs(x - b[i]!), m - Math.abs(x - b[i]!)), 0);
      return String(Math.min(cost(a), ...a.map((_, i) => cost(a.filter((__, j) => j !== i)))));
    },
    samples: [
      ['4 100\n95 5 50 10\n', 'The full list costs $10 + 45 + 40$. Without the station at 50 it costs $10 + 5$.'],
      ['2 10\n3 8\n', 'Leave out either station and the dial never moves.'],
    ],
    small: (r) => {
      const [n, m] = [r.int(2, 7), r.int(2, 12)];
      return line(n, m) + line(...r.ints(n, 0, m - 1));
    },
    tests: (r) => {
      const n = 30_000;
      const near = (x: number) => Array.from({ length: n }, (_, i) => (i === x ? 5e8 : i % 50));
      return [
        '2 2\n0 1\n', '3 7\n0 3 6\n', '3 10\n9 0 1\n', '4 10\n0 5 5 5\n', '5 11\n4 4 4 4 4\n',
        line(n, 1e9) + line(...near(0)), line(n, 1e9) + line(...near(n - 1)), line(n, 1e9) + line(...near(12_345)),
        line(n, 1e9) + line(...r.ints(n, 0, 1e9 - 1)), line(n, 999_999_999) + line(...Array.from({ length: n }, (_, i) => (i % 2) * 499_999_999)),
      ];
    },
    ref: String.raw`ll n, m;
cin >> n >> m;
vector<ll> a(n);
for (auto &x : a) cin >> x;
auto c = [&](ll x, ll y) { return min(abs(x - y), m - abs(x - y)); };
ll sum = 0, save = max(c(a[0], a[1]), c(a[n - 2], a[n - 1]));
for (int i = 1; i < n; i++) sum += c(a[i - 1], a[i]);
for (int i = 1; i + 1 < n; i++) save = max(save, c(a[i - 1], a[i]) + c(a[i], a[i + 1]) - c(a[i - 1], a[i + 1]));
cout << sum - save << '\n';`,
  },
  {
    slug: 'cut-and-flip',
    title: 'Cut and flip',
    level: 'medium',
    tags: ['simulation', 'implementation', 'arrays'],
    text: md`A magician holds a deck of $n$ cards, numbered $1$ to $n$ from top to bottom, and does two things over and over:

- \`C k\`: cut. The top $k$ cards are taken off as a block and put **below** the rest, in the same order.
- \`F\`: flip. The whole deck is turned over, so the order of the cards is reversed.

What does the deck look like at the end?`,
    input: md`The first line contains $n$ and $q$. Each of the next $q$ lines contains an operation, either \`C k\` or \`F\`.`,
    output: 'The cards from top to bottom, separated by spaces.',
    limits: String.raw`- $2 \le n \le 10^5$
- $1 \le q \le 5 \cdot 10^4$
- $1 \le k < n$`,
    editorial: String.raw`Moving real cards costs $O(n)$ per operation, up to $5 \cdot 10^9$ in total. Instead, imagine the cards on a circle. A cut does not change the circle at all: it only changes where the reading starts. A flip does not change it either: it only changes the direction of reading. So the state of the deck is just two values, the card $p$ on top (from 0) and a direction $d = \pm 1$, and the $i$-th card is $(p + d \cdot i) \bmod n$.

A cut by $k$ makes the $k$-th card the new top: $p \leftarrow p + dk$. After a flip the old bottom card is on top, which is $p + d(n - 1) \equiv p - d$, and the direction changes sign: $p \leftarrow p - d$, $d \leftarrow -d$.

The usual errors are to forget that a cut goes the other way while the deck is flipped, and to be off by one at a flip. Print the deck once at the end: $O(n + q)$. Take the remainder after each step and keep it non-negative.`,
    solve: (s) => {
      const [head, ...ops] = s.trim().split('\n') as [string, ...string[]];
      const n = nums(head)[0]!;
      // Follow two cards by their positions; together they determine the whole circle.
      let [x, y] = [0, 1];
      for (const o of ops) {
        if (o === 'F') [x, y] = [n - 1 - x, n - 1 - y];
        else {
          const k = Number(o.slice(2));
          x = x < k ? x + n - k : x - k;
          y = y < k ? y + n - k : y - k;
        }
      }
      const deck = Array<number>(n);
      const step = y - x + n;
      for (let c = 0; c < n; c++) deck[(x + c * step) % n] = c + 1;
      return join(deck);
    },
    brute: (s) => {
      const [head, ...ops] = s.trim().split('\n') as [string, ...string[]];
      let deck = Array.from({ length: nums(head)[0]! }, (_, i) => i + 1);
      for (const o of ops) deck = o === 'F' ? deck.reverse() : [...deck.slice(Number(o.slice(2))), ...deck.slice(0, Number(o.slice(2)))];
      return join(deck);
    },
    samples: [
      ['5 3\nC 2\nF\nC 1\n', 'The deck goes from 1 2 3 4 5 to 3 4 5 1 2, then to 2 1 5 4 3 and finally to 1 5 4 3 2.'],
      ['3 2\nF\nF\n'],
    ],
    small: (r) => {
      const [n, q] = [r.int(2, 7), r.int(1, 7)];
      return line(n, q) + Array.from({ length: q }, () => (r.int(0, 2) ? `C ${r.int(1, n - 1)}\n` : 'F\n')).join('');
    },
    tests: (r) => {
      const make = (n: number, q: number, flip: number) => line(n, q) + Array.from({ length: q }, () => (r.next() < flip ? 'F\n' : `C ${r.int(1, n - 1)}\n`)).join('');
      return [
        '2 1\nF\n', '2 3\nC 1\nF\nC 1\n', '7 2\nF\nC 6\n', '4 4\nC 3\nC 3\nC 3\nC 3\n',
        make(1000, 1000, 0.5), make(100_000, 50_000, 0.3), make(5000, 20_000, 0), make(99_989, 20_000, 0.05), make(100_000, 49_999, 1),
      ];
    },
    ref: String.raw`ll n, q;
cin >> n >> q;
ll p = 0, d = 1;
while (q--) {
    char c;
    cin >> c;
    if (c == 'C') {
        ll k;
        cin >> k;
        p += d * k;
    } else {
        p -= d;
        d = -d;
    }
    p = (p % n + n) % n;
}
for (ll i = 0; i < n; i++) cout << ((p + d * i) % n + n) % n + 1 << " \n"[i == n - 1];`,
  },
  {
    slug: 'earworm',
    title: 'Caught by an earworm',
    level: 'medium',
    tags: ['two pointers', 'sliding window', 'hash table'],
    text: String.raw`A shop plays a list of $n$ songs, one after the other. A customer comes in at the start of some song and leaves at the end of the same song or a later one, so a visit is a stretch of consecutive songs. The customer goes home with an earworm if **some** song was played at least $k$ times during the visit.

How many of the $\frac{n(n+1)}{2}$ possible visits end with an earworm?`,
    input: String.raw`The first line contains $n$ and $k$. The second line contains the songs $a_1, \dots, a_n$; equal numbers mean the same song.`,
    output: 'The number of visits that end with an earworm.',
    limits: String.raw`- $1 \le k \le n \le 10^5$
- $1 \le a_i \le 10^9$`,
    editorial: String.raw`If a visit causes an earworm, then every longer visit that contains it does so too. So for a fixed last song $r$ there is a border $b_r$: the visit $[l, r]$ is bad exactly when $l \le b_r$, and $b_r$ never moves left as $r$ grows. The answer is the sum of all $b_r$ (with songs numbered from 1, and 0 if no start works).

To find the border, remember the positions of each song. When song $r$ is the $j$-th play of its kind and $j \ge k$, the play number $j - k + 1$ is the latest start that catches $k$ plays of it. Thus $b_r$ is the maximum of $b_{r-1}$ and that position. The same border comes out of two pointers with a count for each song: move the left end forward while the new song still occurs $k$ times.

Counting separately for each song and adding up is wrong, since one visit may contain several earworms. Trying all visits is $O(n^2)$; this is $O(n)$ with a hash map. The answer can exceed 32 bits.`,
    solve: (s) => {
      const [n, k, ...a] = nums(s) as [number, number, ...number[]];
      // Count the harmless visits and subtract them.
      const count = new Map<number, number>();
      let [l, calm] = [0, 0];
      for (let r = 0; r < n; r++) {
        count.set(a[r]!, (count.get(a[r]!) ?? 0) + 1);
        while (count.get(a[r]!)! >= k) {
          count.set(a[l]!, count.get(a[l]!)! - 1);
          l++;
        }
        calm += r - l + 1;
      }
      return String((n * (n + 1)) / 2 - calm);
    },
    brute: (s) => {
      const [n, k, ...a] = nums(s) as [number, number, ...number[]];
      let bad = 0;
      for (let l = 0; l < n; l++) for (let r = l; r < n; r++) if (a.slice(l, r + 1).some((x, _, w) => w.filter((y) => y === x).length >= k)) bad++;
      return String(bad);
    },
    samples: [
      ['5 2\n4 7 4 7 9\n', 'The bad visits are songs 1 to 3, 1 to 4, 1 to 5, 2 to 4 and 2 to 5.'],
      ['3 1\n1 2 3\n', 'One play is enough, so all six visits count.'],
    ],
    small: (r) => {
      const n = r.int(1, 9);
      return line(n, r.int(1, Math.min(n, 4))) + line(...r.ints(n, 1, r.int(1, 4)));
    },
    tests: (r) => {
      const n = 100_000;
      const make = (k: number, a: number[]) => line(a.length, k) + line(...a);
      return [
        '1 1\n1\n', '4 4\n2 2 2 2\n', '4 4\n2 2 1 2\n', '6 2\n1 2 3 1 2 3\n', make(2, r.ints(5000, 1, 1e9)), make(150, r.ints(n, 1, 900)), make(50_000, r.ints(n, 1, 2)),
        make(1, r.ints(n, 1, 9)), make(2, Array.from({ length: 30_000 }, (_, i) => (i % 15_000) + 1)),
      ];
    },
    ref: String.raw`int n, k;
cin >> n >> k;
map<int, vector<int>> at;
ll ans = 0, border = 0;
for (int i = 1; i <= n; i++) {
    int x;
    cin >> x;
    auto &v = at[x];
    v.push_back(i);
    if ((int)v.size() >= k) border = max<ll>(border, v[v.size() - k]);
    ans += border;
}
cout << ans << '\n';`,
  },
  {
    slug: 'find-the-chorus',
    title: 'Find the chorus',
    level: 'hard',
    tags: ['hashing', 'binary search', 'strings'],
    text: String.raw`A song is written as a string, one letter per note. Its chorus is a passage that is sung at least $k$ times. Two performances of the chorus cannot share a note: they must **not overlap**.

How long can the chorus be?`,
    input: String.raw`The first line contains $k$. The second line contains the song, a string $s$ of lowercase letters.`,
    output: String.raw`The greatest length of a string that occurs in $s$ at least $k$ times without overlaps, or $0$ if there is none.`,
    limits: String.raw`- $2 \le k \le |s|$
- $2 \le |s| \le 2 \cdot 10^4$`,
    editorial: String.raw`If a passage of length $L$ can be placed $k$ times without overlaps, so can its first $L - 1$ notes. So the property is monotone and we can binary search the length.

For a fixed $L$, all passages of that length have to be grouped by content. A rolling hash gives each one a number in $O(1)$. Go through the starting points from left to right and store, for each hash, where its last **counted** performance started and how many were counted. A new performance at $i$ counts if $i$ is at least $L$ after the last one. Taking each performance as early as possible is optimal, because it leaves the most room for the next ones.

This is $O(n)$ per length with a hash map, $O(n \log n)$ in total. Counting all occurrences without looking at overlaps is the tempting mistake: in \`aaaa\` the passage \`aaa\` occurs twice, but it can be sung only once. Use a modulus near $2^{61}$ or two smaller ones, since 32-bit hashes are likely to collide among $2 \cdot 10^4$ passages repeated over many tests. Polynomials modulo $2^{64}$ fail on Thue-Morse strings.`.replaceAll('\\`', '`'),
    solve: (s) => {
      const [ks, t] = words(s) as [string, string];
      const [k, n] = [Number(ks), t.length];
      // Exact ranks of all passages of length 1, 2, 4, ... instead of hashes.
      const ranks: Int32Array[] = [Int32Array.from(t, (c) => c.charCodeAt(0) - 97)];
      for (let w = 1; 2 * w <= n; w *= 2) {
        const p = ranks.at(-1)!;
        const ids = new Map<number, number>();
        const q = new Int32Array(n - 2 * w + 1);
        for (let i = 0; i < q.length; i++) {
          const key = p[i]! * 65_536 + p[i + w]!;
          if (!ids.has(key)) ids.set(key, ids.size);
          q[i] = ids.get(key)!;
        }
        ranks.push(q);
      }
      const fits = (L: number) => {
        const j = 31 - Math.clz32(L);
        const p = ranks[j]!;
        const shift = L - (1 << j);
        const seen = new Map<number, [number, number]>();
        for (let i = 0; i + L <= n; i++) {
          const key = p[i]! * 65_536 + p[i + shift]!;
          const e = seen.get(key);
          if (!e) seen.set(key, [i, 1]);
          else if (i - e[0] >= L) {
            e[0] = i;
            if (++e[1] >= k) return true;
          }
        }
        return false;
      };
      let [lo, hi] = [0, Math.floor(n / k)];
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (fits(mid)) lo = mid;
        else hi = mid - 1;
      }
      return String(lo);
    },
    brute: (s) => {
      const [ks, t] = words(s) as [string, string];
      let best = 0;
      for (let i = 0; i < t.length; i++) {
        for (let j = i + 1; j <= t.length; j++) if (t.split(t.slice(i, j)).length - 1 >= Number(ks)) best = Math.max(best, j - i);
      }
      return String(best);
    },
    samples: [
      ['2\nlalalatralala\n', 'The passage "alala" is sung at notes 2 to 6 and again at notes 9 to 13.'],
      ['3\naaaaaaaa\n', 'Three performances of "aa" fit into eight notes, but not three of "aaa".'],
    ],
    small: (r) => {
      const n = r.int(2, 14);
      return `${r.int(2, Math.min(n, 4))}\n${r.string(n, r.pick(['a', 'ab', 'ab', 'abc']))}\n`;
    },
    tests: (r) => {
      const n = 20_000;
      let fib = 'a';
      for (let prev = 'b'; fib.length < n; ) [prev, fib] = [fib, fib + prev];
      const block = r.string(3000, 'abcdefghijklmnopqrstuvwxyz');
      const gap = () => r.string(1000, 'abcdefghijklmnopqrstuvwxyz');
      let thue = 'a';
      while (thue.length < 16_384) thue += thue.replace(/[ab]/g, (c) => (c === 'a' ? 'b' : 'a'));
      return [
        '2\nab\n', '2\naa\n', '3\naabaa\n', '5\nabcde\n', `2\n${'a'.repeat(n)}\n`, `7\n${'a'.repeat(n - 1)}\n`,
        `2\n${fib.slice(0, n)}\n`, `3\n${gap()}${block}${gap()}${block}${gap()}${block}${gap()}\n`, `2\n${r.string(n, 'ab')}\n`,
        `4\n${r.string(n, 'abcdefghijklmnopqrstuvwxyz')}\n`, `2\n${thue}\n`, `100\n${'abc'.repeat(6666)}\n`,
      ];
    },
    helpers: String.raw`using ull = unsigned long long;
const ull MOD = (1ULL << 61) - 1;
ull mul(ull a, ull b) {
    __uint128_t t = (__uint128_t)a * b;
    ull r = (ull)(t & MOD) + (ull)(t >> 61);
    return r >= MOD ? r - MOD : r;
}`,
    ref: String.raw`int k;
string s;
cin >> k >> s;
int n = s.size();
const ull B = 911382323ULL * 1000003ULL + 7;
vector<ull> h(n + 1), p(n + 1, 1);
for (int i = 0; i < n; i++) {
    h[i + 1] = (mul(h[i], B) + s[i]) % MOD;
    p[i + 1] = mul(p[i], B);
}
auto fits = [&](int L) {
    unordered_map<ull, pair<int, int>> seen;
    seen.reserve(2 * n);
    for (int i = 0; i + L <= n; i++) {
        ull v = (h[i + L] + MOD - mul(h[i], p[L])) % MOD;
        auto [it, fresh] = seen.try_emplace(v, i, 1);
        if (!fresh && i - it->second.first >= L) {
            it->second.first = i;
            if (++it->second.second >= k) return true;
        }
    }
    return false;
};
int lo = 0, hi = n / k;
while (lo < hi) {
    int m = (lo + hi + 1) / 2;
    if (fits(m)) lo = m;
    else hi = m - 1;
}
cout << lo << '\n';`,
  },
];
