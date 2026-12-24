import { nums } from '../kit';
import { line, type LibraryProblem } from './define';

const row = (xs: readonly (number | string)[]) => `${xs.join(' ')}\n`;
const rows = (xs: readonly (readonly (number | string)[])[]) => xs.map(row).join('');
const make = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i));

export const sorted2: LibraryProblem[] = [
  {
    slug: 'choir-around-a-soloist',
    title: 'Choir around a soloist',
    level: 'easy',
    tags: ['sorting', 'two pointers', 'binary search'],
    text: String.raw`A soloist whose voice has pitch $p$ is looking for a choir. There are $n$ candidates, and candidate $i$ has pitch $a_i$. The group sounds good if the highest and the lowest pitch in it differ by at most $d$, and **the soloist is part of the group**.

How many candidates can join the soloist at most?`,
    input: String.raw`The first line contains $n$, $p$ and $d$. The second line contains $a_1, \dots, a_n$ in no particular order.`,
    output: 'The largest number of candidates, not counting the soloist.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $0 \le d \le 10^9$
- $0 \le p, a_i \le 10^9$`,
    editorial: String.raw`A good group is everyone whose pitch lies in some window $[x, x + d]$, and the soloist forces $x \le p \le x + d$. So the question is where to put the window. It can be slid up until its lower end meets the lowest member without losing anybody, so it is enough to try $x = p$ and every $x = a_i$ with $p - d \le a_i \le p$.

Sort the pitches. For each candidate value of $x$, the number of pitches in $[x, x + d]$ is the difference of two binary searches, or one step of a two pointer walk. The total is $O(n \log n)$.

Two mistakes are common. Taking everyone within distance $d$ of the soloist allows a group that is up to $2d$ wide. Taking the best window anywhere, without the condition on $p$, may leave the soloist outside. The answer can be $0$, when nobody is near the soloist.`,
    solve: (s) => {
      const [, p, d, ...a] = nums(s) as [number, number, number, ...number[]];
      // Fix the highest pitch instead: the soloist or somebody above.
      const low = a.filter((x) => x <= p && x >= p - d).sort((x, y) => y - x);
      const high = a.filter((x) => x > p && x <= p + d).sort((x, y) => x - y);
      let keep = low.length;
      let best = keep;
      high.forEach((top, i) => {
        while (keep && low[keep - 1]! < top - d) keep--;
        best = Math.max(best, keep + i + 1);
      });
      return String(best);
    },
    brute: (s) => {
      const [, p, d, ...a] = nums(s) as [number, number, number, ...number[]];
      let best = 0;
      for (let x = p - d; x <= p; x++) best = Math.max(best, a.filter((y) => y >= x && y <= x + d).length);
      return String(best);
    },
    samples: [
      ['7 10 4\n5 8 13 12 14 6 20\n', 'With the pitches 12, 13 and 14 the group spans 10 to 14. The pitches 8 and 12 would give only two companions.'],
      ['4 10 3\n1 2 2 3\n', 'The four candidates fit together, but not with the soloist.'],
    ],
    small: (r) => {
      const n = r.int(1, 8);
      return line(n, r.int(0, 15), r.int(0, 7)) + row(r.ints(n, 0, 15));
    },
    tests: (r) => {
      const n = 30_000;
      return [
        '1 0 0\n0\n',
        '1 5 0\n6\n',
        '5 7 0\n7 7 6 8 7\n',
        '4 0 1000000000\n1000000000 0 5 1000000000\n',
        '6 10 5\n5 6 7 13 14 15\n',
        line(1000, 500, 100) + row(r.ints(1000, 0, 1000)),
        line(n, 40_000, 20_000) + row(make(n, (i) => (i % 4 ? r.int(41_000, 90_000) : r.int(0, 60_000)))),
        line(n, 500_000_000, 200_000_000) + row(r.ints(n, 0, 1e9)),
      ];
    },
    ref: String.raw`int n;
ll p, d;
cin >> n >> p >> d;
vector<ll> a(n);
for (auto &x : a) cin >> x;
sort(a.begin(), a.end());
auto count = [&](ll x) { return int(upper_bound(a.begin(), a.end(), x + d) - lower_bound(a.begin(), a.end(), x)); };
int best = count(p);
for (ll x : a) if (x <= p && x >= p - d) best = max(best, count(x));
cout << best << '\n';`,
  },
  {
    slug: 'one-hat-too-many',
    title: 'One hat too many',
    level: 'medium',
    tags: ['greedy', 'arrays'],
    text: String.raw`People stand in a single line in front of a puppet stage, and person $1$ is the closest to it. Person $i$ has height $h_i$, hat included, and sees the stage only if **everyone in front is strictly shorter**.

The usher may ask at most one person to leave. The person who leaves does not count any more. How many of the people who stay can see the stage at most?`,
    input: String.raw`The first line contains $n$. The second line contains $h_1, \dots, h_n$.`,
    output: 'The largest number of people who can see the stage.',
    limits: String.raw`- $1 \le n \le 10^5$
- $1 \le h_i \le 10^6$`,
    editorial: String.raw`Person $k$ is blocked when the tallest person in front has at least the height $h_k$. Removing one person helps $k$ only if there is **exactly one** blocker, and this blocker must be the unique tallest person in front of $k$.

So sweep from the stage, keeping the largest height $m_1$ in front, who has it, and the second largest $m_2$ (equal to $m_1$ if two people share it). If $h_k > m_1$, person $k$ sees anyway. If $m_2 < h_k \le m_1$, add one to the credit of the tallest person. Otherwise at least two people block the view and no single removal helps.

The unique tallest person always sees the stage, so sending that person away costs one. The answer is the number of people who see now, plus the largest value of credit minus one, if that is positive. This is $O(n)$, while trying every removal is $O(n^2)$.

Forgetting to subtract the person who leaves is the usual slip, and so is mishandling equal heights.`,
    solve: (s) => {
      const [n, ...h] = nums(s) as [number, ...number[]];
      const seers: number[] = [];
      let top = 0;
      h.forEach((x, i) => {
        if (x > top) {
          seers.push(i);
          top = x;
        }
      });
      // Without seer i, the view is decided anew only up to the next seer.
      let gain = 0;
      seers.forEach((at, i) => {
        let best = i ? h[seers[i - 1]!]! : 0;
        let count = -1;
        for (let k = at + 1; k < (seers[i + 1] ?? n); k++)
          if (h[k]! > best) {
            best = h[k]!;
            count++;
          }
        gain = Math.max(gain, count);
      });
      return String(seers.length + gain);
    },
    brute: (s) => {
      const [, ...h] = nums(s);
      const sees = (a: number[]) => a.filter((x, i) => a.slice(0, i).every((y) => y < x)).length;
      return String(Math.max(sees(h), ...h.map((_, j) => sees(h.filter((_x, i) => i !== j)))));
    },
    samples: [
      ['7\n3 8 4 6 6 7 9\n', 'Now persons 1, 2 and 7 see the stage. Without person 2, persons 1, 3, 4, 6 and 7 do.'],
      ['3\n5 5 5\n', 'If person 1 leaves, person 2 sees instead. That is no gain.'],
    ],
    small: (r) => {
      const n = r.int(1, 8);
      return line(n) + row(r.ints(n, 1, r.pick([4, 9])));
    },
    tests: (r) => {
      const n = 100_000;
      const mixed = make(n, (i) => (i % 1000 === 0 ? 5000 + i : i + r.int(0, 900) + 1));
      return [
        '1\n1\n',
        '2\n2 1\n',
        '3\n9 1 2\n',
        '5\n9 9 1 2 3\n',
        '6\n1 9 2 9 3 10\n',
        line(1000) + row(r.ints(1000, 1, 1000)),
        line(3000) + row([3000, ...make(2999, (i) => i + 1)]),
        line(10_000) + row(make(10_000, (i) => 20_000 - i)),
        line(n) + row(mixed),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<int> credit(n);
int m1 = 0, m2 = 0, who = -1, sees = 0;
for (int i = 0; i < n; i++) {
    int h;
    cin >> h;
    if (h > m1) {
        sees++;
        m2 = m1, m1 = h, who = i;
    } else {
        if (h > m2) credit[who]++;
        m2 = max(m2, h);
    }
}
int gain = 0;
for (int c : credit) gain = max(gain, c - 1);
cout << sees + gain << '\n';`,
  },
  {
    slug: 'the-spice-trader',
    title: 'The spice trader',
    level: 'hard',
    tags: ['greedy', 'heap'],
    text: String.raw`A spice trader knows the price of a sack of saffron for each of the next $n$ days. On day $i$ the price is $p_i$, and on that day she may buy one sack, **or** sell one sack that she owns, **or** do nothing.

Her cellar has room for any number of sacks, but every sack kept overnight costs $c$ coins. She starts without any sacks but with plenty of money. What is the largest profit she can make by the end of day $n$?`,
    input: String.raw`The first line contains $n$ and $c$. The second line contains $p_1, \dots, p_n$.`,
    output: 'The largest profit. It is `0` if trading is not worth it.',
    limits: String.raw`- $1 \le n \le 10^5$
- $0 \le c \le 100$
- $1 \le p_i \le 10^4$`,
    editorial: String.raw`First remove the storage cost. A sack bought on day $i$ and sold on day $j$ brings $p_j - p_i - c(j - i) = (p_j - cj) - (p_i - ci)$. With $q_i = p_i - ci$ the cellar is free, and $q$ may be negative.

Now go through the days with a min-heap of possible purchases. On day $j$ push $q_j$. If the smallest value $x$ in the heap is less than $q_j$, sell: add $q_j - x$ to the profit and remove $x$, but push $q_j$ a **second** time. That copy is the right to change our mind. If a later day sells for $y$ and takes it, the profit gets $(q_j - x) + (y - q_j) = y - x$: day $j$ becomes a day without trade, and the other copy still allows a purchase on day $j$. So each day is used at most once, and the greedy step can always be undone. This takes $O(n \log n)$.

Without the second copy the trader sells too early. A table over days and sacks in the cellar is correct, but has billions of entries.`,
    solve: (s) => {
      const [n, c, ...p] = nums(s) as [number, number, ...number[]];
      // f[h + 1]: best balance with h sacks in the cellar; more sacks than days left are pointless.
      const f = new Float64Array(n + 4).fill(-1e15);
      f[1] = 0;
      for (let i = 0; i < n; i++) {
        const top = Math.min(i + 1, n - i) + 1;
        const x = p[i]!;
        let below = -1e15;
        for (let h = 1; h <= top; h++) {
          const now = f[h]!;
          f[h] = Math.max(now, below - x, f[h + 1]! + x) - c * (h - 1);
          below = now;
        }
      }
      return String(f[1]);
    },
    brute: (s) => {
      const [n, c, ...p] = nums(s) as [number, number, ...number[]];
      const go = (i: number, sacks: number): number => {
        if (i === n) return 0;
        const rest = (k: number) => go(i + 1, k) - c * k;
        return Math.max(rest(sacks), rest(sacks + 1) - p[i]!, sacks ? rest(sacks - 1) + p[i]! : 0);
      };
      return String(go(0, 0));
    },
    samples: [
      ['5 1\n3 5 4 9 12\n', 'Buy on days 1 and 3, sell on days 4 and 5. The four trades bring $9 + 12 - 3 - 4 = 14$, and the nights cost $1 + 1 + 2 + 1 = 5$.'],
      ['3 5\n10 14 18\n', 'The price rises by 4 a day, but every night costs 5.'],
    ],
    small: (r) => {
      const n = r.int(1, 8);
      return line(n, r.int(0, 3)) + row(r.ints(n, 1, 15));
    },
    tests: (r) => {
      const big = (n: number, c: number, f: (i: number) => number) => line(n, c) + row(make(n, f));
      return [
        '1 0\n5\n',
        '2 0\n5 5\n',
        '4 0\n1 2 3 4\n',
        '4 100\n1 100 200 302\n',
        big(200, 2, () => r.int(1, 100)),
        big(5000, 0, (i) => 2 * i + 1),
        big(5000, 3, (i) => 10_000 - i),
        big(20_000, 1, () => r.int(1, 10_000)),
        big(100_000, 0, (i) => Math.min(10_000, Math.floor(i / 12) + r.int(1, 1500))),
      ];
    },
    ref: String.raw`int n;
ll c;
cin >> n >> c;
priority_queue<ll, vector<ll>, greater<ll>> q;
ll profit = 0;
for (int i = 0; i < n; i++) {
    ll p;
    cin >> p;
    p -= c * i;
    q.push(p);
    if (q.top() < p) {
        profit += p - q.top();
        q.pop();
        q.push(p);
    }
}
cout << profit << '\n';`,
  },
  {
    slug: 'the-impatient-minibus',
    title: 'The impatient minibus',
    level: 'easy',
    tags: ['sorting', 'greedy', 'simulation'],
    text: String.raw`Minibuses shuttle between a station and a festival. A minibus with $c$ seats waits at the stop, and passengers board as soon as they arrive. It leaves at the moment its last seat is taken, or when the first passenger on board has waited $w$ minutes, whichever comes first. Passengers who arrive in exactly that last minute still get on, as long as there are seats.

The next empty minibus takes its place at once. It does not leave before somebody boards. How many minibuses are needed, and when does the last one leave?`,
    input: String.raw`The first line contains $n$, $c$ and $w$. The second line contains the arrival times $t_1, \dots, t_n$ of the passengers, in minutes and in no particular order.`,
    output: 'Two integers: the number of minibuses that leave with passengers, and the minute at which the last of them leaves.',
    limits: String.raw`- $1 \le n, c \le 3 \cdot 10^4$
- $0 \le w \le 10^9$
- $0 \le t_i \le 10^9$`,
    editorial: String.raw`Sort the arrival times and fill one minibus after the other. If the first passenger of a minibus is number $i$ in sorted order, the minibus takes the passengers $i, i + 1, \dots$ as long as there are fewer than $c$ on board and the next one arrives no later than $t_i + w$. The first passenger who does not fit starts the next minibus. Each passenger is looked at once, so after sorting the simulation is linear.

The departure time needs care. A full minibus leaves when its last passenger boards, which is $t_{i + c - 1}$. A minibus that is not full always leaves at $t_i + w$, even if nobody else is going to come, because the driver does not know that. With $c = 1$ every minibus leaves immediately.

Typical errors are measuring the wait from the **last** passenger who boarded, and dividing time into fixed blocks of $w$ minutes.`,
    solve: (s) => {
      const [n, c, w, ...t] = nums(s) as [number, number, number, ...number[]];
      t.sort((a, b) => a - b);
      let [i, trips, leave] = [0, 0, 0];
      while (i < n) {
        // Binary search for the first passenger who comes too late.
        let [lo, hi] = [i, n];
        while (lo < hi) {
          const m = (lo + hi) >> 1;
          if (t[m]! <= t[i]! + w) lo = m + 1;
          else hi = m;
        }
        const end = Math.min(lo, i + c);
        leave = end === i + c ? t[end - 1]! : t[i]! + w;
        i = end;
        trips++;
      }
      return `${trips} ${leave}`;
    },
    brute: (s) => {
      const [, c, w, ...t] = nums(s) as [number, number, number, ...number[]];
      let [board, first, trips, last] = [0, 0, 0, 0];
      const leave = (minute: number) => {
        trips++;
        last = minute;
        board = 0;
      };
      for (let minute = 0; minute < 100; minute++) {
        for (const x of t) {
          if (x !== minute) continue;
          if (board++ === 0) first = minute;
          if (board === c) leave(minute);
        }
        if (board && first + w === minute) leave(minute);
      }
      return `${trips} ${last}`;
    },
    samples: [
      ['6 3 10\n25 3 0 12 10 11\n', 'The first minibus is full at minute 10. The second takes the passengers of minutes 11 and 12 and leaves at 21. The third leaves at 35.'],
      ['4 2 5\n7 7 7 7\n'],
    ],
    small: (r) => {
      const n = r.int(1, 8);
      return line(n, r.int(1, 4), r.int(0, 8)) + row(r.ints(n, 0, 25));
    },
    tests: (r) => {
      const n = 30_000;
      const big = (c: number, w: number, hi: number, k = n) => line(k, c, w) + row(r.ints(k, 0, hi));
      return [
        '1 1 1000000000\n1000000000\n',
        '1 2 1000000000\n1000000000\n',
        '3 5 0\n4 4 5\n',
        '5 3 4\n0 4 8 12 16\n',
        big(7, 30, 1000, 500),
        big(1, 1000, 100_000, 5000),
        big(30_000, 1e9, 1e6),
        big(4, 90_000, 1e9),
        big(20, 600, 1_000_000),
      ];
    },
    ref: String.raw`int n, c;
ll w;
cin >> n >> c >> w;
vector<ll> t(n);
for (auto &x : t) cin >> x;
sort(t.begin(), t.end());
int trips = 0;
ll last = 0;
for (int i = 0; i < n;) {
    int j = i;
    while (j < n && j - i < c && t[j] <= t[i] + w) j++;
    last = j - i == c ? t[j - 1] : t[i] + w;
    trips++;
    i = j;
}
cout << trips << ' ' << last << '\n';`,
  },
  {
    slug: 'dynamic-range',
    title: 'Dynamic range',
    level: 'medium',
    tags: ['two pointers', 'queue', 'sliding window'],
    text: String.raw`A sound engineer has measured the loudness of a concert recording in every second. The dynamic range of a clip is the loudness of its loudest second minus that of its quietest second. A clip is any stretch of one or more consecutive seconds.

A radio station pays only for clips whose dynamic range is **exactly** $d$. How many clips of the recording qualify?`,
    input: String.raw`The first line contains $n$ and $d$. The second line contains the loudness $a_1, \dots, a_n$ of each second.`,
    output: 'The number of clips with a dynamic range of exactly $d$.',
    limits: String.raw`- $1 \le n \le 10^5$
- $0 \le d \le 1000$
- $0 \le a_i \le 1000$`,
    editorial: String.raw`"Exactly $d$" is awkward for a sliding window: making a clip longer can enter and leave the condition. "At most $d$" is easy, because every part of a good clip is good. So count the clips with range at most $d$ and subtract those with range at most $d - 1$.

To count the clips with range at most $x$, move the right end $r$ step by step and keep the smallest left end $l$ for which the clip is still good. As $r$ grows, $l$ never moves back, and exactly $r - l + 1$ good clips end at $r$.

The maximum and the minimum of the window come from two monotonic queues: before adding a value, remove from the back all values that it makes useless. Each second enters and leaves every queue once, so the whole count is $O(n)$. A multiset gives $O(n \log n)$, which is fine too.

For $d = 0$ the second count is over an impossible condition and must be $0$. The answer can be about $5 \cdot 10^9$, more than 32 bits hold.`,
    solve: (s) => {
      const [n, d, ...a] = nums(s) as [number, number, ...number[]];
      // For each right end, the last second before which the range reaches x, using the last place of every value.
      const last = new Int32Array(1001).fill(-1);
      const B = 32;
      const blocks = new Int32Array(Math.ceil(1001 / B)).fill(-1);
      const latest = (lo: number, hi: number) => {
        let best = -1;
        for (let v = Math.max(0, lo); v <= Math.min(1000, hi); )
          if (v % B === 0 && v + B - 1 <= hi) {
            best = Math.max(best, blocks[v / B] ?? -1);
            v += B;
          } else best = Math.max(best, last[v++]!);
        return best;
      };
      const atMost = (x: number) => {
        if (x < 0) return 0;
        last.fill(-1);
        blocks.fill(-1);
        let [bad, total] = [-1, 0];
        for (let r = 0; r < n; r++) {
          const v = a[r]!;
          last[v] = blocks[Math.floor(v / B)] = r;
          bad = Math.max(bad, latest(0, v - x - 1), latest(v + x + 1, 1000));
          total += r - bad;
        }
        return total;
      };
      return String(atMost(d) - atMost(d - 1));
    },
    brute: (s) => {
      const [n, d, ...a] = nums(s) as [number, number, ...number[]];
      let c = 0;
      for (let i = 0; i < n; i++) for (let j = i + 1; j <= n; j++) if (Math.max(...a.slice(i, j)) - Math.min(...a.slice(i, j)) === d) c++;
      return String(c);
    },
    samples: [
      ['5 3\n4 1 2 4 3\n', 'The clips are seconds 1 to 2, 1 to 3, 1 to 4, 1 to 5, 2 to 4 and 2 to 5.'],
      ['4 0\n7 7 7 2\n', 'Every single second counts, and so do three longer clips of sevens.'],
    ],
    small: (r) => {
      const n = r.int(1, 9);
      return line(n, r.int(0, 5)) + row(r.ints(n, 0, 6));
    },
    tests: (r) => {
      const n = 100_000;
      return [
        '1 0\n1000\n',
        '1 1\n0\n',
        '2 1000\n0 1000\n',
        '6 2\n1 3 1 3 1 3\n',
        line(1000, 10) + row(r.ints(1000, 0, 12)),
        line(3000, 999) + row(r.ints(3000, 0, 1000)),
        line(n, 0) + row(make(n, () => 5)),
        line(n, 100) + row(make(n, (i) => 400 + (i % 5000 === 0 ? 100 : 0) + r.int(0, 60) - (i % 7001 === 0 ? 40 : 0))),
        line(50_000, 900) + row(make(50_000, (i) => Math.floor(i / 51))),
      ];
    },
    ref: String.raw`int n, d;
cin >> n >> d;
vector<int> a(n);
for (auto &x : a) cin >> x;
auto atMost = [&](int x) {
    ll total = 0;
    if (x < 0) return total;
    deque<int> hi, lo;
    for (int l = 0, r = 0; r < n; r++) {
        while (!hi.empty() && a[hi.back()] <= a[r]) hi.pop_back();
        while (!lo.empty() && a[lo.back()] >= a[r]) lo.pop_back();
        hi.push_back(r), lo.push_back(r);
        while (a[hi.front()] - a[lo.front()] > x) {
            l++;
            if (hi.front() < l) hi.pop_front();
            if (lo.front() < l) lo.pop_front();
        }
        total += r - l + 1;
    }
    return total;
};
cout << atMost(d) - atMost(d - 1) << '\n';`,
  },
  {
    slug: 'the-fairground-queue',
    title: 'The fairground queue',
    level: 'medium',
    tags: ['fenwick tree', 'data structures', 'sqrt decomposition'],
    text: String.raw`Children numbered $1$ to $n$ stand in a queue for the carousel, child $1$ in front. For every ride the owner rolls a strange die that shows a number $k$. The child who is $k$-th in the queue **at that moment** takes the ride and afterwards joins the very end of the queue. All the children behind the gap move up by one.

Given the numbers rolled, which child takes each ride?`,
    input: String.raw`The first line contains $n$ and $q$. The second line contains the numbers $k_1, \dots, k_q$ rolled for the $q$ rides.`,
    output: 'One line with $q$ integers: the child who takes each ride.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^5$
- $1 \le q \le 10^5$
- $1 \le k_i \le n$`,
    editorial: String.raw`Moving all the children in an array costs $O(n)$ per ride, about $3 \cdot 10^{10}$ steps in the worst case. Instead, let nobody move.

Reserve $n + q$ places in a long line. At the start children $1$ to $n$ occupy the first $n$ places. When a child takes a ride, its place becomes empty for good and the child gets the next unused place at the end. The order of the occupied places is always the order of the queue, so "the $k$-th child" is the $k$-th occupied place.

A Fenwick tree with a 1 for each occupied place finds it. Either binary search on prefix sums, which is $O(\log^2)$, or descend through the powers of two: start at position 0 and jump ahead by $2^j$ whenever that range holds fewer than the $k$ places still needed. Each ride costs one search and two updates, so the total is $O((n + q) \log (n + q))$.

Blocks of about $\sqrt{n}$ children with a move of one child between blocks work too.`,
    solve: (s) => {
      const [n, , ...ks] = nums(s) as [number, number, ...number[]];
      const B = 700;
      const blocks: number[][] = [];
      for (let i = 1; i <= n; i += B) blocks.push(make(Math.min(B, n - i + 1), (j) => i + j));
      const out = ks.map((k0) => {
        let k = k0;
        let b = 0;
        while (k > blocks[b]!.length) k -= blocks[b++]!.length;
        const [child] = blocks[b]!.splice(k - 1, 1) as [number];
        if (blocks.at(-1)!.length >= B) blocks.push([]);
        blocks.at(-1)!.push(child);
        return child;
      });
      return out.join(' ');
    },
    brute: (s) => {
      const [n, , ...ks] = nums(s) as [number, number, ...number[]];
      const queue = make(n, (i) => i + 1);
      return ks
        .map((k) => {
          const [c] = queue.splice(k - 1, 1) as [number];
          queue.push(c);
          return c;
        })
        .join(' ');
    },
    samples: [
      ['5 4\n2 2 5 1\n', 'Child 2 rides and the queue becomes 1 3 4 5 2. Child 3 rides: 1 4 5 2 3. Child 3 is now last, rides again and stays last. Then child 1 rides.'],
      ['1 3\n1 1 1\n'],
    ],
    small: (r) => {
      const [n, q] = [r.int(1, 7), r.int(1, 12)];
      return line(n, q) + row(r.ints(q, 1, n));
    },
    tests: (r) => {
      const big = (n: number, q: number, f: (i: number) => number) => line(n, q) + row(make(q, f));
      return [
        '1 1\n1\n',
        '300000 1\n300000\n',
        '3 7\n3 3 3 1 1 1 1\n',
        big(2, 1000, () => r.int(1, 2)),
        big(300, 1000, () => 1),
        big(1000, 20_000, () => r.int(1, 1000)),
        big(300_000, 20_000, (i) => 1 + (i % 7)),
        big(300_000, 100_000, () => r.int(100_000, 200_000)),
      ];
    },
    ref: String.raw`int n, q;
cin >> n >> q;
int size = n + q;
vector<int> t(size + 1), who(size + 1);
auto add = [&](int i, int d) { for (; i <= size; i += i & -i) t[i] += d; };
for (int i = 1; i <= n; i++) add(i, 1), who[i] = i;
for (int i = 1; i <= q; i++) {
    int k, at = 0;
    cin >> k;
    for (int j = 1 << 19; j; j >>= 1) if (at + j <= size && t[at + j] < k) at += j, k -= t[at];
    at++;
    cout << who[at] << (i < q ? ' ' : '\n');
    add(at, -1);
    add(n + i, 1);
    who[n + i] = who[at];
}`,
  },
  {
    slug: 'deals-at-the-bazaar',
    title: 'Deals at the bazaar',
    level: 'medium',
    tags: ['greedy', 'sorting'],
    text: String.raw`Farid must close all $n$ deals on his list today, each exactly once, in any order he likes. The merchant of deal $i$ will only talk to him if he shows **at least** $a_i$ coins. After the deal his purse changes by $d_i$ coins: he gains when $d_i$ is positive and pays when it is negative. No deal costs more than the coins shown.

With how many coins must Farid arrive at the bazaar at least, so that some order of the deals works?`,
    input: String.raw`The first line contains $n$. Each of the next $n$ lines contains $a_i$ and $d_i$.`,
    output: 'The smallest number of coins he can start with.',
    limits: String.raw`- $1 \le n \le 2 \cdot 10^4$
- $0 \le a_i \le 10^9$
- $-a_i \le d_i \le 10^9$`,
    editorial: String.raw`Do all deals with $d_i \ge 0$ first: they never hurt, and a fuller purse only helps. Among them, take the smallest $a_i$ first. If the easiest one is out of reach, so are the others.

The losses are less obvious. Look at them backwards in time: a deal that needs $a_i$ coins and pays $|d_i|$ becomes a deal that needs $a_i + d_i$ coins (what is left in the purse afterwards) and gains $|d_i|$. These are gains again, and we know the best order for gains: smallest requirement first. Turned around, the losses must be done in **decreasing order of** $a_i + d_i$.

With the order fixed, walk through the deals with the running sum $P$ of the changes so far, starting at $0$. Deal $i$ requires a start of at least $a_i - P$, and the answer is the largest of these values, but at least $0$. Sorting dominates with $O(n \log n)$.

Sorting the losses by $a_i$ or by $d_i$ alone looks natural and fails: with the deals $(10, -9)$ and $(9, -1)$, it is the second that must come first.`,
    solve: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const deals = make(n, (i) => [v[2 * i]!, v[2 * i + 1]!] as [number, number]);
      const start = (gains: [number, number][]) => {
        let [need, sum] = [0, 0];
        for (const [a, d] of gains.sort((x, y) => x[0] - y[0])) {
          need = Math.max(need, a - sum);
          sum += d;
        }
        return need;
      };
      const all = deals.reduce((t, [, d]) => t + d, 0);
      const forward = start(deals.filter(([, d]) => d >= 0));
      const backward = start(deals.filter(([, d]) => d < 0).map(([a, d]) => [a + d, -d]));
      return String(Math.max(forward, backward - all));
    },
    brute: (s) => {
      const [n, ...v] = nums(s) as [number, ...number[]];
      const go = (used: number): number => {
        if (used === (1 << n) - 1) return 0;
        let best = Infinity;
        for (let i = 0; i < n; i++) if (!((used >> i) & 1)) best = Math.min(best, Math.max(v[2 * i]!, go(used | (1 << i)) - v[2 * i + 1]!));
        return best;
      };
      return String(go(0));
    },
    samples: [
      ['4\n10 -9\n9 -1\n4 3\n6 2\n', 'With 6 coins he does deal 3 (now 9), deal 4 (now 11), deal 2 (now 10) and finally deal 1 (now 1).'],
      ['2\n5 -5\n5 -5\n'],
    ],
    small: (r) => {
      const n = r.int(1, 6);
      return line(n) + rows(make(n, () => {
        const a = r.int(0, 12);
        return [a, r.next() < 0.6 ? -r.int(0, a) : r.int(0, 6)];
      }));
    },
    tests: (r) => {
      const n = 20_000;
      const big = (k: number, hi: number, p: number, f = 1) =>
        line(k) + rows(make(k, () => {
          const a = r.int(0, hi);
          return [a, r.next() < p ? -Math.floor(r.int(0, a) * f) : r.int(0, Math.floor(hi * f))];
        }));
      return [
        '1\n0 0\n',
        '1\n1000000000 -1000000000\n',
        '3\n5 0\n5 -1\n5 1\n',
        '3\n1 1\n2 1\n9 1\n',
        '3\n10 -10\n10 -5\n10 -1\n',
        big(100, 100, 0.5, 0.2),
        big(5000, 1e9, 1),
        big(n, 1e9, 0.5, 0.001),
        big(n, 1e6, 0.7, 0.01),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<pair<ll, ll>> v(n);
for (auto &[a, d] : v) cin >> a >> d;
sort(v.begin(), v.end(), [](const auto &x, const auto &y) {
    bool gx = x.second >= 0, gy = y.second >= 0;
    if (gx != gy) return gx;
    if (gx) return x.first < y.first;
    return x.first + x.second > y.first + y.second;
});
ll need = 0, sum = 0;
for (auto [a, d] : v) need = max(need, a - sum), sum += d;
cout << need << '\n';`,
  },
  {
    slug: 'one-swap-at-the-bookshop',
    title: 'One swap at the bookshop',
    level: 'easy',
    tags: ['greedy', 'arrays'],
    text: String.raw`The owner of a small bookshop likes to see low prices first. A shelf holds $n$ books with the prices $a_1, \dots, a_n$ from left to right, and before opening time there is just enough time to exchange the places of **one pair** of books, neighbours or not. Leaving the shelf as it is is fine as well.

Of all price sequences she can get, print the lexicographically smallest: at the first place where two sequences differ, the one with the lower price is smaller.`,
    input: String.raw`The first line contains $n$. The second line contains $a_1, \dots, a_n$.`,
    output: 'One line with the $n$ prices after the best exchange.',
    limits: String.raw`- $1 \le n \le 3 \cdot 10^4$
- $1 \le a_i \le 10^6$`,
    editorial: String.raw`The first place matters most. Going from the left, a place can be improved only if a strictly lower price stands somewhere to its right. Let $i$ be the first such place. The best that can happen there is the lowest price $x$ of all books to the right, so the exchange must bring a book of price $x$ to place $i$. If there is no such place, the shelf is already sorted and nothing should be done.

If several books cost $x$, the choice still matters, because the dearer book $a_i$ goes to the place that $x$ leaves. It should land as far to the right as possible, so take the **last** copy of $x$. For example, \`5 1 7 1\` should become \`1 1 7 5\` and not \`1 5 7 1\`.

Compute the minimum of every suffix from right to left, find $i$, then find the last copy of the minimum. This is $O(n)$. Comparing the shelf with its sorted copy also finds $i$: it is the first place where the two differ. Trying all pairs is far too slow.`.replaceAll('\\`', '`'),
    solve: (s) => {
      const [, ...a] = nums(s);
      const sorted = [...a].sort((x, y) => x - y);
      const i = a.findIndex((x, k) => x !== sorted[k]);
      if (i >= 0) {
        const j = a.lastIndexOf(sorted[i]!);
        [a[i], a[j]] = [a[j]!, a[i]!];
      }
      return a.join(' ');
    },
    brute: (s) => {
      const [n, ...a] = nums(s) as [number, ...number[]];
      let best = a;
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++) {
          const b = [...a];
          [b[i], b[j]] = [b[j]!, b[i]!];
          const k = b.findIndex((x, t) => x !== best[t]);
          if (k >= 0 && b[k]! < best[k]!) best = b;
        }
      return best.join(' ');
    },
    samples: [
      ['5\n2 5 3 2 9\n', 'The first place already has the lowest price. The second place gets the other 2, and the 5 moves to the fourth place.'],
      ['4\n5 1 7 1\n', 'Exchanging the 5 with the last 1 is better than with the first 1.'],
      ['3\n1 1 4\n', 'No exchange helps.'],
    ],
    small: (r) => {
      const n = r.int(1, 7);
      const a = r.ints(n, 1, 5);
      return line(n) + row(r.next() < 0.3 ? a.sort((x, y) => x - y) : a);
    },
    tests: (r) => {
      const n = 30_000;
      const up = r.ints(n, 1, 1e6).sort((a, b) => a - b);
      const late = [...up];
      [late[29_000], late[29_900]] = [late[29_900]!, late[29_000]!];
      return [
        '1\n7\n',
        '2\n2 1\n',
        '2\n1 2\n',
        '6\n3 3 3 3 3 3\n',
        '7\n1 2 9 4 4 3 3\n',
        line(1000) + row(r.ints(1000, 1, 50)),
        line(n) + row(up),
        line(n) + row(late),
        line(n) + row(make(n, (i) => (i < 15_000 ? 1 : i % 2 ? 2 : 3))),
        line(n) + row(make(n, (i) => n - i)),
      ];
    },
    ref: String.raw`int n;
cin >> n;
vector<int> a(n), low(n + 1, INT_MAX);
for (auto &x : a) cin >> x;
for (int i = n - 1; i >= 0; i--) low[i] = min(low[i + 1], a[i]);
for (int i = 0; i < n; i++) if (low[i + 1] < a[i]) {
    int j = n - 1;
    while (a[j] != low[i + 1]) j--;
    swap(a[i], a[j]);
    break;
}
for (int i = 0; i < n; i++) cout << a[i] << (i + 1 < n ? ' ' : '\n');`,
  },
  {
    slug: 'the-four-dial-safe',
    title: 'The four-dial safe',
    level: 'medium',
    tags: ['meet in the middle', 'hash table', 'sorting'],
    text: String.raw`An old safe has four dials, and each dial has $n$ positions marked with numbers that may repeat. A setting chooses one position on every dial. The safe opens if the sum of the four chosen numbers is **divisible by** $m$.

How many of the $n^4$ settings open the safe?`,
    input: String.raw`The first line contains $n$ and $m$. Each of the next four lines contains the $n$ numbers of one dial.`,
    output: 'The number of settings that open the safe. Settings are different if they use another position on some dial, even if the numbers are equal.',
    limits: String.raw`- $1 \le n \le 600$
- $1 \le m \le 10^9$
- All numbers on the dials are between $0$ and $10^9$`,
    editorial: String.raw`Trying all settings means up to $1.3 \cdot 10^{11}$ sums. Split the dials into two halves instead: the first two dials give $n^2$ sums, the last two give another $n^2$. A setting opens the safe exactly when the two halves $x$ and $y$ satisfy $x + y \equiv 0 \pmod m$.

Reduce every half sum modulo $m$. For each remainder $x$ of the first half, the second half must have the remainder $(m - x) \bmod m$. So count the remainders of the first half in a hash map, or sort both lists and look the partner up, and add the counts. This takes $O(n^2)$ or $O(n^2 \log n)$ for $n^2 = 360\,000$ sums.

The remainder $0$ is the trap: its partner is $0$ and not $m$, so reduce once more. The answer can be as large as $600^4 \approx 1.3 \cdot 10^{11}$, for example with $m = 1$, so count in 64 bits. Fixing three dials and searching for the fourth takes $n^3$ lookups, which is too slow.`,
    solve: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const half = (from: number, sign: 1 | -1) => {
        const out = new Float64Array(n * n);
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) out[i * n + j] = (((v[from + i]! + v[from + n + j]!) % m) * sign + m) % m;
        return out.sort();
      };
      // Two sorted lists: multiply the sizes of equal groups.
      const [x, y] = [half(0, 1), half(2 * n, -1)];
      let total = 0;
      for (let i = 0, j = 0; i < x.length; ) {
        const value = x[i]!;
        let [a, b] = [0, 0];
        for (; x[i] === value; i++) a++;
        while (y[j]! < value) j++;
        for (; y[j] === value; j++) b++;
        total += a * b;
      }
      return String(total);
    },
    brute: (s) => {
      const [n, m, ...v] = nums(s) as [number, number, ...number[]];
      const go = (dial: number, sum: number): number => (dial === 4 ? Number(sum % m === 0) : v.slice(dial * n, dial * n + n).reduce((t, x) => t + go(dial + 1, sum + x), 0));
      return String(go(0, 0));
    },
    samples: [
      ['2 5\n1 2\n3 3\n0 4\n1 2\n', 'The sums $1 + 3 + 0 + 1$, $1 + 3 + 4 + 2$ and $2 + 3 + 4 + 1$ are divisible by 5, and each can use either 3.'],
      ['2 7\n0 7\n0 14\n0 0\n21 7\n', 'Every setting works.'],
    ],
    small: (r) => {
      const n = r.int(1, 4);
      return line(n, r.int(1, 12)) + rows(make(4, () => r.ints(n, 0, 15)));
    },
    tests: (r) => {
      const big = (n: number, m: number, hi: number) => line(n, m) + rows(make(4, () => r.ints(n, 0, hi)));
      return [
        '1 1000000000\n0\n0\n0\n0\n',
        '1 1000000000\n1000000000\n1000000000\n1000000000\n999999999\n',
        '1 1000000000\n250000000\n250000000\n250000000\n250000000\n',
        big(30, 7, 100),
        big(600, 1, 1e9),
        big(600, 1000, 1e9),
        big(600, 999_999_937, 1e9),
        big(600, 2000, 1000),
        line(600, 1_000_000_000) + rows(make(4, (d) => make(600, (i) => (d % 2 ? i * 1_000_000 : 999_000_000 - i * 1_000_000)))),
      ];
    },
    ref: String.raw`int n;
ll m;
cin >> n >> m;
vector<vector<ll>> d(4, vector<ll>(n));
for (auto &v : d) for (auto &x : v) cin >> x;
unordered_map<ll, ll> count;
count.reserve(2 * n * n);
for (ll a : d[0]) for (ll b : d[1]) count[(a + b) % m]++;
ll total = 0;
for (ll a : d[2]) for (ll b : d[3]) {
    auto it = count.find((m - (a + b) % m) % m);
    if (it != count.end()) total += it->second;
}
cout << total << '\n';`,
  },
  {
    slug: 'lights-on-the-facade',
    title: 'Lights on the facade',
    level: 'hard',
    tags: ['segment tree', 'data structures', 'sqrt decomposition'],
    text: String.raw`An artist uses the $n$ windows of a long office building as a display. Each window is lit or dark. One command names two windows $l$ and $r$, and **every** window from $l$ to $r$ changes its state: lit windows go dark and dark ones light up. The commands add up; nothing is reset in between.

After each command, the artist wants to know the length of the longest row of neighbouring lit windows.`,
    input: String.raw`The first line contains $n$ and $q$. The second line is a string of $n$ characters, \`1\` for a lit window and \`0\` for a dark one. Each of the next $q$ lines contains $l$ and $r$.`.replaceAll('\\`', '`'),
    output: 'After each command, one line with the length of the longest row of lit windows, `0` if all are dark.',
    limits: String.raw`- $1 \le n \le 10^5$
- $1 \le q \le 4 \cdot 10^4$
- $1 \le l \le r \le n$`,
    editorial: String.raw`Use a segment tree. For the lit windows of a segment, three numbers are enough to merge two neighbours: the longest lit row that starts at the left edge, the one that ends at the right edge, and the longest one anywhere. In a merge, the best row lies in the left part, in the right part, or is the right row of the left part joined to the left row of the right part. If a part is completely lit, its edge row grows into the other part.

A flip destroys this information, because the lit rows say nothing about the dark ones. The idea is to store the same three numbers **for the dark windows as well**. Flipping a segment then simply exchanges the two triples, in constant time, and a lazy mark passes the flip on to the children later. Two flips cancel, so the mark is a bit that is toggled.

Each command touches $O(\log n)$ nodes, and the answer is the best lit row of the root. The total is $O((n + q) \log n)$. Changing the windows one by one takes $4 \cdot 10^9$ steps.`,
    solve: (s) => {
      const [head, state, ...cmds] = s.trim().split('\n') as [string, string, ...string[]];
      const n = nums(head)[0]!;
      const B = 300;
      const m = Math.ceil(n / B);
      const lit = Uint8Array.from(state, Number);
      const flip = new Uint8Array(m);
      // For each block and stored state: longest prefix, suffix and row anywhere.
      const info = new Int32Array(m * 6);
      const build = (b: number) => {
        const [from, to] = [b * B, Math.min(n, b * B + B)];
        for (const v of [0, 1]) {
          let [run, best, pre] = [0, 0, -1];
          for (let i = from; i < to; i++) {
            if (lit[i] === v) run++;
            else {
              if (pre < 0) pre = run;
              run = 0;
            }
            if (run > best) best = run;
          }
          info[b * 6 + v * 3] = pre < 0 ? run : pre;
          info[b * 6 + v * 3 + 1] = run;
          info[b * 6 + v * 3 + 2] = best;
        }
      };
      for (let b = 0; b < m; b++) build(b);
      return cmds
        .map((c) => {
          const [l, r] = nums(c) as [number, number];
          for (let i = l - 1; i < r; ) {
            const b = Math.floor(i / B);
            if (i === b * B && i + B <= r) {
              flip[b]! ^= 1;
              i += B;
            } else {
              const end = Math.min(r, b * B + B);
              for (; i < end; i++) lit[i]! ^= 1;
              build(b);
            }
          }
          let [run, best] = [0, 0];
          for (let b = 0; b < m; b++) {
            const at = b * 6 + (1 - flip[b]!) * 3;
            best = Math.max(best, run + info[at]!, info[at + 2]!);
            const size = Math.min(n, b * B + B) - b * B;
            run = info[at] === size ? run + size : info[at + 1]!;
          }
          return best;
        })
        .join('\n');
    },
    brute: (s) => {
      const [, state, ...cmds] = s.trim().split('\n') as [string, string, ...string[]];
      const w = [...state].map(Number);
      return cmds
        .map((c) => {
          const [l, r] = nums(c) as [number, number];
          for (let i = l - 1; i < r; i++) w[i] = 1 - w[i]!;
          return Math.max(...w.join('').split('0').map((x) => x.length));
        })
        .join('\n');
    },
    samples: [
      ['8 3\n01100111\n3 5\n1 1\n1 8\n', 'The display becomes `01011111`, then `11011111`, then `00100000`.'],
      ['3 2\n111\n1 3\n2 2\n'],
    ],
    small: (r) => {
      const [n, q] = [r.int(1, 10), r.int(1, 8)];
      return line(n, q) + r.string(n, '01') + '\n' + rows(make(q, () => r.ints(2, 1, n).sort((a, b) => a - b)));
    },
    tests: (r) => {
      const big = (n: number, q: number, start: string, f: () => [number, number]) => `${n} ${q}\n${start}\n${rows(make(q, () => f().sort((a, b) => a - b)))}`;
      const n = 100_000;
      return [
        '1 2\n0\n1 1\n1 1\n',
        '4 2\n0110\n1 4\n2 3\n',
        big(100, 100, r.string(100, '01'), () => [r.int(1, 100), r.int(1, 100)]),
        big(1000, 3000, '1'.repeat(1000), () => {
          const x = r.int(1, 1000);
          return [x, x];
        }),
        big(n, 5000, '0'.repeat(n), () => [r.int(1, n), r.int(1, n)]),
        big(n, 10, '01'.repeat(n / 2), () => [r.int(1, 10), r.int(n - 10, n)]),
        big(n, 40_000, '1'.repeat(n), () => [r.int(1, 30_000), r.int(70_000, n)]),
      ];
    },
    helpers: String.raw`struct Node { int pre[2], suf[2], best[2], len; bool flip; } t[1 << 18];
string s;
void pull(int v) {
    Node &a = t[2 * v], &b = t[2 * v + 1], &c = t[v];
    c.len = a.len + b.len;
    for (int k : {0, 1}) {
        c.pre[k] = a.pre[k] == a.len ? a.len + b.pre[k] : a.pre[k];
        c.suf[k] = b.suf[k] == b.len ? b.len + a.suf[k] : b.suf[k];
        c.best[k] = max({a.best[k], b.best[k], a.suf[k] + b.pre[k]});
    }
}
void turn(int v) {
    swap(t[v].pre[0], t[v].pre[1]);
    swap(t[v].suf[0], t[v].suf[1]);
    swap(t[v].best[0], t[v].best[1]);
    t[v].flip ^= 1;
}
void build(int v, int l, int r) {
    if (l == r) {
        int k = s[l] - '0';
        t[v].len = 1;
        t[v].pre[k] = t[v].suf[k] = t[v].best[k] = 1;
        return;
    }
    int m = (l + r) / 2;
    build(2 * v, l, m), build(2 * v + 1, m + 1, r);
    pull(v);
}
void update(int v, int l, int r, int a, int b) {
    if (b < l || r < a) return;
    if (a <= l && r <= b) return turn(v);
    if (t[v].flip) turn(2 * v), turn(2 * v + 1), t[v].flip = false;
    int m = (l + r) / 2;
    update(2 * v, l, m, a, b), update(2 * v + 1, m + 1, r, a, b);
    pull(v);
}`,
    ref: String.raw`int n, q;
cin >> n >> q >> s;
build(1, 0, n - 1);
while (q--) {
    int l, r;
    cin >> l >> r;
    update(1, 0, n - 1, l - 1, r - 1);
    cout << t[1].best[1] << '\n';
}`,
  },
];
