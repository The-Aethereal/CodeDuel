import type { SubmissionStatus } from '@codeduel/shared';

/**
 * Content for the previews. Players, ratings, records, problem texts and solutions come from the
 * project's own seed data. Live duels, queue sizes and the course of the two bouts are staged.
 */
export const ME = { name: 'parry_queen', rating: 1458, rd: 136 };
export const RIVAL = { name: 'riposte', rating: 1366, rd: 121 };

export const LADDER = [
  { rank: 1, name: 'parry_queen', rating: 1458, rd: 136, w: 11, l: 2, prov: true },
  { rank: 2, name: 'riposte', rating: 1366, rd: 121, w: 9, l: 5, prov: true },
  { rank: 3, name: 'nullbyte', rating: 1328, rd: 111, w: 15, l: 5, prov: true },
  { rank: 4, name: 'segfault_sam', rating: 1186, rd: 125, w: 5, l: 7, prov: true },
  { rank: 5, name: 'amortized', rating: 1091, rd: 101, w: 8, l: 13, prov: false },
  { rank: 6, name: 'big_o_no', rating: 1080, rd: 114, w: 6, l: 8, prov: true },
  { rank: 7, name: 'lazy_prop', rating: 1010, rd: 130, w: 3, l: 10, prov: true },
  { rank: 8, name: 'tle_again', rating: 885, rd: 120, w: 3, l: 10, prov: true },
];

export const LIVE = [
  { code: 'K7QX2M', a: 'nullbyte', ar: 1328, b: 'segfault_sam', br: 1186, l: 14, r: 9, total: 20, title: 'The filter chain', left: 734, watching: 6 },
  { code: 'R4TD9W', a: 'amortized', ar: 1091, b: 'big_o_no', br: 1080, l: 11, r: 13, total: 17, title: 'Courier between salles', left: 1291, watching: 2 },
  { code: 'M2HV8C', a: 'lazy_prop', ar: 1010, b: 'tle_again', br: 885, l: 3, r: 0, total: 22, title: 'A suitcase within limits', left: 1608, watching: 0 },
];

export const SITUATIONS = [
  { left: 13, right: 8, title: 'Race from your own end', text: 'You both solve the same problem. Your passed tests fill the strip from the left, your opponent\u2019s from the right.' },
  { left: 18, right: 15, title: 'Cross in the middle', text: 'Shared cells have been passed by both of you. The strip keeps your best attempt, so a worse one later never sets you back.' },
  { left: 24, right: 15, title: 'Reach the far end', text: 'Only a full strip wins. If you both get there, the solution submitted first takes it. If the clock runs out, it is a draw.' },
];

export const JUDGING = [
  ['Isolated', 'Every submission runs in its own container with no network and a read-only file system. The container is thrown away afterwards.'],
  ['Test by test', 'Results stream in as each test finishes. You see where a solution breaks before the rest has run.'],
  ['Shown, not told', 'On sample tests you get a line-by-line diff with spaces made visible. Hidden tests show verdict, time and memory only.'],
  ['Replayed', 'Your editor is saved every 4 seconds during a duel. Afterwards you can watch both sides type, in step with the score.'],
] as const;

export const PROBLEM = {
  title: 'Exact change at the armoury',
  difficulty: 'medium' as const,
  timeMs: 1500,
  memoryMb: 256,
  total: 18,
  samples: [
    { input: '3 6\n1 3 4', output: '2', note: '3 + 3 beats 4 + 1 + 1.' },
    { input: '2 7\n2 4', output: '-1', note: '' },
  ],
};

export const DRAFT = `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    int n, x;
    cin >> n >> x;
    vector<int> d(x + 1, 1e9);
    d[0] = 0;  // paying nothing takes no coins

    while (n--) {
        int c;
        cin >> c;
        for (int v = c; v <= x; v++)
            d[v] = min(d[v], d[v - c] + 1);
    }

    cout << (d[x] >= 1e9 ? -1 : d[x]) << '\\n';
    return 0;
}
`;

export interface Attempt {
  at: number;
  side: 0 | 1;
  status: SubmissionStatus;
  passed: number;
}
export const RECAP = {
  code: 'DEG4VC',
  problem: 'No digit twice in a row',
  total: 17,
  mins: 30,
  elapsed: 831_000,
  date: '22 Dec 2026',
  players: [
    { name: 'parry_queen', before: 1445, after: 1458, attempts: 3, passed: 17, solved: 828_000, status: 'accepted' as SubmissionStatus, ms: 77, mb: 15.6 },
    { name: 'big_o_no', before: 1075, after: 1065, attempts: 3, passed: 15, solved: null, status: 'wrong_answer' as SubmissionStatus, ms: 157, mb: 16.1 },
  ],
  attempts: [
    { at: 200_000, side: 1, status: 'compile_error', passed: 0 },
    { at: 252_000, side: 0, status: 'wrong_answer', passed: 6 },
    { at: 400_000, side: 1, status: 'wrong_answer', passed: 9 },
    { at: 545_000, side: 0, status: 'time_limit_exceeded', passed: 14 },
    { at: 691_000, side: 1, status: 'wrong_answer', passed: 15 },
    { at: 829_000, side: 0, status: 'accepted', passed: 17 },
  ] as Attempt[],
};

export const SOLUTIONS = [
  `#include <bits/stdc++.h>
using namespace std;

int main() {
    int s;
    cin >> s;
    int len = 1;
    while ((len + 1) / 2 * 9 + len / 2 * 8 < s) len++;
    // Only the first digits can deviate from 9 and 8.
    int head = min(len, 3);
    int from = head == 1 ? 1 : head == 2 ? 10 : 100;
    string best;
    for (int x = from; x < from * 10; x++) {
        string p = to_string(x);
        int sum = 0;
        bool ok = true;
        for (int i = 0; i < head; i++) {
            sum += p[i] - '0';
            if (i && p[i] == p[i - 1]) ok = false;
        }
        if (ok && extend(p, sum, s, len)) { best = p; break; }
    }
    cout << best << '\\n';
}
`,
  `#include <bits/stdc++.h>
using namespace std;

int main() {
    int s;
    cin >> s;
    string out;
    int last = -1;
    // Fill from the right with the largest digit allowed.
    while (s > 0) {
        int d = min(9, s);
        if (d == last) d--;
        out += char('0' + d);
        last = d;
        s -= d;
    }
    reverse(out.begin(), out.end());
    cout << out << '\\n';
}
`,
];
