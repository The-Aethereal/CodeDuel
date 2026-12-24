import { nums, type Rng } from '../kit';
import { line, type LibraryProblem } from './define';

/** String.raw that also accepts escaped backticks. */
const md = (s: TemplateStringsArray) => String.raw(s).replaceAll('\\`', '`');
const words = (s: string) => s.trim().split(/\s+/);
const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
const west = (d: string) => d.replace(/\B(?=(\d{3})+$)/g, ',');
const india = (d: string) => (d.length < 4 ? d : `${d.slice(0, -3).replace(/\B(?=(\d\d)+$)/g, ',')},${d.slice(-3)}`);
const number = (r: Rng, len: number) => String(r.int(1, 9)) + r.string(len - 1, '0123456789');

export const basics5: LibraryProblem[] = [
  {
    slug: 'the-same-crowd-every-day',
    title: 'The same crowd every day',
    level: 'easy',
    tags: ['prefix sums', 'math', 'strings'],
    text: md`A railway station never closes. A counter at the door writes \`+\` when somebody comes in and \`-\` when somebody goes out. People are creatures of habit: the sequence of one day repeats in exactly the same way on each of $k$ days in a row.

Nobody knows how many people were already inside when the counting began. How many must there have been **at least**?`,
    input: md`The first line contains $k$. The second line contains the sequence of one day, a string of \`+\` and \`-\`.`,
    output: 'The smallest possible number of people inside at the beginning.',
    limits: String.raw`- $1 \le k \le 10^9$
- The sequence has between $1$ and $5 \cdot 10^4$ characters`,
    editorial: String.raw`Start with 0 people and let the count go negative. If the lowest value ever reached is $-m$, then $m$ people are needed at the beginning, and $m$ are enough.

For a single day this is one pass with a running sum. Let $S$ be the sum at the end of the day and $L \le 0$ the lowest value during the day, where the value 0 at the start counts as well. Day $j$ starts at $(j - 1)S$ and so gets down to $(j - 1)S + L$. This is a straight line in $j$, so its smallest value is at one of the ends: on the first day if $S \ge 0$, and on the last day if $S < 0$. The answer is $-\min(L, (k - 1)S + L)$, found in $O(n)$.

Simulating all days takes up to $5 \cdot 10^{13}$ steps. Looking only at the end of each day is wrong, since the count can dip in the middle even if the day ends with more people than it began. The result can be as large as $5 \cdot 10^{13}$ and needs 64 bits.`,
    solve: (s) => {
      const [k, day] = words(s) as [string, string];
      // Go backwards: how many people must be inside before each event so that all later ones work?
      let need = 0;
      for (const c of [...day].reverse()) need = c === '-' ? need + 1 : Math.max(0, need - 1);
      const change = day.split('+').length - day.split('-').length;
      return String(change < 0 ? need - change * (Number(k) - 1) : need);
    },
    brute: (s) => {
      const [k, day] = words(s) as [string, string];
      for (let start = 0; ; start++) {
        let inside = start;
        if ([...day.repeat(Number(k))].every((c) => (inside += c === '+' ? 1 : -1) >= 0)) return String(start);
      }
    },
    samples: [
      ['3\n+--+-\n', 'Each day ends with one person fewer. The lowest point, 3 below the start, is at the end of day 3.'],
      ['1000000000\n--+++\n', 'The first two people who leave must have been inside. After that the station only gets fuller.'],
    ],
    small: (r) => `${r.int(1, 5)}\n${r.string(r.int(1, 9), r.pick(['+-', '+-', '++-', '+--']))}\n`,
    tests: (r) => {
      const n = 50_000;
      return [
        '1\n+\n', '1\n-\n', '1000000000\n+-\n', '1000000000\n-+\n', '7\n+++---\n', '2\n++---\n', `1000000000\n${'-'.repeat(n)}\n`, `1000000000\n${'+'.repeat(n / 2)}${'-'.repeat(n / 2)}\n`,
        `999999999\n${r.string(n, '+-')}\n`, `123456789\n${r.string(n, '+-+--')}\n`, `1000000000\n${r.string(n, '+-+-+-+-+')}\n`,
      ];
    },
    ref: String.raw`ll k;
string s;
cin >> k >> s;
ll sum = 0, low = 0;
for (char c : s) sum += c == '+' ? 1 : -1, low = min(low, sum);
cout << -min(low, (k - 1) * sum + low) << '\n';`,
  },
  {
    slug: 'segments-on-off',
    title: 'Segments on, segments off',
    level: 'easy',
    tags: ['simulation', 'implementation'],
    text: md`A digital counter shows every digit with up to seven segments: \`A\` top, \`B\` upper right, \`C\` lower right, \`D\` bottom, \`E\` lower left, \`F\` upper left and \`G\` middle. The lit segments are

- \`0\`: ABCDEF, \`1\`: BC, \`2\`: ABDEG, \`3\`: ABCDG, \`4\`: BCFG
- \`5\`: ACDFG, \`6\`: ACDEFG, \`7\`: ABC, \`8\`: ABCDEFG, \`9\`: ABCDFG

Numbers are shown without leading zeros, and unused places on the left stay dark. The counter goes from $a$ to $b$, one by one. How often does a segment change, from dark to lit or from lit to dark, on the way?`,
    input: String.raw`One line with $a$ and $b$.`,
    output: 'The total number of changes.',
    limits: String.raw`- $0 \le a < b \le 2 \cdot 10^5$`,
    editorial: md`Store the seven segments of each digit as the bits of a number, for example bit 0 for \`A\`. The segments that change between two digits are the ones in which their masks differ, so their number is the number of ones in the XOR of the two masks. A dark place has the mask 0.

Now count from $a$ to $b$ and compare each number with the next one, place by place from the right. The numbers have at most 6 digits, so this is about a million steps. If you compare the numbers as text, align them on the **right** and fill the shorter one with blanks; aligning on the left goes wrong exactly at 9 to 10, 99 to 100 and so on.

When the number 0 is shown, its single digit is lit. A loop of the kind "while the number is positive" treats it as an empty display, which gives a wrong count for $a = 0$.

You can save work: the last digit changes every time, the one before it only at every tenth step, so there are only about $1.1$ digit changes per step on average.`,
    solve: (s) => {
      const lit = ['ABCDEF', 'BC', 'ABDEG', 'ABCDG', 'BCFG', 'ACDFG', 'ACDEFG', 'ABC', 'ABCDEFG', 'ABCDFG'];
      const differ = (x: string, y: string) => [...'ABCDEFG'].filter((c) => x.includes(c) !== y.includes(c)).length;
      // Changes when a place moves on to digit d; a place that was unused showed nothing.
      const next = lit.map((x, d) => differ(x, lit[(d + 9) % 10]!));
      const [a, b] = nums(s) as [number, number];
      let total = 0;
      for (let p = 1; p <= b; p *= 10) {
        for (let v = (Math.floor(a / p) + 1) * p; v <= b; v += p) total += v === p && p > 1 ? lit[1]!.length : next[(v / p) % 10]!;
      }
      return String(total);
    },
    samples: [
      ['7 10\n', 'From 7 to 8 four segments light up, from 8 to 9 one goes out. From 9 to 10 the last digit changes two segments, and the 1 lights up two more.'],
      ['0 1\n'],
    ],
    small: (r) => {
      const a = r.pick([r.int(0, 30), r.int(80, 120), r.int(970, 1010)]);
      return line(a, a + r.int(1, 40));
    },
    tests: (r) => ['0 9\n', '0 200000\n', '9 10\n', '99999 100000\n', '199999 200000\n', '1 2\n', '100000 200000\n', line(r.int(1, 1000), r.int(100_000, 200_000)), '98765 123456\n'],
    ref: String.raw`int m[10] = {0b0111111, 0b0000110, 0b1011011, 0b1001111, 0b1100110, 0b1101101, 0b1111101, 0b0000111, 0b1111111, 0b1101111};
int a, b;
cin >> a >> b;
auto show = [&](int v) {
    ll x = 0;
    int shift = 0;
    do x |= (ll)m[v % 10] << shift, shift += 7, v /= 10;
    while (v > 0);
    return x;
};
ll total = 0;
for (int v = a; v < b; v++) total += __builtin_popcountll(show(v) ^ show(v + 1));
cout << total << '\n';`,
  },
  {
    slug: 'walking-in-step',
    title: 'Walking in step',
    level: 'easy',
    tags: ['hash table', 'math'],
    text: String.raw`A pilgrims' trail is marked with a milestone every kilometre. Pilgrim $i$ enters the trail at milestone $p_i$ at hour $t_i$ and then walks on without a rest, away from milestone 0. All pilgrims walk at the same speed of one kilometre per hour, and nobody ever leaves the trail.

Two pilgrims become friends if at some moment they are at the same place. How many pairs become friends, and how many people are in the largest group that ends up walking together?`,
    input: String.raw`The first line contains $n$. Each of the next $n$ lines contains $p_i$ and $t_i$.`,
    output: 'The number of pairs of friends and the size of the largest group.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $0 \le p_i, t_i \le 10^9$`,
    editorial: String.raw`At hour $T \ge t_i$ pilgrim $i$ is at kilometre $p_i + (T - t_i) = T + (p_i - t_i)$. The time $T$ is the same for everybody, so two pilgrims are at the same place at some moment, and from then on forever, exactly when $p_i - t_i = p_j - t_j$. If these numbers differ, the distance between them never changes, since both walk at the same speed.

So the difference $p_i - t_i$ is a label, and the question is only how many people share each label. Count the labels in a hash map. A group of $c$ people contributes $c(c - 1)/2$ pairs, and the largest $c$ is the second answer. This takes $O(n)$ time.

Labels can be negative, which rules out using them directly as array indexes. Using the sum $p_i + t_i$ is a sign error that is easy to make; it would fit people walking in the opposite direction. Comparing all pairs works out to $4.5 \cdot 10^8$ checks, too slow in most languages. If nobody meets, the largest group has one person, not zero.`,
    solve: (s) => {
      const [, ...v] = nums(s);
      const groups = new Map<number, number>();
      let [pairs, most] = [0, 0];
      for (let i = 0; i < v.length; i += 2) {
        const c = groups.get(v[i]! - v[i + 1]!) ?? 0;
        pairs += c;
        most = Math.max(most, c + 1);
        groups.set(v[i]! - v[i + 1]!, c + 1);
      }
      return `${pairs} ${most}`;
    },
    brute: (s) => {
      const [, ...v] = nums(s);
      const walk = v.filter((_, i) => i % 2 === 0).map((p, i) => ({ p, t: v[2 * i + 1]! }));
      // Everybody is on the trail from hour 20 on in the small inputs.
      const spots = walk.map(({ p, t }) => p + 20 - t);
      const same = spots.map((x) => spots.filter((y) => y === x).length);
      return `${same.reduce((a, b) => a + b - 1, 0) / 2} ${Math.max(...same)}`;
    },
    samples: [
      ['5\n10 3\n7 0\n12 5\n9 3\n6 0\n', 'The first pilgrim is at kilometre 7 + 3 = 10 together with the second, and the third one joins them at kilometre 12. The last two also meet.'],
      ['2\n5 1\n1 5\n'],
    ],
    small: (r) => {
      const n = r.int(1, 8);
      return line(n) + Array.from({ length: n }, () => line(r.int(0, 6), r.int(0, 6))).join('');
    },
    tests: (r) => {
      const make = (n: number, f: () => [number, number]) => line(n) + Array.from({ length: n }, () => line(...f())).join('');
      const n = 30_000;
      return [
        '1\n0 1000000000\n', '2\n0 0\n1000000000 1000000000\n', '3\n4 2\n4 2\n2 4\n', '3\n1 5\n5 1\n3 3\n',
        make(n, () => [r.int(0, 999), r.int(0, 999)]), make(n, () => [r.int(0, 99), r.int(0, 99)]), make(15_000, () => [r.int(0, 1e9), r.int(0, 1e9)]),
        make(n, () => {
          const t = r.int(0, 90_000);
          return [t + 7, t];
        }),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<ll> d(n);
for (auto &x : d) {
    ll p, t;
    cin >> p >> t;
    x = p - t;
}
sort(d.begin(), d.end());
ll pairs = 0, most = 0;
for (int i = 0, j = 0; i < n; i = j) {
    while (j < n && d[j] == d[i]) j++;
    ll c = j - i;
    pairs += c * (c - 1) / 2;
    most = max(most, c);
}
cout << pairs << ' ' << most << '\n';`,
  },
  {
    slug: 'commas-in-the-ledger',
    title: 'Commas in the ledger',
    level: 'easy',
    tags: ['parsing', 'strings', 'implementation'],
    text: md`Two bookkeepers write large numbers in their own way. The first puts a comma after every **three** digits, counted from the right: \`12,345,678\`. The second learned it in India, where only the last group has three digits and all groups before it have **two**: \`1,23,45,678\`. In both styles the first group may be shorter, but it is never empty, and no comma may be missing.

For each number in the ledger, find out who can have written it.`,
    input: String.raw`The first line contains $n$. Each of the next $n$ lines contains one entry made of digits and commas. It contains at least one digit and starts with a digit from 1 to 9 or with a comma.`,
    output: md`For each entry one line: \`WEST\` if only the first style fits, \`INDIA\` if only the second one fits, \`BOTH\` or \`NEITHER\`.`,
    limits: String.raw`- $1 \le n \le 2000$
- Each entry has between $1$ and $40$ characters`,
    editorial: md`The easiest way is not to check the commas at all. Remove them, which leaves the plain digits, and write this number again in each of the two styles. Then compare the results with the entry. If a style produces exactly the same text, it fits. All special cases (two commas in a row, a comma at the start or the end, a missing comma) are covered without a single extra test.

To write a number, go through the digits from the right and count them. In the first style a comma goes in front of digits 4, 7, 10 and so on, in the second style in front of digits 4, 6, 8 and so on, always counted from the right.

Numbers with up to five digits look the same in both styles, as in \`12,345\`. From six digits on they differ. Numbers below 1000 have no comma and fit both.

Checking the groups directly works too: split at the commas, and test the sizes from the right. Most mistakes happen with the first group, which may be shorter but not empty. Entries have up to 40 characters, so do not convert them to integers.`,
    solve: (s) =>
      words(s).slice(1).map((e) => {
        const d = e.replaceAll(',', '');
        const [w, i] = [west(d) === e, india(d) === e];
        return w && i ? 'BOTH' : w ? 'WEST' : i ? 'INDIA' : 'NEITHER';
      }).join('\n'),
    samples: [
      ['5\n12,345,678\n1,23,45,678\n12,345\n123456\n7\n', 'The number 123456 has six digits, but no comma.'],
      ['4\n123,456\n1,23,456\n1,234,56\n,123\n'],
    ],
    small: (r) => {
      const n = r.int(1, 4);
      return line(n) + Array.from({ length: n }, () => {
        const d = number(r, r.int(1, 9));
        const e = r.pick([west(d), india(d), d, [...d].map((c) => c + (r.int(0, 2) ? '' : ',')).join('')]);
        return `${r.int(0, 9) ? e : `,${e}`}\n`;
      }).join('');
    },
    tests: (r) => {
      const make = (n: number, f: () => string) => line(n) + Array.from({ length: n }, () => `${f()}\n`).join('');
      const spoil = (e: string) => {
        const i = r.int(0, e.length - 1);
        return r.pick([e.slice(0, i) + ',' + e.slice(i), e.replace(',', ''), e.replace(/,(?=[^,]*$)/, ''), `${e},`, `,${e}`]);
      };
      return [
        '1\n1\n', '3\n999\n1000\n1,000\n', '4\n,,1\n1,,000\n1,000,\n1,00,000\n', '4\n100,000\n99,999\n1,000,000\n10,00,000\n', make(2000, () => west(number(r, r.int(1, 30)))), make(2000, () => india(number(r, r.int(1, 25)))),
        make(2000, () => spoil(r.pick([west, india])(number(r, r.int(1, 24))))), make(2000, () => r.pick([west, india, spoil])(number(r, r.int(3, 9)))),
      ];
    },
    ref: String.raw`int n;
cin >> n;
while (n--) {
    string e;
    cin >> e;
    vector<int> g = {0};
    for (char c : e) {
        if (c == ',') g.push_back(0);
        else g.back()++;
    }
    reverse(g.begin(), g.end());
    auto fits = [&](int size) {
        for (size_t i = 0; i < g.size(); i++) {
            int full = i == 0 ? 3 : size;
            if (g[i] < 1 || g[i] > full) return false;
            if (i + 1 < g.size() && g[i] != full) return false;
        }
        return true;
    };
    bool w = fits(3), i = fits(2);
    cout << (w && i ? "BOTH" : w ? "WEST" : i ? "INDIA" : "NEITHER") << '\n';
}`,
  },
  {
    slug: 'the-rhyme-scheme',
    title: 'The rhyme scheme',
    level: 'easy',
    tags: ['hash table', 'strings'],
    text: md`Teachers describe the rhymes of a poem with letters such as \`ABAB\`: the first line gets the letter \`A\`, and every further line gets the letter of the earlier lines it rhymes with, or the next unused letter of the alphabet if it rhymes with none.

For this computer program, the **ending** of a line is formed by the last three letters of its last word, or by the whole word if it has fewer than three letters. Two lines rhyme when their endings are equal. Write down the scheme.`,
    input: String.raw`The first line contains $n$. Each of the next $n$ lines contains one line of the poem: words of lowercase letters, separated by single spaces.`,
    output: String.raw`One string of $n$ letters.`,
    limits: String.raw`- $1 \le n \le 1000$
- Each line has between $1$ and $100$ characters
- At most $26$ different letters are needed`,
    editorial: md`Keep a hash map from endings to letters. For each line, take the last word and cut it down to its last three letters. If the ending is in the map, use its letter. If not, it gets the next letter of the alphabet, which is the one at position "number of endings seen so far", and goes into the map.

The care is needed around the map. The input must be read line by line, because the number of words in a line is not known. In C++ this means \`getline\`, and the rest of the first line after $n$ has to be read away first; otherwise the poem seems to begin with an empty line.

A word with fewer than three letters must not reach back into the word before it: the ending of "so do i" is "i", not "o i". And in some languages, taking the last three letters of a shorter word raises an error or gives an empty string.

Comparing each line with all earlier ones is fine as well: that is $10^6 / 2$ comparisons.`,
    solve: (s) => {
      const letter = new Map<string, string>();
      return s.trimEnd().split('\n').slice(1).map((l) => {
        const end = l.split(' ').at(-1)!.slice(-3);
        if (!letter.has(end)) letter.set(end, String.fromCharCode(65 + letter.size));
        return letter.get(end);
      }).join('');
    },
    samples: [
      ['5\nthe harbour sleeps in silver light\na gull complains above the bay\nsome engine hums far in the night\nand turns the dark to early day\nas we do\n', 'Both "light" and "night" end in "ght". But "bay" and "day" are not equal, so the program sees no rhyme there.'],
      ['3\nyes i do\ndo\nundo\n', 'The endings are "do", "do" and "ndo".'],
    ],
    small: (r) => {
      const n = r.int(1, 7);
      return line(n) + Array.from({ length: n }, () => line(...Array.from({ length: r.int(1, 3) }, () => r.string(r.int(1, 4), 'ab')))).join('');
    },
    tests: (r) => {
      const poem = (n: number, ends: string[]) => line(n) + Array.from({ length: n }, () => `${Array.from({ length: r.int(0, 12) }, () => `${r.string(r.int(1, 6), LETTERS)} `).join('')}${r.pick(ends)}\n`).join('');
      const many = [...LETTERS].map((c) => `${c}x${c}`);
      return [
        '1\na\n', '3\nat\ncat\nthat\n', '4\nbat\ncombat\nat bat\na t\n', line(26) + [...LETTERS].map((c) => `${c}\n`).join(''), line(3) + `${'z'.repeat(100)}\n`.repeat(3),
        poem(1000, many), poem(1000, ['moon', 'soon', 'on', 'n', 'noon', 'spoon', 'station', 'nation']), poem(1000, ['me', 'e', 'time', 'lime', 'rhyme', 'thyme']), poem(60, many.slice(0, 9)),
      ];
    },
    ref: String.raw`int n;
string l;
getline(cin, l);
n = stoi(l);
vector<string> ends(n);
string out;
char next = 'A';
for (int i = 0; i < n; i++) {
    getline(cin, l);
    for (char c : l) {
        if (c == ' ') ends[i].clear();
        else if (isalpha(c)) ends[i] += c;
    }
    if (ends[i].size() > 3) ends[i] = ends[i].substr(ends[i].size() - 3);
    int j = find(ends.begin(), ends.begin() + i, ends[i]) - ends.begin();
    out += j < i ? out[j] : next++;
}
cout << out << '\n';`,
  },
  {
    slug: 'the-pile-of-folders',
    title: 'The pile of folders',
    level: 'easy',
    tags: ['simulation', 'arrays', 'linked list'],
    text: String.raw`A lawyer keeps her $n$ folders in one pile, with folder 1 on top and folder $n$ at the bottom. When she needs a folder, she lifts everything above it, pulls it out and puts the lifted folders back in the same order. After reading, she lays the folder **on top** of the pile.

Given the folders she needs today, one after the other, how many folders does she lift in total? The folder that she pulls out does not count.`,
    input: String.raw`The first line contains $n$ and $q$. The second line contains $q$ folder numbers in the order in which she needs them.`,
    output: 'The total number of folders lifted.',
    limits: String.raw`- $1 \le n, q \le 3000$`,
    editorial: String.raw`The limits allow a direct simulation. Keep the pile as a list. For each request, search for the folder from the top; the number of folders passed on the way is the number lifted. Then remove it and insert it at the front. Each request costs $O(n)$, so the total is $O(nq)$, about $9 \cdot 10^6$ steps.

The word "position" is a source of errors: a folder at index $i$, counted from 0, has exactly $i$ folders above it, so with counting from 1 you must subtract one. A folder that is already on top costs nothing. Swapping the folder with the top one instead of moving it is wrong, because the others keep their order.

There is also a way to look at it without any pile. All folders used today lie above all unused ones, the most recently used first. So a folder used before has above it just the **different** folders requested since its last use. A folder used for the first time has above it all folders used so far and the unused ones with a smaller number. With a Fenwick tree this idea solves the problem for much larger limits.`,
    solve: (s) => {
      const [n, , ...ask] = nums(s) as [number, number, ...number[]];
      const last = new Int32Array(n + 1).fill(-1);
      let total = 0;
      ask.forEach((x, i) => {
        for (let y = 1; y <= n; y++) if (last[y]! > last[x]! || (last[x] === -1 && last[y] === -1 && y < x)) total++;
        last[x] = i;
      });
      return String(total);
    },
    samples: [
      ['5 4\n3 5 3 3\n', 'She lifts 2 folders, then 4. Now folder 5 is above folder 3, so she lifts 1, and the last time none.'],
      ['3 3\n3 3 1\n', 'After the first request the pile is 3, 1, 2.'],
    ],
    small: (r) => {
      const [n, q] = [r.int(1, 6), r.int(1, 9)];
      return line(n, q) + line(...r.ints(q, 1, n));
    },
    tests: (r) => {
      const m = 3000;
      return [
        '1 1\n1\n', '1 3\n1 1 1\n', '4 4\n4 3 2 1\n', '4 4\n1 2 3 4\n', line(m, m) + line(...Array<number>(m).fill(m)), line(m, m) + line(...Array.from({ length: m }, (_, i) => m - i)),
        line(m, m) + line(...r.ints(m, 1, m)), line(m, m) + line(...r.ints(m, 1, 40)), line(100, m) + line(...r.ints(m, 1, 100)), line(m, 5) + line(m, 1, m, 1, m),
      ];
    },
    ref: String.raw`int n, q;
cin >> n >> q;
vector<int> pile(n);
iota(pile.begin(), pile.end(), 1);
ll total = 0;
while (q--) {
    int x;
    cin >> x;
    auto it = find(pile.begin(), pile.end(), x);
    total += it - pile.begin();
    rotate(pile.begin(), it, it + 1);
}
cout << total << '\n';`,
  },
  {
    slug: 'the-spies-rod',
    title: "The spy's rod",
    level: 'easy',
    tags: ['strings', 'implementation'],
    text: String.raw`A spy hides messages with a wooden rod. The paper strip that you found has a row of letters, and it has to be wound around a rod of the right thickness. With a rod of thickness $r$ you read letters $1, 1 + r, 1 + 2r, \dots$ of the strip as far as it goes, then letters $2, 2 + r, 2 + 2r, \dots$, and so on, up to the row that starts with letter $r$.

You do not have the rod, but you are sure that a certain word appears in the message, as consecutive letters. What is the smallest possible thickness?`,
    input: String.raw`The first line contains the letters of the strip, the second line the word. Both consist of lowercase letters.`,
    output: String.raw`The smallest $r$ with $1 \le r \le n$ for which the word appears in the message, where $n$ is the length of the strip, or $-1$ if there is none.`,
    limits: String.raw`- $1 \le n \le 2000$
- The word has between $1$ and $20$ letters`,
    editorial: String.raw`There are only $n$ possible rods, so try them all, beginning with the thinnest. For each $r$, build the message with two loops, the outer one over the starting letter from 1 to $r$ and the inner one in steps of $r$, and test whether it contains the word. The first $r$ that works is the answer.

Building one message takes $n$ steps, since every letter is read exactly once, no matter how many rows there are. The search for a short word costs about $20n$ in the worst case and much less in practice. All rods together need $O(n^2)$ steps for building, 4 million here.

The word can run over the end of one row into the beginning of the next. So it is not enough to look for places $i, i + r, i + 2r, \dots$ that spell the word, although this finds most of the answers. If $n$ is not divisible by $r$, the rows have different lengths; a table with fixed columns then easily adds blanks in the wrong places. The rods $r = 1$ and $r = n$ both leave the text as it is.`,
    solve: (s) => {
      const [t, w] = words(s) as [string, string];
      for (let r = 1; r <= t.length; r++) {
        const rows = Array<string>(r).fill('');
        for (let i = 0; i < t.length; i++) rows[i % r]! += t[i]!;
        if (rows.join('').includes(w)) return String(r);
      }
      return '-1';
    },
    samples: [
      ['maaetwednt\ndawn\n', 'With $r = 3$ the rows are "meet", "atd" and "awn", so the message is "meetatdawn".'],
      ['caomfete\ncoffee\n', 'The strip has only one f.'],
    ],
    small: (r) => `${r.string(r.int(1, 10), 'abc')}\n${r.string(r.int(1, 4), 'abc')}\n`,
    tests: (r) => {
      const hide = (msg: string, k: number) => {
        // The strip on which a rod of thickness k shows the message.
        const strip = Array<string>(msg.length);
        let at = 0;
        for (let a = 0; a < k; a++) for (let i = a; i < msg.length; i += k) strip[i] = msg[at++]!;
        return strip.join('');
      };
      const text = r.string(2000, LETTERS);
      return [
        'a\na\n', 'a\nb\n', 'ab\nabc\n', 'abcd\nacbd\n', `${hide('themeetingisatmidnight', 5)}\nmidnight\n`, `${hide('themeetingisatmidnight', 7)}\nmeeting\n`,
        `${hide(text, 777)}\n${text.slice(1000, 1015)}\n`, `${hide(text, 1500)}\n${text.slice(500, 520)}\n`, `${hide(text, 44)}\n${text.slice(37, 57)}\n`, `${text}\n${'q'.repeat(20)}\n`, `${'a'.repeat(1999)}b\n${'a'.repeat(19)}c\n`, `${text}\n${text.slice(1990)}\n`,
      ];
    },
    ref: String.raw`string t, w;
cin >> t >> w;
int n = t.size(), m = w.size();
for (int r = 1; r <= n; r++) {
    // Follow the reading order without building the message.
    vector<int> order;
    for (int a = 0; a < r; a++)
        for (int i = a; i < n; i += r) order.push_back(i);
    for (int s = 0; s + m <= n; s++) {
        int j = 0;
        while (j < m && t[order[s + j]] == w[j]) j++;
        if (j == m) {
            cout << r << '\n';
            return 0;
        }
    }
}
cout << -1 << '\n';`,
  },
  {
    slug: 'a-balanced-holiday',
    title: 'A balanced holiday',
    level: 'medium',
    tags: ['prefix sums', 'hash table', 'strings'],
    text: md`A travel agency has a weather record with one letter per day: \`S\` for sunny, \`R\` for rainy, \`W\` for windy and \`F\` for foggy. It wants to advertise a **balanced** holiday: a period of consecutive days with equally many sunny, rainy and windy days. Foggy days do not matter for the balance, but they do count as days of the holiday.

How long is the longest balanced holiday in the record?`,
    input: md`One line with the record, a string of the letters \`S\`, \`R\`, \`W\` and \`F\`.`,
    output: 'The greatest number of days, or `0` if there is no balanced holiday. A period with only foggy days is balanced.',
    limits: String.raw`- The record has between $1$ and $2 \cdot 10^5$ days`,
    editorial: md`Let $s_i$, $r_i$ and $w_i$ be the numbers of sunny, rainy and windy days among the first $i$ days. The period from day $i + 1$ to day $j$ is balanced when $s_j - s_i = r_j - r_i = w_j - w_i$. In other words, the **pair of differences** $(s - r, s - w)$ is the same at $i$ and at $j$.

So walk through the days and keep the pair. For each pair remember the first $i$ at which it appeared, starting with $(0, 0)$ at $i = 0$. When a pair comes up again at $j$, the period has $j - i$ days, and the earliest $i$ gives the longest one. A foggy day leaves the pair as it is, so the rule for fog needs no extra code. The time is $O(n)$ with a hash map.

Comparing only one difference, or a single number such as $s + r - 2w$, is not enough, because different counts can give the same value. If you pack the pair into one number, the factor must exceed the whole range of the second part. A two-pointer window does not work: a longer period can be balanced when a shorter one is not.`,
    solve: (s) => {
      const first = new Map<number, number>([[0, 0]]);
      let [a, b, best] = [0, 0, 0];
      [...s.trim()].forEach((c, i) => {
        if (c === 'S') [a, b] = [a + 1, b + 1];
        else if (c === 'R') a--;
        else if (c === 'W') b--;
        const key = a * 1_000_000 + b;
        if (first.has(key)) best = Math.max(best, i + 1 - first.get(key)!);
        else first.set(key, i + 1);
      });
      return String(best);
    },
    brute: (s) => {
      const t = s.trim();
      let best = 0;
      for (let i = 0; i < t.length; i++) for (let j = i + 1; j <= t.length; j++) {
        const [x, y, z] = ['S', 'R', 'W'].map((c) => t.slice(i, j).split(c).length);
        if (x === y && y === z) best = Math.max(best, j - i);
      }
      return String(best);
    },
    samples: [
      ['SSRFWSWRFR\n', 'Days 2 to 9 have two sunny, two rainy, two windy and two foggy days.'],
      ['SSRR\n'],
    ],
    small: (r) => `${r.string(r.int(1, 12), r.pick(['SRW', 'SRWF', 'SSRWF']))}\n`,
    tests: (r) => {
      const n = 200_000;
      const third = 40_000;
      return [
        'F\n', 'S\n', 'SRW\n', 'SFFR\n', 'WWRRSS\n', `${'S'.repeat(third)}${'R'.repeat(third)}${'W'.repeat(third)}\n`, `${r.string(n, 'SRW')}\n`, `${r.string(n, 'SRWF')}\n`,
        `${'S'.repeat(50_000)}${r.string(100_000, 'SRW')}${'F'.repeat(1000)}\n`, `${'SR'.repeat(20_000)}\n`, `${r.string(150_000, 'SSRWF')}\n`,
      ];
    },
    ref: String.raw`string t;
cin >> t;
int n = t.size();
vector<array<int, 3>> p = {{0, 0, 0}};
int a = 0, b = 0;
for (int i = 0; i < n; i++) {
    if (t[i] == 'S') a++, b++;
    if (t[i] == 'R') a--;
    if (t[i] == 'W') b--;
    p.push_back({a, b, i + 1});
}
sort(p.begin(), p.end());
int best = 0, from = 0;
for (int i = 1; i <= n; i++) {
    if (p[i][0] != p[from][0] || p[i][1] != p[from][1]) from = i;
    best = max(best, p[i][2] - p[from][2]);
}
cout << best << '\n';`,
  },
  {
    slug: 'clips-for-the-bead-string',
    title: 'Clips for the bead string',
    level: 'medium',
    tags: ['combinatorics', 'strings', 'math'],
    text: String.raw`A jeweller has a long string of beads, with one letter for the colour of each bead. She sells every possible stretch of consecutive beads as a separate sample, so $n$ beads lead to $\frac{n(n+1)}{2}$ samples.

In a sample, beads of the same colour that lie next to each other form a block. Each block of **two or more** beads needs one clip to hold it together; a single bead needs none. How many clips does she need for all samples together?`,
    input: 'One line with the colours, a string of lowercase letters.',
    output: 'The total number of clips.',
    limits: String.raw`- The string has between $1$ and $2 \cdot 10^5$ beads`,
    editorial: String.raw`Do not look at samples one by one; ask instead how many samples need a clip at a certain place. Charge each clip to the **first two beads** of its block, at places $i$ and $i + 1$ (counted from 1). They must have the same colour, and the block must really begin at $i$ within the sample. This happens in two cases:

- the sample itself begins at $i$: one possible left end;
- the sample begins earlier, and bead $i - 1$ has another colour: $i - 1$ possible left ends.

The right end can be any place from $i + 1$ to $n$, which gives $n - i$ choices. Add up the products in one pass, $O(n)$.

The tempting shortcut is to take the blocks of the whole string and count for each one the samples that touch it. But a sample that cuts a block at its edge may contain only one of its beads and needs no clip then.

The total grows like $n^3$, up to about $7 \cdot 10^{14}$, so 64 bits are necessary.`,
    solve: (s) => {
      const t = s.trim();
      // Clips over all samples that end at the current bead, extended bead by bead.
      let [ending, total] = [0, 0];
      let start = 0;
      for (let r = 1; r < t.length; r++) {
        if (t[r] !== t[r - 1]) start = r;
        // A new block of two appears for the sample starting at r - 1, and for all longer ones if the block began there.
        else ending += start === r - 1 ? r : 1;
        total += ending;
      }
      return String(total);
    },
    brute: (s) => {
      const t = s.trim();
      let total = 0;
      for (let i = 0; i < t.length; i++) for (let j = i + 1; j <= t.length; j++) total += t.slice(i, j).match(/(.)\1+/g)?.length ?? 0;
      return String(total);
    },
    samples: [
      ['abbb\n', 'Samples with a clip are "abb", "abbb", "bbb" and twice "bb".'],
      ['aabb\n', 'The whole string needs two clips; "aa", "aab", "abb" and "bb" need one each.'],
    ],
    small: (r) => `${r.string(r.int(1, 11), r.pick(['ab', 'abc', 'aab', 'a']))}\n`,
    tests: (r) => {
      const n = 200_000;
      return [
        'a\n', 'zz\n', 'abc\n', 'aaaaa\n', 'aabaa\n', `${'a'.repeat(n)}\n`, `${'aabb'.repeat(n / 4)}\n`, `${r.string(n, 'ab')}\n`, `${r.string(n, LETTERS)}\n`, `${'aaab'.repeat(30_000)}\n`, `${'ab'.repeat(40_000)}\n`,
      ];
    },
    ref: String.raw`string t;
cin >> t;
ll n = t.size(), total = 0;
// For each block of the whole string: samples that contain at least two of its beads.
for (ll i = 0, j = 0; i < n; i = j) {
    while (j < n && t[j] == t[i]) j++;
    ll len = j - i;
    if (len < 2) continue;
    ll before = i, after = n - j;
    ll all = (before + len) * (after + len);
    // Left end in [0, j), right end in [i, n): remove pairs that share at most one bead of the block.
    ll fewer = len * (len - 1) / 2;
    ll one = len > 1 ? (before + 1) + (after + 1) + (len - 2) : 0;
    total += all - fewer - one;
}
cout << total << '\n';`,
  },
  {
    slug: 'rewinding-the-plates',
    title: 'Rewinding the plates',
    level: 'medium',
    tags: ['stack', 'linked list', 'data structures'],
    text: md`A cartoon shows a cook with a pile of plates, and the audience holds a remote control. The film follows a list of commands:

- \`put x\`: the cook puts a plate with the number $x$ on top of the pile;
- \`take\`: he takes the top plate away; with an empty pile, nothing happens;
- \`back j\`: the film rewinds, and the pile becomes exactly what it was right after command number $j$. With $j = 0$ it is empty, as at the beginning.

Every command counts, also \`back\`, and a later command may return to any earlier moment, even to one that was "undone" before. Which plate is on top after each command?`,
    input: String.raw`The first line contains $q$. Each of the next $q$ lines contains one command. Commands are numbered from 1.`,
    output: md`For each command one line with the number of the plate on top, or \`0\` if the pile is empty.`,
    limits: md`- $1 \le q \le 7 \cdot 10^4$
- $1 \le x \le 10^9$
- In \`back j\`, $j$ is smaller than the number of the command itself`,
    editorial: md`Saving a copy of the whole pile after each command can take $q^2 / 4$, over a billion plates. But piles that follow from each other share almost everything, and a pile never changes **below** its top.

So let each plate that is ever put down become a node which stores its number and the node directly beneath it. A pile is then completely described by its top node: from there you can follow the links down to the bottom. After each command, save only the top node.

- \`put x\` creates a new node that points to the current top.
- \`take\` makes the node beneath the top the current one. The old node stays in memory, since an earlier moment may still need it.
- \`back j\` sets the current top to the one saved for command $j$.

Every command takes $O(1)$ time and one saved number. This is called a persistent stack.

A single array with a movable end fails: after rewinding, \`put\` would overwrite plates that another moment still needs. Reading all commands first also works: moments form a tree, and a walk through it with one ordinary stack answers everything.`,
    solve: (s) => {
      const plate = [0];
      const below = [0];
      const top = [0];
      for (const l of s.trim().split('\n').slice(1)) {
        const [cmd, x] = l.split(' ');
        let now = top.at(-1)!;
        if (cmd === 'put') {
          plate.push(Number(x));
          below.push(now);
          now = plate.length - 1;
        } else if (cmd === 'take') now = below[now]!;
        else now = top[Number(x)]!;
        top.push(now);
      }
      return top.slice(1).map((t) => plate[t]).join('\n');
    },
    brute: (s) => {
      const piles: number[][] = [[]];
      for (const l of s.trim().split('\n').slice(1)) {
        const [cmd, x] = l.split(' ');
        const now = piles.at(-1)!;
        piles.push(cmd === 'put' ? [...now, Number(x)] : cmd === 'take' ? now.slice(0, -1) : piles[Number(x)]!);
      }
      return piles.slice(1).map((p) => p.at(-1) ?? 0).join('\n');
    },
    samples: [
      ['7\nput 5\nput 8\ntake\nput 3\nback 2\ntake\nback 4\n', 'After command 5 the pile is 5, 8 again. Command 7 returns to the pile 5, 3, which command 5 had left.'],
      ['3\ntake\nput 4\nback 0\n'],
    ],
    small: (r) => {
      const q = r.int(1, 12);
      return line(q) + Array.from({ length: q }, (_, i) => r.pick([`put ${r.int(1, 9)}\n`, `put ${r.int(1, 9)}\n`, 'take\n', `back ${r.int(0, i)}\n`])).join('');
    },
    tests: (r) => {
      const make = (q: number, f: (i: number) => string) => line(q) + Array.from({ length: q }, (_, i) => `${f(i + 1)}\n`).join('');
      const q = 70_000;
      return [
        '1\ntake\n', '1\nback 0\n', '4\nput 1\nback 0\nback 1\ntake\n', '6\nput 1\nput 2\nback 1\nput 3\nback 2\ntake\n',
        make(q, (i) => (i <= q / 2 ? `put ${(i % 89) + 1}` : i % 2 ? `back ${q / 2 - (i % 1000)}` : 'take')),
        make(20_000, (i) => r.pick([`put ${r.int(1, 1e9)}`, `put ${r.int(1, 1e9)}`, 'take', `back ${r.int(0, i - 1)}`])),
        make(5000, (i) => r.pick([`put ${i}`, 'take', 'take', `back ${r.int(Math.max(0, i - 50), i - 1)}`])), make(9000, (i) => (i % 3 ? `put ${i}` : `back ${i - 2}`)),
      ];
    },
    ref: String.raw`int q;
cin >> q;
vector<vector<int>> next(q + 1);
vector<int> kind(q + 1), val(q + 1), ans(q + 1);
for (int i = 1; i <= q; i++) {
    string c;
    cin >> c;
    if (c != "take") cin >> val[i];
    kind[i] = c == "put" ? 1 : c == "take" ? 2 : 3;
    next[kind[i] == 3 ? val[i] : i - 1].push_back(i);
}
// Walk through the tree of moments with a single real pile, undoing each command on the way back.
vector<int> pile, taken(q + 1);
vector<pair<int, size_t>> walk = {{0, 0}};
while (!walk.empty()) {
    auto &[v, k] = walk.back();
    if (k == 0) {
        if (kind[v] == 1) pile.push_back(val[v]);
        if (kind[v] == 2 && !pile.empty()) taken[v] = pile.back(), pile.pop_back();
        ans[v] = pile.empty() ? 0 : pile.back();
    }
    if (k < next[v].size()) {
        int u = next[v][k++];
        walk.push_back({u, 0});
    } else {
        if (kind[v] == 1) pile.pop_back();
        if (taken[v]) pile.push_back(taken[v]);
        walk.pop_back();
    }
}
for (int i = 1; i <= q; i++) cout << ans[i] << '\n';`,
  },
];
