import { expect, it } from 'vitest';
import type { DuelTimelineEvent } from '@codeduel/shared';
import { adjacentVerdict, chartTime, parseMoment, replayEnd, frameAt, offlineSpans, scoreAt, scoreSteps } from './replay';

const timeline: DuelTimelineEvent[] = [
  { at_ms: 0, user_id: null, type: 'started' },
  { at_ms: 100, user_id: 'a', type: 'judged', passed_tests: 4, total_tests: 10 },
  { at_ms: 200, user_id: 'a', type: 'judged', passed_tests: 2, total_tests: 10 },
  { at_ms: 250, user_id: 'b', type: 'disconnected' },
  { at_ms: 300, user_id: 'a', type: 'judged', passed_tests: 10, total_tests: 10 },
  { at_ms: 350, user_id: 'b', type: 'reconnected' },
  { at_ms: 400, user_id: 'b', type: 'disconnected' },
];

it('finds the frame in force at a time', () => {
  const frames = [{ at_ms: 10 }, { at_ms: 20 }, { at_ms: 30 }];
  expect([0, 10, 25, 99].map((t) => frameAt(frames, t))).toEqual([-1, 0, 1, 2]);
});
it('keeps the best score', () => {
  const steps = scoreSteps(timeline, 'a');
  expect(steps.map((s) => s.passed)).toEqual([0, 4, 10]);
  expect(scoreAt(steps, 299).passed).toBe(4);
  expect(scoreAt(steps, 300).passed).toBe(10);
});
it('collects offline spans, closing the last at the end', () => {
  expect(offlineSpans(timeline, 'b', 500)).toEqual([
    [250, 350],
    [400, 500],
  ]);
});

it('does not skip adjacent verdicts or get stuck on ties', () => {
  const events = [30, 31, 31, 40];
  expect(adjacentVerdict(events, 30, 1, 500)).toBe(31);
  expect(adjacentVerdict(events, 31, -1, 500)).toBe(30);
  expect(adjacentVerdict(events, 31, 1, 500)).toBe(40);
  expect(adjacentVerdict(events, 40, 1, 500)).toBe(500);
  expect(adjacentVerdict([], 250, -1, 500)).toBe(0);
  expect(frameAt([{ at_ms: 1 }, { at_ms: 1 }], 1)).toBe(1);
});

it('keeps late verdicts reachable and clamps taps outside the plot', () => {
  const end = replayEnd(1000, [{ at_ms: 1500, type: 'judged', user_id: 'a' }]);
  expect(end).toBe(1500);
  expect([-4, 0, 50, 100, 110].map((x) => chartTime(x, 100, end))).toEqual([0, 0, 750, 1500, 1500]);
});

it('only accepts a single unsigned millisecond timestamp', () => {
  expect(parseMoment('0')).toBe(0);
  expect(parseMoment('32001')).toBe(32001);
  for (const t of [undefined, ['12'], '', '-1', '3e2', '0.1', '99999999999']) {
    expect(parseMoment(t)).toBeUndefined();
  }
});
