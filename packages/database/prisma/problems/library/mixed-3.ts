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
/** The lines after the first one, split at spaces. */
const rows = (s: string) => s.trim().split('\n').slice(1).map((l) => l.split(' '));

const PLATE = 'ABCDEFGHJKLMNPRSTUVWXYZ';
const kind = (c: string) => (c >= '0' && c <= '9' ? '0123456789' : PLATE);

export const mixed3: LibraryProblem[] = [
  {
    slug: 'two-cubes-for-the-date',
    title: 'Two cubes for the date',
    level: 'easy',
    tags: ['implementation', 'strings'],
    text: String.raw`A desk calendar shows the day of the month with two wooden cubes that stand side by side. Each cube has one digit on each of its six faces. Every morning you turn the cubes and put them next to each other, in either order, so that their front faces show the day with two digits, from 01 to 31.

A face with a 6 can also be used as a 9 if the cube stands upside down, and the other way round.

Some home-made cubes do not work for the whole month. For each pair of cubes, find the first day that they cannot show.`,
    input: String.raw`The first line contains the number of pairs $n$. Each of the next $n$ lines contains two strings of six digits, the faces of the first and of the second cube. A digit can appear on several faces of the same cube.`,
    output: 'For each pair one line with the first day from 1 to 31 that cannot be shown, written without a leading zero, or `ALL` if every day can be shown.',
    limits: String.raw`- $1 \le n \le 2000$`,
    editorial: String.raw`There are only 31 days, so test them one after another. Split the day into its tens digit $a$ and its ones digit $b$. It can be shown if the first cube has $a$ and the second one $b$, or the second one has $a$ and the first one $b$.

The simplest way to deal with 6 and 9 is to treat them as the same digit everywhere: replace each 9 by a 6 on the cubes and in the day, and compare as usual.

Two mistakes are common. One is to put all twelve digits together and only ask whether both $a$ and $b$ are among them. Day 11 shows why this fails: it needs a 1 on **each** cube, and so does 22 with the 2. The other is to try only one order of the cubes. It is a nice exercise to find cubes that work for the whole month: both need 0, 1 and 2, which leaves six faces for the seven digits 3 to 9, and only the trick with the 6 makes it possible. The work is constant for each pair.`,
    solve: (s) =>
      rows(s)
        .map((cubes) => {
          const [x, y] = cubes.map((c) => c.replaceAll('9', '6')) as [string, string];
          for (let d = 1; d <= 31; d++) {
            const [a, b] = [...String(d).padStart(2, '0').replaceAll('9', '6')] as [string, string];
            if (!((x.includes(a) && y.includes(b)) || (y.includes(a) && x.includes(b)))) return d;
          }
          return 'ALL';
        })
        .join('\n'),
    samples: [['3\n012345 012678\n012345 013678\n123456 123456\n', 'The first pair works all month; for day 9 the 6 is turned upside down. The second pair fails on day 22, as only one cube has a 2. Without any 0 the third pair cannot even show 01.']],
    small: (r) => {
      const n = r.int(1, 4);
      return line(n) + Array.from({ length: n }, () => {
        const c = [[...'012345'], [...'012678']];
        for (let k = r.int(0, 2); k > 0; k--) c[r.int(0, 1)]![r.int(0, 5)] = String(r.int(0, 9));
        return line(...c.map((x) => x.join('')));
      }).join('');
    },
    tests: (r) => {
      const make = (n: number, changes: number) => line(n) + Array.from({ length: n }, () => {
        const c = [[...'0123'], [...'012']];
        for (const d of shuffle(r, [...`4578${r.pick(['6', '9'])}`])) c[c[0]!.length < 6 ? r.int(0, c[1]!.length < 6 ? 1 : 0) : 1]!.push(d);
        for (let k = r.int(0, changes); k > 0; k--) c[r.int(0, 1)]![r.int(0, 5)] = String(r.int(0, 9));
        return line(...shuffle(r, c.map((x) => shuffle(r, x).join(''))));
      }).join('');
      return [
        '1\n012345 012978\n', '1\n000000 123456\n', '2\n012999 012345\n123456 078901\n', '3\n012345 112678\n012678 013459\n012458 012637\n',
        make(100, 1), make(2000, 1), make(2000, 3), line(2000) + Array.from({ length: 2000 }, () => line(r.string(6, '0123456789'), r.string(6, '0123456789'))).join(''),
      ];
    },
    ref: String.raw`int n;
cin >> n;
while (n--) {
    int have[2] = {0, 0};
    for (int &h : have) {
        string s;
        cin >> s;
        for (char c : s) {
            h |= 1 << (c - '0');
            if (c == '6') h |= 1 << 9;
            if (c == '9') h |= 1 << 6;
        }
    }
    int day = 1;
    while (day <= 31) {
        int a = day / 10, b = day % 10;
        bool ok = false;
        for (int k = 0; k < 2; k++) ok |= (have[k] >> a & 1) && (have[1 - k] >> b & 1);
        if (!ok) break;
        day++;
    }
    if (day > 31) cout << "ALL\n";
    else cout << day << '\n';
}`,
  },
  {
    slug: 'feeding-the-parking-meter',
    title: 'Feeding the parking meter',
    level: 'easy',
    tags: ['simulation', 'intervals'],
    text: String.raw`A car is parked next to an old parking meter from minute 0 to minute $T$. The meter shows how many minutes are paid for. This number goes down by one every minute until it is 0, and at minute 0 it is 0.

From time to time the driver runs down from the office and puts in coins for some more minutes. They are added to what the meter still shows, but the meter **cannot show more than $M$**; anything beyond that is lost.

For how many minutes of its stay is the car parked without having paid?`,
    input: String.raw`The first line contains the number of visits $n$, the maximum $M$ and the end $T$. Each of the next $n$ lines describes one visit with two integers, the minute $t_i$ at which it happens and the number of minutes $c_i$ paid for. The visits are given in order of time, $t_1 < t_2 < \dots < t_n$.`,
    output: 'The number of unpaid minutes between minute 0 and minute $T$.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $1 \le M, c_i \le 10^9$
- $0 \le t_i < T \le 10^9$`,
    editorial: String.raw`Going through the stay minute by minute takes up to $10^9$ steps. Jump from visit to visit instead, and remember only what the meter shows.

Between two visits $g$ minutes go by. If the meter showed $x$ after the earlier visit, $\min(x, g)$ of them are paid and $\max(0, g - x)$ are not. At the later visit the meter still shows $\max(0, x - g)$, and the coins turn this into $\min(M, \max(0, x - g) + c)$. Start with $x = 0$ at minute 0 and treat $T$ as a last visit without coins.

The cap has to be applied at every single visit. It is wrong to add up all the coins and compare the sum with $T$, or to cut each payment to $M$ on its own: with $M = 60$, 40 minutes on the meter and 50 more in coins, only 20 of them count. The other classic slip is to let the meter go below 0 when the driver is late, so that new coins would pay for the past. This takes $O(n)$.`,
    solve: (s) => {
      const [n, M, T, ...v] = nums(s) as [number, number, number, ...number[]];
      let [until, unpaid] = [0, 0];
      for (let i = 0; i < n; i++) {
        const [t, c] = [v[2 * i]!, v[2 * i + 1]!];
        unpaid += Math.max(0, t - until);
        until = Math.min(t + M, Math.max(until, t) + c);
      }
      return String(unpaid + Math.max(0, T - until));
    },
    brute: (s) => {
      const [n, M, T, ...v] = nums(s) as [number, number, number, ...number[]];
      let [shows, unpaid] = [0, 0];
      for (let now = 0; now < T; now++) {
        for (let i = 0; i < n; i++) if (v[2 * i] === now) shows = Math.min(M, shows + v[2 * i + 1]!);
        if (shows === 0) unpaid++;
        else shows--;
      }
      return String(unpaid);
    },
    samples: [
      ['3 60 200\n10 50\n20 50\n100 30\n', 'Nothing is paid before minute 10. At minute 20 the meter still shows 40 and goes up to 60 only, which lasts until minute 80. The last coins last from 100 to 130. That makes $10 + 20 + 70$ minutes.'],
      ['1 10 5\n0 3\n'],
    ],
    small: (r) => {
      const T = r.int(1, 30);
      const at = [...new Set(r.ints(r.int(1, 6), 0, T - 1))].sort((a, b) => a - b);
      return line(at.length, r.int(1, 12), T) + at.map((t) => line(t, r.int(1, 15))).join('');
    },
    tests: (r) => {
      const make = (n: number, M: number, T: number, c: number) => {
        const at = new Set<number>();
        while (at.size < n) at.add(r.int(0, T - 1));
        return line(n, M, T) + [...at].sort((a, b) => a - b).map((t) => line(t, r.int(1, c))).join('');
      };
      return ['1 1 1\n0 1\n', '1 1000000000 1000000000\n999999999 1000000000\n', '2 5 20\n0 9\n5 9\n', '2 100 50\n0 30\n10 30\n', make(20, 60, 1000, 90), make(30_000, 30_000, 1e9, 60_000), make(8000, 1e9, 1e9, 250_000), make(8000, 400_000, 1e9, 130_000), make(8000, 1, 20_000, 5)];
    },
    ref: String.raw`ll n, M, T;
cin >> n >> M >> T;
ll shows = 0, now = 0, unpaid = 0;
for (int i = 0; i <= n; i++) {
    ll t = T, c = 0;
    if (i < n) cin >> t >> c;
    ll gone = t - now;
    if (gone > shows) unpaid += gone - shows, shows = 0;
    else shows -= gone;
    shows = min(M, shows + c);
    now = t;
}
cout << unpaid << '\n';`,
  },
  {
    slug: 'squares-without-a-second-chance',
    title: 'Squares without a second chance',
    level: 'easy',
    tags: ['grid', 'implementation'],
    text: md`A crossword is a grid of black and white squares. A word is written into every longest possible stretch of **at least two** white squares that follow each other in a row or in a column.

If you do not know a word, it helps when its letters are also part of a crossing word. So the editor wants to know how good a new grid is: how many white squares belong to two words, how many to exactly one word, and how many to no word at all?`,
    input: String.raw`The first line contains the height $h$ and the width $w$. Each of the next $h$ lines contains $w$ characters, \`#\` for a black square and \`.\` for a white one.`.replaceAll('\\`', '`'),
    output: 'Three integers: the numbers of white squares in two words, in one word and in no word.',
    limits: String.raw`- $1 \le h, w \le 400$`,
    editorial: String.raw`There is no need to find the words. A white square is part of a word in its row exactly when the square to its left or the one to its right is white too: then the stretch around it has at least two squares. In the same way it is part of a word in its column exactly when the square above or below is white. Everything outside the grid counts as black.

So look at the four neighbours of each white square, add up the two answers, which gives 0, 1 or 2, and count. That is $O(h w)$.

Two shortcuts go wrong. Counting the white neighbours is not enough: a square with a white square on its left and another one on its right has two of them, but lies in only one word. And collecting the words first works, but it is easy to lose a stretch that ends at the border of the grid. Walking along the whole stretch from each square is correct too, but in a grid without black squares this takes $h w (h + w)$ steps, over $10^8$.`,
    solve: (s) => {
      const [first, ...g] = s.trim().split('\n') as [string, ...string[]];
      const [h, w] = nums(first) as [number, number];
      const words = Array.from({ length: h }, () => Array<number>(w).fill(0));
      const add = (squares: [number, number][]) => {
        let stretch: [number, number][] = [];
        for (const [y, x] of [...squares, [-1, -1] as [number, number]]) {
          if (y >= 0 && g[y]![x] === '.') stretch.push([y, x]);
          else {
            if (stretch.length > 1) for (const [a, b] of stretch) words[a]![b]!++;
            stretch = [];
          }
        }
      };
      for (let y = 0; y < h; y++) add(Array.from({ length: w }, (_, x) => [y, x]));
      for (let x = 0; x < w; x++) add(Array.from({ length: h }, (_, y) => [y, x]));
      const count = [0, 0, 0];
      words.forEach((row, y) => row.forEach((k, x) => g[y]![x] === '.' && count[k]!++));
      return join(count.reverse());
    },
    samples: [['4 5\n...#.\n.#...\n.##.#\n#..#.\n', 'The square at the bottom right has only black neighbours and belongs to no word. Two squares of the first row and three of the second row are part of two words each.']],
    small: (r) => {
      const [h, w] = [r.int(1, 5), r.int(1, 5)];
      return line(h, w) + Array.from({ length: h }, () => line(r.string(w, '#..'))).join('');
    },
    tests: (r) => {
      const make = (h: number, w: number, f: (y: number, x: number) => boolean) => line(h, w) + Array.from({ length: h }, (_, y) => line(Array.from({ length: w }, (_, x) => (f(y, x) ? '.' : '#')).join(''))).join('');
      return ['1 1\n.\n', '1 1\n#\n', '1 2\n..\n', '3 1\n.\n.\n#\n', '3 3\n.#.\n#.#\n.#.\n', make(400, 400, () => true), make(300, 300, (y, x) => y % 2 === 0 || x % 2 === 0), make(15, 15, () => r.next() < 0.8), make(400, 300, () => r.next() < 0.4), make(1, 400, () => r.next() < 0.6)];
    },
    ref: String.raw`int h, w;
cin >> h >> w;
vector<string> g(h + 2, string(w + 2, '#'));
for (int y = 1; y <= h; y++) {
    string s;
    cin >> s;
    g[y] = "#" + s + "#";
}
int count[3] = {0, 0, 0};
for (int y = 1; y <= h; y++) for (int x = 1; x <= w; x++) if (g[y][x] == '.') {
    int across = g[y][x - 1] == '.' || g[y][x + 1] == '.';
    int down = g[y - 1][x] == '.' || g[y + 1][x] == '.';
    count[across + down]++;
}
cout << count[2] << ' ' << count[1] << ' ' << count[0] << '\n';`,
  },
  {
    slug: 'a-quilt-without-a-top',
    title: 'A quilt without a top',
    level: 'easy',
    tags: ['grid', 'greedy', 'matrix'],
    text: String.raw`A square quilt is sewn from $n \times n$ patches, each of one colour. Its owner is annoyed that there is always a wrong way to lay it on the bed. She wants to replace some of the patches so that the quilt looks **exactly the same after a quarter turn**, and then of course after every further quarter turn as well.

Patches of every colour are at hand. How many patches does she have to replace at least?`,
    input: String.raw`The first line contains $n$. Each of the next $n$ lines contains $n$ lowercase letters, the colours of the patches.`,
    output: 'The smallest number of patches to replace.',
    limits: String.raw`- $1 \le n \le 400$`,
    editorial: String.raw`Follow one patch while the quilt is turned. The patch in row $i$ and column $j$ (counted from 0) moves to row $j$, column $n - 1 - i$. After four quarter turns it is back, so the patches fall into groups of four places that move onto each other. If $n$ is odd, the patch in the centre stays where it is and is a group of its own.

The quilt looks the same after a quarter turn exactly when all four patches of every group have the same colour. The groups have nothing to do with each other, so solve each one on its own: keep the colour that appears most often and replace the others, which costs 4 minus the largest count. The centre never costs anything.

It is wrong to make the quilt symmetric for a half turn first and fix the rest afterwards: for the colours a, b, a, b around a group the half turn is fine and costs nothing, yet two patches must go. Comparing each patch only with the next one of its group and counting the differences gives too many. The running time is $O(n^2)$.`,
    solve: (s) => {
      const [first, ...g] = s.trim().split('\n') as [string, ...string[]];
      const n = +first;
      let cost = 0;
      // One representative of each group: the top left quarter, a bit wider if n is odd.
      for (let i = 0; i < n >> 1; i++)
        for (let j = 0; j < (n + 1) >> 1; j++) {
          const four = [g[i]![j]!, g[j]![n - 1 - i]!, g[n - 1 - i]![n - 1 - j]!, g[n - 1 - j]![i]!];
          cost += 4 - Math.max(...four.map((c) => four.filter((d) => d === c).length));
        }
      return String(cost);
    },
    brute: (s) => {
      const [first, ...g] = s.trim().split('\n') as [string, ...string[]];
      const n = +first;
      const all = g.join('');
      let best = n * n;
      for (let code = 0; code < 3 ** (n * n); code++) {
        const q = Array.from({ length: n * n }, (_, i) => 'abc'[Math.floor(code / 3 ** i) % 3]!);
        if (q.every((c, i) => c === q[(i % n) * n + n - 1 - Math.floor(i / n)])) best = Math.min(best, q.filter((c, i) => c !== all[i]).length);
      }
      return String(best);
    },
    samples: [['3\naba\nbcb\nbba\n', 'The corners are a, a, a, b and the middles of the sides are b, b, b, b. Only the corner at the bottom left has to be replaced.'], ['2\nab\nba\n']],
    small: (r) => {
      const n = r.pick([1, 2, 2, 2, 2, 2, 2, 2, 3]);
      return line(n) + Array.from({ length: n }, () => line(r.string(n, 'abc'))).join('');
    },
    tests: (r) => {
      const make = (n: number, from: string) => line(n) + Array.from({ length: n }, () => line(r.string(n, from))).join('');
      // A finished quilt with some patches spoiled.
      const nearly = (n: number, spoiled: number) => {
        const q = Array.from({ length: n }, () => Array<string>(n).fill(''));
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (!q[i]![j]) {
          let [y, x] = [i, j];
          const c = r.string(1, 'abcdefgh');
          for (let k = 0; k < 4; k++) {
            q[y]![x] = c;
            [y, x] = [x, n - 1 - y];
          }
        }
        for (let k = 0; k < spoiled; k++) q[r.int(0, n - 1)]![r.int(0, n - 1)] = r.string(1, 'abcdefgh');
        return line(n) + q.map((x) => line(x.join(''))).join('');
      };
      return ['1\nz\n', '2\nab\ncd\n', '3\nabc\nabc\nabc\n', '4\nabab\nbaba\nabab\nbaba\n', nearly(5, 3), nearly(301, 500), nearly(200, 0), make(400, 'ab'), make(399, 'abcdefghijklmnopqrstuvwxyz')];
    },
    ref: String.raw`int n;
cin >> n;
vector<string> g(n);
for (auto &r : g) cin >> r;
vector<vector<bool>> seen(n, vector<bool>(n));
int cost = 0;
for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) {
    if (seen[i][j]) continue;
    map<char, int> count;
    int y = i, x = j, size = 0, most = 0;
    while (!seen[y][x]) {
        seen[y][x] = true;
        size++;
        most = max(most, ++count[g[y][x]]);
        int t = y;
        y = x;
        x = n - 1 - t;
    }
    cost += size - most;
}
cout << cost << '\n';`,
  },
  {
    slug: 'the-plate-of-the-future',
    title: 'The plate of the future',
    level: 'easy',
    tags: ['math', 'strings', 'implementation'],
    text: md`An office hands out number plates one after another. Each place of a plate is either always a letter or always a digit, depending on the country. The letters \`I\`, \`O\` and \`Q\` are never used, because they look like 1 and 0, so there are 23 letters.

The next plate is found like this: move the **last** character on to the next letter or digit. If it was already the last one, \`Z\` or \`9\`, it goes back to \`A\` or \`0\`, and the character to its left is moved on in the same way, and so on. After the very last plate the office starts again with the first one, which has only \`A\` and \`0\`.

Today's plate is known. What does the plate look like that is handed out $k$ plates later?`,
    input: String.raw`The first line contains today's plate, a string of digits and uppercase letters other than \`I\`, \`O\` and \`Q\`. The second line contains $k$.`.replaceAll('\\`', '`'),
    output: String.raw`The plate $k$ plates later.`,
    limits: String.raw`- The plate has 1 to 10 characters
- $1 \le k \le 10^{15}$`,
    editorial: String.raw`Handing out the plates one by one takes too long for $k = 10^{15}$. The plates are simply numbers written in an unusual way: some places count to 10 and others to 23. So add $k$ like on paper, from right to left, with a carry.

At the last place, let $v$ be the value of the character (its place among the allowed ones, starting with 0) and $b$ be 10 or 23. The new value is $(v + k) \bmod b$, and $\lfloor (v + k) / b \rfloor$ is carried to the next place, where it takes the role of $k$. A carry that is left over at the front is dropped, which is exactly the fresh start after the last plate.

Watch out for the missing letters. The letters do not lie next to each other in the character table any more, so computing with character codes gives wrong results after \`H\`. Use a string of the 23 allowed letters and look up places in it. The carry can be huge at the first steps, so it needs 64 bits. The time is proportional to the length of the plate.`.replaceAll('\\`', '`'),
    solve: (s) => {
      const [plate, k] = s.trim().split('\n') as [string, string];
      let carry = +k;
      let out = '';
      for (const c of [...plate].reverse()) {
        const from = kind(c);
        const v = from.indexOf(c) + carry;
        out = from[v % from.length]! + out;
        carry = Math.floor(v / from.length);
      }
      return out;
    },
    brute: (s) => {
      const [plate, k] = s.trim().split('\n') as [string, string];
      const p = [...plate];
      for (let t = 0; t < +k; t++)
        for (let i = p.length - 1; i >= 0; i--) {
          const from = kind(p[i]!);
          const next = from[from.indexOf(p[i]!) + 1];
          p[i] = next ?? from[0]!;
          if (next) break;
        }
      return p.join('');
    },
    samples: [['AH98\n3\n', 'The plates are AH99, AJ00 and AJ01. There is no I.'], ['Z9\n1\n', 'After the last plate the first one follows.'], ['7KP042\n1000000\n']],
    small: (r) => line(Array.from({ length: r.int(1, 5) }, () => r.pick([...r.pick([PLATE, '0123456789', 'Z9'])])).join('')) + line(r.pick([r.int(1, 30), r.int(1, 3000)])),
    tests: (r) => {
      const make = (n: number, k: string) => line(Array.from({ length: n }, () => r.pick([...r.pick([PLATE, '0123456789'])])).join('')) + line(k);
      return ['9\n1\n', 'H\n1\n', 'N\n1\n', 'P\n1\n', 'ZZ99ZZ99ZZ\n1\n', 'A\n1000000000000000\n', 'ZZZZZZZZZZ\n1000000000000000\n', '0000000000\n999999999999999\n', '00A00B\n22999\n', make(10, '999999999999999'), make(10, '123456789012345'), make(9, '987654321098765'), make(7, '3000000019')];
    },
    ref: String.raw`string abc = "ABCDEFGHJKLMNPRSTUVWXYZ", p;
ll k;
cin >> p >> k;
int n = p.size();
// The plate as one number, with a different base for each place.
ll all = 1, value = 0;
for (int i = 0; i < n; i++) {
    bool digit = isdigit(p[i]);
    ll b = digit ? 10 : 23;
    all *= b;
    value = value * b + (digit ? p[i] - '0' : (ll)abc.find(p[i]));
}
value = (value + k) % all;
for (int i = n - 1; i >= 0; i--) {
    if (isdigit(p[i])) p[i] = '0' + value % 10, value /= 10;
    else p[i] = abc[value % 23], value /= 23;
}
cout << p << '\n';`,
  },
  {
    slug: 'exactly-one-letter-each',
    title: 'Exactly one letter each',
    level: 'easy',
    tags: ['strings', 'ad hoc'],
    text: String.raw`Children sit in a row and pass on a word in whispers. Every child is a bit naughty: it hears a word and passes it on with **exactly one letter replaced by a different letter** of the alphabet from a to z. The length never changes, and it does not matter whether the result is a real word.

The teacher whispers the first word to the first child and writes down what the last child says. Can the result be true? For each of several rounds you know both words and the number of children.`,
    input: String.raw`The first line contains the number of rounds $t$. Each of the next $t$ lines contains the teacher's word, the last child's word and the number of children $n$. Both words consist of lowercase letters and have the same length.`,
    output: 'For each round one line with `YES` or `NO`.',
    limits: String.raw`- $1 \le t \le 1000$
- The words have 1 to 50 letters
- $1 \le n \le 10^9$`,
    editorial: String.raw`Let $d$ be the number of places where the two words differ. Each child changes one place, so fewer than $d$ children can never be enough.

If there are more than $d$ children, the additional ones must do something harmless. It looks as if they had to work in pairs, one spoiling a letter and the next one repairing it, so that $n - d$ would have to be even. But there are 26 letters: on the way from a to b a letter can take a detour, a to x to b, and this uses up **one** additional child. So every $n \ge d$ works as long as at least one place differs: make the detour in that place as long as needed.

Only the case $d = 0$ is different. With one child the word has certainly changed, so the answer is \`NO\`. With two children the second one repairs the letter, and with three or more the letter takes a round trip such as a, x, y, a.

So the answer is \`YES\` exactly when $n \ge d$ and not ($d = 0$ and $n = 1$). Each round takes time proportional to the length of the words.`.replaceAll('\\`', '`'),
    solve: (s) =>
      rows(s)
        .map(([a, b, n]) => {
          const d = [...a!].filter((c, i) => c !== b![i]).length;
          return +n! >= d && !(d === 0 && +n! === 1) ? 'YES' : 'NO';
        })
        .join('\n'),
    brute: (s) =>
      rows(s)
        .map(([a, b, n]) => {
          let words = new Set([a!]);
          for (let k = 0; k < +n!; k++) {
            const next = new Set<string>();
            for (const w of words) for (let i = 0; i < w.length; i++) for (const c of 'abcdefghijklmnopqrstuvwxyz') if (c !== w[i]) next.add(w.slice(0, i) + c + w.slice(i + 1));
            words = next;
          }
          return words.has(b!) ? 'YES' : 'NO';
        })
        .join('\n'),
    samples: [['4\nlion pion 2\nlion lamp 2\nmoon moon 1\nmoon moon 3\n', 'In the first round the l can become an x and then a p. In the second round three letters have changed, but there are only two children.']],
    small: (r) => {
      const t = r.int(1, 2);
      return line(t) + Array.from({ length: t }, () => {
        const n = r.int(1, 2);
        return line(r.string(n, 'abz'), r.string(n, 'abz'), r.int(1, 4));
      }).join('');
    },
    tests: (r) => {
      const abc = 'abcdefghijklmnopqrstuvwxyz';
      const make = (t: number, len: number, off: (d: number) => number) => line(t) + Array.from({ length: t }, () => {
        const a = r.string(r.int(1, len), abc);
        const p = r.next() * r.next();
        const b = [...a].map((c) => (r.next() < p ? r.pick([...abc]) : c)).join('');
        const d = [...a].filter((c, i) => c !== b[i]).length;
        return line(a, b, Math.max(1, off(d)));
      }).join('');
      return [
        '1\na a 1\n', '4\na a 2\na a 3\na b 1\na b 2\n', '3\nabc abd 1000000000\nabc abc 1000000000\nabc abc 999999999\n', '3\nab ba 1\nab ba 2\nab ba 3\n',
        make(1000, 50, (d) => d + r.int(-1, 1)), make(1000, 3, (d) => d + r.int(-1, 2)), make(1000, 50, () => r.int(1, 50)), make(1000, 50, () => r.int(1, 1e9)),
      ];
    },
    ref: String.raw`int t;
cin >> t;
while (t--) {
    string a, b;
    ll n;
    cin >> a >> b >> n;
    for (size_t i = 0; i < a.size(); i++) n -= a[i] != b[i];
    bool ok = n == 0 ? a != b : n > 0 && (a != b || n >= 2);
    cout << (ok ? "YES" : "NO") << '\n';
}`,
  },
  {
    slug: 'levers-on-the-marble-run',
    title: 'Levers on the marble run',
    level: 'medium',
    tags: ['simulation', 'dynamic programming', 'grid'],
    text: String.raw`A marble run is built as a triangle: row 1 has one lever, row 2 has two, and so on down to row $r$ with $r$ levers. A marble that hits a lever is sent to the left or to the right, and the push flips the lever, so the **next** marble that arrives there goes to the other side. At the start all levers send marbles to the left.

From lever $j$ of a row the marble falls onto lever $j$ of the next row if it goes left, and onto lever $j + 1$ if it goes right. Below the last row there are $r + 1$ cups in the same way.

Marbles are dropped onto the top lever one after another, each when the one before it has reached its cup. In which cup does marble number $k$ land?`,
    input: String.raw`One line with the two integers $r$ and $k$.`,
    output: String.raw`The number of the cup, counted from 1 at the left.`,
    limits: String.raw`- $1 \le r \le 1000$
- $1 \le k \le 10^{15}$`,
    editorial: String.raw`Dropping $k$ marbles one by one is impossible, but a lever does not care about the order of events elsewhere, only about **how many** marbles have come by. If $c$ marbles have hit a lever, $\lceil c / 2 \rceil$ of them went left and $\lfloor c / 2 \rfloor$ went right.

So send the first $k - 1$ marbles down together. Start with $k - 1$ at the top, split the number at each lever in this way, and add up what arrives from the two sides in the next row. Now the state of every lever is known: it sends the next marble to the left if its count is even and to the right if it is odd. Finally let marble $k$ run down alone.

Together this takes $O(r^2)$, half a million levers. Working with fractions, as if each lever split the marbles exactly in half, soon goes wrong because of the odd counts. It is also tempting to look for a pattern in the binary digits of $k$; that works in a tree, where each lever is reached in only one way, but here the paths join again.`,
    solve: (s) => {
      const [r, k] = nums(s) as [number, number];
      const cups = (marbles: number) => {
        let row = [marbles];
        for (let i = 1; i <= r; i++) {
          const next = Array<number>(i + 1).fill(0);
          row.forEach((c, j) => {
            next[j]! += Math.ceil(c / 2);
            next[j + 1]! += Math.floor(c / 2);
          });
          row = next;
        }
        return row;
      };
      const [a, b] = [cups(k), cups(k - 1)];
      return String(a.findIndex((x, i) => x !== b[i]) + 1);
    },
    brute: (s) => {
      const [r, k] = nums(s) as [number, number];
      const right = Array.from({ length: r }, (_, i) => Array<boolean>(i + 1).fill(false));
      let j = 0;
      for (let m = 0; m < k; m++) {
        j = 0;
        for (const row of right) {
          const go = row[j]!;
          row[j] = !go;
          if (go) j++;
        }
      }
      return String(j + 1);
    },
    samples: [['2 3\n', 'Marble 1 goes left twice into cup 1. Marble 2 goes right and then left into cup 2. Marble 3 goes left at the top and then right, into cup 2.'], ['3 8\n']],
    small: (r) => line(r.int(1, 7), r.int(1, 200)),
    tests: (r) => ['1 1\n', '1 2\n', '1000 1\n', '10 1024\n', '1000 1000000000000000\n', '999 999999999999999\n', '1000 562949953421312\n', '50 1000000\n', line(1000, 123_456_789_012_345), line(500, 1e14 + r.int(1, 1e9)), line(997, 8e14 + r.int(1, 1e9)), line(30, 5e14 + r.int(1, 1e9))],
    ref: String.raw`int r;
ll k;
cin >> r >> k;
vector<ll> row{k - 1};
int at = 0;
for (int i = 1; i <= r; i++) {
    vector<ll> next(i + 1);
    for (int j = 0; j < i; j++) next[j] += (row[j] + 1) / 2, next[j + 1] += row[j] / 2;
    at += row[at] % 2;
    row = next;
}
cout << at + 1 << '\n';`,
  },
  {
    slug: 'everybody-on-the-beat',
    title: 'Everybody on the beat',
    level: 'medium',
    tags: ['number theory', 'strings', 'simulation'],
    text: md`Each musician of a drum group has a short pattern of beats and repeats it over and over without a pause. In a pattern, \`x\` is a beat on which the drum is hit and \`.\` a beat of silence. All musicians start together with the first character of their patterns, but the patterns can have different lengths.

The audience waits for the moment when **everybody** hits the drum on the same beat. On which beat does this happen for the first time?`,
    input: String.raw`The first line contains the number of musicians $n$. Each of the next $n$ lines contains one pattern.`,
    output: String.raw`The number of the beat, where the music starts with beat 1, or $-1$ if it never happens.`,
    limits: String.raw`- $1 \le n \le 10^4$
- Each pattern has 1 to 16 characters`,
    editorial: String.raw`Two observations make this small. First, everything repeats after $L$ beats, where $L$ is the least common multiple of the pattern lengths. No length is above 16, and $\operatorname{lcm}(1, \dots, 16) = 720720$. If the moment has not come by then, it never will.

Checking $10^4$ musicians on each of 720720 beats is still too slow. But two musicians with patterns of the **same length** always stay in step with each other. They can be merged into one pattern that has a hit only where both have one. After that at most 16 patterns are left, one for each length, and $720720 \cdot 16$ steps are easy.

So: merge the patterns by length, then go through the beats $0, 1, 2, \dots$ and check whether the pattern of each length $p$ has a hit at place $t \bmod p$. Remember that beats are counted from 1 in the output.

Stopping after some guessed number of beats, for example after the longest pattern squared, misses late moments. Handling pairs of musicians with the Chinese remainder theorem works too, but each pattern has several hits, so the number of combinations explodes.`,
    solve: (s) => {
      const [, ...patterns] = s.trim().split('\n');
      const merged = new Map<number, boolean[]>();
      for (const p of patterns) {
        const m = merged.get(p.length) ?? Array<boolean>(p.length).fill(true);
        merged.set(p.length, m.map((v, i) => v && p[i] === 'x'));
      }
      const all = [...merged];
      for (let t = 0; t < 720_720; t++) if (all.every(([len, m]) => m[t % len])) return String(t + 1);
      return '-1';
    },
    brute: (s) => {
      const [, ...patterns] = s.trim().split('\n');
      const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
      const L = patterns.reduce((l, p) => (l / gcd(l, p.length)) * p.length, 1);
      for (let t = 0; t < L; t++) if (patterns.every((p) => p[t % p.length] === 'x')) return String(t + 1);
      return '-1';
    },
    samples: [['3\nx..\n.x\n.xxx\n', 'The first musician plays on beats 1, 4, 7, 10 and so on, the second one on all even beats. On beat 4 the third one plays too.'], ['2\nx.\n.x..\n', 'The first one plays only on odd beats and the second one only on even beats.']],
    small: (r) => {
      const n = r.int(1, 4);
      return line(n) + Array.from({ length: n }, () => line(r.string(r.int(1, 7), r.pick(['x.', 'xx.', 'xxx.'])))).join('');
    },
    tests: (r) => {
      // Everybody plays on beat `t` (counted from 0); other hits appear with the given chance.
      const make = (n: number, t: number, chance: number, lengths: number[]) => line(n) + Array.from({ length: n }, () => {
        const len = r.pick(lengths);
        return line(Array.from({ length: len }, (_, i) => (i === t % len || r.next() < chance ? 'x' : '.')).join(''));
      }).join('');
      const all = Array.from({ length: 16 }, (_, i) => i + 1);
      const never = (n: number) => make(n, 700_001, 0.99, all).split('\n').map((l) => (l.length === 16 ? l.replace(/x/g, (_, i: number) => (i % 2 ? '.' : 'x')) : l)).join('\n');
      return [
        '1\n.\n', '1\nx\n', '2\n..x\n...x\n', '2\nxx..\n..xxxx\n', make(5, 100_000, 0.2, [16, 9, 5, 7, 11, 13]), make(10_000, 720_719, 0.9, all), make(10_000, 654_321, 0.999, all),
        make(10_000, 77, 0.5, [16, 15, 13]), never(10_000), make(10_000, 720_000, 0.99, [16, 15, 13, 11, 14, 9]),
      ];
    },
    ref: String.raw`int n;
cin >> n;
int mask[17];
fill(mask, mask + 17, -1);
while (n--) {
    string s;
    cin >> s;
    int m = 0;
    for (size_t i = 0; i < s.size(); i++) if (s[i] == 'x') m |= 1 << i;
    mask[s.size()] &= m;
}
// Cross out the beats on which some length is silent.
const int L = 720720;
vector<char> silent(L);
for (int p = 1; p <= 16; p++) for (int i = 0; i < p; i++)
    if (!(mask[p] >> i & 1)) for (int t = i; t < L; t += p) silent[t] = 1;
int t = 0;
while (t < L && silent[t]) t++;
cout << (t < L ? t + 1 : -1) << '\n';`,
  },
  {
    slug: 'lapped-on-the-track',
    title: 'Lapped on the track',
    level: 'medium',
    tags: ['sorting', 'fenwick tree', 'math', 'divide and conquer'],
    text: String.raw`$n$ runners start together at the same line of a circular track that is $L$ metres long. All run in the same direction for one hour, each at a constant speed of their own, and the distances that they cover are written down.

Whenever a faster runner catches up with a slower one after the start, this counts as one lapping. Two runners can meet like this several times. Catching up exactly at the end of the hour counts too, but standing together at the start does not. Runners with the same speed never lap each other.

How many lappings were there in total, over all pairs of runners?`,
    input: String.raw`The first line contains $n$ and $L$. The second line contains $d_1, \dots, d_n$, the distances in metres.`,
    output: 'The total number of lappings.',
    limits: String.raw`- $1 \le n \le 10^5$
- $1 \le L \le 10^6$
- $0 \le d_i \le 10^6$`,
    editorial: String.raw`The faster runner of a pair catches the slower one each time the lead reaches another full lap. So a pair with $d_i \ge d_j$ counts $\lfloor (d_i - d_j) / L \rfloor$ times. Adding this up over all pairs is quadratic, $5 \cdot 10^9$ pairs.

Write $d = qL + r$ with $0 \le r < L$, full laps and the rest. Then
$$\left\lfloor \frac{d_i - d_j}{L} \right\rfloor = q_i - q_j - [r_i < r_j],$$
where the bracket is 1 if the condition holds and 0 if not. After sorting by distance, the first part is easy: runner number $i$ (from 0) in this order has $i$ slower ones and $n - 1 - i$ faster ones, so $q_i$ is added $i$ times and subtracted $n - 1 - i$ times.

What remains is the number of pairs in this order with $r_j > r_i$ and $j$ before $i$. These are the inversions of the sequence of rests, counted with merge sort or a Fenwick tree in $O(n \log n)$.

Ignoring the rests and using only $q_i - q_j$ is the usual mistake: 1.1 laps and 0.9 laps differ in $q$, but nobody was lapped. The sum needs 64 bits.`,
    solve: (s) => {
      const [n, L, ...d] = nums(s) as [number, number, ...number[]];
      d.sort((a, b) => a - b);
      const tree = new Int32Array(L + 2);
      let total = 0;
      d.forEach((x, i) => {
        const [q, r] = [Math.floor(x / L), x % L];
        total += q * (2 * i - n + 1);
        // Slower runners with a rest of at most r.
        let small = 0;
        for (let k = r + 1; k > 0; k -= k & -k) small += tree[k]!;
        total -= i - small;
        for (let k = r + 1; k <= L; k += k & -k) tree[k]!++;
      });
      return String(total);
    },
    brute: (s) => {
      const [n, L, ...d] = nums(s) as [number, number, ...number[]];
      let total = 0;
      for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) total += Math.floor(Math.abs(d[i]! - d[j]!) / L);
      return String(total);
    },
    samples: [['4 400\n1000 550 1400 200\n', 'The runner with 1400 metres laps the one with 200 three times, the one with 550 twice and the one with 1000 once. The one with 1000 laps the one with 200 twice and the one with 550 once.'], ['3 1000\n1100 900 1100\n']],
    small: (r) => {
      const n = r.int(1, 7);
      return line(n, r.int(1, 8)) + line(...r.ints(n, 0, 30));
    },
    tests: (r) => {
      const n = 15_000;
      return ['1 1\n0\n', '2 5\n0 10\n', '5 7\n3 3 3 3 3\n', '6 10\n9 18 27 36 45 54\n', line(100_000, 400) + line(...r.ints(100_000, 0, 1e6)), line(n, 1) + line(...Array.from({ length: n }, (_, i) => (i % 2 ? 1e6 : 0))), line(n, 1e6) + line(...r.ints(n, 0, 1e6)), line(n, 999) + line(...Array.from({ length: n }, (_, i) => (i * 998) % 1_000_000)), line(n, 333_333) + line(...r.ints(n, 5e5, 1e6))];
    },
    ref: String.raw`int n;
ll L;
cin >> n >> L;
vector<ll> d(n), r(n);
for (auto &x : d) cin >> x;
sort(d.begin(), d.end());
ll total = 0;
for (int i = 0; i < n; i++) total += d[i] / L * (2LL * i - n + 1), r[i] = d[i] % L;
cout << total - inversions(r) << '\n';`,
    helpers: String.raw`ll inversions(vector<ll> &a) {
    int n = a.size();
    if (n < 2) return 0;
    vector<ll> x(a.begin(), a.begin() + n / 2), y(a.begin() + n / 2, a.end());
    ll c = inversions(x) + inversions(y);
    size_t i = 0, j = 0;
    for (auto &v : a) {
        if (j == y.size() || (i < x.size() && x[i] <= y[j])) v = x[i++];
        else v = y[j++], c += x.size() - i;
    }
    return c;
}`,
  },
  {
    slug: 'which-pile-is-it-in',
    title: 'Which pile is it in?',
    level: 'medium',
    tags: ['math', 'intervals', 'simulation'],
    text: String.raw`A magician has a deck of $p \cdot m$ different cards, and a guest secretly picks one of them in mind. Then the magician repeats the following round:

- She deals the whole deck, card by card from the top, onto piles $1, 2, \dots, p$, then again onto $1, 2, \dots, p$, and so on. Each pile gets $m$ cards.
- The guest names the pile $a$ that contains the secret card.
- She puts the piles together again, so that exactly $c - 1$ of the other piles lie **above** the named one. Inside a pile nothing changes: the card that was dealt onto it first is on top.

The magician can follow where every card of the deck is. After each round, how many cards can still be the secret one, given all the answers so far?`,
    input: String.raw`The first line contains $p$, $m$ and the number of rounds $r$. Each of the next $r$ lines contains $a$ and $c$ for one round.`,
    output: String.raw`For each round one line with the number of cards that are still possible. This is 0 if the guest must have made a mistake.`,
    limits: String.raw`- $1 \le p, m \le 10^9$ and $p \cdot m \le 10^{15}$
- $1 \le r \le 10^4$
- $1 \le a, c \le p$`,
    editorial: String.raw`Number the places in the deck $0, 1, \dots, pm - 1$ from the top. The card at place $x$ is dealt onto pile $x \bmod p + 1$ and becomes number $\lfloor x / p \rfloor$ in it. When the piles are put together, it moves to place $(c - 1) \cdot m + \lfloor x / p \rfloor$.

The deck is too large to store. The key is that the possible places always form **one block** without holes. At the start that is the whole deck. If the possible places are $l, \dots, h$, the answer $a$ keeps only those with $x \bmod p = a - 1$, which are every $p$-th place of the block. After dividing by $p$ these are consecutive numbers again, and so are their new places.

So a round only updates two numbers. The smallest row is $\lceil (l - (a - 1)) / p \rceil$, the largest is $\lfloor (h - (a - 1)) / p \rfloor$, and adding $(c - 1) m$ to both gives the new block. If the smallest exceeds the largest, no card is left, and it stays that way.

Just dividing the count by $p$ in each round is not enough: a block of 7 cards on 3 piles leaves 2 or 3, depending on where it begins. Beware of integer division when $l$ or $h$ is below $a - 1$: languages round negative numbers differently. Each round takes $O(1)$.`,
    solve: (s) => {
      const [[p, m], ...answers] = s.trim().split('\n').map((l) => l.split(' ').map(BigInt)) as [[bigint, bigint], ...[bigint, bigint][]];
      let [l, count] = [0n, p * m];
      return answers
        .map(([a, c]) => {
          // The first possible place that is dealt onto pile a, and how many follow in steps of p.
          const skip = (((a - 1n - l) % p) + p) % p;
          count = count > skip ? (count - skip - 1n) / p + 1n : 0n;
          l = (c - 1n) * m + (l + skip) / p;
          return count;
        })
        .join('\n');
    },
    brute: (s) => {
      const [[p, m], ...answers] = s.trim().split('\n').map((l) => l.split(' ').map(Number)) as [[number, number], ...[number, number][]];
      let deck = Array.from({ length: p * m }, (_, i) => i);
      let possible = new Set(deck);
      return answers
        .map(([a, c]) => {
          const piles = Array.from({ length: p }, (): number[] => []);
          deck.forEach((x, i) => piles[i % p]!.push(x));
          const named = piles.splice(a - 1, 1)[0]!;
          possible = new Set(named.filter((x) => possible.has(x)));
          piles.splice(c - 1, 0, named);
          deck = piles.flat();
          return possible.size;
        })
        .join('\n');
    },
    samples: [
      ['3 7 3\n1 2\n3 2\n2 2\n', 'The well-known trick with 21 cards: the named pile always goes into the middle. After round 1 the possible cards are at places 8 to 14 of the deck. Two of these are dealt onto pile 3, and one of those two onto pile 2.'],
      ['2 2 3\n1 1\n2 1\n2 1\n', 'After the second round the secret card is known and lies on top. So it cannot be in pile 2 in the third round.'],
    ],
    small: (r) => {
      const [p, k] = [r.int(1, 5), r.int(1, 5)];
      return line(p, r.int(1, 12), k) + Array.from({ length: k }, () => line(r.int(1, p), r.int(1, p))).join('');
    },
    tests: (r) => {
      // The guest really has a card in mind, so the count never drops to 0.
      const honest = (p: number, m: number, k: number, place: () => number) => {
        let x = BigInt(r.int(0, p - 1)) * BigInt(m) + BigInt(r.int(0, m - 1));
        return line(p, m, k) + Array.from({ length: k }, () => {
          const [a, c] = [x % BigInt(p) + 1n, place()];
          x = BigInt(c - 1) * BigInt(m) + x / BigInt(p);
          return line(a, c);
        }).join('');
      };
      const random = (p: number, m: number, k: number) => line(p, m, k) + Array.from({ length: k }, () => line(r.int(1, p), r.int(1, p))).join('');
      return [
        '1 1 1\n1 1\n', '1 1000000000 2\n1 1\n1 1\n', '1000000000 1 2\n7 1000000000\n1000000000 1\n', '5 1 3\n2 2\n2 2\n3 2\n', honest(2, 1e9, 60, () => r.int(1, 2)), honest(3, 1e9, 10_000, () => 2), honest(1e6, 1e9, 10, () => r.int(1, 1e6)),
        random(2, 1e9, 10_000), random(3, 999_999_999, 40), honest(7, 1e9, 100, () => r.pick([1, 7])), honest(2, 1e9, 40, () => 2),
      ];
    },
    ref: String.raw`ll p, m;
int r;
cin >> p >> m >> r;
ll l = 0, h = p * m - 1;
bool empty = false;
while (r--) {
    ll a, c;
    cin >> a >> c;
    a--;
    if (!empty) {
        ll first = l <= a ? 0 : (l - a + p - 1) / p;
        ll last = h < a ? -1 : (h - a) / p;
        if (first > last) empty = true;
        l = (c - 1) * m + first;
        h = (c - 1) * m + last;
    }
    cout << (empty ? 0 : h - l + 1) << '\n';
}`,
  },
];
