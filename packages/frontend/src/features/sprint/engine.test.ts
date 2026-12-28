import { expect, it } from 'vitest';
import { compare, dailySeed, deal, decodeChallenge, encodeChallenge, judge, LIMIT_MS, score } from './engine';
import { puzzles } from './puzzles';

it('deals the same five rounds to everyone on a date, which begins at their own midnight, with one counterexample each', () => {
  expect(dailySeed(new Date(2026, 11, 25, 0, 1))).toBe(20261225);
  // A v1 challenge must still work across releases.
  expect(deal(20261224).map((r) => [r.title, r.answer])).toEqual([
    ['Positive sum', 1], ['Strict order', 3], ['Longest run', 2], ['Zero-sum slice', 2], ['Inversion count', 1],
  ]);
  const seen = new Set<string>();
  for (let i = 0; i < 200; i++) {
    const rounds = deal(i * 11377);
    expect(new Set(rounds.map((r) => r.title)).size).toBe(5);
    for (const r of rounds) {
      seen.add(r.title);
      expect(new Set(r.choices.map(([input]) => JSON.stringify(input))).size).toBe(4);
      expect(r.choices.map(([, a, b]) => a !== b)).toEqual([0, 1, 2, 3].map((x) => x === r.answer));
    }
  }
  expect(seen.size).toBe(puzzles.length);
});

it('has six distinct fixtures and two failing examples per puzzle', () => {
  for (const puzzle of puzzles) {
    expect(puzzle.cases).toHaveLength(6);
    expect(new Set(puzzle.cases.map(([input]) => JSON.stringify(input))).size).toBe(6);
    expect(puzzle.cases.filter(([, expected, actual]) => expected !== actual)).toHaveLength(2);
  }
});

it('checks the deadline on the answer even if the timer was suspended', () => {
  const r = deal(42)[0]!;
  expect(judge(r, r.answer, LIMIT_MS - 1, true).time).toBe(2999);
  expect(judge(r, r.answer, LIMIT_MS, true)).toEqual({ pick: null, time: 3000 });
  expect(judge(r, r.answer, LIMIT_MS + 1, false)).toEqual({ pick: r.answer, time: 0 });
  expect(judge(r, (r.answer + 1) % 4, 50, true).time).toBe(3000);
});

it('ranks accuracy before time and gives no speed advantage for missing', () => {
  expect(score([10, 30, 3000])).toEqual({ hits: 2, cost: 3040 });
  expect(compare([2999, 2999], [0, 3000])).toBeGreaterThan(0);
  expect(compare([25, 75], [50, 50])).toBe(0);
  expect(compare([50, 51], [10, 90])).toBeLessThan(0);
});

it('rejects unsupported, incomplete and out-of-range challenge codes', () => {
  const race = { seed: 0xffffffff, times: [0, 1, 32, 2999, 3000] };
  expect(decodeChallenge(encodeChallenge(race).toUpperCase())).toEqual(race);
  for (const raw of [null, '', 'b2-1-0-1-2-3-4', 'b1-1-0', 'b1-zzzzzzz-0-0-0-0-0', 'b1-1-zzz-1-2-3-4', 'b1-1-1-2-3-4-5-6']) {
    expect(decodeChallenge(raw)).toBeNull();
  }
});
