'use client';

import { useCallback, useSyncExternalStore } from 'react';

export function useMedia(query: string, serverValue = false): boolean {
  const subscribe = useCallback(
    (cb: () => void) => {
      const m = window.matchMedia(query);
      m.addEventListener('change', cb);
      return () => m.removeEventListener('change', cb);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => serverValue,
  );
}
export const useReducedMotion = () => useMedia('(prefers-reduced-motion: reduce)');
