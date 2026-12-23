import { createStore } from './external-store';

export interface ClockSample {
  sentAt: number;
  receivedAt: number;
  serverNow: number;
}

/**
 * Offset to add to the local clock to get server time. Each sample assumes the reply was made
 * halfway through the round trip; the median of the fastest half discards samples that sat in a queue.
 */
export function estimateOffset(samples: ClockSample[]): number | null {
  if (samples.length === 0) return null;
  const byRtt = [...samples].sort((a, b) => a.receivedAt - a.sentAt - (b.receivedAt - b.sentAt));
  const best = byRtt.slice(0, Math.max(1, Math.ceil(byRtt.length / 2)));
  const offsets = best.map((s) => s.serverNow - (s.sentAt + s.receivedAt) / 2).sort((a, b) => a - b);
  const mid = offsets.length >> 1;
  return offsets.length % 2 ? offsets[mid]! : (offsets[mid - 1]! + offsets[mid]!) / 2;
}

const offset = createStore(0);
let synced = false;

export function applySamples(samples: ClockSample[]): void {
  const value = estimateOffset(samples);
  if (value === null) return;
  synced = true;
  offset.set(value);
}
/** One-way hint from a payload. Less accurate than a round trip, so it never overrides one. */
export function hintServerTime(iso: string): void {
  if (!synced) offset.set(Date.parse(iso) - Date.now());
}

export const serverNow = () => Date.now() + offset.get();

/** Shared tick so ten countdowns on a page cost one timer and change on the same frame. */
const ticks = new Map<number, { listeners: Set<() => void>; now: number; timer: ReturnType<typeof setInterval> }>();
export function subscribeTick(intervalMs: number, listener: () => void): () => void {
  let t = ticks.get(intervalMs);
  if (!t) {
    const entry = {
      listeners: new Set<() => void>(),
      now: serverNow(),
      timer: setInterval(() => {
        entry.now = serverNow();
        for (const l of [...entry.listeners]) l();
      }, intervalMs),
    };
    ticks.set(intervalMs, (t = entry));
  }
  const entry = t;
  entry.listeners.add(listener);
  return () => {
    entry.listeners.delete(listener);
    if (entry.listeners.size === 0) {
      clearInterval(entry.timer);
      ticks.delete(intervalMs);
    }
  };
}
export const tickNow = (intervalMs: number) => ticks.get(intervalMs)?.now ?? 0;
