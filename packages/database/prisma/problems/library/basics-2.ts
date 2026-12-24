import { join, nums } from '../kit';
import { line, type LibraryProblem } from './define';

/** String.raw that also accepts escaped backticks. */
const md = (s: TemplateStringsArray) => String.raw(s).replaceAll('\\`', '`');
const words = (s: string) => s.trim().split(/\s+/);

export const basics2: LibraryProblem[] = [
  {
    slug: 'type-undo-redo',
    title: 'Type, undo, redo',
    level: 'easy',
    tags: ['stack', 'strings', 'simulation'],
    text: md`A tiny text editor knows three kinds of keys:

- a lowercase letter is added to the end of the text;
- \`<\` is undo: it takes back the most recently added letter that is still there;
- \`>\` is redo: it brings back the letter removed by the latest undo that has not been redone yet.

As in every editor, typing a new letter after an undo makes the editor **forget** everything that could still be redone. A key that has nothing to undo or redo does nothing.

Given all keys in the order they were pressed, what does the text look like at the end?`,
    input: md`One line with the keys, a string of lowercase letters, \`<\` and \`>\`.`,
    output: 'The final text, or `(empty)` if there is none.',
    limits: String.raw`- The number of keys is between $1$ and $10^5$`,
    editorial: md`Use two stacks. The first one is the text. Undo pops a letter from the text and pushes it onto the second stack; redo moves the top of the second stack back. Typing a letter pushes it onto the text and clears the second stack.

Clearing is the rule that people forget. After \`ab<c>\` the text is \`ac\`, not \`acb\`: the \`b\` was lost at the moment when \`c\` was typed.

There is an even shorter way. Keep one array and two numbers: the length of the text and the length up to which redo is possible. Undo lowers the first number, redo raises it if it is below the second one. Typing writes at the current length and sets both numbers to the position after it, so old letters are overwritten and never have to be deleted. Every key costs $O(1)$. Building a new string for each undo costs $O(n)$ per key, which can be slow for long texts.`,
    solve: (s) => {
      const text: string[] = [];
      let undone: string[] = [];
      for (const c of s.trim()) {
        if (c === '<') {
          if (text.length) undone.push(text.pop()!);
        } else if (c === '>') {
          if (undone.length) text.push(undone.pop()!);
        } else {
          text.push(c);
          undone = [];
        }
      }
      return text.join('') || '(empty)';
    },
    samples: [
      ['cart<<t>r<e\n', 'After "ca" and "t" there is nothing to redo. The "r" is typed and undone, and "e" ends the word "cate".'],
      ['ab<<>>><<\n', 'Both letters are removed, brought back and removed again.'],
    ],
    small: (r) => `${r.string(r.int(1, 12), r.pick(['ab<>', 'abc<<>>', 'a<<>']))}\n`,
    tests: (r) => {
      const n = 100_000;
      return [
        '<\n', '>a\n', 'ab<c>\n', 'abc<<<>>x>\n', 'a<b<c<>>\n',
        `${r.string(n, 'abcdefghij<<<>>')}\n`, `${r.string(n, 'xyz<<<>')}\n`, `${'q'.repeat(50_000)}${'<'.repeat(30_000)}${'>'.repeat(20_000)}\n`, `${'ab'.repeat(20_000)}${'<>'.repeat(30_000)}\n`,
      ];
    },
    ref: String.raw`string keys;
cin >> keys;
string t(keys.size(), ' ');
size_t len = 0, reach = 0;
for (char c : keys) {
    if (c == '<') {
        if (len > 0) len--;
    } else if (c == '>') {
        if (len < reach) len++;
    } else {
        t[len++] = c;
        reach = len;
    }
}
cout << (len ? t.substr(0, len) : "(empty)") << '\n';`,
  },
  {
    slug: 'seven-balloons',
    title: 'Seven balloons left',
    level: 'easy',
    tags: ['strings', 'simulation', 'implementation'],
    text: md`In a guessing game a secret word hides behind a row of lines, and seven balloons float above it. The players call out letters, one at a time:

- If the letter is in the word and has not been called before, **all** its places are uncovered.
- Otherwise one balloon pops. This includes every letter that has already been called, even a correct one.

The game stops at once when the whole word is uncovered or when the last balloon has popped. Letters called after that are ignored.

What does the board show in the end?`,
    input: 'The first line contains the secret word, the second line the letters in the order they are called, without spaces.',
    output: md`Print the word with \`_\` for every place that is still covered, then a space and the number of balloons left.`,
    limits: String.raw`- The word has between $1$ and $30$ lowercase letters
- Between $1$ and $100$ lowercase letters are called`,
    editorial: md`Keep the set of called letters and the number of balloons, and follow the rules in order. A call is good exactly when the letter is in the word **and** not yet in the set. After each call, check both ways to stop.

Most wrong answers come from one of three places. A correct letter called twice must cost a balloon, so it is not enough to test whether the word contains the letter. The game must stop when the word is complete, otherwise letters called later pop balloons that should be safe. And it must stop at zero balloons, otherwise a late correct letter uncovers something.

To see whether the word is complete, count the covered places and lower the count when a letter is uncovered. With a word of 30 letters you can just as well rebuild the board after each call. The limits are tiny, so clarity matters more than speed here.`,
    solve: (s) => {
      const [word, calls] = words(s) as [string, string];
      const called = new Set<string>();
      let balloons = 7;
      const board = () => word.replace(/./g, (c) => (called.has(c) ? c : '_'));
      for (const c of calls) {
        if (!balloons || board() === word) break;
        if (called.has(c) || !word.includes(c)) balloons--;
        called.add(c);
      }
      return `${board()} ${balloons}`;
    },
    samples: [
      ['pepper\nepxerzz\n', 'The x and the second e pop a balloon each. The r completes the word, and both z come too late.'],
      ['owl\nabcdefgowl\n', 'Seven wrong letters end the game.'],
    ],
    small: (r) => {
      const abc = 'abcdefghijkl'.slice(0, r.int(2, 12));
      return `${r.string(r.int(1, 6), abc)}\n${r.string(r.int(1, 18), abc)}\n`;
    },
    tests: (r) => [
      'a\na\n', 'a\nb\n', 'a\nbbbbbbb\n', 'a\nbbbbbba\n', 'ab\naaaaaaaab\n', 'kayak\nkakyz\n',
      'zebra\nzebzebqqr\n', 'thequickbrownfoxjumps\nabcdefghijklmnopqrstuvwxyz\n', 'abcdefghijklmnopqrstuvwxyz\nabcdefghijklmnopqrstuvwxyyyyyyy\n',
      `${r.string(30, 'abcdefghijklmnopqrst')}\n${r.string(100, 'abcdefghijklmnopqrst')}\n`,
      `${r.string(30, 'eta')}\n${'e'.repeat(6)}ta${'z'.repeat(92)}\n`,
    ],
    ref: String.raw`string w, calls;
cin >> w >> calls;
string board(w.size(), '_');
int covered = w.size(), balloons = 7;
bool used[128] = {};
for (char c : calls) {
    int opened = 0;
    if (!used[(int)c])
        for (size_t i = 0; i < w.size(); i++)
            if (w[i] == c) board[i] = c, opened++;
    used[(int)c] = true;
    if (opened == 0) balloons--;
    covered -= opened;
    if (covered == 0 || balloons == 0) break;
}
cout << board << ' ' << balloons << '\n';`,
  },
  {
    slug: 'the-third-coat',
    title: 'The third coat',
    level: 'easy',
    tags: ['prefix sums', 'arrays'],
    text: String.raw`An apprentice paints a long wall of $n$ metres with cheap paint. In each pass he covers all metres from $l$ to $r$, both included, with one more coat. The paint has a flaw: as soon as a metre gets its **third** coat, everything on this metre peels off at once and the metre is bare again.

When he is done, how many metres are bare, how many carry one coat and how many carry two?`,
    input: String.raw`The first line contains $n$ and $q$. Each of the next $q$ lines contains $l$ and $r$, the first and the last metre of a pass.`,
    output: 'Three integers: the number of metres with no coat, with one coat and with two coats.',
    limits: String.raw`- $1 \le n \le 10^6$
- $1 \le q \le 2 \cdot 10^4$
- $1 \le l \le r \le n$`,
    editorial: String.raw`What a metre looks like depends only on how many passes covered it: after $c$ passes it carries $c \bmod 3$ coats. The order of the passes does not matter. So count the passes for each metre and forget about the peeling until the end.

Adding 1 to every metre of every pass takes up to $2 \cdot 10^{10}$ steps. Store only the changes instead: a pass raises the count by one at $l$ and lowers it by one at $r + 1$. After all passes, a running sum over the changes gives the count of every metre. This is a **difference array**, and it needs $O(n + q)$ time.

The lowering belongs at $r + 1$, not at $r$, since metre $r$ is painted as well; give the array $n + 2$ cells so that $r = n$ does no harm.

Without the array, sort the $2q$ places where the count changes and take whole stretches between them. That works for walls of any length.`,
    solve: (s) => {
      const [n, , ...v] = nums(s) as [number, number, ...number[]];
      const events = v.map((x, i) => (i % 2 ? [x + 1, -1] : [x, 1]) as [number, number]).sort((a, b) => a[0] - b[0]);
      const ans = [0, 0, 0];
      let [at, coats] = [1, 0];
      for (const [x, d] of [...events, [n + 1, 0] as [number, number]]) {
        ans[coats % 3]! += x - at;
        at = x;
        coats += d;
      }
      return join(ans);
    },
    samples: [
      ['8 4\n1 5\n3 8\n5 6\n5 5\n', 'The metres get 1, 1, 2, 2, 4, 2, 1 and 1 passes. Metre 5 peels off after its third pass and is then painted once more.'],
      ['3 3\n1 2\n1 2\n1 2\n', 'Metres 1 and 2 lose everything, metre 3 was never painted.'],
    ],
    small: (r) => {
      const [n, q] = [r.int(1, 8), r.int(1, 7)];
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
      const whole = (q: number) => line(1e6, q) + line(1, 1e6).repeat(q);
      return ['1 1\n1 1\n', '1 3\n1 1\n1 1\n1 1\n', '5 2\n1 2\n4 5\n', '1000000 1\n1000000 1000000\n', whole(19_999), whole(20_000), make(1e6, 20_000, 1e6), make(1e6, 20_000, 100), make(50, 20_000, 50)];
    },
    ref: String.raw`int n, q;
cin >> n >> q;
vector<int> d(n + 2);
while (q--) {
    int l, r;
    cin >> l >> r;
    d[l]++;
    d[r + 1]--;
}
int c = 0, ans[3] = {};
for (int i = 1; i <= n; i++) c += d[i], ans[c % 3]++;
cout << ans[0] << ' ' << ans[1] << ' ' << ans[2] << '\n';`,
  },
  {
    slug: 'the-lead-that-lasted',
    title: 'The lead that lasted',
    level: 'easy',
    tags: ['strings', 'arrays'],
    text: md`A village elects its mayor from two candidates, \`A\` and \`B\`. The votes are read out one by one and the crowd follows the score. The next morning a reporter wants to write: "From vote number $k$ on, the winner was never caught again."

Find the smallest $k$ such that after vote $k$, and after every later vote, the winner had **strictly** more votes than the other candidate.`,
    input: md`One line with the votes in the order they were read, a string of \`A\` and \`B\`.`,
    output: md`The winner and the number $k$, separated by a space, or \`TIE\` if both got the same number of votes.`,
    limits: String.raw`- The number of votes is between $1$ and $10^5$`,
    editorial: md`Follow the difference $d$ = votes for A minus votes for B. It starts at 0 and changes by exactly 1 with every vote, so it cannot jump from one side to the other without touching 0. The final leader therefore took the lead for good right after the **last moment when the score was level**. If the last tie was after vote $t$ (with $t = 0$ for the empty score at the start), the answer is $k = t + 1$, and the winner is the candidate with that vote, since it broke the tie.

One loop that stores the last position with $d = 0$ is enough: $O(n)$. If that position is $n$ itself, print \`TIE\`.

A common mistake is to report the first time the winner took the lead. In \`ABBBAAA\` candidate A leads after vote 1, but loses the lead later and is only ahead for good after vote 7. Checking every $k$ against all later votes gives the right answer, but takes $O(n^2)$ time.`,
    solve: (s) => {
      const v = s.trim();
      let [d, tie] = [0, 0];
      for (let i = 0; i < v.length; i++) {
        d += v[i] === 'A' ? 1 : -1;
        if (d === 0) tie = i + 1;
      }
      return d === 0 ? 'TIE' : `${v[tie]} ${tie + 1}`;
    },
    brute: (s) => {
      const v = s.trim();
      const lead = Array.from(v, (_, i) => [...v.slice(0, i + 1)].reduce((d, c) => d + (c === 'A' ? 1 : -1), 0));
      const end = Math.sign(lead.at(-1)!);
      if (!end) return 'TIE';
      return `${end > 0 ? 'A' : 'B'} ${lead.findIndex((_, i) => lead.slice(i).every((d) => d * end > 0)) + 1}`;
    },
    samples: [
      ['ABBABAAABA\n', 'The score is level for the last time after vote 6, so A is ahead for good from vote 7 on.'],
      ['BA\n'],
    ],
    small: (r) => `${r.string(r.int(1, 11), r.pick(['AB', 'AB', 'AAB']))}\n`,
    tests: (r) => {
      const n = 100_000;
      return [
        'A\n', 'B\n', 'ABBBAAA\n', 'BBBB\n', 'AAABBB\n', `${'A'.repeat(49_999)}${'B'.repeat(50_001)}\n`, `${'AB'.repeat(49_999)}A\n`, `${r.string(n, 'AB')}\n`,
        `B${'BA'.repeat(49_999)}\n`, `${r.string(n, 'ABBABABBAA')}\n`, `${'AB'.repeat(50_000)}\n`,
      ];
    },
    ref: String.raw`string v;
cin >> v;
int n = v.size();
int d = 0;
for (char c : v) d += c == 'A' ? 1 : -1;
if (d == 0) {
    cout << "TIE\n";
    return 0;
}
char w = d > 0 ? 'A' : 'B';
int lead = abs(d), k = n;
while (k > 1) {
    lead -= v[k - 1] == w ? 1 : -1;
    if (lead <= 0) break;
    k--;
}
cout << w << ' ' << k << '\n';`,
  },
  {
    slug: 'words-on-the-window',
    title: 'Words on the window',
    level: 'easy',
    tags: ['hash table', 'strings'],
    text: String.raw`A sign painter paints one word on each of $n$ windows of a shopping arcade. From inside the shops every word is read backwards. She notices that some windows go together: what is painted on one of them is exactly what one reads from **inside** on the other.

How many pairs of different windows go together?`,
    input: String.raw`The first line contains $n$. Each of the next $n$ lines contains one word.`,
    output: 'The number of pairs. The order inside a pair does not matter, so windows 1 and 2 are the same pair as windows 2 and 1.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- Each word has between $1$ and $20$ lowercase letters`,
    editorial: md`Go through the windows once and keep a hash map that says how often each word has been painted **so far**. For a word $w$, all its partners among the earlier windows show the reverse of $w$, so add the count of the reversed word to the answer. Only then store $w$ itself. Each pair is counted exactly once, at its later window, and a window never forms a pair with itself.

The second point matters for palindromes. The reverse of \`level\` is \`level\`, so two windows with \`level\` form a pair, and three of them form three pairs, but a single one forms none. If you first build the whole map and then add up all counts, every pair is counted twice and every palindrome also meets itself, which must be corrected by hand.

The time is $O(n \cdot \ell)$ for words of length $\ell$. Comparing all pairs needs about $4.5 \cdot 10^8$ string comparisons. The answer can reach $4.5 \cdot 10^8$, too.`,
    solve: (s) => {
      const [, ...w] = words(s);
      const seen = new Map<string, number>();
      let pairs = 0;
      for (const x of w) {
        pairs += seen.get([...x].reverse().join('')) ?? 0;
        seen.set(x, (seen.get(x) ?? 0) + 1);
      }
      return String(pairs);
    },
    brute: (s) => {
      const [, ...w] = words(s);
      return String(w.reduce((t, x, i) => t + w.slice(i + 1).filter((y) => x === [...y].reverse().join('')).length, 0));
    },
    samples: [
      ['6\nstar\nrats\nlevel\nstar\nlevel\nstart\n', 'Window 2 goes with windows 1 and 4, and window 3 goes with window 5.'],
      ['2\ntea\ntea\n', 'From inside, "tea" reads "aet".'],
    ],
    small: (r) => {
      const n = r.int(1, 8);
      return line(n) + Array.from({ length: n }, () => `${r.string(r.int(1, 3), 'ab')}\n`).join('');
    },
    tests: (r) => {
      const n = 30_000;
      const make = (n: number, w: () => string) => line(n) + Array.from({ length: n }, () => `${w()}\n`).join('');
      let i = 0;
      return [
        '1\nnoon\n', '2\na\na\n', '3\nlevel\nlevel\nlevel\n', '3\nab\nba\nab\n', make(n, () => 'aa'), make(n, () => (i++ % 2 ? 'aaaaab' : 'baaaaa')),
        make(n, () => r.string(r.int(1, 3), 'abcdefghijklmnopqrstuvwxyz')), make(n, () => r.string(8, 'xy')), make(1000, () => r.string(20, 'abcdefghijklmnopqrstuvwxyz')),
      ];
    },
    ref: String.raw`int n;
cin >> n;
// Group every word with its mirror image under the smaller of the two.
map<string, pair<ll, ll>> groups;
for (int i = 0; i < n; i++) {
    string w;
    cin >> w;
    string m(w.rbegin(), w.rend());
    if (w <= m) groups[w].first++;
    else groups[m].second++;
}
ll ans = 0;
for (auto &[w, c] : groups) {
    string m(w.rbegin(), w.rend());
    ans += m == w ? c.first * (c.first - 1) / 2 : c.first * c.second;
}
cout << ans << '\n';`,
  },
  {
    slug: 'the-singles-line',
    title: 'The singles line',
    level: 'easy',
    tags: ['queue', 'simulation', 'greedy'],
    text: String.raw`A chairlift has chairs with $c$ seats. Skiers wait in two lines: groups, which refuse to be split up, and single skiers, who sit anywhere.

Each chair is filled like this. Groups board from the front of their line as long as the **next** group still fits completely into the free seats; a group never overtakes another one. After that, single skiers take the seats that are still free. When no groups are left, singles fill the chairs alone.

How many chairs does it take until everybody is on the way up?`,
    input: String.raw`The first line contains $n$, $c$ and $s$: the number of groups, the seats of a chair and the number of single skiers. The second line contains the sizes $g_1, \dots, g_n$ of the groups in the order of their line.`,
    output: 'The number of chairs.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $1 \le c \le 10^9$, $0 \le s \le 10^{12}$
- $1 \le g_i \le c$`,
    editorial: String.raw`Singles never influence the groups: they only get seats that the next group cannot use. So first find out how the groups are divided among chairs. Keep the number of free seats on the current chair; if the next group fits, seat it, otherwise start a new chair. This gives $k$ chairs in one pass.

These chairs have $kc - \sum g_i$ free seats, all of which can be used by singles. If $s$ is not larger, the answer is $k$. Otherwise the remaining $s - (kc - \sum g_i)$ singles need full chairs of their own, which is a division by $c$ rounded **up**.

Two things go wrong easily. Letting singles board chair by chair in a loop after the groups are gone takes up to $10^{12}$ steps when $c = 1$, so divide. And filling a gap with a smaller group from further back is not allowed, however tempting it looks. The product $kc$ reaches $3 \cdot 10^{13}$, so 64-bit integers are necessary. The time is $O(n)$.`,
    solve: (s) => {
      const [, c, singles, ...g] = nums(s) as [number, number, number, ...number[]];
      let left = singles;
      let chairs = 0;
      for (let i = 0; i < g.length; ) {
        let free = c;
        while (i < g.length && g[i]! <= free) free -= g[i++]!;
        left -= Math.min(left, free);
        chairs++;
      }
      return String(chairs + Math.ceil(left / c));
    },
    samples: [
      ['5 4 6\n2 3 1 4 2\n', 'The chairs carry 2 + 2 singles, 3 + 1, 4, 2 + 2 singles, and a last chair takes the remaining 2 singles.'],
      ['2 6 1\n3 3\n', 'The groups fill the first chair completely, so the single skier needs another one.'],
    ],
    small: (r) => {
      const [n, c] = [r.int(1, 7), r.int(1, 6)];
      return line(n, c, r.int(0, 15)) + line(...r.ints(n, 1, c));
    },
    tests: (r) => {
      const n = 30_000;
      return [
        '1 1 0\n1\n', '1 1 1000000000000\n1\n', '3 4 0\n3 3 3\n', '3 4 3\n3 3 3\n', '3 4 4\n3 3 3\n',
        line(n, 1e9, 1e12) + line(...r.ints(n, 1, 1e9)), line(n, 1e9, 7) + line(...r.ints(n, 5e8, 1e9)), line(n, 4, 9000) + line(...r.ints(n, 1, 4)), line(n, 100, 1e6) + line(...r.ints(n, 1, 30)),
      ];
    },
    ref: String.raw`ll n, c, s;
cin >> n >> c >> s;
ll k = 0, room = 0, sum = 0;
for (int i = 0; i < n; i++) {
    ll g;
    cin >> g;
    sum += g;
    if (g > room) k++, room = c;
    room -= g;
}
ll rest = max(0LL, s - (k * c - sum));
cout << k + (rest + c - 1) / c << '\n';`,
  },
  {
    slug: 'too-many-tabs',
    title: 'Too many tabs',
    level: 'medium',
    tags: ['stack', 'linked list', 'simulation'],
    text: md`A browser starts with a single tab, number 1, and that tab is active. Every new tab gets the next number that has never been used. These keys were pressed:

- \`N\`: open a new tab **directly to the right** of the active one and make it active;
- \`X\`: close the active tab. Its right neighbour becomes active, or its left neighbour if there is none to the right;
- \`L\` and \`R\`: make the left or right neighbour active.

\`L\` and \`R\` do nothing when there is no neighbour on that side, and \`X\` does nothing when only one tab is open. Which tabs are open at the end, and which one is active?`,
    input: md`One line with the keys, a string of the letters \`N\`, \`X\`, \`L\` and \`R\`.`,
    output: 'On the first line the number of the active tab. On the second line the numbers of all open tabs from left to right.',
    limits: String.raw`- The number of keys is between $1$ and $2 \cdot 10^5$`,
    editorial: md`All changes happen next to the active tab, so split the row there. Keep one stack with the tabs to the left of the active tab, the nearest on top, and one with the tabs to the right, again the nearest on top. Now every key is a constant number of stack operations:

- \`N\`: push the active tab onto the left stack; the new tab becomes active.
- \`L\`: push the active tab onto the right stack and pop the left one. \`R\` is the mirror image.
- \`X\`: the new active tab is popped from the right stack, or from the left one if the right is empty.

At the end print the left stack from bottom to top, the active tab, and the right stack from top to bottom. The total time is $O(n)$.

A doubly linked list does the same job with more pointers to get wrong. A plain array fails: opening a tab in the middle moves everything to its right, which costs up to $10^5$ steps for each of $10^5$ keys. Numbers of closed tabs are never reused, so count the \`N\` keys, not the open tabs.`,
    solve: (s) => {
      const keys = s.trim();
      const prev = new Int32Array(keys.length + 3);
      const next = new Int32Array(keys.length + 3);
      // 0 is a sentinel on both ends of the list.
      let [cur, last] = [1, 1];
      for (const k of keys) {
        const [l, r] = [prev[cur]!, next[cur]!];
        if (k === 'N') {
          last++;
          [prev[last], next[last], next[cur]] = [cur, r, last];
          if (r) prev[r] = last;
          cur = last;
        } else if (k === 'X') {
          if (!l && !r) continue;
          if (l) next[l] = r;
          if (r) prev[r] = l;
          cur = r || l;
        } else if (k === 'L') cur = l || cur;
        else cur = r || cur;
      }
      let at = cur;
      while (prev[at]) at = prev[at]!;
      const row: number[] = [];
      for (; at; at = next[at]!) row.push(at);
      return `${cur}\n${join(row)}`;
    },
    brute: (s) => {
      const tabs = [1];
      let [i, last] = [0, 1];
      for (const k of s.trim()) {
        if (k === 'N') tabs.splice(++i, 0, ++last);
        if (k === 'X' && tabs.length > 1) {
          tabs.splice(i, 1);
          i = Math.min(i, tabs.length - 1);
        }
        if (k === 'L') i = Math.max(0, i - 1);
        if (k === 'R') i = Math.min(tabs.length - 1, i + 1);
      }
      return `${tabs[i]}\n${join(tabs)}`;
    },
    samples: [
      ['NNLNX\n', 'After NN the row is 1 2 3. L activates tab 2, N opens tab 4 between 2 and 3, and X closes it, so tab 3 becomes active.'],
      ['XNLLNXX\n', 'The first X does nothing. Tab 3 is opened to the right of tab 1; then tabs 3 and 2 are closed.'],
    ],
    small: (r) => `${r.string(r.int(1, 14), r.pick(['NXLR', 'NNXLLR', 'NNNXLR']))}\n`,
    tests: (r) => {
      const m = 90_000;
      return [
        'X\n', 'L\n', 'NX\n', 'NLX\n', 'NNNXXXXN\n', `${'N'.repeat(m)}${'L'.repeat(45_000)}${'NX'.repeat(32_500)}\n`, `${'NL'.repeat(m)}\n`,
        `${r.string(200_000, 'NNXLR')}\n`, `${r.string(200_000, 'NNNXXLLLR')}\n`, `${'N'.repeat(70_000)}${'L'.repeat(60_000)}${'X'.repeat(70_000)}\n`, `${r.string(100_000, 'NXX')}\n`,
      ];
    },
    ref: String.raw`string keys;
cin >> keys;
vector<int> l, r;
int cur = 1, last = 1;
for (char k : keys) {
    if (k == 'N') l.push_back(cur), cur = ++last;
    else if (k == 'L' && !l.empty()) r.push_back(cur), cur = l.back(), l.pop_back();
    else if (k == 'R' && !r.empty()) l.push_back(cur), cur = r.back(), r.pop_back();
    else if (k == 'X' && !r.empty()) cur = r.back(), r.pop_back();
    else if (k == 'X' && !l.empty()) cur = l.back(), l.pop_back();
}
cout << cur << '\n';
l.push_back(cur);
l.insert(l.end(), r.rbegin(), r.rend());
for (size_t i = 0; i < l.size(); i++) cout << l[i] << (i + 1 < l.size() ? ' ' : '\n');`,
  },
  {
    slug: 'level-with-par',
    title: 'Level with par',
    level: 'medium',
    tags: ['prefix sums', 'hash table'],
    text: String.raw`The $n$ holes of a golf course form a loop: after hole $n$ comes hole $1$ again. Hole $i$ has a par of $p_i$, and Mia always needs exactly $s_i$ strokes for it.

She may start at any hole and play any number of consecutive holes from $1$ to $n$. Her round is level when her strokes add up to exactly the par of the holes she played. How many level rounds are there? Two rounds are different if they start at different holes or have different lengths.`,
    input: String.raw`The first line contains $n$. The second line contains $p_1, \dots, p_n$, the third line $s_1, \dots, s_n$.`,
    output: 'The number of level rounds.',
    limits: String.raw`- $1 \le n \le 10^5$
- $1 \le p_i, s_i \le 10^6$`,
    editorial: String.raw`Only the differences $d_i = s_i - p_i$ matter: we count stretches of the loop whose differences sum to 0. Write the loop down twice and take prefix sums $P_0, \dots, P_{2n}$. A round that starts after position $i$ and ends at position $j$ is level when $P_i = P_j$, and we need $0 \le i < n$ and $i < j \le i + n$.

Slide a window over $j$. A hash map holds how often each value occurs among $P_{i+1}, \dots, P_{i+n}$. When $i$ moves on by one, remove $P_{i+1}$ and add $P_{i+n+1}$. For each start, add the count of $P_i$. That is $O(n)$ with hashing.

The length limit needs care. Counting all equal pairs in the doubled array also finds rounds longer than $n$ and counts rounds inside the second copy again. A whole loop with sum 0 is $n$ different rounds, one for each start.

Trying all starts and lengths takes $10^{10}$ steps. The answer can be as large as $n^2 = 10^{10}$, which does not fit into 32 bits.`,
    solve: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const P = [0];
      for (let j = 0; j < 2 * n; j++) P.push(P[j]! + v[n + (j % n)]! - v[j % n]!);
      const count = new Map<number, number>();
      const add = (x: number, by: number) => count.set(x, (count.get(x) ?? 0) + by);
      for (let j = 1; j <= n; j++) add(P[j]!, 1);
      let ans = 0;
      for (let i = 0; i < n; i++) {
        ans += count.get(P[i]!) ?? 0;
        add(P[i + 1]!, -1);
        if (i + 1 < n) add(P[i + n + 1]!, 1);
      }
      return String(ans);
    },
    brute: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      let ans = 0;
      for (let i = 0; i < n; i++) for (let len = 1, d = 0; len <= n; len++) {
        const h = (i + len - 1) % n;
        d += v[h]! - v[n + h]!;
        if (d === 0) ans++;
      }
      return String(ans);
    },
    samples: [
      ['4\n4 3 5 4\n5 3 4 6\n', 'Mia is 1 over, level, 1 under and 2 over par on the four holes. The level rounds are hole 2 alone and holes 1 to 3.'],
      ['3\n3 4 5\n4 4 4\n', 'Hole 2 alone, holes 3 and 1, and the whole loop from each of the three possible starts.'],
    ],
    small: (r) => {
      const n = r.int(1, 8);
      return line(n) + line(...r.ints(n, 1, 3)) + line(...r.ints(n, 1, r.int(2, 4)));
    },
    tests: (r) => {
      const n = 100_000;
      const make = (p: number[], q: number[]) => line(p.length) + line(...p) + line(...q);
      const m = 20_000;
      const p = r.ints(m, 1, 1e6);
      return [
        '1\n3\n3\n', '1\n3\n4\n', '2\n1 2\n2 1\n', '3\n1 1 1\n2 2 2\n', make(Array<number>(n).fill(4), Array<number>(n).fill(4)),
        make(Array.from({ length: n }, (_, i) => 1 + (i % 2)), Array.from({ length: n }, (_, i) => 2 - (i % 2))),
        make(p, p.map((_, i) => p[(i + 1) % m]!)), make(r.ints(3000, 1, 1e6), r.ints(3000, 1, 1e6)),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<ll> d(n), p(n + 1);
for (auto &x : d) cin >> x, x = -x;
for (auto &x : d) {
    ll s;
    cin >> s;
    x += s;
}
for (int i = 0; i < n; i++) p[i + 1] = p[i] + d[i];
ll total = p[n], ans = 0;
map<ll, ll> seen;
if (total == 0) {
    for (int i = 0; i < n; i++) seen[p[i]]++;
    for (auto &[v, c] : seen) ans += c * c;
} else {
    // Rounds inside one lap end at a later equal prefix; the others end one lap further, shifted by the total.
    for (int j = 0; j < n; j++) {
        auto a = seen.find(p[j]);
        if (a != seen.end()) ans += a->second;
        auto b = seen.find(p[j] - total);
        if (b != seen.end()) ans += b->second;
        seen[p[j]]++;
    }
}
cout << ans << '\n';`,
  },
  {
    slug: 'rooftop-clotheslines',
    title: 'Rooftop clotheslines',
    level: 'medium',
    tags: ['monotonic stack', 'stack', 'arrays'],
    text: String.raw`A row of $n$ houses stands along a narrow street. A clothesline can be stretched between the roofs of two houses if every house between them is **strictly lower than both**. Neighbouring houses have nothing in between, so they can always share a line.

How many pairs of houses can share a clothesline?`,
    input: String.raw`The first line contains $n$. The second line contains the heights $h_1, \dots, h_n$.`,
    output: 'The number of pairs.',
    limits: String.raw`- $1 \le n \le 10^5$
- $1 \le h_i \le 10^9$`,
    editorial: String.raw`Look at a valid pair $i < j$ from its lower house. If $h_i \le h_j$, everything between is lower than $h_i$, so $j$ is the **first house to the right of $i$ that is at least as high**. If $h_i > h_j$, then $i$ is the first house to the left of $j$ that is at least as high. So a house takes part as the lower end in at most one pair on each side, and the answer is less than $2n$.

Find for each house the nearest one to the left and to the right with height at least its own, using a stack of decreasing heights. Count one pair for every house with such a right neighbour, and one for every house whose left neighbour of this kind is strictly higher. The strictness makes sure that a pair of equal heights is counted once and not twice.

The same can be done in a single sweep: pop all lower houses from the stack, one pair for each, then count one more pair if a house remains on the stack, and keep only one of several equal heights. Scanning to the right from every house is quadratic on a street that descends slowly. This is $O(n)$.`,
    solve: (s) => {
      const [, ...h] = nums(s);
      // Strictly decreasing heights: of equal houses only the last one matters for what follows.
      const stack: number[] = [];
      let pairs = 0;
      for (const x of h) {
        while (stack.length && stack.at(-1)! < x) {
          stack.pop();
          pairs++;
        }
        if (stack.length) pairs++;
        if (stack.at(-1) !== x) stack.push(x);
      }
      return String(pairs);
    },
    brute: (s) => {
      const [n, ...h] = nums(s) as [number, ...number[]];
      let pairs = 0;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (h.slice(i + 1, j).every((x) => x < h[i]! && x < h[j]!)) pairs++;
      return String(pairs);
    },
    samples: [
      ['6\n5 2 3 2 3 6\n', 'Besides the 5 neighbouring pairs there are houses 1 and 3, 3 and 5, and 1 and 6. Houses 3 and 6 fail, because house 5 is as high as house 3.'],
      ['3\n4 4 4\n', 'The house in the middle is not strictly lower than the outer ones.'],
    ],
    small: (r) => {
      const n = r.int(1, 9);
      return line(n) + line(...r.ints(n, 1, r.int(1, 7)));
    },
    tests: (r) => {
      const n = 100_000;
      return [
        '1\n1\n', '2\n1 9\n', '5\n5 1 2 1 5\n', '5\n1 2 5 2 1\n', '7\n2 1 2 1 2 1 2\n', line(n) + line(...Array.from({ length: n }, (_, i) => n - i)),
        line(n) + line(...r.ints(n, 1, 9)), line(n) + line(...Array<number>(n).fill(3)), line(3000) + line(...r.ints(3000, 1, 1e9)),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<int> h(n), st;
for (auto &x : h) cin >> x;
ll ans = 0;
for (int i = n - 1; i >= 0; i--) {
    while (!st.empty() && h[st.back()] < h[i]) st.pop_back();
    if (!st.empty()) ans++;
    st.push_back(i);
}
st.clear();
for (int i = 0; i < n; i++) {
    while (!st.empty() && h[st.back()] < h[i]) st.pop_back();
    if (!st.empty() && h[st.back()] > h[i]) ans++;
    st.push_back(i);
}
cout << ans << '\n';`,
  },
  {
    slug: 'the-honest-climb',
    title: 'The honest climb',
    level: 'hard',
    tags: ['monotonic stack', 'binary search', 'stack', 'divide and conquer'],
    text: String.raw`A long trail passes $n$ huts, and hut $i$ lies at height $h_i$. A guidebook wants to recommend day trips from a hut $i$ to a later hut $j$, with $i < j$. A trip is an **honest climb** if no hut on the way is lower than the first one and none is higher than the last one: $h_i \le h_m \le h_j$ for every $m$ from $i$ to $j$.

How many honest climbs does the trail offer?`,
    input: String.raw`The first line contains $n$. The second line contains the heights $h_1, \dots, h_n$.`,
    output: String.raw`The number of pairs $(i, j)$ that are honest climbs.`,
    limits: String.raw`- $1 \le n \le 10^5$
- $1 \le h_i \le 10^9$`,
    editorial: String.raw`Go through the last huts $j$ from left to right and ask which starts $i$ fit. There are two separate conditions.

**No hut after $i$ is lower than $h_i$.** Keep a stack of the starts for which this is still true. When hut $j$ arrives, pop every start that is higher than $h_j$; it is spoiled forever. The rest of the stack has increasing places and heights that never decrease.

**No hut before $j$ is higher than $h_j$.** Let $p$ be the nearest earlier hut that is strictly higher than $h_j$, or 0. Then exactly the starts $i > p$ are fine. A second stack, with decreasing heights, yields $p$.

So the partners of $j$ are the starts on the first stack with a place greater than $p$. The stack is sorted by place, so they form its upper part, and **binary search** counts them. The total time is $O(n \log n)$.

Walking down the stack instead of searching is quadratic when all heights are equal, because then each of the $n(n-1)/2$ pairs is honest. That also shows that the answer needs 64 bits. Equal heights must not be popped from the first stack, and they do not block in the second one.`,
    solve: (s) => {
      const [n, ...h] = nums(s) as [number, ...number[]];
      let ans = 0;
      // Climbs that cross the middle: the start is the lowest of its half, the end the highest of the other half.
      const go = (l: number, r: number) => {
        if (r - l < 2) return;
        const m = (l + r) >> 1;
        go(l, m);
        go(m, r);
        const starts: [low: number, highest: number][] = [];
        for (let i = m - 1, lo = Infinity, hi = 0; i >= l; i--) {
          hi = Math.max(hi, h[i]!);
          if (h[i]! <= lo) starts.push([h[i]!, hi]);
          lo = Math.min(lo, h[i]!);
        }
        // Going right, more starts are low enough for the end and fewer are lower than everything on the way.
        let [reach, blocked] = [0, 0];
        for (let j = m, lo = Infinity, hi = 0; j < r; j++) {
          lo = Math.min(lo, h[j]!);
          if (h[j]! < hi) continue;
          hi = h[j]!;
          while (reach < starts.length && starts[reach]![1] <= hi) reach++;
          while (blocked < starts.length && starts[blocked]![0] > lo) blocked++;
          ans += Math.max(0, reach - blocked);
        }
      };
      go(0, n);
      return String(ans);
    },
    brute: (s) => {
      const [n, ...h] = nums(s) as [number, ...number[]];
      let ans = 0;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (h.slice(i, j + 1).every((x) => h[i]! <= x && x <= h[j]!)) ans++;
      return String(ans);
    },
    samples: [
      ['6\n2 4 3 5 1 6\n', 'From hut 1 one can go to huts 2 and 4, from 2 to none, from 3 to 4 and from 5 to 6. Hut 5 spoils all longer trips.'],
      ['4\n7 7 7 7\n', 'All six pairs count.'],
    ],
    small: (r) => {
      const n = r.int(1, 10);
      return line(n) + line(...r.ints(n, 1, r.int(1, 9)));
    },
    tests: (r) => {
      const n = 100_000;
      const waves = Array.from({ length: n }, (_, i) => (i % 5000 === 0 ? 1 : i % 5000 === 4999 ? 9 : r.int(4, 6)));
      return [
        '1\n5\n', '2\n1 2\n', '2\n2 1\n', '5\n1 3 2 3 4\n', line(n) + line(...Array<number>(n).fill(8)), line(n) + line(...waves), line(n) + line(...r.ints(n, 1, 9)),
        line(20_000) + line(...Array.from({ length: 20_000 }, (_, i) => i + 1)), line(20_000) + line(...Array.from({ length: 20_000 }, (_, i) => i + r.int(1, 60))), line(5000) + line(...r.ints(5000, 1, 1e9)),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<int> h(n + 1), starts, higher = {0};
h[0] = INT_MAX;
ll ans = 0;
for (int j = 1; j <= n; j++) {
    cin >> h[j];
    while (!starts.empty() && h[starts.back()] > h[j]) starts.pop_back();
    while (h[higher.back()] <= h[j]) higher.pop_back();
    ans += starts.end() - upper_bound(starts.begin(), starts.end(), higher.back());
    starts.push_back(j);
    higher.push_back(j);
}
cout << ans << '\n';`,
  },
];
