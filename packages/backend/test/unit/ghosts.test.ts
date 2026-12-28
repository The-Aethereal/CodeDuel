import { ghostUntil, nextGhostMove, type GhostMove } from '@codeduel/server-kit';
import { describe, expect, it } from 'vitest';

const move = (submitted_ms: number, judged_ms: number, status: GhostMove['status'], passed_tests: number): GhostMove =>
  ({ id: `${submitted_ms}`, submitted_ms, judged_ms, status, passed_tests, total_tests: 9 });
const moves = [move(1_000, 3_000, 'wrong_answer', 4), move(5_000, 8_000, 'accepted', 9)];
const shown = (at: number) => ghostUntil(moves, at).map((m) => [m.status, m.passed_tests]);

describe('a recording', () => {
  it('shows each submission when it was made and its verdict when it came, to the millisecond', () => {
    expect(shown(999)).toEqual([]);
    expect(shown(1_000)).toEqual([['running', 0]]);
    expect(shown(2_999)).toEqual([['running', 0]]);
    expect(shown(3_000)).toEqual([['wrong_answer', 4]]);
    expect(shown(7_999)).toEqual([['wrong_answer', 4], ['running', 0]]);
    expect(shown(8_000)).toEqual([['wrong_answer', 4], ['accepted', 9]]);
  });
  it('knows when it moves next', () => {
    expect([0, 1_000, 3_000, 5_000, 7_999, 8_000].map((at) => nextGhostMove(moves, at))).toEqual([1_000, 3_000, 5_000, 8_000, 8_000, null]);
    expect(nextGhostMove([], 0)).toBeNull();
  });
});
