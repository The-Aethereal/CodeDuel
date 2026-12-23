'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { subscribeTick, tickNow } from './clock';

/** Server-corrected time, ticking. Returns 0 until the first subscription (and on the server). */
export function useServerNow(intervalMs = 250, enabled = true): number {
  const subscribe = useCallback(
    (cb: () => void) => {
      if (!enabled) return () => {};
      const stop = subscribeTick(intervalMs, cb);
      cb();
      return stop;
    },
    [intervalMs, enabled],
  );
  return useSyncExternalStore(
    subscribe,
    () => tickNow(intervalMs),
    () => 0,
  );
}
