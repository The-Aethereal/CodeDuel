import { join, nums, type Rng } from '../kit';
import { line, type LibraryProblem } from './define';

/** String.raw that also accepts escaped backticks. */
const md = (s: TemplateStringsArray) => String.raw(s).replaceAll('\\`', '`');
const words = (s: string) => s.trim().split(/\s+/);
const shuffled = (r: Rng, xs: number[]) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = r.int(0, i);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
};
const DIGITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

/** A random order in which a pile of n cups can be taken away; `eager` is the chance to take rather than to add. */
const cupOrder = (r: Rng, n: number, eager: number) => {
  const pile: number[] = [];
  const out: number[] = [];
  for (let next = 1; out.length < n; ) {
    if (next > n || (pile.length && r.next() < eager)) out.push(pile.pop()!);
    else pile.push(next++);
  }
  return out;
};

export const basics3: LibraryProblem[] = [
  {
    slug: 'the-lazy-thermostat',
    title: 'The lazy thermostat',
    level: 'easy',
    tags: ['simulation', 'arrays'],
    text: String.raw`A heater that switches on and off all the time wears out quickly, so its thermostat is lazy on purpose. Once per minute it reads the temperature $t$ and compares it with two limits $L < H$:

- if $t < L$, the heater is switched on (or stays on);
- if $t > H$, it is switched off (or stays off);
- otherwise the heater stays **as it was**.

The heater is off before the first reading, and each decision holds for the whole minute that follows. For how many minutes does the heater run, and how many times is it switched from off to on?`,
    input: String.raw`The first line contains $n$, $L$ and $H$. The second line contains the readings $t_1, \dots, t_n$, one for each minute.`,
    output: 'The number of minutes with the heater on, and the number of times it is switched on.',
    limits: String.raw`- $1 \le n \le 5 \cdot 10^4$
- $-100 \le L < H \le 100$
- $-100 \le t_i \le 100$`,
    editorial: String.raw`The current reading does not tell you whether the heater is on: between the limits it depends on the past. So the program needs one bit of memory, a variable that survives from one minute to the next.

For each reading, first update this state. If $t < L$ and the heater was off, set it to on and count a switch. If $t > H$, set it to off. In every other case leave it alone. After the update, add one minute if the heater is on. The whole loop is $O(n)$.

Two mistakes are typical. One is to count a minute whenever $t \le H$, which also counts mild minutes after the heater has been switched off. The other is to count a switch at every reading below $L$, although a heater that is already running is not switched on again. Readings equal to $L$ or $H$ change nothing, because both comparisons are strict.`,
    solve: (s) => {
      const [, lo, hi, ...t] = nums(s) as [number, number, number, ...number[]];
      // Between two hot readings the heater runs from the first cold one to the end.
      const kinds = t.map((x) => (x < lo ? 'c' : x > hi ? 'h' : '-')).join('').split('h');
      const runs = kinds.filter((k) => k.includes('c')).map((k) => k.length - k.indexOf('c'));
      return `${runs.reduce((a, b) => a + b, 0)} ${runs.length}`;
    },
    samples: [
      ['8 18 21\n20 17 19 21 22 20 16 15\n', 'The heater runs in minutes 2 to 4 and again in minutes 7 and 8. In minute 6 it stays off.'],
      ['3 5 9\n5 9 10\n', 'No reading is below 5.'],
    ],
    small: (r) => {
      const n = r.int(1, 9);
      const lo = r.int(-3, 2);
      return line(n, lo, lo + r.int(1, 3)) + line(...r.ints(n, -5, 6));
    },
    tests: (r) => {
      const n = 50_000;
      let t = 20;
      const walk = Array.from({ length: n }, () => (t = Math.max(-100, Math.min(100, t + r.int(-1, 1)))));
      return [
        '1 0 1\n-1\n', '1 0 1\n0\n', '6 -5 5\n-6 -6 6 6 -6 5\n', '5 10 20\n9 10 20 21 20\n', '4 -100 100\n-100 100 0 0\n',
        line(n, 15, 25) + line(...walk), line(n, -50, 50) + line(...r.ints(n, -100, 100)), line(n, 0, 1) + line(...r.ints(n, -1, 2)), line(n, 5, 90) + line(...r.ints(n, 0, 88)),
      ];
    },
    ref: String.raw`int n, lo, hi;
cin >> n >> lo >> hi;
bool on = false;
int minutes = 0, starts = 0;
while (n--) {
    int t;
    cin >> t;
    if (t < lo && !on) on = true, starts++;
    if (t > hi) on = false;
    minutes += on;
}
cout << minutes << ' ' << starts << '\n';`,
  },
  {
    slug: 'double-triple-four',
    title: 'Double triple four',
    level: 'easy',
    tags: ['parsing', 'strings'],
    text: md`Grandfather reads a very long number over the phone. He says the digits as words, \`zero\` to \`nine\`, but he likes to save time: \`double seven\` means 77 and \`triple zero\` means 000.

He even combines these words. \`double\` doubles **everything that the next item stands for**, and \`triple\` triples it, so \`double triple four\` is twice 444, which makes 444444.

Write down the number.`,
    input: md`The first line contains $n$, the number of words. The second line contains the words, each of them a digit from \`zero\` to \`nine\`, \`double\` or \`triple\`. The last word is a digit.`,
    output: 'The digits of the number without spaces. Leading zeros are kept.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- The number has at most $3 \cdot 10^5$ digits`,
    editorial: md`A digit word is always preceded by a possibly empty chain of \`double\` and \`triple\`. The chain multiplies: \`double triple four\` is $2 \cdot 3 = 6$ fours. So keep a factor $f$ that starts at 1. The word \`double\` multiplies it by 2 and \`triple\` by 3. When a digit arrives, write it $f$ times and set $f$ back to 1.

Adding the factors is the natural mistake, since it agrees with multiplying for a single word but gives 5 fours here. Replacing the text \`double x\` by \`x x\` from left to right also breaks: after the first step \`double triple four\` becomes \`triple triple four\`, which is 9 fours.

If you build the result piece by piece, append to a list or a buffer. In languages with immutable strings, repeated concatenation may copy the whole number each time. The time is linear in the input plus the output.

The number does not fit into any integer type, and leading zeros count, so treat it as text.`,
    solve: (s) => {
      const [, ...w] = words(s);
      const out: string[] = [];
      let item = '';
      for (const x of w.reverse()) {
        if (x === 'double') item += item;
        else if (x === 'triple') item = item.repeat(3);
        else {
          out.push(item);
          item = String(DIGITS.indexOf(x));
        }
      }
      return [...out, item].reverse().join('');
    },
    samples: [
      ['7\nzero double seven one double triple four\n', 'Zero, then 77, then one, then six fours.'],
      ['5\ntriple zero nine double nine\n'],
    ],
    small: (r) => {
      const w = Array.from({ length: r.int(0, 9) }, () => (r.int(0, 1) ? r.pick(['double', 'triple']) : r.pick(DIGITS)));
      return line(w.length + 1) + line(...w, r.pick(DIGITS));
    },
    tests: (r) => {
      const make = (n: number, chance: number, cap: number) => {
        const w: string[] = [];
        for (let i = 1, f = 1; i < n; i++) {
          const m = r.int(2, 3);
          if (r.next() < chance && f * m <= cap) {
            f *= m;
            w.push(m === 2 ? 'double' : 'triple');
          } else {
            f = 1;
            w.push(r.pick(DIGITS));
          }
        }
        return line(n) + line(...w, r.pick(DIGITS));
      };
      const digits = Array.from({ length: 30_000 }, () => r.pick(DIGITS));
      return [
        '1\nzero\n', '2\ntriple eight\n', '4\ndouble double double one\n', '4\ndouble one triple one\n', line(19) + line(...Array<string>(18).fill('double'), 'five'), line(12) + line(...Array<string>(11).fill('triple'), 'zero'),
        make(30_000, 0.5, 30), make(20_000, 0.3, 6), make(500, 0.9, 2000), line(30_000) + line(...digits),
      ];
    },
    ref: String.raw`int n;
cin >> n;
map<string, char> digit = {{"zero", '0'}, {"one", '1'}, {"two", '2'}, {"three", '3'}, {"four", '4'}, {"five", '5'}, {"six", '6'}, {"seven", '7'}, {"eight", '8'}, {"nine", '9'}};
string out;
int f = 1;
while (n--) {
    string w;
    cin >> w;
    if (w == "double") f *= 2;
    else if (w == "triple") f *= 3;
    else out.append(f, digit[w]), f = 1;
}
cout << out << '\n';`,
  },
  {
    slug: 'the-domino-parade',
    title: 'The domino parade',
    level: 'easy',
    tags: ['greedy', 'arrays', 'intervals'],
    text: String.raw`Dominoes of different heights stand upright along a line. When the domino at position $x$ with height $h$ falls to the right, it knocks over every domino at a position from $x + 1$ to $x + h$, and those fall to the right as well.

You may push dominoes with your finger, always to the right. How many do you have to push at least until all of them have fallen?`,
    input: String.raw`The first line contains $n$. Each of the next $n$ lines contains the position $x_i$ and the height $h_i$ of a domino. The positions are given in increasing order and are all different.`,
    output: 'The smallest number of pushes.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $1 \le x_i, h_i \le 10^9$`,
    editorial: String.raw`The first domino has nobody on its left, so it has to be pushed. Follow what happens and remember the **farthest point reached** by any fallen domino, $R = \max(x_i + h_i)$. The next domino falls by itself if $x_i \le R$. If not, nothing on its left can ever knock it over, whatever we do, so another push is forced, and pushing exactly this domino is enough. The number of forced pushes is therefore the answer, found in one pass.

The usual mistake is to compare a domino only with its direct left neighbour. In the first example a tall domino falls over two small ones and hits the fourth, which its neighbour could never reach. That is why $R$ is a maximum over all fallen dominoes.

Another view: each domino covers the interval $[x, x + h]$, and the answer is the number of separate pieces in the union of these intervals. The sum $x + h$ can be $2 \cdot 10^9$, which is close to the limit of signed 32-bit integers, so 64 bits are safer.`,
    solve: (s) => {
      const [, ...v] = nums(s);
      // Pieces of the union of the intervals [x, x + h], from sorted end points.
      const starts = v.filter((_, i) => i % 2 === 0);
      const ends = starts.map((x, i) => x + v[2 * i + 1]!).sort((a, b) => a - b);
      let pieces = 1;
      // Before start i + 1, all i + 1 earlier intervals must have ended for a gap to exist.
      for (let i = 0; i + 1 < starts.length; i++) if (ends[i]! < starts[i + 1]!) pieces++;
      return String(pieces);
    },
    brute: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const falls = Array<number>(n).fill(0);
      for (let i = n - 1; i >= 0; i--) {
        falls[i] = 1 << i;
        for (let j = i + 1; j < n; j++) if (v[2 * j]! <= v[2 * i]! + v[2 * i + 1]!) falls[i]! |= falls[j]!;
      }
      let best = n;
      for (let m = 1; m < 1 << n; m++) {
        let [down, pushes] = [0, 0];
        for (let i = 0; i < n; i++) if ((m >> i) & 1) [down, pushes] = [down | falls[i]!, pushes + 1];
        if (down === (1 << n) - 1) best = Math.min(best, pushes);
      }
      return String(best);
    },
    samples: [
      ['6\n1 9\n3 1\n5 1\n10 2\n13 4\n17 1\n', 'The first domino reaches position 10 and brings down four dominoes, the last of which reaches 12. The one at 13 needs a push and reaches 17.'],
      ['3\n2 1\n4 1\n6 1\n'],
    ],
    small: (r) => {
      const n = r.int(1, 7);
      let x = 0;
      return line(n) + Array.from({ length: n }, () => line((x += r.int(1, 4)), r.int(1, r.pick([2, 4, 9])))).join('');
    },
    tests: (r) => {
      const make = (n: number, gap: number, h: () => number) => {
        let x = 0;
        return line(n) + Array.from({ length: n }, () => line((x += r.int(1, gap)), h())).join('');
      };
      const n = 30_000;
      return [
        '1\n1000000000 1000000000\n', '2\n1 1\n2 1\n', '2\n1 1\n3 1\n', '4\n1 100\n2 1\n50 1\n101 1\n', '4\n1 100\n2 1\n50 1\n102 1\n',
        make(n, 20, () => r.int(1, 20)), make(n, 100, () => (r.int(0, 9) ? r.int(1, 10) : r.int(200, 900))), make(20_000, 40_000, () => r.int(1, 50_000)),
        line(n) + Array.from({ length: n }, (_, i) => line(i + 1, i ? 1 : 1e9)).join(''),
      ];
    },
    ref: String.raw`int n;
cin >> n;
ll reach = 0;
int pushes = 0;
while (n--) {
    ll x, h;
    cin >> x >> h;
    if (x > reach) pushes++;
    reach = max(reach, x + h);
}
cout << pushes << '\n';`,
  },
  {
    slug: 'upside-down-letters',
    title: 'Upside-down letters',
    level: 'easy',
    tags: ['strings', 'hash table'],
    text: md`A shop owner has a box of plastic capital letters and wants to put her shop's name on as many windows as she can. The letters can be turned: an \`M\` upside down is a \`W\` and the other way round, and an \`N\` lying on its side is a \`Z\` and the other way round. All other letters can only be used as themselves.

How many complete copies of the name can she make at the same time?`,
    input: 'The first line contains the name, the second line the letters in the box, without spaces.',
    output: 'The largest number of complete copies.',
    limits: md`- The name has between $1$ and $1000$ letters
- The box holds between $1$ and $10^5$ letters
- All letters are from \`A\` to \`Z\``,
    editorial: md`An \`M\` and a \`W\` are the same piece of plastic, and so are an \`N\` and a \`Z\`. So before doing anything else, replace every \`W\` by \`M\` and every \`Z\` by \`N\`, in the name **and** in the box. After that no letter can stand for another one, and the problem becomes simple counting.

Suppose the name needs a letter $c$ exactly $a_c$ times and the box holds it $b_c$ times. Then $k$ copies are possible exactly when $k \cdot a_c \le b_c$ for every letter in the name, so the answer is the minimum of $\lfloor b_c / a_c \rfloor$ over the letters that occur in the name.

Without the merging step one has to decide how many \`W\` to turn into \`M\`, which gets messy, in particular for names that contain both. Two other slips: dividing by zero for letters that the name does not need, and testing only whether each letter is present, which ignores letters used twice. The time is linear in the input.`,
    solve: (s) => {
      const [name, box] = words(s.replaceAll('W', 'M').replaceAll('Z', 'N')) as [string, string];
      const count = (t: string, c: string) => t.split(c).length - 1;
      return String(Math.min(...[...new Set(name)].map((c) => Math.floor(count(box, c) / count(name, c)))));
    },
    samples: [
      ['WINDMILL\nMMLWNLDZILWLIDINI\n', 'The letters M, M, W and W make four pieces that serve as M or W, which is enough for two copies.'],
      ['ZOO\nNZNO\n', 'There is only one O.'],
    ],
    small: (r) => `${r.string(r.int(1, 4), r.pick(['MWA', 'NZB', 'MWNZ', 'MNK']))}\n${r.string(r.int(1, 14), r.pick(['MWNZABK', 'MWA', 'NZB', 'MWNZ']))}\n`,
    tests: (r) => {
      const n = 100_000;
      const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      return [
        'M\nW\n', 'Z\nN\n', 'A\nBCDE\n', 'MOW\nWOWOW\n', 'MWMW\nMMMMMMMW\n', 'AAB\nABABAB\n',
        `NIMZOWITSCH\n${r.string(n, abc)}\n`, `${r.string(1000, abc)}\n${r.string(n, abc)}\n`, `W\n${'M'.repeat(n)}\n`, `ZWZ\n${r.string(n, 'NMNMMZ')}\n`,
        `${abc}\n${r.string(n, abc.replace('Q', ''))}Q\n`.replace(/[A-Z]Q\n$/, 'Q\n'),
      ];
    },
    ref: String.raw`string name, box;
cin >> name >> box;
map<char, int> have;
auto piece = [](char c) { return c == 'W' ? 'M' : c == 'Z' ? 'N' : c; };
for (char c : box) have[piece(c)]++;
// Take the letters out of the box copy by copy.
for (int copies = 0;; copies++)
    for (char c : name)
        if (have[piece(c)]-- == 0) {
            cout << copies << '\n';
            return 0;
        }`,
  },
  {
    slug: 'the-lift-from-the-corridor',
    title: 'The lift from the corridor',
    level: 'easy',
    tags: ['simulation', 'arrays'],
    text: String.raw`Ida has her office on floor $k$, next to the lift. All day long she hears it: a **ding** when it stops at her floor, and a **whoosh** when it passes her floor without stopping.

The lift stands at floor $s$ in the morning and then travels to the floors $f_1, f_2, \dots, f_n$ in this order, stopping at each of them and nowhere else. If it is sent to the floor where it already is, it does not move and makes no sound. How many dings and how many whooshes does Ida hear?`,
    input: String.raw`The first line contains $n$, $k$ and $s$. The second line contains $f_1, \dots, f_n$.`,
    output: 'The number of dings and the number of whooshes.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- All floors are between $-10^9$ and $10^9$ (the building is remarkable)`,
    editorial: String.raw`Look at a single trip from floor $a$ to floor $b$ and ignore the rest. If $a = b$, nothing is heard. If $b = k$, the lift arrives at Ida's floor: one ding. If $k$ lies strictly between $a$ and $b$, it passes: one whoosh. In all other cases, including $a = k$, she hears nothing, because leaving makes no sound.

These cases exclude each other, so every trip is counted once and no stop is counted twice, although it is the end of one trip and the start of the next one. That double counting is the main trap here. The other one is a repeated floor: a second call to floor $k$ while the lift is there is not a new ding.

"Strictly between" means $\min(a, b) < k < \max(a, b)$. Writing it as $(a - k)(b - k) < 0$ is shorter, but the product needs 64 bits. Moving floor by floor is far too slow for these heights. The answer takes $O(n)$ time.`,
    solve: (s) => {
      const [, k, ...f] = nums(s) as [number, number, ...number[]];
      let [ding, whoosh] = [0, 0];
      for (let i = 1; i < f.length; i++) {
        const [a, b] = [f[i - 1]!, f[i]!];
        if (a !== b && b === k) ding++;
        if (Math.min(a, b) < k && k < Math.max(a, b)) whoosh++;
      }
      return `${ding} ${whoosh}`;
    },
    brute: (s) => {
      const [, k, start, ...f] = nums(s) as [number, number, number, ...number[]];
      let [at, ding, whoosh] = [start, 0, 0];
      for (const to of f) {
        while (at !== to) {
          at += Math.sign(to - at);
          if (at === k && at === to) ding++;
          else if (at === k) whoosh++;
        }
      }
      return `${ding} ${whoosh}`;
    },
    samples: [
      ['6 3 0\n5 3 3 1 4 2\n', 'The lift passes floor 3 on the way to 5, to 4 and to 2, and it stops there once. The second call to floor 3 changes nothing.'],
      ['2 7 7\n7 9\n', 'The lift starts at her floor, and leaving is silent.'],
    ],
    small: (r) => {
      const n = r.int(1, 8);
      return line(n, r.int(-1, 3), r.int(-1, 3)) + line(...r.ints(n, -2, 4));
    },
    tests: (r) => {
      const n = 30_000;
      return [
        '1 0 0\n0\n', '1 5 0\n5\n', '1 5 0\n6\n', '3 2 1\n2 1 2\n', '4 -1 -2\n0 -2 0 -1\n', line(n, 0, -1e9) + line(...Array.from({ length: n }, (_, i) => (i % 2 ? -1e9 : 1e9))),
        line(n, 5, 5) + line(...r.ints(n, 1, 9)), line(n, 123_456, 0) + line(...r.ints(n, -1e9, 1e9)), line(n, 2, 3) + line(...r.ints(n, 2, 3)),
      ];
    },
    ref: String.raw`ll n, k, at;
cin >> n >> k >> at;
int ding = 0, whoosh = 0;
while (n--) {
    ll to;
    cin >> to;
    if (to != at) {
        if (to == k) ding++;
        else if ((at - k) * (to - k) < 0) whoosh++;
    }
    at = to;
}
cout << ding << ' ' << whoosh << '\n';`,
  },
  {
    slug: 'a-tower-of-teacups',
    title: 'A tower of teacups',
    level: 'easy',
    tags: ['stack', 'simulation'],
    text: String.raw`In a tea house the cups $1, 2, \dots, n$ are washed in this order, and each clean cup is put on **top** of a single pile. At any moment, between two washed cups or after the last one, a waiter may take the cup on top of the pile, and he may take several in a row. At the end all cups have been taken.

The waiters remember in which order the cups left the pile. The pile is only as safe as it is low: what is the smallest possible height, in cups, of the pile at its highest moment? Or is the order that they remember impossible?`,
    input: String.raw`The first line contains $n$. The second line contains the numbers of the cups in the order in which they were taken.`,
    output: md`The smallest possible greatest height, or \`-1\` if no such order is possible.`,
    limits: String.raw`- $1 \le n \le 5 \cdot 10^4$
- Each number from $1$ to $n$ appears exactly once in the second line`,
    editorial: md`Replay the day with a stack. For the next cup $c$ in the remembered order:

- If $c$ has not been washed yet, cups must be added until $c$ lies on top. There is no choice in this.
- If $c$ is already in the pile, it has to be on top right now. If it is not, the order is impossible, because the cups above it would have to leave first.

Adding a cup only when it is needed never hurts. An early cup would lie on top of the pile and could only make it higher or block other cups. So the greatest height seen in this replay is also the smallest possible one, and the same replay decides whether the order works at all.

Each cup is added once and removed once, so the time is $O(n)$ despite the inner loop. Measure the height after adding a cup and **before** taking it: a cup that is taken immediately has still been on the pile. For the order \`1 2 3\` the answer is therefore 1, not 0. Using a list search to find a cup in the pile makes the replay quadratic.`,
    solve: (s) => {
      const [, ...order] = nums(s);
      const pile: number[] = [];
      let [washed, high] = [0, 0];
      for (const c of order) {
        while (washed < c) pile.push(++washed);
        high = Math.max(high, pile.length);
        if (pile.pop() !== c) return '-1';
      }
      return String(high);
    },
    brute: (s) => {
      const [n, ...order] = nums(s) as [number, ...number[]];
      const go = (washed: number, pile: number[], taken: number, high: number): number => {
        if (taken === n) return high;
        let best = Infinity;
        if (washed < n) best = go(washed + 1, [...pile, washed + 1], taken, Math.max(high, pile.length + 1));
        if (pile.at(-1) === order[taken]) best = Math.min(best, go(washed, pile.slice(0, -1), taken + 1, high));
        return best;
      };
      const best = go(0, [], 0, 0);
      return String(best === Infinity ? -1 : best);
    },
    samples: [
      ['5\n2 4 3 1 5\n', 'Cups 1, 3 and 4 are on the pile together before cup 4 is taken.'],
      ['3\n3 1 2\n', 'When cup 3 is taken, cup 2 lies on top of cup 1.'],
    ],
    small: (r) => {
      const n = r.int(1, 7);
      return line(n) + line(...(r.int(0, 3) ? cupOrder(r, n, r.pick([0.3, 0.6])) : shuffled(r, Array.from({ length: n }, (_, i) => i + 1))));
    },
    tests: (r) => {
      const n = 50_000;
      const make = (a: number[]) => line(a.length) + line(...a);
      const up = Array.from({ length: n }, (_, i) => i + 1);
      const broken = cupOrder(r, 40_000, 0.5);
      const [i, j] = [broken.indexOf(39_000), broken.indexOf(39_500)];
      [broken[i], broken[j]] = [39_500, 39_000];
      return ['1\n1\n', '2\n2 1\n', '4\n1 4 2 3\n', '4\n4 3 2 1\n', make(up.slice(0, 20_000)), make([...up].reverse()), make(cupOrder(r, n, 0.5)), make(cupOrder(r, 30_000, 0.45)), make(broken)];
    },
    ref: String.raw`int n;
cin >> n;
// below[c] is the cup under c in the pile when all taken cups are skipped.
vector<int> below(n + 2);
for (int i = 1; i <= n + 1; i++) below[i] = i - 1;
int washed = 0, top = 0, high = 0;
bool ok = true;
for (int taken = 0; taken < n; taken++) {
    int c;
    cin >> c;
    if (c > washed) {
        below[washed + 1] = top;
        washed = c;
        top = c;
    }
    high = max(high, washed - taken);
    if (c != top) ok = false;
    top = below[top];
}
cout << (ok ? high : -1) << '\n';`,
  },
  {
    slug: 'the-wandering-bells',
    title: 'The wandering bells',
    level: 'medium',
    tags: ['simulation', 'math', 'implementation'],
    text: String.raw`A tower has $n$ bells, which first ring in the order $1, 2, \dots, n$. After every round the order changes by a fixed rule:

- after rounds $1, 3, 5, \dots$ the bells in places 1 and 2 swap, those in places 3 and 4 swap, and so on;
- after rounds $2, 4, 6, \dots$ the bells in places 2 and 3 swap, those in places 4 and 5 swap, and so on.

A bell without a partner keeps its place. What is the order after $k$ changes?`,
    input: String.raw`One line with $n$ and $k$.`,
    output: 'The order of the bells after $k$ changes, separated by spaces.',
    limits: String.raw`- $2 \le n \le 2000$
- $0 \le k \le 10^{18}$`,
    editorial: String.raw`Follow one bell for a few changes. It walks step by step towards one end, waits there for exactly one change, walks to the other end, waits again, and so on. So picture a circular track with $2n$ stations: $n$ places on the way to the right and $n$ places on the way back. Every bell moves on by one station per change, and after $2n$ changes all of them are where they started, with the same kind of change next.

So only $k \bmod 2n$ matters. Simulating fewer than $2n$ changes with at most $n/2$ swaps each takes $O(n^2)$, or 4 million steps.

You can also find the period by experiment: simulate until the order is $1, \dots, n$ again. But be careful, since the next change must also be of the first kind; the period has to be even. Another trap is $k$ itself, which needs a 64-bit integer (and \`BigInt\` in JavaScript).

With the track you can even place each bell directly. Bell $b$ starts at station $b - 1$ if $b$ is odd and at $2n - b$ if it is even; add $k$ and take the remainder.`.replaceAll('\\`', '`'),
    solve: (s) => {
      const [a, b] = words(s) as [string, string];
      const n = Number(a);
      const k = Number(BigInt(b) % BigInt(2 * n));
      const row = Array<number>(n);
      for (let bell = 1; bell <= n; bell++) {
        const station = ((bell % 2 ? bell - 1 : 2 * n - bell) + k) % (2 * n);
        row[station < n ? station : 2 * n - 1 - station] = bell;
      }
      return join(row);
    },
    samples: [
      ['5 3\n', 'The orders are 1 2 3 4 5, then 2 1 4 3 5, then 2 4 1 5 3, then 4 2 5 1 3.'],
      ['2 1000000000000000000\n', 'Only every second change does anything, and here an even number of changes swaps the two bells an even number of times.'],
    ],
    small: (r) => line(r.int(2, 9), r.int(0, 40)),
    tests: () => ['2 1\n', '2 2\n', '3 0\n', '3 5\n', '7 14\n', '8 999999999999999999\n', '1999 1000000000000000000\n', '2000 999999999999999983\n', '2000 3999\n', '1777 123456789012345678\n'],
    ref: String.raw`ll n, k;
cin >> n >> k;
k %= 2 * n;
vector<int> a(n);
iota(a.begin(), a.end(), 1);
for (ll t = 0; t < k; t++)
    for (int i = t % 2; i + 1 < n; i += 2) swap(a[i], a[i + 1]);
for (int i = 0; i < n; i++) cout << a[i] << " \n"[i == n - 1];`,
  },
  {
    slug: 'the-gravel-truck',
    title: 'The gravel truck',
    level: 'medium',
    tags: ['prefix sums', 'arrays', 'math'],
    text: String.raw`A road has $n$ metres, numbered $1$ to $n$. A truck drops gravel through a gate that opens slowly: on a tour from metre $l$ to metre $r$ it leaves 1 bucket on metre $l$, 2 buckets on metre $l + 1$, 3 on the next one and so on, up to $r - l + 1$ buckets on metre $r$. The gravel of all tours adds up.

After $q$ tours, where is the most gravel, and how much is it?`,
    input: String.raw`The first line contains $n$ and $q$. Each of the next $q$ lines contains $l$ and $r$, the first and the last metre of a tour.`,
    output: 'The largest number of buckets on one metre, and the number of that metre. If several metres have the most, print the smallest number.',
    limits: String.raw`- $1 \le n \le 10^6$
- $1 \le q \le 2 \cdot 10^4$
- $1 \le l \le r \le n$`,
    editorial: String.raw`Adding the ramps one bucket pile at a time takes up to $2 \cdot 10^{10}$ steps. A difference array handles a **constant** added to a range with two changes; here the added values grow, so apply the idea twice.

On metre $i$ a tour that covers it leaves $i - l + 1 = i - (l - 1)$ buckets. So for metre $i$ we only need two numbers over the tours that cover it: how many there are, $c_i$, and the sum $z_i$ of their values $l - 1$. The height is $c_i \cdot i - z_i$. Both $c$ and $z$ are ordinary sums over ranges: at $l$ add 1 and $l - 1$, at $r + 1$ subtract the same, and take running sums. The time is $O(n + q)$.

If you prefer second differences, a ramp adds 1 at $l$, subtracts 1 at $r + 1$ and also has to remove the full height $r - l + 1$ at $r + 1$. Forgetting that last part lets the pile continue flat behind the tour.

The greatest height is up to $2 \cdot 10^{10}$ and $z$ can be just as large, so use 64 bits.`,
    solve: (s) => {
      const [, , ...v] = nums(s);
      const events: [at: number, tours: number, shift: number][] = [];
      for (let i = 0; i < v.length; i += 2) events.push([v[i]!, 1, v[i]! - 1], [v[i + 1]! + 1, -1, 1 - v[i]!]);
      events.sort((a, b) => a[0] - b[0]);
      let [tours, shift, best, where] = [0, 0, 0, 0];
      // Between two events the height rises, so only the metre before each event can be the best.
      for (const [at, t, z] of events) {
        const height = tours * (at - 1) - shift;
        if (height > best) [best, where] = [height, at - 1];
        tours += t;
        shift += z;
      }
      return `${best} ${where}`;
    },
    brute: (s) => {
      const [n, , ...v] = nums(s) as [number, number, ...number[]];
      const h = Array<number>(n + 1).fill(0);
      for (let i = 0; i < v.length; i += 2) for (let x = v[i]!; x <= v[i + 1]!; x++) h[x]! += x - v[i]! + 1;
      return `${Math.max(...h)} ${h.indexOf(Math.max(...h))}`;
    },
    samples: [
      ['8 3\n1 4\n3 7\n5 6\n', 'The metres get 1, 2, 4, 6, 4, 6, 5 and 0 buckets. Metres 4 and 6 tie.'],
      ['5 2\n1 5\n1 2\n'],
    ],
    small: (r) => {
      const [n, q] = [r.int(1, 9), r.int(1, 6)];
      return line(n, q) + Array.from({ length: q }, () => {
        const l = r.int(1, n);
        return line(l, r.int(l, n));
      }).join('');
    },
    tests: (r) => {
      const make = (n: number, q: number, len: number) => line(n, q) + Array.from({ length: q }, () => {
        const l = r.int(1, n);
        return line(l, Math.min(n, l + r.int(0, len)));
      }).join('');
      return [
        '1 1\n1 1\n', '6 3\n1 2\n3 4\n5 6\n', '1000000 1\n1 1000000\n', '1000000 1\n1000000 1000000\n', line(1e6, 20_000) + line(1, 1e6).repeat(20_000),
        make(1e6, 20_000, 1e6), make(1e6, 20_000, 2000), make(1e6, 20_000, 5), make(100, 1000, 100),
      ];
    },
    ref: String.raw`int n, q;
cin >> n >> q;
vector<ll> d(n + 3);
while (q--) {
    int l, r;
    cin >> l >> r;
    int len = r - l + 1;
    d[l] += 1;
    d[r + 1] -= len + 1;
    d[r + 2] += len;
}
ll step = 0, height = 0, best = 0;
int where = 0;
for (int i = 1; i <= n; i++) {
    step += d[i];
    height += step;
    if (height > best) best = height, where = i;
}
cout << best << ' ' << where << '\n';`,
  },
  {
    slug: 'smudged-labels',
    title: 'Smudged labels',
    level: 'medium',
    tags: ['hash table', 'strings', 'hashing'],
    text: md`The jars in a seed bank carry different codes of the same length. Labels get wet, and then one letter becomes unreadable. Two jars are a **risky pair** if a single smudge can make them look the same: their codes differ in exactly one place, so once that letter is smudged on both labels nobody can tell them apart.

How many risky pairs are there?`,
    input: String.raw`The first line contains $n$ and $m$, the number of jars and the length of the codes. Each of the next $n$ lines contains a code of $m$ lowercase letters. All codes are different.`,
    output: 'The number of risky pairs.',
    limits: String.raw`- $1 \le n \le 10^5$
- $1 \le m \le 8$`,
    editorial: md`Comparing all pairs means $5 \cdot 10^9$ comparisons. Instead, let every code announce how it could look after a smudge. The code \`fern\` has four smudged forms: \`?ern\`, \`f?rn\`, \`fe?n\` and \`fer?\`. Two different codes share a smudged form exactly when they differ in that one place and nowhere else. And they can share at most one form, because the place where they differ is fixed.

So put all $nm$ smudged forms into a hash map and count. When a form comes up that has been seen $c$ times before, there are $c$ new risky pairs. The time is $O(n m^2)$ if every form is a new string.

The place of the smudge must be part of the key. Deleting the letter instead of marking it is wrong: \`abb\` without its first letter and \`bba\` without its last one both give \`bb\`, although the codes differ in two places.

Another good solution keeps all codes in a set and tries, for each code, all 25 other letters in each place. That finds every pair twice.`,
    solve: (s) => {
      const [, , ...codes] = words(s);
      const seen = new Map<string, number>();
      let pairs = 0;
      for (const c of codes) {
        for (let i = 0; i < c.length; i++) {
          const form = `${c.slice(0, i)}?${c.slice(i + 1)}`;
          const before = seen.get(form) ?? 0;
          pairs += before;
          seen.set(form, before + 1);
        }
      }
      return String(pairs);
    },
    brute: (s) => {
      const [, , ...w] = words(s);
      return String(w.reduce((t, x, i) => t + w.slice(0, i).filter((y) => [...x].filter((c, j) => c !== y[j]).length === 1).length, 0));
    },
    samples: [
      ['5 4\nfern\nfarn\nbarn\nbark\nfork\n', 'The pairs are fern and farn, farn and barn, barn and bark.'],
      ['4 1\na\nq\nz\nb\n', 'With a single letter, every pair is risky.'],
    ],
    small: (r) => {
      const m = r.int(1, 4);
      const codes = [...new Set(Array.from({ length: r.int(1, 9) }, () => r.string(m, 'abc')))];
      return line(codes.length, m) + codes.map((c) => `${c}\n`).join('');
    },
    tests: (r) => {
      const make = (tries: number, m: number, abc: string) => {
        const codes = [...new Set(Array.from({ length: tries }, () => r.string(m, abc)))].slice(0, 1e5);
        return line(codes.length, m) + codes.map((c) => `${c}\n`).join('');
      };
      const abc = 'abcdefghijklmnopqrstuvwxyz';
      return [
        '1 3\nabc\n', '2 3\nabb\nbba\n', '2 2\nab\nba\n', '3 3\naaa\naab\naac\n', line(26, 1) + [...abc].map((c) => `${c}\n`).join(''),
        make(120_000, 4, 'abcdefghijklmnopqrst'), make(40_000, 8, 'abcd'), make(2000, 8, abc), make(5000, 8, 'xy'),
      ];
    },
    ref: String.raw`int n, m;
cin >> n >> m;
vector<string> a(n);
for (auto &s : a) cin >> s;
auto pack = [](const string &s) {
    ll v = 0;
    for (char c : s) v = v * 32 + (c - 'a' + 1);
    return v;
};
vector<ll> all;
for (auto &s : a) all.push_back(pack(s));
// Codes with the place i cleared, sorted: equal neighbours form a group.
ll ans = 0;
for (int i = 0; i < m; i++) {
    vector<ll> f = all;
    for (auto &v : f) v &= ~(31LL << (5 * i));
    sort(f.begin(), f.end());
    ll run = 0;
    for (int j = 1; j < n; j++) {
        run = f[j] == f[j - 1] ? run + 1 : 0;
        ans += run;
    }
}
cout << ans << '\n';`,
  },
  {
    slug: 'round-the-pegs',
    title: 'Round the pegs',
    level: 'hard',
    tags: ['stack', 'hashing', 'trie', 'strings'],
    text: md`A rope is wound around pegs named \`a\` to \`z\`. The record of the winding is a string: an uppercase letter is one turn **clockwise** around the peg with that name, a lowercase letter one turn **anticlockwise**.

When two turns that directly follow each other go around the same peg in opposite directions, both come loose and vanish. Then the turns before and after them follow each other directly and may vanish in the same way. \`ABba\` comes loose completely, but \`ABab\` holds, because no two neighbours match.

How many contiguous, non-empty parts of the record would come loose completely if the rope were wound with this part alone? Parts at different places count separately.`,
    input: 'One line with the record, a string of uppercase and lowercase letters.',
    output: 'The number of parts that come loose completely.',
    limits: String.raw`- The length of the record is between $1$ and $2 \cdot 10^5$`,
    editorial: md`Process the record with a stack: a new turn either cancels with the top of the stack or is pushed. Let $S_i$ be the stack after $i$ turns. Continuing from $S_i$ with a part that comes loose completely leads back to $S_i$, so $S_j = S_i$. The reverse is true as well: if the part from $i + 1$ to $j$ leaves a rest, this rest cannot cancel out against $S_i$ and still give $S_i$, because every turn can be undone and a non-empty rest that changes nothing does not exist. So the answer is the number of pairs $i < j$ with **equal stacks**.

Comparing whole stacks is too slow. Give every stack a number instead. Store the stacks in a trie: a push goes to a child, created when needed, and a cancellation goes to the parent. Equal stacks are the same node, so count how often each node is visited and add up $c(c-1)/2$. Hashes of the stacks work, too. The time is $O(n)$ with a hash map.

Checking only that every peg has as many turns in both directions is wrong, as \`ABab\` shows: the order matters. The empty stack at the start must be counted, and the answer needs 64 bits.`,
    solve: (s) => {
      const t = s.trim();
      const child = new Map<number, number>();
      const parent = [0];
      const letter = [0];
      const visits = [1];
      let [at, ans] = [0, 0];
      for (let i = 0; i < t.length; i++) {
        const c = t.charCodeAt(i);
        // Upper and lower case of a letter differ in the bit with value 32.
        if (at && letter[at] === (c ^ 32)) at = parent[at]!;
        else {
          const key = at * 128 + c;
          let next = child.get(key);
          if (next === undefined) {
            next = parent.length;
            child.set(key, next);
            parent.push(at);
            letter.push(c);
            visits.push(0);
          }
          at = next;
        }
        ans += visits[at]!++;
      }
      return String(ans);
    },
    brute: (s) => {
      const t = s.trim();
      const loose = (p: string) => {
        for (let i = 0; i + 1 < p.length; ) {
          if (p[i] !== p[i + 1] && p[i]!.toLowerCase() === p[i + 1]!.toLowerCase()) {
            p = p.slice(0, i) + p.slice(i + 2);
            i = 0;
          } else i++;
        }
        return p === '';
      };
      let count = 0;
      for (let i = 0; i < t.length; i++) for (let j = i + 2; j <= t.length; j += 2) if (loose(t.slice(i, j))) count++;
      return String(count);
    },
    samples: [
      ['cABbaAC\n', 'The parts are "Bb", "aA", "ABba" and "BbaA". The whole record does not come loose: "cAC" remains.'],
      ['ABab\n', 'Every peg is turned both ways, but nothing comes loose.'],
    ],
    small: (r) => `${r.string(r.int(1, 12), r.pick(['aA', 'aAbB', 'aAbB', 'abABc']))}\n`,
    tests: (r) => {
      const n = 200_000;
      const swap = (t: string) => [...t].reverse().map((c) => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase())).join('');
      const half = r.string(50_000, 'abcABC');
      return [
        'a\n', 'aA\n', 'aa\n', 'AaA\n', 'abBAaA\n', `${'aA'.repeat(n / 2)}\n`, `${'a'.repeat(n / 2)}${'A'.repeat(n / 2)}\n`, `${r.string(n, 'aA')}\n`, `${r.string(n, 'aAbB')}\n`,
        `${half}${swap(half)}${half}\n`, `${'ABab'.repeat(10_000)}\n`, `${r.string(50_000, 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ')}\n`,
      ];
    },
    ref: String.raw`string t;
cin >> t;
using ull = unsigned long long;
const ull M = (1ULL << 61) - 1, B = 1234567890123457ULL;
auto mul = [&](ull a, ull b) { return (ull)((__uint128_t)a * b % M); };
// The hash of the stack after each push is kept on the stack itself.
vector<pair<char, ull>> st = {{'?', 0}};
vector<ull> all = {0};
for (char c : t) {
    if ((st.back().first ^ 32) == c) st.pop_back();
    else st.push_back({c, (mul(st.back().second, B) + c) % M});
    all.push_back(st.back().second);
}
sort(all.begin(), all.end());
ll ans = 0, run = 0;
for (size_t i = 1; i < all.size(); i++) {
    run = all[i] == all[i - 1] ? run + 1 : 0;
    ans += run;
}
cout << ans << '\n';`,
  },
];
