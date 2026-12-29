import { expect, it } from 'vitest';
import { formatClock, formatDelta, formatOpening, safeNext } from './format';

it('formats countdowns so zero means over', () => {
  expect(formatClock(900)).toBe('0:01');
  expect(formatClock(0)).toBe('0:00');
  expect(formatClock(3_725_000)).toBe('1:02:05');
  expect(formatClock(-50)).toBe('0:00');
});
it('says when something opens in the reader’s own time', () => {
  const at = new Date(2026, 11, 30).getTime(); // a Wednesday, local midnight
  expect(formatOpening(at, at - 21 * 3_600_000)).toBe('Wednesday at 00:00 your time, in 21 hours');
  expect(formatOpening(at, at - 61_000)).toBe('Wednesday at 00:00 your time, in 1 minute');
});
it('signs rating changes', () => {
  expect([12.4, -7.6, 0.2].map(formatDelta)).toEqual(['+12', '\u22128', '\u00b10']);
});
it('only follows same-origin redirects', () => {
  expect(safeNext('/duels/ABC234?x=1')).toBe('/duels/ABC234?x=1');
  for (const bad of ['//evil.example', '/\\evil.example', 'https://evil.example', 'javascript:alert(1)', '', null]) {
    expect(safeNext(bad)).toBe('/problems');
  }
});
