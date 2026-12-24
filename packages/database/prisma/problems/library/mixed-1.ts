import { join, nums, type Rng } from '../kit';
import { line, type LibraryProblem } from './define';

/** String.raw in which \` stands for a backtick. */
const md = (t: TemplateStringsArray) => t.raw[0]!.replaceAll('\\`', '`');
const shuffle = <T>(r: Rng, xs: T[]): T[] => {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = r.int(0, i);
    [xs[i], xs[j]] = [xs[j]!, xs[i]!];
  }
  return xs;
};

const MORSE: Record<string, string> = Object.fromEntries(
  'A .- B -... C -.-. D -.. E . F ..-. G --. H .... I .. J .--- K -.- L .-.. M -- N -. O --- P .--. Q --.- R .-. S ... T - U ..- V ...- W .-- X -..- Y -.-- Z --..'
    .split(' ')
    .flatMap((x, i, all) => (i % 2 ? [] : [[x, all[i + 1]!]])),
);

export const mixed1: LibraryProblem[] = [
  {
    slug: 'whose-serve-is-it',
    title: 'Whose serve is it?',
    level: 'easy',
    tags: ['math', 'implementation'],
    text: String.raw`Two table tennis players, A and B, keep forgetting who has to serve. The rules are simple:

- In each game one player serves the first two points, the other one the next two, and so on in turns of two.
- As soon as **both** players have at least 10 points, they serve one point each in turns. The player whose turn is next at 10:10 starts.
- The player who served first in one game receives first in the next one.

You know who served the very first point of the match. Who serves the next point?`,
    input: String.raw`The first line contains the number of questions $q$. Each of the next $q$ lines contains a letter, the player who served first in game 1, followed by three integers: the number $g$ of the current game and the points $a$ and $b$ of A and B in this game.`,
    output: 'For each question one line with `A` or `B`.',
    limits: String.raw`- $1 \le q \le 10^4$
- $1 \le g \le 7$
- $0 \le a, b \le 1000$
- The game is not over: nobody has 11 or more points with a lead of at least 2`,
    editorial: String.raw`Only the number of points already played in this game matters, $t = a + b$, not who won them.

While $t < 20$ the serves come in blocks of two, so the block number is $\lfloor t / 2 \rfloor$: even means the player who started this game, odd means the other one. At 10:10 exactly 20 points have been played, ten blocks, so the starter is next. From then on the player changes with every point and the parity of $t$ itself decides.

Finally, the starter of game $g$ is the starter of game 1 when $g$ is odd. So count the changes, $(g - 1)$ plus the number above, and look at the parity.

The usual mistake is to switch to single serves as soon as one player has 10 points. At 10:7 the turns of two still go on. A game that is not over with 20 or more points always has both players on at least 10, so testing $t \ge 20$ is enough. Each question takes $O(1)$.`,
    solve: (s) =>
      s
        .trim()
        .split('\n')
        .slice(1)
        .map((l) => {
          const [first, g, a, b] = l.split(' ') as [string, string, string, string];
          let server = (first === 'B' ? 1 : 0) ^ ((+g - 1) % 2);
          // Play the points one by one; the order in which they were won does not matter.
          let left = 2;
          for (let t = 1; t <= +a + +b; t++) {
            if (--left === 0) {
              server ^= 1;
              left = t >= 20 ? 1 : 2;
            }
          }
          return 'AB'[server];
        })
        .join('\n'),
    samples: [
      ['4\nA 1 0 0\nA 1 3 2\nB 2 10 7\nA 1 11 10\n', 'In the second question five points have been played: A, A, B, B, A. A has one more serve. In the last one, A served at 10:10, so it is the turn of B.'],
    ],
    small: (r) => {
      const q = r.int(1, 4);
      return line(q) + Array.from({ length: q }, () => {
        const a = r.int(0, 14);
        const b = a < 11 ? r.int(0, a === 10 ? 11 : 10) : r.int(a - 1, a + 1);
        return a === 9 && b > 10 ? line(r.pick(['A', 'B']), r.int(1, 7), a, 10) : line(r.pick(['A', 'B']), r.int(1, 7), a, b);
      }).join('');
    },
    tests: (r) => {
      const all: string[] = [];
      for (let a = 0; a <= 10; a++) for (let b = 0; b <= 10; b++) for (const p of 'AB') all.push(line(p, 1 + ((a + b) % 7), a, b));
      const make = (n: number, f: () => string) => line(n) + Array.from({ length: n }, f).join('');
      const long = (hi: number) => () => {
        const a = r.int(11, hi - 1);
        return line(r.pick(['A', 'B']), r.int(1, 7), a, r.int(a - 1, a + 1));
      };
      return ['1\nB 1 0 0\n', '2\nA 7 10 9\nA 7 9 10\n', '3\nA 1 10 10\nA 2 10 10\nB 3 11 10\n', line(all.length) + all.join(''), make(200, long(30)), make(10_000, () => line(r.pick(['A', 'B']), r.int(1, 7), r.int(0, 10), r.int(0, 10))), make(10_000, long(1000))];
    },
    ref: String.raw`int q;
cin >> q;
while (q--) {
    char c;
    int g, a, b;
    cin >> c >> g >> a >> b;
    int t = a + b;
    int turns = g - 1 + (t < 20 ? t / 2 : t) + (c == 'B');
    cout << (turns % 2 ? 'B' : 'A') << '\n';
}`,
  },
  {
    slug: 'a-pot-on-every-hole',
    title: 'A pot on every hole',
    level: 'easy',
    tags: ['simulation', 'arrays'],
    text: String.raw`Some friends play golf for sweets. Before the round they put a pot of sweets on every hole. On each hole, the player who needs the fewest strokes wins its pot, but only if nobody else needs equally few. If the best result is shared, nobody gets the pot and it is **added to the pot of the next hole**.

What is left after the last hole goes to the caddie. How many sweets does each player win?`,
    input: String.raw`The first line contains the number of holes $n$ and the number of players $p$. The second line contains $v_1, \dots, v_n$, the sweets put on each hole. Each of the next $n$ lines describes one hole with $p$ integers, the strokes of players $1$ to $p$.`,
    output: String.raw`One line with $p$ integers, the sweets won by players $1$ to $p$.`,
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$
- $2 \le p \le 5$
- $1 \le v_i \le 10^6$
- $1 \le$ strokes $\le 20$`,
    editorial: String.raw`Keep one number, the pot. On each hole add $v_i$ to it, find the smallest number of strokes and count how many players have it. If the count is 1, that player takes the whole pot and it becomes 0. Otherwise the pot simply stays and grows on the next hole.

Two details matter. A tie among players who are **not** the best does not count: with strokes 4, 3, 4 the second player wins. And several shared holes in a row pile up, so it is wrong to look only at the previous hole. Resetting the pot after every hole, or giving it to the first of several best players, are the typical slips.

The total can reach $2 \cdot 10^{10}$, more than 32 bits. The running time is $O(n p)$.`,
    solve: (s) => {
      const [n, p, ...v] = nums(s) as [number, number, ...number[]];
      const before = [0];
      for (let i = 0; i < n; i++) before.push(before[i]! + v[i]!);
      const won = Array<number>(p).fill(0);
      let paid = 0;
      for (let i = 0; i < n; i++) {
        const row = v.slice(n + i * p, n + i * p + p);
        const sorted = [...row].sort((a, b) => a - b);
        if (sorted[0] === sorted[1]) continue;
        won[row.indexOf(sorted[0]!)]! += before[i + 1]! - paid;
        paid = before[i + 1]!;
      }
      return join(won);
    },
    samples: [
      ['4 3\n5 5 10 2\n4 3 4\n3 3 5\n2 4 4\n6 5 5\n', 'Player 2 wins the first pot. The second hole is shared, so player 1 wins $5 + 10$ on the third. The last hole is shared too and the caddie gets 2 sweets.'],
      ['1 2\n7\n3 3\n'],
    ],
    small: (r) => {
      const [n, p] = [r.int(1, 6), r.int(2, 4)];
      return line(n, p) + line(...r.ints(n, 1, 9)) + Array.from({ length: n }, () => line(...r.ints(p, 1, 3))).join('');
    },
    tests: (r) => {
      const make = (n: number, p: number, hi: number, v: number) => line(n, p) + line(...r.ints(n, v, 1e6)) + Array.from({ length: n }, () => line(...r.ints(p, 1, hi))).join('');
      const n = 20_000;
      return [
        '1 2\n4\n2 1\n', '3 2\n1 2 3\n5 5\n5 5\n5 4\n', '2 4\n9 8\n1 2 2 2\n3 2 2 3\n', make(50, 3, 4, 1), make(n, 5, 20, 1), make(n, 5, 2, 900_000),
        line(n, 2) + line(...Array<number>(n).fill(1e6)) + line(3, 3).repeat(n - 1) + line(3, 2),
      ];
    },
    ref: String.raw`int n, p;
cin >> n >> p;
vector<ll> v(n), won(p);
for (auto &x : v) cin >> x;
ll pot = 0;
for (int i = 0; i < n; i++) {
    pot += v[i];
    int best = 100, who = -1;
    bool shared = false;
    for (int j = 0; j < p; j++) {
        int x;
        cin >> x;
        if (x < best) best = x, who = j, shared = false;
        else if (x == best) shared = true;
    }
    if (!shared) won[who] += pot, pot = 0;
}
for (int j = 0; j < p; j++) cout << won[j] << " \n"[j == p - 1];`,
  },
  {
    slug: 'same-time-for-the-bunch',
    title: 'Same time for the bunch',
    level: 'easy',
    tags: ['sorting', 'arrays'],
    text: String.raw`When cyclists reach the finish in a bunch, it would be unfair and dangerous to count every second. So the officials use this rule: whoever crosses the line **at most $g$ seconds after the rider directly ahead** is given the same official time as that rider. Everybody else, and the winner, gets the real time.

The finishing times were noted by start number, not by rank. Work out the official times.`,
    input: String.raw`The first line contains the number of riders $n$ and the gap $g$. The second line contains $t_1, \dots, t_n$, the real finishing times in seconds of riders $1$ to $n$.`,
    output: String.raw`One line with $n$ integers, the official times of riders $1$ to $n$.`,
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $0 \le g \le 10^9$
- $1 \le t_i \le 10^9$`,
    editorial: String.raw`The rule passes the time on from rider to rider. If the riders arrive at 100, 101, 102 and 103 with $g = 1$, all four are given 100, although the last one is three seconds behind the first. So the comparison is with the **real** time of the rider directly ahead, and what is copied is that rider's **official** time. Comparing with the first rider of the bunch, or with the official time ahead, breaks long bunches apart.

Sort the rider numbers by time and go through them. The first rider keeps the real time. For each next one, look at the difference of the two real times: if it is at most $g$, copy the official time, otherwise start a new bunch. Store the results under the original numbers and print them in that order. Riders with equal times are always in the same bunch. Sorting takes $O(n \log n)$; searching for the rider ahead with a loop for each rider is quadratic.`,
    solve: (s) => {
      const [n, g, ...t] = nums(s) as [number, number, ...number[]];
      const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => t[a]! - t[b]!);
      const official = [...t];
      for (let k = 1; k < n; k++) {
        const [a, b] = [order[k - 1]!, order[k]!];
        if (t[b]! - t[a]! <= g) official[b] = official[a]!;
      }
      return join(official);
    },
    brute: (s) => {
      const [, g, ...t] = nums(s) as [number, number, ...number[]];
      // From each rider, keep stepping back to any rider close enough ahead.
      return join(t.map((x) => {
        for (;;) {
          const ahead = t.filter((y) => y < x && x - y <= g);
          if (ahead.length === 0) return x;
          x = Math.min(...ahead);
        }
      }));
    },
    samples: [['6 1\n103 100 110 101 102 105\n', 'Riders 2, 4, 5 and 1 form a chain with gaps of one second. The rider who arrives at 105 is two seconds behind it.'], ['3 0\n50 50 51\n']],
    small: (r) => {
      const n = r.int(1, 7);
      return line(n, r.int(0, 3)) + line(...r.ints(n, 1, 20));
    },
    tests: (r) => {
      const n = 30_000;
      const chain = shuffle(r, Array.from({ length: n }, (_, i) => 1000 + 3 * i));
      const broken = shuffle(r, Array.from({ length: n }, (_, i) => 1000 + 3 * i + Math.floor(i / 7000)));
      return ['1 0\n1\n', '4 1000000000\n1 1000000000 5 7\n', '5 2\n9 7 5 3 1\n', '5 1\n9 7 5 3 1\n', line(n, 3) + line(...chain), line(n, 3) + line(...broken), line(n, 30_000) + line(...r.ints(n, 1, 1e9)), line(n, 0) + line(...r.ints(n, 1, 10_000))];
    },
    ref: String.raw`int n;
ll g;
cin >> n >> g;
vector<ll> t(n);
for (auto &x : t) cin >> x;
map<ll, ll> official;
for (ll x : t) official[x] = x;
ll last = LLONG_MIN / 2, time = 0;
for (auto &[x, y] : official) {
    if (x - last > g) time = x;
    y = time;
    last = x;
}
for (int i = 0; i < n; i++) cout << official[t[i]] << " \n"[i == n - 1];`,
  },
  {
    slug: 'from-the-wrong-end',
    title: 'From the wrong end',
    level: 'easy',
    tags: ['strings', 'hash table', 'implementation'],
    text: md`A telegraph machine prints words in Morse code on a paper strip, with a small gap between two letters:

\`\`\`
A .-     B -...   C -.-.   D -..    E .      F ..-.   G --.
H ....   I ..     J .---   K -.-    L .-..   M --     N -.
O ---    P .--.   Q --.-   R .-.    S ...    T -      U ..-
V ...-   W .--    X -..-   Y -.--   Z --..
\`\`\`

The new assistant picks up the strips at the wrong end and reads every word from right to left. He does not notice, because most of what he sees still looks like letters.

What does he read? If a group of signs is not a letter at all, he writes a question mark for it.`,
    input: String.raw`The first line contains the number of words $n$. Each of the next $n$ lines contains one word of uppercase letters, as it was meant.`,
    output: 'For each word one line with what the assistant reads.',
    limits: String.raw`- $1 \le n \le 1000$
- The words have 1 to 1000 letters, at most $10^5$ in total`,
    editorial: String.raw`Reading from right to left does two things at once: the letters come in the opposite order, and the signs of each letter are reversed too. Reversing only one of the two is the usual mistake.

So for each letter, reverse its code and look the result up in a table from codes to letters. Many letters turn into another one (A and N, B and V, D and U, F and L, G and W, Q and Y), the symmetric ones stay as they are, and C, J and Z give codes that no letter has, so they become question marks. Then print the results for the word from the last letter to the first.

It helps to compute the 26 replacements once with a dictionary of codes. The remaining work is one step per letter, so $O(L)$ for $L$ letters in total. Building the whole strip as one text and splitting it at the gaps after reversing it works just as well.`,
    solve: (s) => {
      const back = new Map(Object.entries(MORSE).map(([k, v]) => [v, k]));
      return s
        .trim()
        .split('\n')
        .slice(1)
        .map((w) => [...[...w].map((c) => MORSE[c]!).join(' ')].reverse().join('').split(' ').map((c) => back.get(c) ?? '?').join(''))
        .join('\n');
    },
    samples: [['4\nGNAW\nEAST\nJAZZ\nROTOR\n', 'GNAW is `--. -. .- .--`. From the right the first group is `--.`, a G, then come N, A and W: the word stays the same.']],
    small: (r) => {
      const n = r.int(1, 3);
      return line(n) + Array.from({ length: n }, () => line(r.string(r.int(1, 6), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'))).join('');
    },
    tests: (r) => {
      const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      const make = (n: number, lo: number, hi: number, from: string) => line(n) + Array.from({ length: n }, () => line(r.string(r.int(lo, hi), from))).join('');
      return ['1\nE\n', '1\nJ\n', `1\n${abc}\n`, '3\nCCC\nZAJ\nLUFF\n', line(26) + [...abc].map((c) => line(c)).join(''), make(1000, 1, 100, abc), make(100, 1000, 1000, abc), make(1000, 1, 20, 'EISHTMO')];
    },
    ref: String.raw`string from = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
string to = "NV?UELWHI?KFMAOPYRSTDBGXQ?";
int n;
cin >> n;
while (n--) {
    string w;
    cin >> w;
    for (int i = (int)w.size() - 1; i >= 0; i--) cout << to[from.find(w[i])];
    cout << '\n';
}`,
  },
  {
    slug: 'the-till-says-no',
    title: 'The till says no',
    level: 'easy',
    tags: ['math', 'strings'],
    text: String.raw`Every article in a warehouse has a code of digits. To catch typing errors, the till adds up the digits of the code, but counts the second, fourth, sixth digit and so on **three times**. A code is accepted only if this sum is divisible by 10.

A cashier has typed a code and the till rejects it. She is sure that she only swapped two neighbouring digits. In how many places could it have happened? That is, for how many pairs of neighbouring digits does swapping these two make the code acceptable?`,
    input: 'One line with the code as it was typed, a string of digits. The till rejects it.',
    output: 'The number of places.',
    limits: String.raw`- The code has 2 to $10^5$ digits`,
    editorial: String.raw`Trying each swap and adding everything up again is quadratic, about $10^{10}$ steps. But a swap only touches two digits, so compute the sum $S$ once and ask how it changes.

Let the neighbours be $x$ and $y$, where $x$ is counted once and $y$ three times. Before the swap they contribute $x + 3y$, after it $y + 3x$. The sum changes by $2(x - y)$. If the digit that is counted three times stands first, the same formula holds with the roles as named here, so take care which of the two is which. Count the places where $S + 2(x - y)$ is divisible by 10.

Two consequences are worth seeing. If $S$ is odd, no swap can help, because the change is always even. And digits that differ by exactly 5 can be swapped without the till noticing anything, which is a known weakness of this kind of code. The running time is $O(n)$.`,
    solve: (s) => {
      const d = [...s.trim()].map(Number);
      const sum = d.reduce((t, x, i) => t + x * (i % 2 ? 3 : 1), 0);
      let c = 0;
      for (let i = 0; i + 1 < d.length; i++) {
        const [x, y] = i % 2 ? [d[i + 1]!, d[i]!] : [d[i]!, d[i + 1]!];
        if ((sum + 2 * (x - y)) % 10 === 0) c++;
      }
      return String(c);
    },
    brute: (s) => {
      const d = [...s.trim()].map(Number);
      let c = 0;
      for (let i = 0; i + 1 < d.length; i++) {
        const e = [...d];
        [e[i], e[i + 1]] = [e[i + 1]!, e[i]!];
        if (e.reduce((t, x, j) => t + x * (j % 2 ? 3 : 1), 0) % 10 === 0) c++;
      }
      return String(c);
    },
    samples: [
      ['5124\n', 'The sum is $5 + 3 + 2 + 12 = 22$. Swapping the last two digits gives 5142 with $5 + 3 + 4 + 6 = 18$, which is still wrong. Swapping 5 and 1 gives $1 + 15 + 2 + 12 = 30$. Swapping 1 and 2 gives $5 + 6 + 1 + 12 = 24$.'],
      ['1000\n'],
    ],
    small: (r) => {
      for (;;) {
        const d = r.ints(r.int(2, 8), 0, 9);
        if (d.reduce((t, x, i) => t + x * (i % 2 ? 3 : 1), 0) % 10) return line(d.join(''));
      }
    },
    tests: (r) => {
      const make = (n: number, digits: string, rest: number) => {
        for (;;) {
          const d = r.string(n, digits);
          if ([...d].reduce((t, x, i) => t + +x * (i % 2 ? 3 : 1), 0) % 10 === rest) return line(d);
        }
      };
      return ['13\n', '12\n', '05\n', make(13, '0123456789', 2), make(13, '0123456789', 6), make(100_000, '0123456789', 4), make(100_000, '0123456789', 7), make(100_000, '13', 4), make(100_000, '0123456789', 5)];
    },
    ref: String.raw`string s;
cin >> s;
int n = s.size(), odd = 0, even = 0;
for (int i = 0; i < n; i++) (i % 2 ? even : odd) += s[i] - '0';
int answer = 0;
for (int i = 0; i + 1 < n; i++) {
    int a = s[i] - '0', b = s[i + 1] - '0';
    int o = odd, e = even;
    if (i % 2 == 0) o += b - a, e += a - b;
    else o += a - b, e += b - a;
    answer += (o + 3 * e) % 10 == 0;
}
cout << answer << '\n';`,
  },
  {
    slug: 'umbrellas-at-both-ends',
    title: 'Umbrellas at both ends',
    level: 'easy',
    tags: ['prefix sums', 'greedy', 'simulation'],
    text: String.raw`Mira walks from home to the office, later from the office back home, then to the office again, and so on. She takes an umbrella with her only when it is raining at the moment she leaves, and leaves it at the place where she arrives. When it is dry she carries nothing.

You know the weather of all her walks. How many umbrellas must there be at home and how many at the office before the first walk, so that she never has to walk in the rain without one? Give the smallest possible number for each place.`,
    input: 'One line with a string of the letters `R` (rain) and `D` (dry), one for each walk in order. The first walk starts at home.',
    output: 'Two integers: the umbrellas needed at home and at the office.',
    limits: String.raw`- There are 1 to $10^5$ walks`,
    editorial: String.raw`Dry walks move no umbrella, so only the rainy ones matter. A rainy walk from home takes one umbrella away from home and adds one at the office; a rainy walk back does the opposite.

Let $b$ be the number of rainy walks to the office minus the number of rainy walks home so far. With $h$ umbrellas at home at the start there are $h - b$ now, and with $f$ at the office there are $f + b$. Neither may ever drop below 0, so $h$ must be at least the largest value of $b$ and $f$ at least the largest value of $-b$ over all moments, where the start with $b = 0$ counts too. The two conditions do not influence each other, so both minimums can be reached at the same time.

It is tempting to compare only the totals at the end, but the shortage can happen in the middle: \`RDRDDRDR\` ends with $b = 0$ and still needs two umbrellas at home. One pass, $O(n)$.`.replaceAll('\\`', '`'),
    solve: (s) => {
      let [b, home, office] = [0, 0, 0];
      [...s.trim()].forEach((c, i) => {
        if (c === 'R') b += i % 2 ? -1 : 1;
        home = Math.max(home, b);
        office = Math.max(office, -b);
      });
      return join([home, office]);
    },
    brute: (s) => {
      const w = [...s.trim()];
      for (let total = 0; ; total++)
        for (let h = 0; h <= total; h++) {
          const at = [h, total - h];
          if (w.every((c, i) => c === 'D' || (at[i % 2]!-- > 0 && ++at[1 - (i % 2)]! > 0))) return join([h, total - h]);
        }
    },
    samples: [['RDRDDRDR\n', 'She takes one umbrella from home on each of the first two mornings, and needs none at the office: later she brings the same two back.'], ['DRDRR\n'], ['DDD\n']],
    small: (r) => line(r.string(r.int(1, 10), 'RD')),
    tests: (r) => {
      const n = 100_000;
      return ['R\n', 'D\n', 'DR\n', 'RRRRRRR\n', 'DRDRDRRDRDRDRD\n', line('RD'.repeat(n / 2)), line('RD'.repeat(n / 4) + 'DR'.repeat(n / 4)), line(r.string(n, 'RD')), line(`${'RD'.repeat(10_000)}${'DR'.repeat(30_000)}`), line(r.string(n, 'RDDDDDDDDD'))];
    },
    ref: String.raw`string s;
cin >> s;
int need[2] = {0, 0}, have[2] = {0, 0};
for (size_t i = 0; i < s.size(); i++) {
    if (s[i] == 'D') continue;
    int from = i % 2;
    if (have[from] == 0) need[from]++;
    else have[from]--;
    have[1 - from]++;
}
cout << need[0] << ' ' << need[1] << '\n';`,
  },
  {
    slug: 'bumper-cars-in-a-lane',
    title: 'Bumper cars in a lane',
    level: 'medium',
    tags: ['prefix sums', 'strings', 'ad hoc'],
    text: String.raw`Bumper cars stand at different places in a long narrow lane. At the same moment they all start driving, some to the left and some to the right, all at the same speed. When two cars bump into each other, both turn around at once and drive on in the opposite direction at the same speed. The lane has no ends.

How often does each car bump into another one? The distances between the cars turn out not to matter.`,
    input: 'One line with a string of the characters `<` and `>`, the first directions of the cars from left to right.',
    output: 'One line with one integer for each car from left to right: the number of its bumps.',
    limits: String.raw`- There are 1 to $3 \cdot 10^4$ cars`,
    editorial: String.raw`The cars never pass each other, so all bumps happen between neighbours. Look at one gap, between car $i$ and car $i+1$, and count its bumps.

Take the cars $1, \dots, i$ as a group. When two cars inside the group bump, one car turns left and one turns right, so the number of cars in the group that drive to the right stays the same. A bump at the gap changes it: car $i$ was driving to the right and now is not, so the group loses one. In the same way the cars on the other side lose one that drives to the left. As long as the left group still has a car driving right and the right group one driving left, another bump at the gap must come. So the gap sees exactly
$$c_i = \min(\text{number of > among the first } i, \text{ number of < after them})$$
bumps, and car $i$ has $c_{i-1} + c_i$ of them. With running counts this takes $O(n)$.

The well-known trick of letting the cars pass through each other gives the total number of bumps easily, but it loses track of which car is which. Simulating over $2 \cdot 10^8$ bumps is too slow.`,
    solve: (s) => {
      const c = s.trim();
      const n = c.length;
      const bumps = Array<number>(n).fill(0);
      let [right, left] = [0, [...c].filter((x) => x === '<').length];
      for (let i = 0; i + 1 < n; i++) {
        if (c[i] === '>') right++;
        else left--;
        bumps[i]! += Math.min(right, left);
        bumps[i + 1]! += Math.min(right, left);
      }
      return join(bumps);
    },
    brute: (s) => {
      const dir = [...s.trim()].map((c) => (c === '>' ? 1 : -1));
      const at = dir.map((_, i) => 2 * i);
      const bumps = dir.map(() => 0);
      for (let t = 0; t < 4 * dir.length; t++) {
        dir.forEach((d, i) => (at[i]! += d));
        for (let i = 0; i + 1 < dir.length; i++)
          if (at[i] === at[i + 1]) {
            bumps[i]!++;
            bumps[i + 1]!++;
            dir[i] = -1;
            dir[i + 1] = 1;
          }
      }
      return join(bumps);
    },
    samples: [['>><<\n', 'First cars 2 and 3 bump. Then car 2 meets car 1 and car 3 meets car 4, and at last cars 2 and 3 bump again.'], ['<><\n'], ['<>\n']],
    small: (r) => line(r.string(r.int(1, 10), '<>')),
    tests: (r) => {
      const n = 30_000;
      return ['<\n', '><\n', '<<<>>>\n', '>>><\n', '><><><><\n', line('>'.repeat(n / 2) + '<'.repeat(n / 2)), line('><'.repeat(n / 2)), line(r.string(n, '<>')), line('>'.repeat(100) + '<'.repeat(n - 100)), line(r.string(n / 2, '>>>>><') + r.string(n / 2, '<<<>'))];
    },
    ref: String.raw`string s;
cin >> s;
int n = s.size();
vector<int> r(n + 1), l(n + 1);
for (int i = 0; i < n; i++) r[i + 1] = r[i] + (s[i] == '>');
for (int i = n - 1; i >= 0; i--) l[i] = l[i + 1] + (s[i] == '<');
for (int i = 0; i < n; i++) {
    int a = r[i], b = l[i + 1], x;
    if (s[i] == '>') x = b > a ? 2 * a + 1 : 2 * b;
    else x = a > b ? 2 * b + 1 : 2 * a;
    cout << x << " \n"[i == n - 1];
}`,
  },
  {
    slug: 'socks-before-sunrise',
    title: 'Socks before sunrise',
    level: 'medium',
    tags: ['greedy', 'math'],
    text: String.raw`You have to leave before sunrise and do not want to switch on the light. The drawer holds single socks in $n$ colours, $c_i$ of colour $i$, all mixed up and impossible to tell apart in the dark. Two socks of the same colour make a pair, and left and right do not matter.

How many socks do you have to take so that you have at least $k$ pairs **for certain**, however unlucky you are? Every sock can be part of only one pair.`,
    input: String.raw`The first line contains $n$ and $k$. The second line contains $c_1, \dots, c_n$.`,
    output: String.raw`The smallest number of socks, or $-1$ if the drawer does not even contain $k$ pairs.`,
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $1 \le k \le 10^{14}$
- $1 \le c_i \le 10^9$`,
    editorial: String.raw`What is the largest number of socks with only $k - 1$ pairs? One more is the answer.

Bad luck first hands you one sock of every colour, $n$ socks without a pair. After that, two further socks of the same colour complete just one more pair, for as long as the colour lasts: from 1 to 3 to 5 socks. A colour with $c$ socks allows this $\lfloor (c - 1) / 2 \rfloor$ times. If $c$ is even, one sock remains at the end, and it completes a pair **on its own**. So there are $F = \sum \lfloor (c_i - 1) / 2 \rfloor$ cheap pairs that hide two socks each, and then one pair for each even colour that hides a single sock.

Bad luck uses the cheap ones first. With $m = k - 1$ the answer is $n + 2m + 1$ if $m \le F$, and $n + 2F + (m - F) + 1$ otherwise. If $k > \sum \lfloor c_i / 2 \rfloor$, print $-1$.

The popular answer $n + 2k - 1$ is right only while the drawer is full enough. With two red and two blue socks and $k = 2$ it says 5, but there are only 4 socks. The running time is $O(n)$, and the sums need 64 bits.`,
    solve: (s) => {
      const [n, k, ...c] = nums(s) as [number, number, ...number[]];
      let [cheap, pairs] = [0, 0];
      for (const x of c) {
        cheap += Math.floor((x - 1) / 2);
        pairs += Math.floor(x / 2);
      }
      if (k > pairs) return '-1';
      return String(n + 2 * Math.min(k - 1, cheap) + Math.max(0, k - 1 - cheap) + 1);
    },
    brute: (s) => {
      const [, k, ...c] = nums(s) as [number, number, ...number[]];
      // most[p]: the largest handful with exactly p pairs.
      let most = [0];
      for (const x of c) {
        const next: number[] = [];
        most.forEach((m, p) => {
          for (let t = 0; t <= x; t++) next[p + (t >> 1)] = Math.max(next[p + (t >> 1)] ?? 0, m + t);
        });
        most = next;
      }
      return most.length <= k ? '-1' : String(Math.max(...most.slice(0, k)) + 1);
    },
    samples: [
      ['3 2\n5 1 4\n', 'Five socks are not enough: they can be three of colour 1 and one of each other colour, which is a single pair. Any six contain two pairs.'],
      ['2 2\n2 2\n', 'Three socks could be only one pair, so take all four.'],
      ['2 3\n3 3\n'],
    ],
    small: (r) => {
      const n = r.int(1, 5);
      return line(n, r.int(1, 8)) + line(...r.ints(n, 1, 6));
    },
    tests: (r) => {
      const n = 30_000;
      const big = r.ints(n, 1, 1e9);
      const cheap = big.reduce((t, x) => t + Math.floor((x - 1) / 2), 0);
      const pairs = big.reduce((t, x) => t + Math.floor(x / 2), 0);
      const twos = r.ints(n, 1, 2);
      return ['1 1\n1\n', '1 1\n2\n', '4 1\n1 1 1 1\n', '3 5\n4 4 4\n', '3 6\n4 4 4\n', '1 100000000000000\n1000000000\n', line(n, 14_000) + line(...twos), line(n, cheap + 1) + line(...big.slice(0, n)), line(n, pairs) + line(...big), line(n, 12_345_678_901) + line(...r.ints(n, 9e8, 1e9))];
    },
    ref: String.raw`ll n, k;
cin >> n >> k;
ll total = 0, cheap = 0;
for (int i = 0; i < n; i++) {
    ll c;
    cin >> c;
    total += c;
    cheap += (c - 1) / 2;
}
// The fewest pairs that x socks can contain.
auto fewest = [&](ll x) {
    if (x <= n) return 0LL;
    if (x <= n + 2 * cheap) return (x - n + 1) / 2;
    return cheap + (x - n - 2 * cheap);
};
if (fewest(total) < k) {
    cout << -1 << '\n';
    return 0;
}
ll lo = 1, hi = total;
while (lo < hi) {
    ll m = (lo + hi) / 2;
    if (fewest(m) >= k) hi = m;
    else lo = m + 1;
}
cout << lo << '\n';`,
  },
  {
    slug: 'the-die-that-keeps-rolling',
    title: 'The die that keeps rolling',
    level: 'medium',
    tags: ['simulation', 'math'],
    text: md`A die lies on an endless board with square fields as large as its faces. The 1 is on top, the 2 faces north and the 3 faces east; as on every die, opposite faces add up to 7.

A machine rolls the die over its edges from field to field, following a program of the letters \`N\`, \`E\`, \`S\` and \`W\`. A roll to the north turns the top face to the north side, and so on. When the program is over, the machine starts it again from the beginning, with the die as it lies. In total the program is carried out $k$ times.

Which number is on top at the end, and which one faces north?`,
    input: String.raw`The first line contains the program. The second line contains $k$.`,
    output: 'Two integers, the number on top and the number that faces north.',
    limits: String.raw`- The program has 1 to $10^5$ letters
- $1 \le k \le 10^{18}$`,
    editorial: String.raw`Rolling step by step is hopeless for $k = 10^{18}$, but a die has only 24 ways to lie on a field (6 numbers on top, then 4 directions). One run of the program is always the same rotation of the die, whatever its position, so after a few runs it must lie as at the start.

How few? Every rotation that brings a cube back into its own shape is a turn by a quarter, a half or a third of a circle, or no turn at all. Repeating it 1, 2, 3 or 4 times therefore gives the starting position, so 12 runs always do. It is enough to carry out the program $k \bmod 12$ times, at most $11 \cdot 10^5$ rolls.

If you do not see this, simulate whole runs until the starting position returns, and reduce $k$ by the length of the cycle. A guess like $k \bmod 4$ is wrong: the program \`NE\` needs 3 runs.

For one roll keep the top, north and east faces; the hidden ones are 7 minus these. Rolling north makes the south face the new top and the old top the new north face, and the other directions work in the same way.`.replaceAll('\\`', '`'),
    solve: (s) => {
      const [path, k] = s.trim().split('\n') as [string, string];
      let [top, north, east] = [1, 2, 3];
      for (let i = Number(BigInt(k) % 12n); i > 0; i--)
        for (const c of path) {
          if (c === 'N') [top, north] = [7 - north, top];
          else if (c === 'S') [top, north] = [north, 7 - top];
          else if (c === 'E') [top, east] = [7 - east, top];
          else [top, east] = [east, 7 - top];
        }
      return join([top, north]);
    },
    brute: (s) => {
      const [path, k] = s.trim().split('\n') as [string, string];
      // Faces as top, bottom, north, south, east, west; each roll moves four of them.
      let f = [1, 6, 2, 5, 3, 4];
      const from: Record<string, number[]> = { N: [3, 2, 0, 1, 4, 5], S: [2, 3, 1, 0, 4, 5], E: [5, 4, 2, 3, 0, 1], W: [4, 5, 2, 3, 1, 0] };
      for (let i = 0; i < +k; i++) for (const c of path) f = from[c]!.map((j) => f[j]!);
      return join([f[0]!, f[2]!]);
    },
    samples: [
      ['N\n1\n', 'The 1 now faces north. The 5, which faced south, is on top.'],
      ['NE\n1000000000000000000\n', 'After every three runs the die lies as at the start, and $10^{18}$ leaves the remainder 1.'],
    ],
    small: (r) => line(r.string(r.int(1, 6), 'NESW')) + line(r.int(1, 40)),
    tests: (r) => {
      const n = 100_000;
      return ['E\n4\n', 'W\n999999999999999999\n', 'NS\n1000000000000000000\n', 'NNE\n999999999999999998\n', 'NE\n999999999999999998\n', line(r.string(50, 'NESW')) + '23\n', line(r.string(n, 'NESW')) + '999999999999999995\n', line(r.string(n, 'NE')) + '999999999999999999\n', line(r.string(n - 1, 'NESW')) + '876543210987654321\n', line('NE'.repeat(n / 2 - 1) + 'W') + '1000000000000000000\n'];
    },
    ref: String.raw`string s;
ll k;
cin >> s >> k;
// One run as a map between the 24 positions, then repeated squaring.
map<array<int, 3>, array<int, 3>> run;
vector<array<int, 3>> todo{{1, 2, 3}};
for (size_t i = 0; i < todo.size(); i++) {
    auto p = todo[i];
    if (run.count(p)) continue;
    auto q = p;
    for (char c : s) q = roll(q, c);
    run[p] = q;
    for (char c : string("NESW")) todo.push_back(roll(p, c));
}
array<int, 3> at{1, 2, 3};
for (; k; k /= 2) {
    if (k % 2) at = run[at];
    auto twice = run;
    for (auto &[p, q] : twice) q = run[run[p]];
    run = twice;
}
cout << at[0] << ' ' << at[1] << '\n';`,
    helpers: String.raw`array<int, 3> roll(array<int, 3> p, char c) {
    auto [t, n, e] = p;
    if (c == 'N') return {7 - n, t, e};
    if (c == 'S') return {n, 7 - t, e};
    if (c == 'E') return {7 - e, n, t};
    return {e, n, 7 - t};
}`,
  },
  {
    slug: 'the-slow-race-of-the-stalagmites',
    title: 'The slow race of the stalagmites',
    level: 'hard',
    tags: ['binary search', 'fenwick tree', 'sorting', 'divide and conquer'],
    text: String.raw`In a cave stand $n$ stalagmites. Today stalagmite $i$ is $h_i$ micrometres high, all heights are different, and every year it grows by $g_i$ micrometres.

We say that a pair of stalagmites **has turned** when the one that is shorter today has become at least as high as the other one.

A patient researcher comes back once a year, exactly 1, 2, 3, ... years from today. After how many years does she find for the first time that at least $k$ pairs have turned?`,
    input: String.raw`The first line contains $n$ and $k$. Each of the next $n$ lines contains $h_i$ and $g_i$.`,
    output: String.raw`The number of years, or $-1$ if there will never be $k$ turned pairs.`,
    limits: String.raw`- $2 \le n \le 3 \cdot 10^4$
- $1 \le k \le \frac{n(n-1)}{2}$
- $1 \le h_i \le 10^9$
- $0 \le g_i \le 10^6$`,
    editorial: String.raw`A pair that has turned stays turned, because the one that caught up grows faster. So the number of turned pairs never goes down, and we can binary search the year. A pair that turns at all does so after at most $10^9$ years, since the difference in height is below $10^9$ and shrinks by at least 1 a year. If year $10^9$ still has fewer than $k$ pairs, print $-1$.

For a fixed year $T$, line up the stalagmites by their height **today** and write down their heights $h_i + g_i T$. A pair has turned exactly when the earlier number in this list is greater than or equal to the later one. That is counting inversions, with equal values included. Merge sort does it in $O(n \log n)$: whenever an element of the right half is taken, all elements left in the left half form turned pairs with it. On equal values the right half must go first, otherwise these pairs are missed.

In total this is about 30 rounds of merge sort. Computing the year for every pair and picking the $k$-th smallest needs up to $4.5 \cdot 10^8$ values, too much for time and memory. The heights reach $10^{15}$, so use 64-bit integers.`,
    solve: (s) => {
      const [n, k, ...v] = nums(s) as [number, number, ...number[]];
      const today = Array.from({ length: n }, (_, i): [number, number] => [v[2 * i]!, v[2 * i + 1]!]).sort((a, b) => a[0] - b[0]);
      const turned = (years: number) => {
        let a = Float64Array.from(today, ([h, g]) => h + g * years);
        let b = new Float64Array(n);
        let count = 0;
        for (let w = 1; w < n; w *= 2) {
          for (let l = 0; l < n; l += 2 * w) {
            const [m, r] = [Math.min(l + w, n), Math.min(l + 2 * w, n)];
            let [i, j] = [l, m];
            for (let o = l; o < r; o++) {
              if (j < r && (i === m || a[j]! <= a[i]!)) {
                b[o] = a[j++]!;
                count += m - i;
              } else b[o] = a[i++]!;
            }
          }
          [a, b] = [b, a];
        }
        return count;
      };
      let [lo, hi] = [1, 1e9];
      if (turned(hi) < k) return '-1';
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        if (turned(mid) >= k) hi = mid;
        else lo = mid + 1;
      }
      return String(lo);
    },
    brute: (s) => {
      const [n, k, ...v] = nums(s) as [number, number, ...number[]];
      const years: number[] = [];
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const [higher, faster] = [v[2 * j]! - v[2 * i]!, v[2 * i + 1]! - v[2 * j + 1]!];
          if (higher > 0 && faster > 0) years.push(Math.ceil(higher / faster));
        }
      return String(years.sort((a, b) => a - b)[k - 1] ?? -1);
    },
    samples: [
      ['4 3\n10 5\n20 3\n26 1\n50 1\n', 'After 4 years the heights are 30, 32, 30 and 54: the first one has caught up with the third one, and so has the second one. After 5 years they are 35, 35, 31 and 55, and the first one has reached the second one as well.'],
      ['3 1\n5 2\n9 2\n12 7\n', 'The higher ones never grow more slowly, so no pair ever turns.'],
    ],
    small: (r) => {
      const n = r.int(2, 7);
      const h = new Set<number>();
      while (h.size < n) h.add(r.int(1, 30));
      return line(n, r.int(1, Math.min((n * (n - 1)) / 2, r.pick([3, 21])))) + [...h].map((x) => line(x, r.int(0, 8))).join('');
    },
    tests: (r) => {
      const make = (n: number, k: number, hi: number, g: (h: number) => number) => {
        const h = new Set<number>();
        while (h.size < n) h.add(r.int(1, hi));
        return line(n, k) + [...h].map((x) => line(x, g(x))).join('');
      };
      const n = 30_000;
      return [
        '2 1\n1 1\n1000000000 0\n', '2 1\n1 0\n2 0\n', '3 3\n1 9\n5 7\n9 5\n', '3 2\n100 0\n1 1000000\n50 3\n', make(50, 300, 1000, () => r.int(0, 20)),
        make(n, 200_000_000, 1e9, () => r.int(0, 1e6)), make(10_000, 49_995_000, 10_000, (h) => 10_000 - h), make(8000, 31_996_000, 8000, (h) => (h % 2 ? 40_000 - h : 39_999 - h)), make(8000, 1000, 1e9, () => r.int(0, 1000)), make(8000, 15_800_000, 1e9, () => r.int(0, 3)),
      ];
    },
    ref: String.raw`int n;
ll k;
cin >> n >> k;
vector<pair<ll, ll>> a(n);
for (auto &[h, g] : a) cin >> h >> g;
sort(a.begin(), a.end());
vector<ll> now(n), sorted;
auto turned = [&](ll years) {
    for (int i = 0; i < n; i++) now[i] = a[i].first + a[i].second * years;
    sorted = now;
    sort(sorted.begin(), sorted.end());
    vector<int> tree(n + 1);
    ll count = 0;
    for (int i = 0; i < n; i++) {
        int place = lower_bound(sorted.begin(), sorted.end(), now[i]) - sorted.begin();
        // Earlier ones that are lower now have not been caught.
        ll lower = 0;
        for (int j = place; j > 0; j -= j & -j) lower += tree[j];
        count += i - lower;
        for (int j = place + 1; j <= n; j += j & -j) tree[j]++;
    }
    return count;
};
ll lo = 1, hi = 1000000000;
if (turned(hi) < k) {
    cout << -1 << '\n';
    return 0;
}
while (lo < hi) {
    ll m = (lo + hi) / 2;
    if (turned(m) >= k) hi = m;
    else lo = m + 1;
}
cout << lo << '\n';`,
  },
];
