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

const NOTES = 'C C# D D# E F F# G G# A A# B'.split(' ');

/** The rolls of a complete random bowling game. */
const bowl = (r: Rng, strikes: number): number[] => {
  const rolls: number[] = [];
  const throwAt = (pins: number) => {
    const x = r.next() < strikes ? pins : r.int(0, pins);
    rolls.push(x);
    return x;
  };
  for (let f = 1; f < 10; f++) {
    const x = throwAt(10);
    if (x < 10) throwAt(10 - x);
  }
  const a = throwAt(10);
  const b = throwAt(a === 10 ? 10 : 10 - a);
  if (a === 10) throwAt(b === 10 ? 10 : 10 - b);
  else if (a + b === 10) throwAt(10);
  return rolls;
};

/** Clicks from a closed lock to every setting of n rings, by breadth-first search. */
const clicks: Int8Array[] = [];
const lockTable = (n: number): Int8Array => {
  if (clicks[n]) return clicks[n];
  const seen = new Int8Array(10 ** n).fill(-1);
  seen[0] = 0;
  const queue = [0];
  for (const x of queue) {
    const d = Array.from({ length: n }, (_, i) => Math.floor(x / 10 ** i) % 10);
    for (let i = 0; i < n; i++)
      for (const turn of [1, 9]) {
        const e = [...d];
        for (let j = i; j < n; j++) {
          e[j] = (e[j]! + turn) % 10;
          const y = e.reduce((t, v, p) => t + v * 10 ** p, 0);
          if (seen[y] === -1) {
            seen[y] = seen[x]! + 1;
            queue.push(y);
          }
        }
      }
  }
  return (clicks[n] = seen);
};

