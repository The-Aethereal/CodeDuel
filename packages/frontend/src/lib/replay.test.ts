import { expect, it } from 'vitest';
import type { DuelTimelineEvent } from '@codeduel/shared';
import { frameAt, offlineSpans, scoreAt, scoreSteps } from './replay';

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
