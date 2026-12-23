import { describe, expect, it } from 'vitest';
import { pisteCells, pisteTotal } from './piste';

const draw = (...args: Parameters<typeof pisteCells>) =>
  pisteCells(...args)
    .map((c) => (c.left && c.right ? 'x' : c.left ? 'L' : c.right ? 'R' : '.'))
    .join('');

describe('pisteCells', () => {
  it('fills from both ends', () => expect(draw(10, 3, 2)).toBe('LLL.....RR'));
  it('marks tests both players passed as contested', () => expect(draw(10, 7, 6)).toBe('LLLLxxxRRR'));
  it('handles a finished side', () => expect(draw(4, 4, 0)).toBe('LLLL'));
  it('clamps nonsense', () => expect(draw(3, 9, -2)).toBe('LLL'));
  it('is empty without tests', () => expect(draw(0, 0, 0)).toBe(''));
  it('groups large suites and never shows a premature full strip', () => {
    expect(draw(200, 199, 0, 10)).toBe('LLLLLLLLL.');
    expect(draw(200, 200, 0, 10)).toBe('LLLLLLLLLL');
    expect(draw(200, 1, 1, 10)).toBe('L........R');
  });
});

it('falls back to a neutral strip while the test count is unknown', () => {
  expect(pisteTotal(0, undefined)).toBe(12);
  expect(pisteTotal(0, 30)).toBe(30);
});