export const mixed2: LibraryProblem[] = [
  {
    slug: 'one-swipe-one-word',
    title: 'One swipe, one word',
    level: 'easy',
    tags: ['strings', 'two pointers'],
    text: md`On a phone you can write a word with a single swipe: the finger goes down on the first letter, slides over the keyboard from letter to letter and is lifted at the last one. On its way it also touches keys that do not belong to the word. The phone knows every key that was touched, in order, and has to guess the word.

A word fits a swipe if all of this is true:

- It begins with the first key of the swipe and ends with the last key.
- Its letters can be found in the swipe in the right order.
- Equal letters next to each other in the word count as **one** letter here, since the finger simply stays on the key. So \`hello\` is swiped like \`helo\`.

The phone suggests the longest fitting word of its dictionary, and among several the first one in alphabetical order. Which word is it?`,
    input: String.raw`The first line contains the swipe, a string of lowercase letters in which neighbouring letters are different. The second line contains the number of words $n$. Each of the next $n$ lines contains one word of lowercase letters. All words are different.`,
    output: 'The suggested word, or `NONE` if no word fits.',
    limits: String.raw`- The swipe has 1 to 200 letters
- $1 \le n \le 5000$
- Each word has 1 to 20 letters`,
    editorial: String.raw`Check every word on its own. First compare its first and last letter with the ends of the swipe. Then walk through the swipe with one pointer on the word: whenever the touched key is the letter that is needed next, move the pointer on, and also move it over all further copies of that letter that follow directly. The word fits if the pointer reaches its end. Taking the earliest possible place for each letter is safe, because it leaves the most keys for the rest.

The double letters are the trap. If you demand two separate keys for the \`ll\` in \`hello\`, the word is rejected, as the swipe never has the same key twice in a row. But you must not remove **all** repeated letters: in \`pepper\` only the middle \`pp\` shrinks, and the other letters are still needed one by one.

For the choice, compare the full lengths, not the shortened ones, and use alphabetical order for ties. The work is at most $5000 \cdot 220$ steps.`.replaceAll('\\`', '`'),
    solve: (s) => {
      const [swipe, , ...words] = s.trim().split('\n') as [string, string, ...string[]];
      const fits = (w: string) => {
        if (w[0] !== swipe[0] || w.at(-1) !== swipe.at(-1)) return false;
        let i = 0;
        for (const c of swipe) while (w[i] === c) i++;
        return i >= w.length;
      };
      return words.filter(fits).sort((a, b) => b.length - a.length || (a < b ? -1 : 1))[0] ?? 'NONE';
    },
    brute: (s) => {
      const [swipe, , ...words] = s.trim().split('\n') as [string, string, ...string[]];
      let best = '';
      for (const w of words) {
        const letters = [...w].filter((c, i) => c !== w[i - 1]);
        const pattern = letters.length === 1 ? `^${letters[0]}(.*${letters[0]})?$` : `^${letters.join('.*')}$`;
        if (new RegExp(pattern).test(swipe) && (w.length > best.length || (w.length === best.length && w < best))) best = w;
      }
      return best || 'NONE';
    },
    samples: [
      ['hgfrerhjklo\n4\nhero\nhello\nhalo\njello\n', '`hero` and `hello` fit, and `hello` is longer. There is no `a` in the swipe, and `jello` begins with the wrong key.'],
      ['tre\n2\ntee\nreed\n'],
      ['asd\n1\nas\n'],
    ],
    small: (r) => {
      const swipe = [...r.string(r.int(1, 9), 'abc')].filter((c, i, all) => c !== all[i - 1]).join('');
      const words = new Set(Array.from({ length: r.int(1, 6) }, () => r.string(r.int(1, 5), 'abc')));
      return line(swipe) + line(words.size) + [...words].map((w) => line(w)).join('');
    },
    tests: (r) => {
      const clean = (x: string) => [...x].filter((c, i, all) => c !== all[i - 1]).join('');
      const abc = 'abcdefghijklmnopqrstuvwxyz';
      const make = (len: number, n: number, from: string, near: number) => {
        const swipe = clean(r.string(len, from));
        const words = new Set<string>();
        while (words.size < n) {
          if (r.next() > near) words.add(r.string(r.int(1, 20), from));
          else {
            // Letters picked along the swipe, some doubled, sometimes with one mistake.
            const inner = Array.from({ length: r.int(0, 12) }, () => r.int(0, swipe.length - 1)).sort((a, b) => a - b);
            const w = [0, ...inner, swipe.length - 1].map((i) => swipe[i]! + (r.next() < 0.2 ? swipe[i]! : ''));
            if (r.next() < 0.7) w[r.int(0, w.length - 1)] = r.pick([...from]);
            words.add(w.join('').slice(0, 20));
          }
        }
        return line(swipe) + line(n) + [...words].map((w) => line(w)).join('');
      };
      return [
        'a\n3\na\naaa\nb\n', 'aba\n4\naa\naba\nabba\nabab\n', 'peper\n4\npepper\npeeper\npepperr\npeperp\n', 'xyz\n2\nxz\nxxxxxxxxxxxxxxxxxxxz\n', 'qwe\n2\nwe\nqw\n',
        make(200, 5000, abc, 0.9), make(60, 5000, 'aeiourstln', 0.8), make(200, 5000, 'abc', 0.3), make(30, 3000, abc, 0),
      ];
    },
    ref: String.raw`string t;
int n;
cin >> t >> n;
string best;
while (n--) {
    string w, u;
    cin >> w;
    for (char c : w) if (u.empty() || u.back() != c) u += c;
    if (u[0] != t[0] || u.back() != t.back()) continue;
    size_t at = 0;
    bool ok = true;
    for (char c : u) {
        at = t.find(c, at);
        if (at == string::npos) {
            ok = false;
            break;
        }
        at++;
    }
    if (ok && (w.size() > best.size() || (w.size() == best.size() && w < best))) best = w;
}
cout << (best.empty() ? "NONE" : best) << '\n';`,
  },
  {
    slug: 'the-pattern-the-phone-saw',
    title: 'The pattern the phone saw',
    level: 'easy',
    tags: ['simulation', 'implementation', 'geometry'],
    text: md`To unlock a phone you draw a line through some of nine dots:

\`\`\`
1 2 3
4 5 6
7 8 9
\`\`\`

The finger moves in a straight line from one dot to the next. The phone writes down each dot when the finger touches its centre, but every dot **only once**: touching it again has no effect.

People often do not notice that they touch more dots than they think. Whoever moves from 1 to 3 also touches the centre of 2. A move from 1 to 6 touches no other centre.

You know which dots some people had in mind, in order. What did the phone write down?`,
    input: String.raw`The first line contains the number of people $n$. Each of the next $n$ lines contains a string of digits from 1 to 9, the dots in the order in which the person moves to them. Neighbouring digits are different, but a dot can appear several times.`,
    output: 'For each person one line with the digits that the phone wrote down.',
    limits: String.raw`- $1 \le n \le 5000$
- Each string has 1 to 20 digits`,
    editorial: String.raw`A move can touch at most one dot on its way, the one exactly in the middle. Give the dot $d$ the row $\lfloor (d-1)/3 \rfloor$ and the column $(d-1) \bmod 3$. There is a dot in the middle exactly when the two rows have an even sum and the two columns too. In that case its number is simply the average $(a + b) / 2$, because the numbers grow evenly along any straight line.

It is not enough to test whether $a + b$ is even: from 1 to 5 the average is 3, which is nowhere near the line. Checking the rows and columns avoids this. A list of the eight special moves (1-3, 4-6, 7-9, 1-7, 2-8, 3-9, 1-9, 3-7) works as well.

Now simulate: for every move first add the middle dot, then the target, each only if it has not been written down yet. The next move starts at the target even if the phone ignored it, which is easy to get wrong. Each person takes a few steps per digit.`,
    solve: (s) =>
      rows(s)
        .map(([w]) => {
          let out = w![0]!;
          for (let i = 1; i < w!.length; i++) {
            const [a, b] = [+w![i - 1]! - 1, +w![i]! - 1];
            const [y, x] = [Math.floor(a / 3) + Math.floor(b / 3), (a % 3) + (b % 3)];
            for (const d of y % 2 || x % 2 ? [b + 1] : [(a + b) / 2 + 1, b + 1]) if (!out.includes(String(d))) out += d;
          }
          return out;
        })
        .join('\n'),
    samples: [['4\n13\n1649\n2519\n15\n', 'The second person passes 5 on the way from 6 to 4, and nothing between 4 and 9. The third one passes 5 between 1 and 9, but it was written down before.']],
    small: (r) => {
      const n = r.int(1, 4);
      const one = () => [...r.string(r.int(1, 8), '123456789')].filter((c, i, all) => c !== all[i - 1]).join('');
      return line(n) + Array.from({ length: n }, () => line(one())).join('');
    },
    tests: (r) => {
      const one = (len: number, from: string) => () => line([...r.string(r.int(1, len), from)].filter((c, i, all) => c !== all[i - 1]).join(''));
      const make = (n: number, f: () => string) => line(n) + Array.from({ length: n }, f).join('');
      const pairs = [...'123456789'].flatMap((a) => [...'123456789'].filter((b) => a !== b).map((b) => line(a + b)));
      return ['1\n5\n', '2\n191\n1379\n', '1\n13792846159\n', line(72) + pairs.join(''), make(5000, one(20, '1379')), make(5000, one(9, '123456789')), make(5000, one(20, '123456789'))];
    },
    ref: String.raw`map<string, char> middle{{"13", '2'}, {"46", '5'}, {"79", '8'}, {"17", '4'}, {"28", '5'}, {"39", '6'}, {"19", '5'}, {"37", '5'}};
int n;
cin >> n;
while (n--) {
    string w, out;
    cin >> w;
    auto touch = [&](char c) { if (out.find(c) == string::npos) out += c; };
    touch(w[0]);
    for (size_t i = 1; i < w.size(); i++) {
        string move{min(w[i - 1], w[i]), max(w[i - 1], w[i])};
        if (middle.count(move)) touch(middle[move]);
        touch(w[i]);
    }
    cout << out << '\n';
}`,
  },
  {
    slug: 'patience-for-popcorn',
    title: 'Patience for popcorn',
    level: 'easy',
    tags: ['sorting', 'greedy'],
    text: String.raw`A clever microwave listens to the popcorn. It starts at second 0 and has one setting, its patience $d$: it switches itself off as soon as $d$ seconds have gone by without a pop, counted from the last pop, or from the start if there was none. A pop exactly $d$ seconds after the last one is still in time.

You know at which second each of the $n$ kernels would pop if the microwave ran for long enough. At most $k$ kernels may be left unpopped. What is the smallest whole number that you can choose for $d$?`,
    input: String.raw`The first line contains $n$ and $k$. The second line contains $t_1, \dots, t_n$, the times of the kernels in seconds, in no particular order.`,
    output: 'The smallest possible patience.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $0 \le k < n$
- $1 \le t_i \le 10^9$`,
    editorial: String.raw`The kernels pop in the order of their times, and once the microwave is off, nothing pops any more. So the kernels left over are always the **last** ones, and the first $n - k$ in sorted order have to pop.

The microwave reaches all of them exactly when no waiting time among them is longer than $d$: from 0 to the first pop, from the first to the second, and so on up to the kernel number $n - k$. The answer is therefore the largest of these $n - k$ gaps. Gaps after that kernel do not matter, as we are allowed to lose everything behind them.

Typical mistakes are to forget the gap at the very start, to look at the gaps in the order of the input, or to leave out the $k$ largest gaps instead of the $k$ last kernels. A binary search over $d$ with a simulation is correct too, just longer. Sorting makes it $O(n \log n)$.`,
    solve: (s) => {
      const [n, k, ...t] = nums(s) as [number, number, ...number[]];
      t.sort((a, b) => a - b);
      let d = t[0]!;
      for (let i = 1; i < n - k; i++) d = Math.max(d, t[i]! - t[i - 1]!);
      return String(d);
    },
    brute: (s) => {
      const [, k, ...t] = nums(s) as [number, number, ...number[]];
      for (let d = 1; ; d++) {
        let last = 0;
        for (let now = 1; now - last <= d; now++) if (t.includes(now)) last = now;
        if (t.filter((x) => x > last).length <= k) return String(d);
      }
    },
    samples: [['6 1\n9 4 5 20 7 5\n', 'With a patience of 4 the kernels at 4, 5, 5, 7 and 9 pop. The one at 20 may stay.'], ['3 0\n30 31 32\n', 'The longest wait is the one for the first pop.']],
    small: (r) => {
      const n = r.int(1, 7);
      return line(n, r.int(0, n - 1)) + line(...r.ints(n, 1, 25));
    },
    tests: (r) => {
      const n = 30_000;
      const late = shuffle(r, Array.from({ length: n }, (_, i) => 500 + i * 7 + (i > 20_000 ? 5000 : 0) + (i > 29_000 ? 90_000 : 0)));
      return ['1 0\n1000000000\n', '4 3\n8 1 1 1\n', '5 2\n1 10 11 12 40\n', '4 0\n5 5 5 5\n', line(n, 9999) + line(...late), line(n, 9998) + line(...late), line(n, 15_000) + line(...r.ints(n, 1, 1e9)), line(5000, 0) + line(...r.ints(5000, 1, 1e9)), line(5000, 5) + line(...r.ints(5000, 9e8, 1e9))];
    },
    ref: String.raw`int n, k;
cin >> n >> k;
vector<int> t(n);
for (auto &x : t) cin >> x;
sort(t.begin(), t.end());
int lo = 1, hi = 1000000000;
while (lo < hi) {
    int d = lo + (hi - lo) / 2, last = 0, popped = 0;
    while (popped < n && t[popped] - last <= d) last = t[popped++];
    if (n - popped <= k) hi = d;
    else lo = d + 1;
}
cout << lo << '\n';`,
  },
  {
    slug: 'a-capo-for-the-campfire',
    title: 'A capo for the campfire',
    level: 'easy',
    tags: ['arrays', 'math'],
    text: md`Every chord is named after one of twelve notes. From low to high they are

\`C C# D D# E F F# G G# A A# B\`

and after B it starts again with C. Neighbours in this circle are one step apart.

A beginner can play only a few chord shapes on the guitar. A capo helps: this is a clamp that shortens all strings. With the capo at position $f$, every shape sounds $f$ steps **higher** than its name. For example, the shape of G at position 2 sounds like A. Position 0 means no capo.

Tonight's song has a list of chords that must sound as written. Choose the position from 0 to 11 with which the beginner can play as many chords of the list as possible.`,
    input: String.raw`The first line contains $m$ and $n$. The second line contains the names of the $m$ shapes that the beginner can play, all different. The third line contains the names of the $n$ chords of the song.`,
    output: 'Two integers: the best position, the smallest one if there are several, and the number of chords of the song that can be played there.',
    limits: String.raw`- $1 \le m \le 12$
- $1 \le n \le 10^5$`,
    editorial: String.raw`Number the notes from 0 to 11. A chord $c$ of the song can be played at position $f$ if some known shape $s$ fulfils $s + f \equiv c \pmod{12}$, so the shape needed is $c - f$ modulo 12.

There are only 12 positions, so simply try them all. Going through the whole song each time takes $12 n$ steps, which is fine. It is even quicker to count first how often each of the 12 notes appears in the song; then a position costs at most 12 additions, whatever the length of the song.

Two things go wrong easily. The first is the direction: the capo raises the sound, so the shape is **lower** than the chord, and with the wrong sign position $f$ is confused with $12 - f$. The second is the remainder of a negative number, which is negative in C++, Java and JavaScript; use $(c - f + 12) \bmod 12$. Going through the positions upwards and replacing the best one only if the new one is strictly better gives the smallest position. The total is $O(n)$.`,
    solve: (s) => {
      const [[m], shapes, song] = s.trim().split('\n').map((l) => l.split(' ')) as [string[], string[], string[]];
      const count = NOTES.map(() => 0);
      for (const c of song) count[NOTES.indexOf(c)]!++;
      let best = [0, -1];
      for (let f = 0; f < 12; f++) {
        let sum = 0;
        for (let i = 0; i < +m!; i++) sum += count[(NOTES.indexOf(shapes[i]!) + f) % 12]!;
        if (sum > best[1]!) best = [f, sum];
      }
      return join(best);
    },
    samples: [
      ['3 6\nG C D\nA# D# F G A# F\n', 'At position 3 the shapes sound like A#, D# and F. That covers everything but the G.'],
      ['1 3\nE\nD D E\n', 'The shape E has to go up 10 steps to sound like D.'],
    ],
    small: (r) => {
      const [m, n] = [r.int(1, 5), r.int(1, 8)];
      return line(m, n) + line(...shuffle(r, [...NOTES]).slice(0, m)) + line(...Array.from({ length: n }, () => r.pick(NOTES)));
    },
    tests: (r) => {
      const make = (m: number, n: number, from: string[]) => line(m, n) + line(...shuffle(r, [...NOTES]).slice(0, m)) + line(...Array.from({ length: n }, () => r.pick(from)));
      return ['1 1\nC\nB\n', '1 1\nB\nC\n', `12 3\n${NOTES.join(' ')}\nA B C\n`, '2 4\nC F#\nD G# D G#\n', make(4, 50, NOTES), make(5, 100_000, NOTES), make(3, 100_000, ['C#', 'F#', 'G#', 'A#']), make(1, 99_999, ['B', 'A', 'D#'])];
    },
    ref: String.raw`map<string, int> id{{"C", 0}, {"C#", 1}, {"D", 2}, {"D#", 3}, {"E", 4}, {"F", 5}, {"F#", 6}, {"G", 7}, {"G#", 8}, {"A", 9}, {"A#", 10}, {"B", 11}};
int m, n;
cin >> m >> n;
bool known[12] = {};
string x;
for (int i = 0; i < m; i++) cin >> x, known[id[x]] = true;
vector<int> hits(12);
for (int i = 0; i < n; i++) {
    cin >> x;
    int c = id[x];
    for (int f = 0; f < 12; f++) hits[f] += known[(c - f + 12) % 12];
}
int best = max_element(hits.begin(), hits.end()) - hits.begin();
cout << best << ' ' << hits[best] << '\n';`,
  },
  {
    slug: 'a-perfect-memory',
    title: 'A perfect memory',
    level: 'easy',
    tags: ['simulation', 'hash table', 'arrays'],
    text: String.raw`Ada plays the game of pairs on her own. $2n$ cards lie face down in a row, and each picture appears on exactly two of them. In each turn she turns over two cards. If they show the same picture, she takes them away, otherwise she turns them face down again. Ada never forgets a card that she has seen, and she always plays like this:

- If she already knows where both cards of some pair lie, she takes such a pair.
- Otherwise she turns over the leftmost card that she has never seen. If she knows where its partner lies, she turns over the partner and takes the pair.
- If not, her second card is again the leftmost one that she has never seen. With luck, it is the partner.

How many turns does she need to take all the cards?`,
    input: String.raw`The first line contains $n$. The second line contains $2n$ integers, the pictures on the cards from left to right. Every number from $1$ to $n$ appears exactly twice.`,
    output: 'The number of turns.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$`,
    editorial: String.raw`Each turn either takes a pair or fails, and exactly $n$ turns take a pair. So the answer is $n$ plus the number of failed turns.

Walk through the row with one pointer to the next unseen card and a set of the pictures seen so far. Turn over the next card. If its picture has been seen, the pair is taken at once, and the turn succeeds. Otherwise turn over one more card. If it is the same picture, that is luck. In any other case the turn fails. But if this second card belongs to a picture seen **earlier**, Ada now knows a complete pair, and the next turn takes it without turning over anything new.

That case is the catch: finding a partner with the second card costs an extra turn, with the first card it does not. Whether a card comes first or second depends on everything before it, so there is no formula from the distances of the partners, and one really has to go through the turns. Counting \`failed\` directly, the known pairs need no list at all: they succeed later and are already part of $n$. The running time is $O(n)$.`.replaceAll('\\`', '`'),
    solve: (s) => {
      const [n, ...c] = nums(s) as [number, ...number[]];
      const seen = new Set<number>();
      let failed = 0;
      for (let i = 0; i < 2 * n; ) {
        const first = c[i++]!;
        if (seen.has(first)) continue;
        seen.add(first);
        const second = c[i++]!;
        if (second !== first) failed++;
        seen.add(second);
      }
      return String(n + failed);
    },
    brute: (s) => {
      const [n, ...c] = nums(s) as [number, ...number[]];
      const seen = c.map(() => false);
      const gone = c.map(() => false);
      const flip = () => {
        const i = seen.indexOf(false);
        seen[i] = true;
        return i;
      };
      const partner = (i: number) => c.findIndex((x, j) => j !== i && x === c[i]);
      const take = (i: number) => (gone[i] = gone[partner(i)] = true);
      let turns = 0;
      while (gone.filter(Boolean).length < 2 * n) {
        turns++;
        const known = c.findIndex((_, i) => !gone[i] && seen[i] && seen[partner(i)]);
        if (known >= 0) take(known);
        else {
          const i = flip();
          if (seen[partner(i)] || flip() === partner(i)) take(i);
        }
      }
      return String(turns);
    },
    samples: [
      ['3\n1 2 3 1 2 3\n', 'She sees 1 and 2, then 3 and 1. Now she knows both 1s and takes them. Then she finds the 2 and the 3 with her first card and takes these pairs: 5 turns.'],
      ['2\n2 2 1 1\n'],
      ['2\n1 2 2 1\n'],
    ],
    small: (r) => {
      const n = r.int(1, 6);
      return line(n) + line(...shuffle(r, Array.from({ length: 2 * n }, (_, i) => (i >> 1) + 1)));
    },
    tests: (r) => {
      const n = 20_000;
      const up = Array.from({ length: n }, (_, i) => i + 1);
      const near = Array.from({ length: 2 * n }, (_, i) => (i >> 1) + 1);
      for (let i = 0; i + 3 < 2 * n; i += r.int(2, 5)) [near[i], near[i + 2]] = [near[i + 2]!, near[i]!];
      return ['1\n1 1\n', '2\n1 2 1 2\n', '4\n1 2 3 4 4 3 2 1\n', '5\n1 2 3 1 4 2 5 4 3 5\n', line(n) + line(...up, ...up), line(5000) + line(...up.slice(0, 5000), ...up.slice(0, 5000).reverse()), line(n) + line(...near), line(n) + line(...shuffle(r, [...up, ...up])), line(4999) + line(...shuffle(r, [...up.slice(0, 4999), ...up.slice(0, 4999)]))];
    },
    ref: String.raw`int n;
cin >> n;
vector<int> c(2 * n);
for (auto &x : c) cin >> x;
vector<int> seen(n + 1);
int i = 0, waiting = 0, turns = 0;
while (i < 2 * n || waiting) {
    turns++;
    if (waiting) {
        waiting--;
        continue;
    }
    int a = c[i++];
    if (seen[a]++) continue;
    int b = c[i++];
    if (seen[b]++ && a != b) waiting++;
}
cout << turns << '\n';`,
  },
  {
    slug: 'the-sheet-that-fell-out',
    title: 'The sheet that fell out',
    level: 'easy',
    tags: ['math'],
    text: String.raw`A thick book is made of booklets. For each booklet, $b$ sheets of paper are laid on top of each other, folded once in the middle and sewn along the fold. So every sheet gives four pages, and a booklet has $4b$ pages. The booklets are put one behind the other, and then the pages of the book are numbered $1, 2, 3, \dots$ without a gap.

The thread has come loose and the sheet with page $p$ has fallen out. Which four pages are missing now?`,
    input: String.raw`The first line contains the number of books $n$. Each of the next $n$ lines contains $b$ and $p$ for one book.`,
    output: 'For each book one line with the four page numbers in increasing order.',
    limits: String.raw`- $1 \le n \le 1000$
- $1 \le b \le 10^9$
- $1 \le p \le 10^{15}$
- The book is long enough to have a page $p$, and all its booklets are complete`,
    editorial: String.raw`First find the booklet. $q = \lfloor (p-1) / 4b \rfloor$ booklets with $4bq$ pages come before it, so inside its booklet the page has the number $r = p - 4bq$ between 1 and $4b$.

Now look at a single booklet. The outermost sheet carries the first two pages and the last two: $1, 2, 4b-1, 4b$. The next one has $3, 4, 4b-3, 4b-2$, and so on. Going inwards, the front half moves up by 2 and the back half down by 2, so page $r$ is always on the same sheet as page $4b + 1 - r$. Replace $r$ by the smaller one of these two, which lies in the front half. Its sheet is number $s = \lceil r / 2 \rceil$, and the four pages are
$$2s - 1, \quad 2s, \quad 4b - 2s + 1, \quad 4b - 2s + 2.$$
Add $4bq$ to each of them.

The numbers are far too big for building the booklet page by page. Take care with the page at the end of a booklet, $r = 4b$: with $\lfloor p / 4b \rfloor$ it would land in the next booklet. Each book takes $O(1)$.`,
    solve: (s) =>
      rows(s)
        .map(([x, y]) => {
          const [b, p] = [BigInt(x!), BigInt(y!)];
          const skip = ((p - 1n) / (4n * b)) * 4n * b;
          const r = p - skip;
          const mate = 4n * b + 1n - r;
          // The other side of a leaf: 1 and 2, 3 and 4, and so on.
          const turn = (v: bigint) => (v % 2n ? v + 1n : v - 1n);
          return [r, turn(r), mate, turn(mate)].sort((a, c) => (a < c ? -1 : 1)).map((v) => v + skip).join(' ');
        })
        .join('\n'),
    brute: (s) =>
      rows(s)
        .map(([x, y]) => {
          const [b, p] = [+x!, +y!];
          for (let start = 1; ; start += 4 * b) {
            const pages = Array.from({ length: 4 * b }, (_, i) => start + i);
            while (pages.length) {
              const sheet = [...pages.splice(0, 2), ...pages.splice(-2)];
              if (sheet.includes(p)) return join(sheet);
            }
          }
        })
        .join('\n'),
    samples: [['3\n3 4\n3 12\n3 13\n', 'A booklet has 12 pages. Page 4 is on the second sheet, together with 3, 9 and 10. Page 13 is the first page of the second booklet.']],
    small: (r) => {
      const n = r.int(1, 3);
      return line(n) + Array.from({ length: n }, () => line(r.int(1, 5), r.int(1, 60))).join('');
    },
    tests: (r) => {
      const make = (n: number, b: number, p: number) => line(n) + Array.from({ length: n }, () => line(r.int(1, b), r.int(1, p))).join('');
      return ['1\n1 1\n', '4\n1 4\n1 5\n2 8\n2 9\n', '2\n1000000000 1000000000000000\n1000000000 1\n', '3\n1000000000 2000000000\n1000000000 2000000001\n1000000000 4000000000\n', make(1000, 10, 200), make(1000, 1e9, 1e15), make(1000, 1e9, 1e10), make(1000, 1, 1e15)];
    },
    ref: String.raw`int n;
cin >> n;
while (n--) {
    ll b, p;
    cin >> b >> p;
    ll q = (p - 1) / (4 * b), r = p - 4 * b * q;
    r = min(r, 4 * b + 1 - r);
    ll s = (r + 1) / 2, t = 4 * b * q;
    cout << t + 2 * s - 1 << ' ' << t + 2 * s << ' ' << t + 4 * b - 2 * s + 1 << ' ' << t + 4 * b - 2 * s + 2 << '\n';
}`,
  },
  {
    slug: 'the-folded-ticket-strip',
    title: 'The folded ticket strip',
    level: 'medium',
    tags: ['simulation', 'arrays', 'implementation'],
    text: md`A strip of $2^k$ raffle tickets lies on the table, numbered $1, 2, \dots, 2^k$ from left to right. To fit it into a pocket you fold it in the middle $k$ times, until it is only one ticket wide.

Each fold is one of two kinds:

- \`R\`: the right half is lifted and laid over onto the left half.
- \`L\`: the left half is lifted and laid over onto the right half.

The half that is lifted turns over as a whole, with all the layers that it has. In which order do the tickets lie in the end, from top to bottom?`,
    input: String.raw`One line with a string of $k$ letters, the folds in order.`,
    output: String.raw`One line with $2^k$ integers, the numbers of the tickets from top to bottom.`,
    limits: String.raw`- $1 \le k \le 14$`,
    editorial: String.raw`Keep the strip as a row of piles, each listed from top to bottom. At first every pile is a single ticket. A fold halves the number of piles and joins them two by two: the first pile with the last one, the second with the last but one, and so on. The pile that is lifted lands on top and is turned over, so its order is **reversed**; the other one follows unchanged below it.

For \`R\` the new row keeps the places of the left half, for \`L\` those of the right half. That is the part where sketches help: after \`L\` the leftmost pile of the new row stands where the middle of the strip was, so it is made of the two piles next to the fold.

Every fold touches each ticket once, so the total is $O(k \cdot 2^k)$. Forgetting to turn the lifted pile over gives the right result for the first fold, since piles of one ticket look the same both ways, and only fails from the second fold on.`.replaceAll('\\`', '`'),
    solve: (s) => {
      const folds = s.trim();
      let piles = Array.from({ length: 2 ** folds.length }, (_, i) => [i + 1]);
      for (const f of folds) {
        const half = piles.length / 2;
        const [left, right] = [piles.slice(0, half), piles.slice(half)];
        if (f === 'R') piles = left.map((p, i) => [...right[half - 1 - i]!.reverse(), ...p]);
        else piles = right.map((p, i) => [...left[half - 1 - i]!.reverse(), ...p]);
      }
      return join(piles[0]!);
    },
    samples: [
      ['RR\n', 'After the first fold ticket 4 lies on 1 and ticket 3 on 2. Now the pile with 3 and 2 is turned over onto the other one.'],
      ['RL\n'],
      ['L\n'],
    ],
    small: (r) => line(r.string(r.int(1, 6), 'LR')),
    tests: (r) => ['R\n', 'LL\n', 'LR\n', 'RLR\n', 'LLRRL\n', line('R'.repeat(14)), line('L'.repeat(14)), line('LR'.repeat(7)), line(r.string(13, 'LR')), line(r.string(14, 'LR'))],
    ref: String.raw`string s;
cin >> s;
int n = 1 << s.size();
vector<int> place(n), depth(n), out(n);
iota(place.begin(), place.end(), 0);
int w = n, h = 1;
for (char f : s) {
    w /= 2;
    for (int i = 0; i < n; i++) {
        bool right = place[i] >= w;
        bool lifted = right == (f == 'R');
        depth[i] = lifted ? h - 1 - depth[i] : depth[i] + h;
        if (f == 'R') place[i] = right ? 2 * w - 1 - place[i] : place[i];
        else place[i] = right ? place[i] - w : w - 1 - place[i];
    }
    h *= 2;
}
for (int i = 0; i < n; i++) out[depth[i]] = i + 1;
for (int i = 0; i < n; i++) cout << out[i] << " \n"[i == n - 1];`,
  },
  {
    slug: 'nothing-but-strikes',
    title: 'Nothing but strikes',
    level: 'medium',
    tags: ['simulation', 'greedy', 'implementation'],
    text: String.raw`A bowling game has ten frames. In each frame ten pins are set up and the player has up to two rolls to knock them down.

- If the first roll knocks down all ten, it is a **strike** and the frame is over. It scores 10 plus the pins of the next two rolls.
- If all ten are down after the second roll, it is a **spare**. It scores 10 plus the pins of the next roll.
- Otherwise the frame scores the pins that were knocked down.
- The tenth frame is special. After a strike in its first roll there are two more rolls, after a spare one more. New pins are set up whenever all ten are down. The score of this frame is simply the sum of its rolls.

The game is interrupted somewhere, and the player boasts about the score that is still possible. For each of several games, what is the highest final score the player can reach?`,
    input: String.raw`The first line contains the number of games $t$. Each of the next $t$ lines contains the number of rolls $m$ made so far, followed by the pins knocked down by each of them.`,
    output: 'For each game one line with the highest possible final score.',
    limits: String.raw`- $1 \le t \le 5000$
- $1 \le m \le 21$
- The rolls are a correct beginning of a game, or a complete one`,
    editorial: String.raw`More pins in a roll never hurt, now or as a bonus, so the best continuation knocks down everything that stands in every roll. If a frame has been started with 3 pins, that means 7 more, a spare; after that come only strikes.

So the plan is: complete the list of rolls in this way, then compute the score as usual. Both parts use the same walk through the frames. For frames 1 to 9, look at the roll $i$ where the frame starts. A strike scores $10 + r_{i+1} + r_{i+2}$ and moves on by one roll; otherwise the frame has two rolls, and a sum of 10 adds $r_{i+2}$. The tenth frame is the sum of its rolls.

A neat way to complete the list is to add rolls while walking: if roll $i$ is missing, it is a 10, and a missing second roll is $10 - r_i$. In the tenth frame the third roll exists only after a strike or a spare, and after a strike followed by $x < 10$ only $10 - x$ pins are left for it.

A tempting shortcut is 300 minus the pins missed so far. It fails because a miss also spoils the bonus of up to two earlier strikes. Each game takes constant time.`,
    solve: (s) =>
      rows(s)
        .map(([, ...x]) => {
          const r = x.map(Number);
          let [i, total] = [0, 0];
          const at = (j: number, standing: number) => (r[j] ??= standing);
          for (let f = 1; f <= 10; f++) {
            const a = at(i, 10);
            const b = at(i + 1, a === 10 ? 10 : 10 - a);
            if (a === 10) {
              total += 10 + b + at(i + 2, b === 10 ? 10 : 10 - b);
              i++;
            } else {
              total += a + b + (a + b === 10 ? at(i + 2, 10) : 0);
              i += 2;
            }
          }
          return total;
        })
        .join('\n'),
    brute: (s) =>
      rows(s)
        .map(([, ...x]) => {
          const made = x.map(Number);
          // Try every number of pins for each open roll; w and v are how often the next two rolls count.
          const memo = new Map<string, number>();
          const go = (i: number, f: number, first: number, w: number, v: number): number => {
            if (f === 10) return last(i, [], w, v);
            const key = join([i < made.length ? i : 99, f, first, w, v]);
            const known = memo.get(key);
            if (known !== undefined) return known;
            const standing = first < 0 ? 10 : 10 - first;
            let best = -1;
            for (let p = 0; p <= standing; p++) {
              if (i < made.length && made[i] !== p) continue;
              let rest: number;
              if (first < 0 && p === 10) rest = go(i + 1, f + 1, -1, v + 1, 2);
              else if (first < 0) rest = go(i + 1, f, p, v, 1);
              else rest = go(i + 1, f + 1, -1, p === standing ? v + 1 : v, 1);
              best = Math.max(best, p * w + rest);
            }
            memo.set(key, best);
            return best;
          };
          const last = (i: number, d: number[], w: number, v: number): number => {
            const sum = d.reduce((t, p) => t + p, 0);
            if (d.length === 3 || (d.length === 2 && sum < 10)) return 0;
            const standing = 10 - (d.length && sum % 10 ? sum % 10 : 0);
            let best = -1;
            for (let p = 0; p <= standing; p++) if (i >= made.length || made[i] === p) best = Math.max(best, p * w + last(i + 1, [...d, p], v, 1));
            return best;
          };
          return go(0, 1, -1, 1, 1);
        })
        .join('\n'),
    samples: [
      ['4\n1 10\n1 3\n3 10 10 4\n20 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 10 2\n', 'After one strike a perfect 300 is possible. After a 3 the best is a spare, which scores $10 + 10$, and then nine frames of 30. In the last game one roll is left, and 8 pins are standing.'],
    ],
    small: (r) => {
      const t = r.int(1, 3);
      return line(t) + Array.from({ length: t }, () => {
        const g = bowl(r, r.pick([0.1, 0.5, 0.8]));
        const m = r.int(1, g.length);
        return line(m, ...g.slice(0, m));
      }).join('');
    },
    tests: (r) => {
      const make = (t: number, strikes: number, late: boolean) =>
        line(t) + Array.from({ length: t }, () => {
          const g = bowl(r, strikes);
          const m = r.int(late ? Math.max(1, g.length - 4) : 1, g.length);
          return line(m, ...g.slice(0, m));
        }).join('');
      const perfect = Array<number>(12).fill(10);
      return [
        '1\n1 0\n', line(12) + perfect.map((_, i) => line(i + 1, ...perfect.slice(0, i + 1))).join(''), line(11) + Array.from({ length: 11 }, (_, p) => line(12, ...perfect.slice(1), p)).join(''),
        line(3) + line(21, ...Array<number>(21).fill(5)) + line(20, ...Array<number>(20).fill(5)) + line(19, ...Array<number>(19).fill(5)), make(300, 0.3, false), make(5000, 0.5, false), make(5000, 0.7, true), make(5000, 0.1, true), make(5000, 0.9, false),
      ];
    },
    ref: String.raw`int t;
cin >> t;
while (t--) {
    int m;
    cin >> m;
    vector<int> made(m);
    for (auto &x : made) cin >> x;
    // Roll by roll; w and v are how often the next two rolls count.
    int w = 1, v = 1, score = 0;
    size_t i = 0;
    auto roll = [&](int standing) {
        int p = i < made.size() ? made[i] : standing;
        i++;
        score += p * w;
        w = v;
        v = 1;
        return p;
    };
    for (int f = 1; f < 10; f++) {
        int a = roll(10);
        if (a == 10) w++, v++;
        else if (a + roll(10 - a) == 10) w++;
    }
    int a = roll(10), b = roll(a == 10 ? 10 : 10 - a);
    if (a == 10) roll(b == 10 ? 10 : 10 - b);
    else if (a + b == 10) roll(10);
    cout << score << '\n';
}`,
  },
  {
    slug: 'the-suitcase-with-many-rings',
    title: 'The suitcase with many rings',
    level: 'medium',
    tags: ['greedy', 'sorting', 'math'],
    text: String.raw`A suitcase has a combination lock with $n$ rings in a row. Each ring shows a digit from 0 to 9, and after 9 comes 0 again.

The rings are narrow. With one click you can turn a single ring by one digit, or grip any number of **neighbouring** rings and turn them all together by one digit in the same direction, up or down.

How many clicks do you need at least to get from the digits shown now to the right combination?`,
    input: 'Two lines, each with a string of $n$ digits: the digits shown now and the right combination.',
    output: 'The smallest number of clicks.',
    limits: String.raw`- $1 \le n \le 5 \cdot 10^4$`,
    editorial: String.raw`Let ring $i$ be turned up by $x_i$ in total, where only $x_i$ modulo 10 is given. A click on a group changes the difference of neighbours only at the two ends of the group: with $x_0 = x_{n+1} = 0$ and $e_i = x_i - x_{i-1}$ for $i = 1, \dots, n+1$, one of the $e_i$ goes up by 1 and another one down by 1. So for fixed $x$ the number of clicks is the sum of the positive $e_i$, which equals the sum of the negative ones.

Now choose the $e_i$. Each is known modulo 10, so take it as $r_i$ between 0 and 9, or as $r_i - 10$; anything further from 0 only costs more. All of them must add up to 0. The sum of the $r_i$ is a multiple of 10, say $10m$, so exactly $m$ of them have to become $r_i - 10$. The clicks are the sum of the $r_i$ that stay, so give up the $m$ **largest**.

Turning each ring the shorter way first and then grouping is not optimal: from 000 to 456 it is best to turn all rings up together, although 6 is nearer from above. Sorting, or counting how often each remainder appears, gives $O(n)$.`,
    solve: (s) => {
      const [a, b] = s.trim().split('\n') as [string, string];
      const turn = [0, ...[...a].map((c, i) => +b[i]! - +c), 0];
      const e = turn.slice(1).map((x, i) => (x - turn[i]! + 20) % 10).sort((x, y) => x - y);
      const m = e.reduce((t, x) => t + x, 0) / 10;
      return String(e.slice(0, e.length - m).reduce((t, x) => t + x, 0));
    },
    brute: (s) => {
      const [a, b] = s.trim().split('\n') as [string, string];
      const goal = [...a].reduce((t, c, i) => t + ((+b[i]! - +c + 10) % 10) * 10 ** i, 0);
      return String(lockTable(a.length)[goal]!);
    },
    samples: [
      ['000\n456\n', 'Four times all rings, then once rings 2 and 3, and once ring 3.'],
      ['9190\n0201\n', 'From 9 to 0 is one digit up, so every ring has to go up by one. That is a single click.'],
      ['77\n77\n'],
    ],
    small: (r) => {
      const n = r.int(1, 4);
      return line(r.string(n, '0123456789')) + line(r.string(n, '0123456789'));
    },
    tests: (r) => {
      const n = 50_000;
      const make = (len: number, x: string, y: string) => line(r.string(len, x)) + line(r.string(len, y));
      const all = '0123456789';
      return ['5\n0\n', '0\n7\n', '0000\n9999\n', '05050\n50505\n', make(12, all, all), make(1000, '0', '456'), make(n, all, all), make(n, '0', '46'), line('0'.repeat(n)) + line('0123456789'.repeat(n / 10)), line('9'.repeat(n)) + line('4'.repeat(n))];
    },
    ref: String.raw`string a, b;
cin >> a >> b;
int n = a.size();
vector<ll> count(10);
int before = 0;
ll sum = 0;
for (int i = 0; i <= n; i++) {
    int x = i < n ? (b[i] - a[i] + 10) % 10 : 0;
    int e = (x - before + 10) % 10;
    count[e]++;
    sum += e;
    before = x;
}
ll drop = sum / 10;
for (int e = 9; e > 0; e--) {
    ll k = min(drop, count[e]);
    drop -= k;
    sum -= k * e;
}
cout << sum << '\n';`,
  },
  {
    slug: 'the-thrifty-set-menu',
    title: 'The thrifty set menu',
    level: 'hard',
    tags: ['heap', 'sorting', 'greedy'],
    text: String.raw`A restaurant offers dinners with $n$ courses. For course $i$ there are $m_i$ dishes to choose from, each with its price, and a guest takes exactly one dish for every course.

A thrifty guest wants to eat here every evening, never the same dinner twice, and always takes the cheapest one that is left. Two dinners are different if they differ in at least one dish, even if some prices are equal.

What does the guest pay on evening $k$?`,
    input: String.raw`The first line contains $n$ and $k$. Each of the next $n$ lines describes one course: the number of dishes $m_i$, followed by their $m_i$ prices in any order.`,
    output: String.raw`The price of the $k$-th cheapest dinner.`,
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$
- $1 \le k \le 2 \cdot 10^4$
- $m_i \ge 1$, and all $m_i$ together are at most $5 \cdot 10^4$
- $1 \le$ price $\le 10^9$
- There are at least $k$ different dinners`,
    editorial: String.raw`Sort the dishes of each course. The cheapest dinner takes the first dish everywhere. From there we want to visit the dinners in order of price with a heap, so that each dinner is reached **once** and never before a cheaper one.

Drop the courses with one dish and sort the rest by the gap between their second and first dish. A state is a dinner together with the last course $i$ in this order that has been upgraded, now at dish $j \ge 2$; all later courses are still at their first dish. Its successors are:

- upgrade course $i$ to dish $j + 1$;
- keep course $i$ and upgrade course $i + 1$ to dish 2;
- if $j = 2$, put course $i$ back to dish 1 and upgrade course $i + 1$ to dish 2 instead.

None of them is cheaper; for the third move this is why the gaps are sorted. Every dinner has exactly one predecessor, so nothing appears twice and no set of visited dinners is needed. Taking $k - 1$ states from the heap costs $O(k \log k)$ after sorting.

Pushing all $n$ possible upgrades of each dinner instead gives up to $n k = 4 \cdot 10^8$ entries. Merging the courses one by one while keeping $k$ sums is just as slow.`,
    solve: (s) => {
      const [[, k], ...courses] = s.trim().split('\n').map((l) => l.split(' ').map(Number)) as [[number, number], ...number[][]];
      let base = 0;
      const more: number[][] = [];
      for (const [, ...p] of courses) {
        p.sort((a, b) => a - b);
        base += p[0]!;
        if (p.length > 1) more.push(p.slice(1).map((x) => x - p[0]!));
      }
      more.sort((a, b) => a[0]! - b[0]!);
      // Are there k dinners that cost at most `extra` more than the cheapest? Each step of the search finds one.
      const enough = (extra: number) => {
        let found = 1;
        const todo: [number, number][] = [[0, extra]];
        while (found < k && todo.length) {
          const [from, left] = todo.pop()!;
          for (let i = from; i < more.length && more[i]![0]! <= left && found < k; i++)
            for (const x of more[i]!) {
              if (x > left || found >= k) break;
              found++;
              todo.push([i + 1, left - x]);
            }
        }
        return found >= k;
      };
      let [lo, hi] = [0, more.reduce((t, c) => t + c.at(-1)!, 0)];
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        if (enough(mid)) hi = mid;
        else lo = mid + 1;
      }
      return String(base + lo);
    },
    brute: (s) => {
      const [[, k], ...courses] = s.trim().split('\n').map((l) => l.split(' ').map(Number)) as [[number, number], ...number[][]];
      let all = [0];
      for (const [, ...p] of courses) all = all.flatMap((t) => p.map((x) => t + x));
      return String(all.sort((a, b) => a - b)[k - 1]!);
    },
    samples: [
      ['3 4\n2 5 3\n1 4\n3 10 6 7\n', 'The dinners cost $3 + 4 + 6 = 13$, then 14, 15 and 16. The next ones are 17 and 19.'],
      ['2 3\n2 1 1\n2 1 1\n', 'There are four different dinners, and each costs 2.'],
    ],
    small: (r) => {
      const c = Array.from({ length: r.int(1, 5) }, () => r.ints(r.int(1, 4), 1, r.pick([4, 30])));
      const all = c.reduce((t, x) => t * x.length, 1);
      return line(c.length, r.int(1, all)) + c.map((x) => line(x.length, ...x)).join('');
    },
    tests: (r) => {
      const make = (n: number, k: number, size: () => number, price: () => number) => line(n, k) + Array.from({ length: n }, () => {
        const m = size();
        return line(m, ...Array.from({ length: m }, price));
      }).join('');
      const K = 20_000;
      const n = 20_000;
      const steps = Array.from({ length: n }, (_, i) => line(2, 1, 1_000_000 - i));
      return [
        '1 1\n1 1000000000\n', '1 3\n4 9 2 2 5\n', '2 4\n2 1 100\n2 1 2\n', make(15, K, () => 2, () => r.int(1, 1e9)), make(1, K, () => K, () => r.int(1, 1e9)),
        line(2, K) + line(150, ...r.ints(150, 1, 1e9)) + line(150, ...r.ints(150, 1, 1e9)), make(n, K, () => 2, () => r.int(1, 1e6)), line(n, K) + steps.join(''), make(3000, K, () => r.int(1, 4), () => r.int(1, 3)), make(300, K, () => r.int(1, 60), () => r.int(9e8, 1e9)),
      ];
    },
    ref: String.raw`int n, k;
cin >> n >> k;
ll base = 0;
vector<vector<ll>> c;
while (n--) {
    int m;
    cin >> m;
    vector<ll> p(m);
    for (auto &x : p) cin >> x;
    sort(p.begin(), p.end());
    base += p[0];
    if (m > 1) c.push_back(p);
}
sort(c.begin(), c.end(), [](const vector<ll> &a, const vector<ll> &b) { return a[1] - a[0] < b[1] - b[0]; });
using State = tuple<ll, int, int>;
priority_queue<State, vector<State>, greater<State>> q;
ll now = base;
if (!c.empty()) q.push({base + c[0][1] - c[0][0], 0, 1});
while (--k) {
    auto [cost, i, j] = q.top();
    q.pop();
    now = cost;
    if (j + 1 < (int)c[i].size()) q.push({cost + c[i][j + 1] - c[i][j], i, j + 1});
    if (i + 1 < (int)c.size()) {
        ll gap = c[i + 1][1] - c[i + 1][0];
        q.push({cost + gap, i + 1, 1});
        if (j == 1) q.push({cost + gap - (c[i][1] - c[i][0]), i + 1, 1});
    }
}
cout << now << '\n';`,
  },
];
