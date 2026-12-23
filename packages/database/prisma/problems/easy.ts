import { cpp, join, nums, type SeedProblem } from './kit';

export const easy: SeedProblem[] = [
  {
    slug: 'touch-count',
    title: 'Touch count',
    difficulty: 'easy',
    tags: ['math', 'implementation'],
    description:
      'A scoring box records the points gained or lost on every touch of a bout. After $n$ touches the referee wants a single number: the total.\n\nPrint the sum of all recorded values.',
    input_format: 'The first line contains $n$. The second line contains $n$ integers $a_1, \\dots, a_n$.',
    output_format: 'One integer, the sum.',
    constraints: '- $1 \\le n \\le 2 \\cdot 10^5$\n- $-10^9 \\le a_i \\le 10^9$',
    editorial:
      'Add the values up. The only trap is overflow: the sum can reach $2 \\cdot 10^{14}$, so use a 64-bit integer.',
    solve: (s) => String(nums(s).slice(1).reduce((a, b) => a + b, 0)),
    samples: [
      { input: '4\n3 -1 4 1\n', explanation: '$3 - 1 + 4 + 1 = 7$.' },
      { input: '1\n-5\n' },
    ],
    tests: (r) => [
      '2\n1000000000 1000000000\n',
      '1\n0\n',
      ...[10, 1000].map((n) => `${n}\n${join(r.ints(n, -1000, 1000))}\n`),
      `200000\n${join(Array(200000).fill(1e9))}\n`,
      `200000\n${join(Array(200000).fill(-1e9))}\n`,
      `200000\n${join(r.ints(200000, -1e9, 1e9))}\n`,
    ],
    reference: cpp(`int n;
cin >> n;
ll sum = 0;
for (ll x; n-- && cin >> x;) sum += x;
cout << sum << '\\n';`),
    generator: `import random
random.seed(int(input()))
n = random.randint(1, 8)
print(n)
print(*[random.randint(-20, 20) for _ in range(n)])
`,
  },
  {
    slug: 'matching-guards',
    title: 'Matching guards',
    difficulty: 'easy',
    tags: ['stack', 'strings'],
    description:
      'An armourer logs how nested weapon cases are opened and closed. There are three kinds of case, written `()`, `[]` and `{}`. The log is valid when every case is closed by its own kind and in the right order: the most recently opened case is always closed first.\n\nGiven a log, decide whether it is valid and every case ends up closed.',
    input_format: 'One line with a string $s$ made of the characters `()[]{}`.',
    output_format: 'Print `YES` if the log is valid, otherwise `NO`.',
    constraints: '- $1 \\le |s| \\le 10^6$',
    editorial:
      'Keep a stack of open cases. On an opening character push it. On a closing one, the top of the stack must be its partner; pop it, or fail if it is missing or different. The log is valid when nothing failed and the stack is empty at the end. Counting each kind separately is not enough: `([)]` has balanced counts but is invalid.',
    solve: (s) => {
      const pair: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
      const st: string[] = [];
      for (const c of s.trim()) {
        if (!pair[c]) st.push(c);
        else if (st.pop() !== pair[c]) return 'NO';
      }
      return st.length ? 'NO' : 'YES';
    },
    samples: [
      { input: '{[()]}()\n' },
      { input: '([)]\n', explanation: 'The round case is closed while the square one inside it is still open.' },
    ],
    tests: (r) => {
      const valid = (n: number) => {
        let out = '';
        const st: string[] = [];
        for (let i = 0; i < n; i++) {
          if (st.length && (st.length >= n - i || r.next() < 0.5)) out += st.pop();
          else {
            const k = r.int(0, 2);
            out += '([{'[k];
            st.push(')]}'[k]!);
          }
        }
        return out;
      };
      const big = valid(1_000_000);
      return [
        ')\n',
        '(\n',
        '((\n',
        '{[}]\n',
        `${valid(20)}\n`,
        `${valid(1000)}\n`,
        `${'('.repeat(500000)}${')'.repeat(500000)}\n`,
        `${big}\n`,
        `${big.slice(0, 700_000)}]${big.slice(700_001)}\n`,
        `${'('.repeat(999_999)}]\n`,
      ];
    },
    reference: cpp(`string s, st;
cin >> s;
for (char c : s) {
    if (c == '(') st += ')';
    else if (c == '[') st += ']';
    else if (c == '{') st += '}';
    else if (st.empty() || st.back() != c) { cout << "NO\\n"; return 0; }
    else st.pop_back();
}
cout << (st.empty() ? "YES" : "NO") << '\\n';`),
    generator: `import random
random.seed(int(input()))
print("".join(random.choice("()[]{}") for _ in range(random.randint(1, 6))))
`,
  },
  {
    slug: 'longest-rally',
    title: 'Longest rally',
    difficulty: 'easy',
    tags: ['strings', 'implementation'],
    description:
      'A bout is written as a string where each letter names the fencer who scored that touch. A rally is a stretch of consecutive touches by the same fencer.\n\nFind the longest rally. If several fencers tie, report the one whose rally started first.',
    input_format: 'One line with a string $s$ of uppercase letters.',
    output_format: 'Print the fencer\'s letter and the length of the rally, separated by a space.',
    constraints: '- $1 \\le |s| \\le 10^6$',
    editorial:
      'Walk through the string keeping the length of the current run. Reset it to 1 whenever the letter changes. Update the answer only when the run becomes *strictly* longer than the best so far; that keeps the earliest rally on ties.',
    solve: (s) => {
      const t = s.trim();
      let best = 0;
      let who = '';
      let run = 0;
      for (let i = 0; i < t.length; i++) {
        run = t[i] === t[i - 1] ? run + 1 : 1;
        if (run > best) [best, who] = [run, t[i]!];
      }
      return `${who} ${best}`;
    },
    samples: [{ input: 'ABBAAAB\n' }, { input: 'XYZ\n', explanation: 'Every rally has length 1, and X scored first.' }],
    tests: (r) => [
      'A\n',
      'AABB\n',
      'BBAAAC\n',
      `${r.string(1000, 'AB')}\n`,
      `${r.string(1_000_000, 'AB')}\n`,
      `${'Q'.repeat(1_000_000)}\n`,
      `${r.string(500_000, 'XYZ')}${'M'.repeat(500_000)}\n`,
    ],
    reference: cpp(`string s;
cin >> s;
int best = 0, run = 0;
char who = 0;
for (size_t i = 0; i < s.size(); i++) {
    run = i && s[i] == s[i - 1] ? run + 1 : 1;
    if (run > best) best = run, who = s[i];
}
cout << who << ' ' << best << '\\n';`),
    generator: `import random
random.seed(int(input()))
print("".join(random.choice("AB") for _ in range(random.randint(1, 10))))
`,
  },
  {
    slug: 'pair-for-the-target',
    title: 'Pair for the target',
    difficulty: 'easy',
    tags: ['hash table', 'two pointers'],
    description:
      'A coach wants two *different* fencers whose combined weight is exactly $t$. Find any such pair and print their positions.\n\nIf there are several valid pairs, print any of them, in any order. If there are none, print `-1`.',
    input_format: 'The first line contains $n$ and $t$. The second line contains $n$ integers $a_1, \\dots, a_n$.',
    output_format: 'Two distinct 1-based positions $i$ and $j$ with $a_i + a_j = t$, or `-1`.',
    constraints: '- $2 \\le n \\le 2 \\cdot 10^5$\n- $-10^9 \\le a_i, t \\le 10^9$',
    editorial:
      'Scan from left to right and remember where each value was last seen. For $a_i$ look up $t - a_i$ among the values *before* it, then store $a_i$. Looking up before storing guarantees the two positions differ, even when $2a_i = t$. This runs in $O(n)$ expected time.\n\nIn C++, prefer `std::map` or sorting with two pointers: tests against `unordered_map` with the default hash are easy to construct.',
    checker: {
      type: 'custom',
      python: `import sys

inp, out, ans = (open(p).read().split() for p in sys.argv[1:4])
n, t = int(inp[0]), int(inp[1])
a = list(map(int, inp[2:2 + n]))
exists = ans[0] != "-1"


def reject(why):
    print(why)
    sys.exit(1)


if out == ["-1"]:
    if exists:
        reject("a valid pair exists")
    sys.exit(0)
if len(out) != 2:
    reject("expected two positions or -1")
try:
    i, j = map(int, out)
except ValueError:
    reject("positions must be integers")
if i == j or not (1 <= i <= n and 1 <= j <= n):
    reject("positions must be distinct and in range")
if a[i - 1] + a[j - 1] != t:
    reject("the pair does not add up to t")
if not exists:
    print("participant found a pair the answer file says does not exist")
    sys.exit(3)
`,
    },
    solve: (s) => {
      const [n, t, ...a] = nums(s) as [number, number, ...number[]];
      const seen = new Map<number, number>();
      for (let i = 0; i < n; i++) {
        const j = seen.get(t - a[i]!);
        if (j !== undefined) return `${j + 1} ${i + 1}`;
        seen.set(a[i]!, i);
      }
      return '-1';
    },
    samples: [
      { input: '4 9\n2 7 11 15\n', explanation: '$2 + 7 = 9$. Printing `2 1` is equally correct.' },
      { input: '3 6\n3 1 9\n', explanation: 'The same fencer cannot be used twice.' },
    ],
    tests: (r) => {
      const planted = (n: number, lo: number, hi: number) => {
        const a = r.ints(n, lo, hi);
        const i = r.int(0, n - 2);
        return `${n} ${a[i]! + a[n - 1]!}\n${join(a)}\n`;
      };
      return [
        '2 6\n3 3\n',
        '2 0\n-5 5\n',
        planted(10, -10, 10),
        planted(1000, -1e6, 1e6),
        planted(200000, -5e8, 5e8),
        `200000 1\n${join(r.ints(200000, -5e8, 5e8).map((x) => x * 2))}\n`,
        `200000 999999999\n${join(Array.from({ length: 200000 }, (_, i) => i))}\n`,
      ];
    },
    reference: cpp(`int n;
ll t;
cin >> n >> t;
map<ll, int> seen;
for (int i = 1; i <= n; i++) {
    ll x;
    cin >> x;
    auto it = seen.find(t - x);
    if (it != seen.end()) { cout << it->second << ' ' << i << '\\n'; return 0; }
    seen[x] = i;
}
cout << "-1\\n";`),
    generator: `import random
random.seed(int(input()))
n = random.randint(2, 7)
print(n, random.randint(-10, 10))
print(*[random.randint(-8, 8) for _ in range(n)])
`,
  },
  {
    slug: 'rotating-the-squad',
    title: 'Rotating the squad',
    difficulty: 'easy',
    tags: ['arrays', 'math'],
    description:
      'A squad of $n$ fencers stands in a line. One rotation sends the last fencer to the front. Print the line after $k$ rotations.\n\nThe coach is enthusiastic, so $k$ can be enormous.',
    input_format: 'The first line contains $n$ and $k$. The second line contains the $n$ numbers on the fencers\' jackets.',
    output_format: 'The $n$ numbers after $k$ rotations, separated by spaces.',
    constraints: '- $1 \\le n \\le 2 \\cdot 10^5$\n- $0 \\le k \\le 10^{18}$\n- $1 \\le a_i \\le 10^9$',
    editorial:
      'After $n$ rotations the line is back where it started, so only $r = k \\bmod n$ matters. The answer is the last $r$ elements followed by the first $n - r$. Read $k$ as a 64-bit integer: in JavaScript that means `BigInt`.',
    solve: (s) => {
      const [head, body] = s.trim().split('\n') as [string, string];
      const [n, k] = head.split(' ') as [string, string];
      const a = body.split(' ');
      const r = Number(BigInt(k) % BigInt(n));
      return join([...a.slice(a.length - r), ...a.slice(0, a.length - r)]);
    },
    samples: [
      { input: '5 2\n1 2 3 4 5\n' },
      { input: '3 3\n7 8 9\n', explanation: 'Three rotations bring everyone home.' },
    ],
    tests: (r) => [
      '1 1000000000000000000\n42\n',
      '4 0\n4 3 2 1\n',
      '7 1000000000000000000\n1 2 3 4 5 6 7\n',
      `1000 999\n${join(r.ints(1000, 1, 1e9))}\n`,
      `199999 999999999999999989\n${join(r.ints(199999, 1, 1e9))}\n`,
      `200000 123456789012345678\n${join(r.ints(200000, 1, 1e9))}\n`,
    ],
    reference: cpp(`int n;
ll k;
cin >> n >> k;
vector<int> a(n);
for (int &x : a) cin >> x;
rotate(a.begin(), a.end() - k % n, a.end());
for (int i = 0; i < n; i++) cout << a[i] << " \\n"[i == n - 1];`),
  },
  {
    slug: 'steady-tempo',
    title: 'Steady tempo',
    difficulty: 'easy',
    tags: ['sliding window', 'prefix sums'],
    description:
      'A sensor measures a fencer\'s tempo once per second. The coach looks for the best sustained effort: the window of exactly $k$ consecutive seconds with the highest average tempo.\n\nPrint that average.',
    input_format: 'The first line contains $n$ and $k$. The second line contains $n$ integers $a_1, \\dots, a_n$.',
    output_format: 'The maximum average. Answers within $10^{-6}$ absolute or relative error are accepted.',
    constraints: '- $1 \\le k \\le n \\le 2 \\cdot 10^5$\n- $-10^4 \\le a_i \\le 10^4$',
    editorial:
      'All windows have the same length, so the highest average is the highest sum. Slide the window: add the new element, drop the one that left, keep the maximum. Work in integers and divide once at the end. Start the maximum at the first window, not at zero, because every value may be negative.',
    checker: { type: 'float', tolerance: 1e-6 },
    solve: (s) => {
      const [n, k, ...a] = nums(s) as [number, number, ...number[]];
      let sum = 0;
      let best = -Infinity;
      for (let i = 0; i < n; i++) {
        sum += a[i]! - (i >= k ? a[i - k]! : 0);
        if (i >= k - 1) best = Math.max(best, sum);
      }
      return (best / k).toFixed(9);
    },
    samples: [
      { input: '6 4\n1 12 -5 -6 50 3\n', explanation: 'The window $12, -5, -6, 50$ sums to $51$.' },
      { input: '1 1\n-3\n' },
    ],
    tests: (r) => [
      '3 3\n-1 -2 -4\n',
      '5 1\n-9 -3 -7 -3 -8\n',
      ...([[1000, 7], [200000, 3], [200000, 99999], [200000, 200000]] as const).map(
        ([n, k]) => `${n} ${k}\n${join(r.ints(n, -1e4, 1e4))}\n`,
      ),
      `200000 1000\n${join(Array(200000).fill(-10000))}\n`,
    ],
    reference: cpp(`int n, k;
cin >> n >> k;
vector<ll> p(n + 1);
ll best = LLONG_MIN;
for (int i = 1; i <= n; i++) {
    cin >> p[i];
    p[i] += p[i - 1];
    if (i >= k) best = max(best, p[i] - p[i - k]);
}
cout << fixed << setprecision(9) << double(best) / k << '\\n';`),
    generator: `import random
random.seed(int(input()))
n = random.randint(1, 8)
print(n, random.randint(1, n))
print(*[random.randint(-10, 10) for _ in range(n)])
`,
  },
];
