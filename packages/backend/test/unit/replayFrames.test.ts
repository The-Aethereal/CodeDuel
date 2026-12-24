import { expect, it } from 'vitest';
import { selectFrameIds } from '../../src/modules/replayFrames';

const track = (user_id: string, start: number, sizes: number[]) =>
  sizes.map((bytes, i) => ({ id: BigInt(start + i), user_id, bytes }));

it('keeps all frames at the exact budget and handles no recordings', () => {
  expect(selectFrameIds([], 0)).toEqual([]);
  expect(selectFrameIds(track('a', 1, [0, 5, 10]), 15)).toEqual([1n, 2n, 3n]);
});

it('retains the last edit and even a single-frame opponent', () => {
  const frames = [...track('a', 1, [1, 1, 1, 1, 1]), ...track('b', 6, [1])];
  expect(selectFrameIds(frames, 4)).toEqual([1n, 3n, 5n, 6n]);
});

it('keeps sampling other gaps when a large middle frame would exceed the budget', () => {
  const frames = [...track('a', 1, [1, 2, 50, 2, 1]), ...track('b', 6, [1, 2, 1])];
  expect(selectFrameIds(frames, 10)).toEqual([1n, 2n, 4n, 5n, 6n, 7n, 8n]);
});

it('shares the first interior samples across both tracks', () => {
  const frames = [...track('a', 1, [1, 1, 1, 1, 1]), ...track('b', 6, [1, 1, 1, 1, 1])];
  expect(selectFrameIds(frames, 6)).toEqual([1n, 3n, 5n, 6n, 8n, 10n]);
});
