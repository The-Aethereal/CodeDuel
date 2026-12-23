import type { DuelTimelineEvent } from '@codeduel/shared';

/** Last frame at or before `at`, by binary search; -1 before the first one. */
export function frameAt(frames: readonly { at_ms: number }[], at: number): number {
  let lo = 0;
  let hi = frames.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (frames[mid]!.at_ms <= at) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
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
export const scoreAt = (steps: readonly ScorePoint[], at: number) => steps[Math.max(0, frameAt(steps.map((s) => ({ at_ms: s.at })), at))]!;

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
