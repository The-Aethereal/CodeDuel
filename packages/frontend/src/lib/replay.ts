import type { DuelTimelineEvent } from '@codeduel/shared';

/** Last frame at or before `at`, by binary search; -1 before the first one. */
function lastAt<T>(frames: readonly T[], at: number, time: (frame: T) => number): number {
  let lo = 0;
  let hi = frames.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (time(frames[mid]!) <= at) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
}

export const frameAt = (frames: readonly { at_ms: number }[], at: number) =>
  lastAt(frames, at, (f) => f.at_ms);

/** A verdict can arrive after the duel clock stops. Keep it reachable on both charts. */
export function replayEnd(elapsed: number, timeline: readonly DuelTimelineEvent[]) {
  return timeline.reduce((end, event) => Math.max(end, event.at_ms), Math.max(1000, elapsed));
}

export function parseMoment(t: string | string[] | undefined): number | undefined {
  if (typeof t !== 'string' || !/^\d{1,10}$/.test(t)) return undefined;
  return Number(t);
}

export function adjacentVerdict(events: readonly number[], at: number, dir: 1 | -1, end: number) {
  return dir === 1
    ? events.find((t) => t > at) ?? end
    : events.findLast((t) => t < at) ?? 0;
}

/** Use the actual tap position. Touch screens may never have delivered a hover. */
export function chartTime(x: number, plotWidth: number, end: number) {
  return Math.round(Math.min(1, Math.max(0, x / Math.max(1, plotWidth))) * end);
}

export interface ScorePoint {
  at: number;
  passed: number;
  total: number;
}
/** Best score so far for one player, as steps. Duels are decided by the best attempt, not the last. */
export function scoreSteps(timeline: readonly DuelTimelineEvent[], userId: string): ScorePoint[] {
  const out: ScorePoint[] = [{ at: 0, passed: 0, total: 0 }];
  for (const e of timeline) {
    if (e.type !== 'judged' || e.user_id !== userId || e.passed_tests === undefined) continue;
    const last = out.at(-1)!;
    const total = e.total_tests ?? last.total;
    if (e.passed_tests > last.passed) out.push({ at: e.at_ms, passed: e.passed_tests, total });
    else last.total = Math.max(last.total, total);
  }
  return out;
}
export const scoreAt = (steps: readonly ScorePoint[], at: number) => steps[Math.max(0, lastAt(steps, at, (s) => s.at))]!;

/** Spans during which a player was offline. An unanswered drop runs to the end. */
export function offlineSpans(timeline: readonly DuelTimelineEvent[], userId: string, end: number): [number, number][] {
  const spans: [number, number][] = [];
  let since: number | null = null;
  for (const e of timeline) {
    if (e.user_id !== userId) continue;
    if (e.type === 'disconnected') since ??= e.at_ms;
    if (e.type === 'reconnected' && since !== null) {
      spans.push([since, e.at_ms]);
      since = null;
    }
  }
  if (since !== null) spans.push([since, end]);
  return spans;
}
