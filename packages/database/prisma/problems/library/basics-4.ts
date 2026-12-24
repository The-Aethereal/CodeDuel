import { join, nums, type Rng } from '../kit';
import { line, type LibraryProblem } from './define';

/** String.raw that also accepts escaped backticks. */
const md = (s: TemplateStringsArray) => String.raw(s).replaceAll('\\`', '`');
const words = (s: string) => s.trim().split(/\s+/);
const shuffled = <T>(r: Rng, xs: readonly T[]) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = r.int(0, i);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
};
const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

/** Encrypts with the slipping disc, so that tests hide real words. */
const slip = (k: number, plain: string) =>
  [...plain].map((c) => {
    const out = LETTERS[(LETTERS.indexOf(c) + k) % 26]!;
    if ('aeiou'.includes(c)) k++;
    return out;
  }).join('');

/** A random knitting pattern of roughly the given size. */
const pattern = (r: Rng, size: number, depth: number, most: number): string => {
  let out = '';
  while (size > 0) {
    const times = r.int(0, 1) ? String(r.int(1, most)) : '';
    if (depth > 0 && size > 3 && r.int(0, 2) === 0) {
      const inner = r.int(1, size - 2);
      out += `${times}(${pattern(r, inner, depth - 1, most)})`;
      size -= inner + 2;
    } else {
      out += times + r.pick(['K', 'P']);
      size--;
    }
  }
  return out;
};

