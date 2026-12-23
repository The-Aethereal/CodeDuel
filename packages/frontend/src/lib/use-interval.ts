'use client';

import { useEffect } from 'react';

export function useInterval(run: () => void, ms: number | null): void {
  useEffect(() => {
    if (ms === null) return;
    const t = setInterval(run, ms);
    return () => clearInterval(t);
  }, [run, ms]);
}
