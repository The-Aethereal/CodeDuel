import { describe, expect, it } from 'vitest';
import { diffLine, diffOutputs, foldRows, lcsPairs, showWhitespace } from './diff';

describe('lcsPairs', () => {
  it('finds a longest common subsequence', () => {
    const pairs = lcsPairs([...'ABCBDAB'], [...'BDCABA']);
    expect(pairs).toHaveLength(4);
    for (let i = 1; i < pairs.length; i++) {
      expect(pairs[i]![0]).toBeGreaterThan(pairs[i - 1]![0]);
      expect(pairs[i]![1]).toBeGreaterThan(pairs[i - 1]![1]);
    }
  });
  it('stays fast on large inputs that share nothing', () => {
    const a = Array.from({ length: 20_000 }, (_, i) => `a${i}`);
    const b = Array.from({ length: 20_000 }, (_, i) => `b${i}`);
    const t = performance.now();
    expect(lcsPairs(a, b)).toEqual([]);
    expect(performance.now() - t).toBeLessThan(500);
  });
});

describe('diffOutputs', () => {
  it('ignores the final newline', () => {
    expect(diffOutputs('1\n2\n', '1\n2').every((r) => r.kind === 'same')).toBe(true);
  });
  it('marks a changed line and the token that changed', () => {
    const rows = diffOutputs('3 5 7\nok\n', '3 6 7\nok\n');
    expect(rows.map((r) => r.kind)).toEqual(['change', 'same']);
    expect(rows[0]!.expected!.segments.filter((s) => s.changed)).toEqual([{ text: '5', changed: true }]);
    expect(rows[0]!.actual!.segments.filter((s) => s.changed)).toEqual([{ text: '6', changed: true }]);
  });
  it('recognises whitespace-only differences', () => {
    expect(diffOutputs('1 2', '1  2 ').map((r) => r.kind)).toEqual(['space']);
  });
  it('reports missing and extra lines with their own numbers', () => {
    const rows = diffOutputs('a\nb\nc', 'a\nc\nd');
    expect(rows.map((r) => r.kind)).toEqual(['same', 'missing', 'same', 'extra']);
    expect(rows[1]!.expected!.no).toBe(2);
    expect(rows[3]!.actual!.no).toBe(3);
  });
  it('handles empty output', () => {
    expect(diffOutputs('1\n', '').map((r) => r.kind)).toEqual(['missing']);
    expect(diffOutputs('', '')).toEqual([]);
  });
});

it('folds long matching runs around a difference', () => {
  const lines = Array.from({ length: 50 }, (_, i) => String(i));
  const actual = lines.with(25, 'x');
  const folded = foldRows(diffOutputs(lines.join('\n'), actual.join('\n')));
  expect(folded.map((r) => r.kind)).toEqual(['skip', 'same', 'same', 'same', 'change', 'same', 'same', 'same', 'skip']);
  expect(folded[0]).toEqual({ kind: 'skip', count: 22 });
});

it('keeps unchanged parts of a line in one segment', () => {
  expect(diffLine('a b c', 'a b d').actual).toEqual([
    { text: 'a b ', changed: false },
    { text: 'd', changed: true },
  ]);
});

it('shows whitespace', () => {
  expect(showWhitespace('a b\tc')).toBe('a\u00b7b\u2192\tc');
});