export const basics4: LibraryProblem[] = [
  {
    slug: 'a-streak-on-ice',
    title: 'A streak on ice',
    level: 'easy',
    tags: ['simulation', 'strings'],
    text: md`A language app counts your streak, and it is a little forgiving:

- On a day with practice the streak grows by 1. Whenever it reaches a multiple of 7, you earn a **freeze**, but you never hold more than 2 freezes; an extra one is lost.
- On a day without practice one freeze is used up and the streak stays as it is. If you have no freeze, the streak falls to 0.

You start with a streak of 0 and no freezes. Given your days, find the longest streak you ever had and the number of freezes used.`,
    input: md`One line with one character per day: \`x\` for a day with practice and \`.\` for a day without.`,
    output: 'Two integers: the longest streak and the number of freezes used.',
    limits: String.raw`- The number of days is between $1$ and $10^5$`,
    editorial: md`This is a simulation with three variables: the streak, the freezes in hand and the best streak so far. The rules translate into one step per day, so the time is $O(n)$. Accuracy is everything.

- The streak counts days with practice only. A frozen day keeps the streak but does not add to it, so the same multiple of 7 cannot give a second freeze on that day. Check for a multiple of 7 only right after the streak has grown.
- The limit of 2 applies at the moment when the freeze is earned. With two freezes in hand, the one for day 21 is lost and does not come back after you use one.
- When the streak falls to 0, no freezes can be left over, since they would have been used first. So there is nothing else to reset.

Taking the final streak instead of the greatest one is the last trap: update the maximum every day. A formula from the total number of practice days cannot work, because the outcome depends on the order of the days.`,
    solve: (s) => {
      let [streak, ice, best, used] = [0, 0, 0, 0];
      for (const run of s.trim().match(/x+|\.+/g) ?? []) {
        const k = run.length;
        if (run[0] === 'x') {
          ice = Math.min(2, ice + Math.floor((streak + k) / 7) - Math.floor(streak / 7));
          streak += k;
          best = Math.max(best, streak);
        } else {
          const melt = Math.min(ice, k);
          used += melt;
          ice -= melt;
          if (melt < k) streak = 0;
        }
      }
      return `${best} ${used}`;
    },
    samples: [
      ['xxxxxxxx.xx..x\n', 'The freeze earned on day 7 saves day 9. The streak reaches 10, and then day 12 ends it.'],
      ['xxx.xxxx\n', 'Without a freeze, the streak starts again.'],
    ],
    small: (r) => {
      const runs = Array.from({ length: r.int(1, 6) }, () => 'x'.repeat(r.int(1, 16)) + '.'.repeat(r.int(0, 3)));
      return `${runs.join('')}\n`;
    },
    tests: (r) => {
      const n = 100_000;
      const often = (gap: number) => `${Array.from({ length: n }, () => (r.int(1, gap) === 1 ? '.' : 'x')).join('')}\n`;
      return [
        '.\n', 'x\n', 'xxxxxx.x\n', 'xxxxxxx.......\n', `${'x'.repeat(35)}...x\n`, `${'x'.repeat(21)}.xxxxxx..xxxxxxxx.\n`,
        `${'x'.repeat(n)}\n`, often(8), often(9), often(30), often(2), `${'xxxxxxx.'.repeat(12_000)}\n`,
      ];
    },
    ref: String.raw`string s;
cin >> s;
int streak = 0, ice = 0, best = 0, used = 0;
for (char c : s) {
    if (c == 'x') {
        streak++;
        if (streak % 7 == 0 && ice < 2) ice++;
        best = max(best, streak);
    } else if (ice > 0) {
        ice--;
        used++;
    } else {
        streak = 0;
    }
}
cout << best << ' ' << used << '\n';`,
  },
  {
    slug: 'the-slipping-disc',
    title: 'The slipping disc',
    level: 'easy',
    tags: ['strings', 'simulation'],
    text: md`Two children encrypt messages with a letter disc. When the disc is set to $k$, every letter is replaced by the one $k$ places further in the alphabet; after \`z\` it goes on with \`a\`.

Their disc has a loose screw. Each time a vowel (\`a\`, \`e\`, \`i\`, \`o\` or \`u\`) of the **original** message has been encrypted, the disc slips and $k$ grows by one for all following letters.

You know the first setting and the encrypted message. What was the original message?`,
    input: 'The first line contains $k$. The second line contains the encrypted message, a string of lowercase letters.',
    output: 'The original message.',
    limits: String.raw`- $0 \le k \le 25$
- The length of the message is between $1$ and $5 \cdot 10^4$`,
    editorial: md`Decrypt from left to right and keep the current setting. The first letter was encrypted with the known $k$, so go back $k$ places in the alphabet. Now you know the first letter of the original, and with it whether the disc has slipped. That gives the setting for the second letter, and so on. Every letter is decided by the ones before it, so there is no guessing and the time is $O(n)$.

The point to watch is which text decides about the slip. Testing whether the **encrypted** letter is a vowel gives a message that looks right at the start and then turns into nonsense.

The other point is the arithmetic. The setting grows with each vowel and can pass 25, so take it modulo 26. The difference between two letters can be negative, and in many languages so is its remainder. The formula $(c - k + 26) \bmod 26$ with $0 \le k \le 25$ is safe.`,
    solve: (s) => {
      const [first, t] = words(s) as [string, string];
      let k = Number(first);
      let out = '';
      for (const c of t) {
        // Search for the letter that the disc turns into c.
        const plain = [...LETTERS].find((_, i) => LETTERS[(i + k) % 26] === c)!;
        out += plain;
        if ('aeiou'.includes(plain)) k++;
      }
      return out;
    },
    samples: [
      [`3\n${slip(3, 'meetatnoon')}\n`, 'The m becomes p and the first e becomes h. After that the disc is at 4, so the second e becomes i.'],
      [`25\n${slip(25, 'banana')}\n`],
    ],
    small: (r) => `${r.int(0, 25)}\n${r.string(r.int(1, 8), LETTERS)}\n`,
    tests: (r) => {
      const n = 50_000;
      return [
        '0\na\n', '25\na\n', `1\n${slip(1, 'zzz')}\n`, `0\n${slip(0, LETTERS)}\n`, `24\n${slip(24, 'aeiouaeiouaeiou')}\n`,
        `7\n${slip(7, 'a'.repeat(n))}\n`, `13\n${r.string(n, LETTERS)}\n`, `21\n${slip(21, r.string(n, 'thequickbrownfox'))}\n`, `5\n${slip(5, r.string(n, 'bcdfg'))}\n`,
      ];
    },
    ref: String.raw`int k;
string t;
cin >> k >> t;
for (char &c : t) {
    c = 'a' + (c - 'a' - k + 26) % 26;
    if (c == 'a' || c == 'e' || c == 'i' || c == 'o' || c == 'u') k = (k + 1) % 26;
}
cout << t << '\n';`,
  },
  {
    slug: 'two-bell-towers',
    title: 'Two bell towers',
    level: 'easy',
    tags: ['two pointers', 'arrays', 'sorting'],
    text: String.raw`A village has a church tower and a town hall tower, and each rings its bell at certain seconds of the day. A bell can be heard for a while: if a stroke, from either tower, comes **at most $d$ seconds** after the stroke before it, the two melt into one sound. A long row of such strokes is still one single sound.

How many separate sounds do the villagers hear, and how many of them contain strokes from both towers?`,
    input: String.raw`The first line contains $n$, $m$ and $d$. The second line contains the $n$ seconds of the church strokes, the third line the $m$ seconds of the town hall strokes. Both lists are in strictly increasing order.`,
    output: 'The number of sounds and the number of those with strokes from both towers.',
    limits: String.raw`- $1 \le n, m \le 3 \cdot 10^4$
- $0 \le d \le 10^9$
- All times are between $0$ and $10^9$`,
    editorial: String.raw`Put all strokes into one ordered list, but remember for each stroke which tower it came from. Then go through the list. A stroke starts a new sound if it is the first one or comes more than $d$ seconds after the stroke directly before it; otherwise it belongs to the current sound. Keep two flags, one per tower, for the current sound, and count the sound as mixed at the moment when both flags are set for the first time.

Since both lists are already sorted, two pointers merge them in $O(n + m)$. Joining them and sorting is fine as well.

The gap has to be measured from the **previous stroke**, not from the first stroke of the sound; otherwise long sounds are cut into pieces. Looking only for a church stroke and a town hall stroke within $d$ seconds of each other misses sounds in which the towers are far apart but connected by strokes in between. If both bells strike in the same second, the gap is 0, so they always melt together.`,
    solve: (s) => {
      const [n, , d, ...t] = nums(s) as [number, number, number, ...number[]];
      const all = t.map((x, i) => [x, i < n ? 1 : 2] as const).sort((a, b) => a[0] - b[0]);
      const sounds: number[] = [];
      all.forEach(([x, tower], i) => {
        if (i && x - all[i - 1]![0] <= d) sounds[sounds.length - 1]! |= tower;
        else sounds.push(tower);
      });
      return `${sounds.length} ${sounds.filter((m) => m === 3).length}`;
    },
    samples: [
      ['4 3 5\n10 14 40 60\n18 47 66\n', 'The strokes 10, 14 and 18 are one sound. The strokes 40, 47, 60 and 66 are too far apart to melt together.'],
      ['2 2 0\n1 2\n2 3\n', 'Both bells strike in second 2.'],
    ],
    small: (r) => {
      const list = (n: number) => [...new Set(r.ints(n, 0, 20))].sort((a, b) => a - b);
      const [a, b] = [list(r.int(1, 6)), list(r.int(1, 6))];
      return line(a.length, b.length, r.int(0, 5)) + line(...a) + line(...b);
    },
    tests: (r) => {
      const list = (n: number, gap: number, from = 0) => {
        let t = from;
        return Array.from({ length: n }, () => (t += r.int(1, gap)));
      };
      const make = (a: number[], b: number[], d: number) => line(a.length, b.length, d) + line(...a) + line(...b);
      const n = 30_000;
      return [
        '1 1 0\n5\n5\n', '1 1 3\n1\n5\n', '3 1 4\n0 4 8\n12\n', '2 1 1000000000\n0 1000000000\n500000000\n', '3 3 1\n1 2 3\n10 11 12\n',
        make(list(n, 33_000), list(n, 33_000), 9000), make(list(15_000, 20), list(15_000, 20), 10), make(list(10_000, 5), list(10_000, 5, 40_000), 4), make(list(10_000, 9), list(300, 300), 7),
      ];
    },
    ref: String.raw`int n, m;
ll d;
cin >> n >> m >> d;
vector<ll> a(n), b(m);
for (auto &x : a) cin >> x;
for (auto &x : b) cin >> x;
int i = 0, j = 0, sounds = 0, both = 0;
ll last = -4e9;
bool fromA = false, fromB = false;
while (i < n || j < m) {
    bool church = j == m || (i < n && a[i] <= b[j]);
    ll t = church ? a[i++] : b[j++];
    if (t - last > d) sounds++, fromA = fromB = false;
    bool before = fromA && fromB;
    (church ? fromA : fromB) = true;
    if (!before && fromA && fromB) both++;
    last = t;
}
cout << sounds << ' ' << both << '\n';`,
  },
  {
    slug: 'summits-on-a-postcard',
    title: 'Summits on a postcard',
    level: 'easy',
    tags: ['arrays', 'two pointers'],
    text: String.raw`A postcard shows a mountain range, and you have measured its height at $n$ places from left to right. A **summit** is a longest possible stretch of neighbouring places with the same height such that the ground is lower directly to its left and directly to its right. It can be a single place or a flat top. Beyond the edges of the postcard the ground counts as lower.

How many summits are there, and how many places does the widest one have?`,
    input: String.raw`The first line contains $n$. The second line contains the heights $h_1, \dots, h_n$.`,
    output: 'The number of summits and the number of places of the widest summit.',
    limits: String.raw`- $1 \le n \le 5 \cdot 10^4$
- $0 \le h_i \le 10^6$`,
    editorial: String.raw`Comparing each place with its two neighbours works for pointed summits but fails on flat ones: in the heights 1 5 5 2 no place is higher than both neighbours, and in 1 5 5 7 the flat part is only a step on the way up.

So treat a flat stretch as one object. Start at place $i$ and move $j$ to the right as long as the height is the same. Now compare the stretch from $i$ to $j$ with the place before $i$ and the place after $j$; a missing place counts as lower. If both are lower, we have found a summit of width $j - i + 1$. Continue at $j + 1$. Every place is visited once, so the time is $O(n)$.

There is always at least one summit, because the stretch of greatest height that comes first qualifies. In particular, a completely flat range is one summit of width $n$. Do not represent "beyond the edge" by height 0, since the range itself may have height 0 there; use a value such as $-1$.`,
    solve: (s) => {
      const [, ...h] = nums(s);
      const runs: [height: number, width: number][] = [];
      for (const x of h) {
        if (runs.at(-1)?.[0] === x) runs.at(-1)![1]++;
        else runs.push([x, 1]);
      }
      const tops = runs.filter(([x], i) => (runs[i - 1]?.[0] ?? -1) < x && (runs[i + 1]?.[0] ?? -1) < x);
      return `${tops.length} ${tops.reduce((w, t) => Math.max(w, t[1]), 0)}`;
    },
    samples: [
      ['10\n3 3 1 4 4 6 2 5 5 5\n', 'The summits are 3 3 at the left edge, the 6, and 5 5 5 at the right edge. The part 4 4 is only a step.'],
      ['3\n0 0 0\n', 'A flat range is one summit.'],
    ],
    small: (r) => {
      const n = r.int(1, 10);
      return line(n) + line(...r.ints(n, 0, r.int(1, 4)));
    },
    tests: (r) => {
      const n = 50_000;
      return [
        '1\n0\n', '2\n0 1\n', '4\n1 5 5 7\n', '5\n4 4 1 4 4\n', '7\n9 1 1 1 1 1 0\n', line(n) + line(...Array.from({ length: n }, (_, i) => i)),
        line(n) + line(...r.ints(n, 0, 2)), line(n) + line(...r.ints(n, 0, 1e6)), line(n) + line(...Array.from({ length: n }, (_, i) => Math.floor(i / 700) % 5)), line(n) + line(...Array<number>(n).fill(0)),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<int> h(n);
for (auto &x : h) cin >> x;
// width[i] > 0: a flat stretch of this width ends at i and was entered from below.
vector<int> width(n);
int count = 0, widest = 0;
for (int i = 0; i < n; i++) {
    if (i == 0 || h[i - 1] < h[i]) width[i] = 1;
    else if (h[i - 1] == h[i] && width[i - 1]) width[i] = width[i - 1] + 1;
    if (width[i] && (i == n - 1 || h[i + 1] < h[i])) count++, widest = max(widest, width[i]);
}
cout << count << ' ' << widest << '\n';`,
  },
  {
    slug: 'who-stood-before-you',
    title: 'Who stood before you?',
    level: 'easy',
    tags: ['hash table', 'linked list'],
    text: String.raw`A gust of wind scattered the queue in front of a bakery. Everybody remembers the number on the ticket of the person **directly in front** of them, and tells it to the baker together with their own number. Only the person who was first in the queue has nothing to say.

Help the baker to restore the queue.`,
    input: String.raw`The first line contains $n$, the number of statements. Each of the next $n$ lines contains two ticket numbers $a$ and $b$: person $a$ stood directly behind person $b$. The statements come in any order, and together they describe one queue of $n + 1$ people with different ticket numbers.`,
    output: 'The ticket numbers from the front of the queue to its end, separated by spaces.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$
- The ticket numbers are between $1$ and $10^9$`,
    editorial: String.raw`Store for each person who stood directly behind them: a hash map from $b$ to $a$. If you know who was first, the rest is easy: print this person, look up who came next, and go on until nobody follows.

Who was first? The only person who made no statement, so the only number that appears as some $b$ but never as an $a$. Collect all $a$ in a set and test each $b$ against it.

This takes $O(n)$ steps on average. Searching the whole list of statements for each next person takes $O(n^2)$, about $4 \cdot 10^8$ steps, and is too slow in most languages. Tickets go up to $10^9$, so an array indexed by the ticket number is not a good replacement for the map; sorting the statements by $b$ and using binary search is.

You can also start at the end, with the only number that is never a $b$, walk towards the front and reverse the result. It is the same idea with the roles exchanged.`,
    solve: (s) => {
      const [, ...v] = nums(s);
      const behind = new Map<number, number>();
      const spoke = new Set<number>();
      for (let i = 0; i < v.length; i += 2) {
        behind.set(v[i + 1]!, v[i]!);
        spoke.add(v[i]!);
      }
      const queue = [[...behind.keys()].find((b) => !spoke.has(b))!];
      for (let next = behind.get(queue[0]!); next !== undefined; next = behind.get(next)) queue.push(next);
      return join(queue);
    },
    samples: [
      ['4\n12 7\n30 12\n7 41\n5 30\n', 'Ticket 41 made no statement, so this person was first.'],
      ['1\n1 2\n'],
    ],
    small: (r) => {
      const q = shuffled(r, Array.from({ length: 9 }, (_, i) => i + 1)).slice(0, r.int(2, 8));
      return line(q.length - 1) + shuffled(r, q.slice(1).map((a, i) => line(a, q[i]!))).join('');
    },
    tests: (r) => {
      const make = (q: number[], mix = true) => {
        const told = q.slice(1).map((a, i) => line(a, q[i]!));
        return line(told.length) + (mix ? shuffled(r, told) : told).join('');
      };
      const n = 20_001;
      const far = shuffled(r, [...new Set(r.ints(n, 1, 1e9))]);
      const near = Array.from({ length: n }, (_, i) => i + 1);
      return ['1\n1000000000 1\n', '2\n1 2\n2 3\n', '2\n3 2\n2 1\n', '3\n9 8\n7 9\n8 1\n', make(far), make(near), make([...near].reverse(), false), make(shuffled(r, near)), make(far.slice(0, 1000), false)];
    },
    ref: String.raw`int n;
cin >> n;
vector<pair<int, int>> s(n);
vector<int> fronts;
for (auto &[a, b] : s) cin >> a >> b, fronts.push_back(b);
sort(s.begin(), s.end());
sort(fronts.begin(), fronts.end());
// The last person in the queue is nobody's front. Walk from there to the front.
int at = 0;
for (auto [a, b] : s) if (!binary_search(fronts.begin(), fronts.end(), a)) at = a;
vector<int> q = {at};
for (int i = 0; i < n; i++) q.push_back(lower_bound(s.begin(), s.end(), make_pair(q.back(), 0))->second);
for (int i = n; i >= 0; i--) cout << q[i] << (i ? ' ' : '\n');`,
  },
  {
    slug: 'printed-on-both-sides',
    title: 'Printed on both sides',
    level: 'easy',
    tags: ['parsing', 'strings', 'arrays'],
    text: md`A long report is printed on both sides like a book: pages 1 and 2 are the two sides of sheet 1, pages 3 and 4 those of sheet 2, and so on. The copy shop only prints whole sheets.

In the print window you can type the pages that you want, for example \`12,3-5,4\`. An entry is a single page or a range such as \`3-5\`, which includes both ends. The entries can come in any order and can overlap, but no sheet is printed twice.

How many sheets of paper come out?`,
    input: 'One line with the entries, separated by commas, without spaces.',
    output: 'The number of sheets.',
    limits: String.raw`- There are between $1$ and $2000$ entries
- Page numbers are between $1$ and $10^4$, without leading zeros
- In a range the first page is not greater than the last one`,
    editorial: String.raw`Split the line at the commas, and each entry at the hyphen. An entry without a hyphen is a range with equal ends. Page $p$ is on sheet $\lceil p / 2 \rceil$, which in integers is $(p + 1) / 2$ rounded down. So mark all sheets from the one of the first page to the one of the last page, and count the marks at the end. That is at most $2000 \cdot 5000 = 10^7$ steps, and overlaps need no special treatment.

Counting pages and dividing by two is wrong: pages 2 and 3 are only two pages, but they are on different sheets. Adding up the sheets for each entry is wrong as well, since two entries can use the same sheet even if they share no page, as 3 and 4 do.

With much larger page numbers one would sort the ranges of sheets and merge those that overlap, or use a difference array. Here the simple way is fast enough.`,
    solve: (s) => {
      const sheets = new Set<number>();
      for (const e of s.trim().split(',')) {
        const [a, b] = e.split('-').map(Number) as [number, number?];
        for (let p = a; p <= (b ?? a); p++) sheets.add(Math.ceil(p / 2));
      }
      return String(sheets.size);
    },
    samples: [
      ['12,3-5,4\n', 'Pages 3 and 4 are on sheet 2, page 5 is on sheet 3 and page 12 on sheet 6.'],
      ['2-3\n', 'Two pages, but on two different sheets.'],
    ],
    small: (r) => {
      const e = Array.from({ length: r.int(1, 5) }, () => {
        const a = r.int(1, 14);
        return r.int(0, 1) ? String(a) : `${a}-${r.int(a, 15)}`;
      });
      return `${e.join(',')}\n`;
    },
    tests: (r) => {
      const make = (n: number, len: number) => `${Array.from({ length: n }, () => {
        const a = r.int(1, 10_000);
        return r.int(0, 2) ? `${a}-${Math.min(10_000, a + r.int(0, len))}` : String(a);
      }).join(',')}\n`;
      return [
        '1\n', '10000\n', '1,2\n', '2,3\n', '7-7,8-8,8\n', '1-10000\n', '2-9999,1\n', make(2000, 3), make(2000, 10_000), make(300, 20), make(1000, 0),
        `${Array.from({ length: 2000 }, (_, i) => 5 * i + 1).join(',')}\n`, `${Array.from({ length: 2000 }, () => '1-9998').join(',')}\n`,
      ];
    },
    ref: String.raw`string s, e;
cin >> s;
stringstream in(s);
vector<pair<int, int>> v;
while (getline(in, e, ',')) {
    size_t dash = e.find('-');
    int a = stoi(e), b = dash == string::npos ? a : stoi(e.substr(dash + 1));
    v.push_back({(a + 1) / 2, (b + 1) / 2});
}
sort(v.begin(), v.end());
int total = 0, done = 0;
for (auto [a, b] : v) {
    a = max(a, done + 1);
    if (a <= b) total += b - a + 1, done = b;
}
cout << total << '\n';`,
  },
  {
    slug: 'the-knitting-pattern',
    title: 'The knitting pattern',
    level: 'medium',
    tags: ['parsing', 'stack', 'recursion', 'implementation'],
    text: md`Grandmother's knitting patterns use two stitches, \`K\` and \`P\`. A number in front of a stitch repeats it, and a number in front of a pair of brackets repeats everything inside: \`2K3(P2K)\` means K K, followed by P K K three times. A missing number means once, and brackets can contain other brackets.

She has fallen asleep over an enormous scarf, and you want to go on. For several numbers $x$, tell which stitch is the $x$-th one of the whole pattern.`,
    input: md`The first line contains the pattern: digits, \`K\`, \`P\`, \`(\` and \`)\`. The second line contains $q$, the third line $q$ stitch numbers $x_1, \dots, x_q$, counted from 1.`,
    output: md`One line with $q$ letters \`K\` or \`P\`, without spaces.`,
    limits: String.raw`- The pattern is correct and has between $1$ and $10^4$ characters; no brackets are empty
- Every repeat number is between $1$ and $10^9$
- The whole pattern has at most $10^{15}$ stitches
- $1 \le q \le 100$, and every $x_i$ is at most the number of stitches`,
    editorial: md`Writing the pattern out is impossible with $10^{15}$ stitches, but its **length** is easy to calculate. An item, meaning a letter or a bracket with its number, has the length of one copy times the number. A stack of open brackets yields the length of the contents of each bracket in one pass, together with the place of its closing partner.

Now follow the stitch $x$ from the outside to the inside. Go through the items from left to right. If an item has $r$ copies of length $u$ and $x > ru$, skip it and subtract $ru$ from $x$. Otherwise the stitch is inside this item. All copies are equal, so only the place within one copy matters: $x \leftarrow (x - 1) \bmod u + 1$. If the item is a letter, that is the answer. If it is a bracket, step inside and repeat.

Each query passes over the pattern at most once, so the time is $O(q \cdot |s|)$.

The classic mistake is $x \bmod u$, which turns the last stitch of a copy into number 0. Numbers can have several digits. Lengths need 64 bits, and brackets can be 5000 deep, so recursion may need a larger stack.`,
    solve: (s) => {
      const [t, , ...xs] = words(s) as [string, string, ...string[]];
      interface Item { times: number; unit: number; letter: string; inner: Item[] }
      const root: Item = { times: 1, unit: 0, letter: '', inner: [] };
      const open = [root];
      for (const [, num, c] of t.matchAll(/(\d*)([KP()])/g)) {
        if (c === ')') {
          const done = open.pop()!;
          open.at(-1)!.unit += done.times * done.unit;
          continue;
        }
        const item: Item = { times: Number(num || 1), unit: 0, letter: c!, inner: [] };
        open.at(-1)!.inner.push(item);
        if (c === '(') open.push(item);
        else {
          item.unit = 1;
          open.at(-1)!.unit += item.times;
        }
      }
      return xs.map((q) => {
        let x = Number(q) - 1;
        let at = root;
        while (at.inner.length) {
          x %= at.unit;
          for (const i of at.inner) {
            at = i;
            if (x < i.times * i.unit) break;
            x -= i.times * i.unit;
          }
        }
        return at.letter;
      }).join('');
    },
    brute: (s) => {
      const [first, , ...xs] = words(s) as [string, string, ...string[]];
      let t = first;
      while (/[\d(]/.test(t)) {
        t = t.replace(/(\d+)([KP])/g, (_, n: string, c: string) => c.repeat(Number(n)));
        t = t.replace(/(\d*)\(([KP]+)\)/g, (_, n: string, c: string) => c.repeat(Number(n || 1)));
      }
      return xs.map((x) => t[Number(x) - 1]).join('');
    },
    samples: [
      ['2K3(P2K)\n5\n1 3 5 6 11\n', 'The pattern is K K P K K P K K P K K.'],
      ['100000(2(K3P)P)K\n3\n900001 900000 899999\n', 'Every round of the outer bracket has 9 stitches: K P P P K P P P P.'],
    ],
    small: (r) => {
      const t = pattern(r, r.int(1, 7), 3, 3);
      const count = (p: string): number => {
        while (/[\d(]/.test(p)) {
          p = p.replace(/(\d+)([KP])/g, (_, n: string, c: string) => c.repeat(Number(n)));
          p = p.replace(/(\d*)\(([KP]+)\)/g, (_, n: string, c: string) => c.repeat(Number(n || 1)));
        }
        return p.length;
      };
      const q = r.int(1, 8);
      return `${t}\n${q}\n${line(...r.ints(q, 1, count(t)))}`;
    },
    tests: (r) => {
      const make = (t: string, total: number) => `${t}\n100\n${line(1, total, ...Array.from({ length: 98 }, () => 1 + Math.floor(r.next() * total)))}`;
      // Doubles the pattern inside out until it has 2^k - 1 stitches: s -> 2(s)K or P2(s).
      let grow = 'K';
      let size = 1;
      while (size < 4e14) [grow, size] = [r.int(0, 1) ? `2(${grow})${r.pick(['K', 'P'])}` : `${r.pick(['K', 'P'])}2(${grow})`, 2 * size + 1];
      const deep = `${'('.repeat(4990)}KP2KP${')'.repeat(4990)}`;
      const flat = r.string(9990, 'KP');
      const mid = `${'3K2P'.repeat(1200)}`;
      return [
        'P\n1\n1\n', '1000000000P\n2\n1 1000000000\n', '12(K)11P\n4\n12 13 23 1\n', '10(9K1P)\n6\n10 20 100 99 1 11\n', make('1000000000(999998K2P)', 1e15), make(grow, size), make(deep, 5), make(flat, 9990),
        make(`1000(${mid}7(P${mid}))`, 1000 * (6000 + 7 * 6001)), make('1000(1000(1000(1000(1000KP)K)P)2K)', 1000 * (1000 * (1000 * (1000 * 1001 + 1) + 1) + 2)),
      ];
    },
    ref: String.raw`string s;
int q;
cin >> s >> q;
int n = s.size();
vector<int> close(n);
vector<ll> inside(n);
vector<int> st;
vector<ll> len = {0};
ll num = 0;
vector<ll> times;
for (int i = 0; i < n; i++) {
    if (isdigit(s[i])) {
        num = num * 10 + (s[i] - '0');
        continue;
    }
    ll r = num ? num : 1;
    num = 0;
    if (s[i] == '(') st.push_back(i), times.push_back(r), len.push_back(0);
    else if (s[i] == ')') {
        int o = st.back();
        st.pop_back();
        close[o] = i;
        inside[o] = len.back();
        len.pop_back();
        len.back() += inside[o] * times.back();
        times.pop_back();
    } else len.back() += r;
}
while (q--) {
    ll x;
    cin >> x;
    for (int i = 0;; i++) {
        ll r = 0;
        while (isdigit(s[i])) r = r * 10 + (s[i++] - '0');
        r = max(r, 1LL);
        ll unit = s[i] == '(' ? inside[i] : 1;
        if (x > r * unit) {
            x -= r * unit;
            if (s[i] == '(') i = close[i];
        } else if (s[i] == '(') {
            x = (x - 1) % unit + 1;
        } else {
            cout << s[i];
            break;
        }
    }
}
cout << '\n';`,
  },
  {
    slug: 'the-ring-of-runes',
    title: 'The ring of runes',
    level: 'medium',
    tags: ['string matching', 'strings', 'hashing'],
    text: String.raw`A stone ring in a temple shows $n$ runes on its rim. One step turns the whole ring by one place, either way. The door opens when the runes, read clockwise from the mark at the top, spell the password.

The ring is heavy. What is the smallest number of steps that opens the door?`,
    input: 'The first line contains the runes as they are now, read clockwise from the mark. The second line contains the password. Both are strings of lowercase letters with the same length $n$.',
    output: 'The smallest number of steps, or `-1` if no turning opens the door.',
    limits: String.raw`- $1 \le n \le 10^5$`,
    editorial: String.raw`Let $a$ be the runes and $b$ the password. Turning the ring by $k$ places in one direction makes the reading start at rune $k$ (counted from 0), so the door opens exactly when $b$ appears in the doubled string $aa$ at position $k$, with $0 \le k < n$. Turning the other way reaches the same state after $n - k$ steps. So the cost of a match at $k$ is $\min(k, n - k)$, and the answer is the minimum over **all** matches.

It is not enough to look at the first match. If the ring has a repeating pattern, there are several, and a later one can be closer from the other side. The first and the last match together are sufficient, since $k$ grows and $n - k$ falls.

Comparing $b$ with each of the $n$ starting points costs $O(n^2)$ on strings such as many letters \`a\` with a single \`b\`. Find the matches with the Knuth-Morris-Pratt prefix function, the Z-function or a rolling hash in $O(n)$. If there is no match, the two strings are not rotations of each other and the answer is \`-1\`.`.replaceAll('\\`', '`'),
    solve: (s) => {
      const [a, b] = words(s) as [string, string];
      const n = a.length;
      const fail = new Int32Array(n + 1);
      for (let i = 1, k = 0; i < n; i++) {
        while (k && b[i] !== b[k]) k = fail[k]!;
        if (b[i] === b[k]) k++;
        fail[i + 1] = k;
      }
      let best = Infinity;
      for (let i = 0, k = 0; i < 2 * n - 1; i++) {
        const c = a[i % n];
        while (k && (k === n || c !== b[k])) k = fail[k]!;
        if (c === b[k]) k++;
        if (k === n) best = Math.min(best, i - n + 1, 2 * n - 1 - i);
      }
      return String(best === Infinity ? -1 : best);
    },
    brute: (s) => {
      const [a, b] = words(s) as [string, string];
      const cost = Array.from(a, (_, k) => (a.slice(k) + a.slice(0, k) === b ? Math.min(k, a.length - k) : Infinity));
      const best = Math.min(...cost);
      return String(best === Infinity ? -1 : best);
    },
    samples: [
      ['stonemoon\nmoonstone\n', 'Five steps in one direction or four in the other.'],
      ['abcabcabc\ncabcabcab\n', 'The pattern repeats, so a single step is enough.'],
      ['rune\nruin\n'],
    ],
    small: (r) => {
      const n = r.int(1, 9);
      let a = r.string(n, r.pick(['ab', 'abc']));
      if (n % 3 === 0 && r.int(0, 1)) a = a.slice(0, n / 3).repeat(3);
      const k = r.int(0, n - 1);
      return `${a}\n${r.int(0, 3) ? a.slice(k) + a.slice(0, k) : r.string(n, 'ab')}\n`;
    },
    tests: (r) => {
      const n = 100_000;
      const turned = (a: string, k: number) => `${a}\n${a.slice(k)}${a.slice(0, k)}\n`;
      const spike = `${'a'.repeat(n - 1)}b`;
      return [
        'a\na\n', 'a\nb\n', 'ab\nba\n', 'abcd\ndcba\n', turned(r.string(n, 'abcdefghijklmnopqrstuvwxyz'), 61_234), turned(spike, 50_001),
        `${'a'.repeat(49_999)}b${'a'.repeat(49_999)}b\n${'a'.repeat(50_000)}b${'a'.repeat(49_998)}b\n`, turned(r.string(10_000, 'ab').repeat(10), 59_000), turned('ab'.repeat(20_000), 1), turned('a'.repeat(30_000), 7),
      ];
    },
    ref: String.raw`string a, b;
cin >> a >> b;
int n = a.size();
string t = b + '#' + a + a;
vector<int> z(t.size());
int best = -1;
for (int i = 1, l = 0, r = 0; i < (int)t.size(); i++) {
    if (i < r) z[i] = min(r - i, z[i - l]);
    while (i + z[i] < (int)t.size() && t[z[i]] == t[i + z[i]]) z[i]++;
    if (i + z[i] > r) l = i, r = i + z[i];
    int k = i - n - 1;
    if (k >= 0 && k < n && z[i] >= n) {
        int cost = min(k, n - k);
        if (best < 0 || cost < best) best = cost;
    }
}
cout << best << '\n';`,
  },
  {
    slug: 'the-looped-tape',
    title: 'The looped tape',
    level: 'medium',
    tags: ['sliding window', 'prefix sums', 'queue'],
    text: md`An antique writing machine is controlled by a paper tape whose ends are glued together, so it forms a loop with $n$ marks. A mark \`*\` makes the machine write one letter at the end of the text, and a mark \`<\` makes it rub out the last letter. If there is no text at that moment, \`<\` does nothing.

The machine can be started at any mark, with an empty sheet. It then reads the tape once around, all $n$ marks, and stops. How long can the text on the sheet be at most, and at which mark must the machine start? If several marks are equally good, choose the one with the smallest number.`,
    input: md`One line with the $n$ marks of the tape, a string of \`*\` and \`<\`. They are numbered from 1.`,
    output: 'The greatest length of the text and the number of the starting mark.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^5$`,
    editorial: md`Count \`*\` as $+1$ and \`<\` as $-1$. If every \`<\` really rubbed something out, the final length would be the sum of all marks, whatever the start. The marks that do nothing make the difference.

The final length is the largest sum of a **suffix** of the marks that were read, where the empty suffix counts as 0. It is at least the sum of any suffix, since the sheet holds 0 or more letters before that suffix and a mark without effect only spares a letter. And it is equal to the sum of the suffix after the last moment with an empty sheet, because from then on every mark has its full effect.

Write the tape down twice and build prefix sums $P$. For a start after mark $i$ the length is $P_{i+n} - \min(P_i, \dots, P_{i+n})$. The minimum over a window that slides to the right comes from a queue of candidates with increasing values, so the total time is $O(n)$.

The sum of all marks is not the answer: \`*<\` has the sum 0, but starting at mark 2 leaves one letter. Simulating every start takes $4 \cdot 10^{10}$ steps.`,
    solve: (s) => {
      const t = s.trim();
      const n = t.length;
      const P = new Int32Array(2 * n + 1);
      for (let i = 0; i < 2 * n; i++) P[i + 1] = P[i]! + (t[i % n] === '*' ? 1 : -1);
      const low: number[] = [];
      let [head, best, at] = [0, -1, 0];
      for (let j = 0; j < 2 * n; j++) {
        while (low.length > head && P[low.at(-1)!]! >= P[j]!) low.pop();
        low.push(j);
        const i = j - n;
        if (i < 0) continue;
        if (low[head]! < i) head++;
        const len = P[j]! - P[low[head]!]!;
        if (len > best) [best, at] = [len, i + 1];
      }
      return `${best} ${at}`;
    },
    brute: (s) => {
      const t = s.trim();
      const text = Array.from(t, (_, i) => [...t.slice(i), ...t.slice(0, i)].reduce((len, c) => (c === '*' ? len + 1 : Math.max(0, len - 1)), 0));
      const best = Math.max(...text);
      return `${best} ${text.indexOf(best) + 1}`;
    },
    samples: [
      ['*<<**<\n', 'Starting at mark 2, the machine reads `<<**<*`. The first two marks do nothing, and 2 letters remain. Mark 6 is equally good.'],
      ['**<<<\n', 'Starting at mark 3, all rubbing out happens on an empty sheet.'],
    ],
    small: (r) => `${r.string(r.int(1, 11), r.pick(['*<', '*<', '**<', '*<<']))}\n`,
    tests: (r) => {
      const n = 200_000;
      return [
        '*\n', '<\n', '<*\n', '*<\n', '<<<**<\n', `${'<'.repeat(n / 2)}${'*'.repeat(n / 2)}\n`, `${'*'.repeat(60_000)}${'<'.repeat(90_000)}\n`, `${r.string(n, '*<')}\n`,
        `${r.string(150_000, '*<<')}\n`, `${r.string(150_000, '**<')}\n`, `${'*<'.repeat(40_000)}<\n`, `${r.string(70_000, '*<')}${'<'.repeat(300)}${r.string(70_000, '*<')}\n`,
      ];
    },
    ref: String.raw`string t;
cin >> t;
int n = t.size();
vector<int> p(n + 1), after(n + 1);
for (int i = 0; i < n; i++) p[i + 1] = p[i] + (t[i] == '*' ? 1 : -1);
after[n] = p[n];
for (int i = n - 1; i >= 0; i--) after[i] = min(p[i], after[i + 1]);
int best = -1, at = 0, before = 0;
for (int i = 0; i < n; i++) {
    before = min(before, p[i]);
    // Length at the glued ends, then on through the first i marks.
    int len = max(p[n] - after[i] + p[i], p[i] - before);
    if (len > best) best = len, at = i + 1;
}
cout << best << ' ' << at << '\n';`,
  },
  {
    slug: 'the-filter-chain',
    title: 'The filter chain',
    level: 'hard',
    tags: ['queue', 'stack', 'data structures', 'segment tree'],
    text: md`In a sound studio a signal runs through a chain of filters, from the oldest one to the newest one. A filter with the settings $d$, $a$ and $b$ first adds $d$ to the level of the signal and then cuts the result to the range from $a$ to $b$: anything below $a$ becomes $a$, anything above $b$ becomes $b$.

The engineer works through a list of actions:

- \`+ d a b\`: a new filter is attached at the **end** of the chain;
- \`-\`: the **oldest** filter, at the start of the chain, is removed;
- \`? x\`: a test signal of level $x$ is sent through the whole chain. With which level does it come out?`,
    input: md`The first line contains $q$. Each of the next $q$ lines contains one action. A \`-\` never comes when the chain is empty, and there is at least one \`?\`.`,
    output: 'For each `?` a line with the level that comes out. An empty chain does not change the signal.',
    limits: String.raw`- $1 \le q \le 10^5$
- $-10^9 \le d, x \le 10^9$
- $-10^9 \le a \le b \le 10^9$`,
    editorial: String.raw`**A chain is again a filter.** Send $x$ through a filter $(d, a, b)$ and then through $g = (d', a', b')$. The result is the same as with the single filter $(d + d', g(a), g(b))$: $g$ never reverses the order of levels, so the bounds move to $g(a)$ and $g(b)$, and between them only the sum counts. So any number of consecutive filters can be stored as three numbers.

Removing the oldest filter is the hard part, because cutting cannot be undone. Use a queue made of **two stacks**. New filters go to the back part, for which one combined filter is enough. The front part stores, for each of its filters, the combination of it and all later ones of that part. Removing pops the front part. If it is empty, move all filters of the back part over, newest first, and build the combinations on the way. Each filter moves once, so all actions together take $O(q)$ time.

A test signal goes through the top of the front part and then through the back part. The sum of all $d$ reaches $10^{14}$, so use 64 bits. Sending the signal through each filter takes $O(q^2)$, which is too slow. A segment tree over the filters also works.`,
    solve: (s) => {
      const actions = s.trim().split('\n').slice(1).map((l) => l.split(' '));
      const filters = actions.filter((a) => a[0] === '+').map((a) => a.slice(1).map(Number));
      let size = 1;
      while (size < filters.length) size *= 2;
      // A segment tree over all filters that will ever exist; the chain is always a range of them.
      const [D, A, B] = [new Float64Array(2 * size), new Float64Array(2 * size).fill(-1e18), new Float64Array(2 * size).fill(1e18)];
      const run = (v: number, x: number) => Math.min(Math.max(x + D[v]!, A[v]!), B[v]!);
      filters.forEach((f, i) => ([D[size + i], A[size + i], B[size + i]] = f as [number, number, number]));
      for (let v = size - 1; v > 0; v--) {
        D[v] = D[2 * v]! + D[2 * v + 1]!;
        A[v] = run(2 * v + 1, A[2 * v]!);
        B[v] = run(2 * v + 1, B[2 * v]!);
      }
      const through = (v: number, from: number, to: number, l: number, r: number, x: number): number => {
        if (r <= from || to <= l) return x;
        if (l <= from && to <= r) return run(v, x);
        const mid = (from + to) / 2;
        return through(2 * v + 1, mid, to, l, r, through(2 * v, from, mid, l, r, x));
      };
      let [l, r] = [0, 0];
      const out: number[] = [];
      for (const [kind, x] of actions) {
        if (kind === '+') r++;
        else if (kind === '-') l++;
        else out.push(through(1, 0, size, l, r, Number(x)) + 0);
      }
      return out.join('\n');
    },
    brute: (s) => {
      const chain: number[][] = [];
      const out: number[] = [];
      for (const a of s.trim().split('\n').slice(1).map((l) => l.split(' '))) {
        if (a[0] === '+') chain.push(a.slice(1).map(Number));
        else if (a[0] === '-') chain.shift();
        else out.push(chain.reduce((x, [d, lo, hi]) => Math.min(Math.max(x + d!, lo!), hi!), Number(a[1])));
      }
      return out.join('\n');
    },
    samples: [
      ['7\n+ 5 0 10\n+ -3 2 20\n? 1\n? 100\n-\n? 100\n? -50\n', 'First $1 \\to 6 \\to 3$ and $100 \\to 10 \\to 7$. Without the first filter, $100 \\to 20$ and $-50 \\to 2$.'],
      ['3\n? 4\n+ 0 -1 -1\n? 4\n'],
    ],
    small: (r) => {
      const acts: string[] = [];
      let size = 0;
      for (let i = r.int(1, 12); i > 0; i--) {
        const k = r.int(0, 4);
        if (k < 2) {
          const a = r.int(-6, 6);
          acts.push(line('+', r.int(-5, 5), a, r.int(a, 8)));
          size++;
        } else if (k === 2 && size) {
          acts.push('-\n');
          size--;
        } else acts.push(line('?', r.int(-12, 12)));
      }
      acts.push(line('?', r.int(-12, 12)));
      return line(acts.length) + acts.join('');
    },
    tests: (r) => {
      const make = (q: number, max: number, wide: number, chance: (i: number) => [number, number]) => {
        const acts: string[] = [];
        let size = 0;
        for (let i = 0; i < q - 1; i++) {
          const [add, remove] = chance(i);
          const p = r.next();
          if (p < add) {
            const a = r.int(-max, max);
            const b = Math.min(max, a + r.int(0, wide));
            acts.push(line('+', r.int(-max, max), ...(wide > max ? [-max + r.int(0, 9), max - r.int(0, 9)] : [a, b])));
            size++;
          } else if (p < add + remove && size) {
            acts.push('-\n');
            size--;
          } else acts.push(line('?', r.int(-max, max)));
        }
        acts.push(line('?', 1));
        return line(q) + acts.join('');
      };
      return [
        '1\n? -1000000000\n', '4\n+ 1000000000 -1000000000 1000000000\n+ 1000000000 -1000000000 1000000000\n? 1000000000\n? -1000000000\n', '5\n+ 1 5 5\n-\n? 3\n+ 2 -1 0\n? -7\n',
        // A long chain with wide ranges: every signal has to pass all of it.
        line(100_000) + '+ 1 -9 9\n+ -1 -9 9\n'.repeat(20_000) + Array.from({ length: 60_000 }, (_, i) => (i % 60 === 7 ? '-\n' : line('?', r.int(-9, 9)))).join(''),
        make(10_000, 1e9, 3e9, (i) => (i < 4000 ? [0.9, 0] : [0.3, 0.3])), make(5000, 1e9, 5e8, () => [0.3, 0.3]), make(3000, 100, 30, () => [0.4, 0.4]),
        line(8000) + '+ 1 -999 999\n'.repeat(4000) + Array.from({ length: 2000 }, (_, i) => '-\n' + line('?', (i % 1999) - 999)).join(''),
      ];
    },
    helpers: String.raw`struct F {
    ll d = 0, a = -4e18, b = 4e18;
    ll run(ll x) const { return min(max(x + d, a), b); }
    // First this filter, then g.
    F then(const F &g) const {
        F r;
        r.d = d + g.d;
        r.a = a < -3e18 ? g.a : g.run(a);
        r.b = b > 3e18 ? g.b : g.run(b);
        return r;
    }
};`,
    ref: String.raw`int q;
cin >> q;
vector<F> front, back;
F all;
while (q--) {
    char c;
    cin >> c;
    if (c == '+') {
        F f;
        cin >> f.d >> f.a >> f.b;
        back.push_back(f);
        all = all.then(f);
    } else if (c == '-') {
        if (front.empty()) {
            F rest;
            while (!back.empty()) {
                rest = back.back().then(rest);
                front.push_back(rest);
                back.pop_back();
            }
            all = F();
        }
        front.pop_back();
    } else {
        ll x;
        cin >> x;
        if (!front.empty()) x = front.back().run(x);
        cout << all.run(x) << '\n';
    }
}`,
  },
];
