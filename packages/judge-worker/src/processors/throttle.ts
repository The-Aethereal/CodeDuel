export interface Throttled<T> {
  /** Delivers at once if the last delivery is long enough ago, otherwise keeps only the newest value. */
  push(value: T): void;
  /** Delivers whatever is still held back. */
  flush(): void;
}

export function throttle<T>(intervalMs: number, deliver: (value: T) => void): Throttled<T> {
  let held: { value: T } | null = null;
  let timer: NodeJS.Timeout | null = null;
  let last = -Infinity;

  const flush = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    if (!held) return;
    const { value } = held;
    held = null;
    last = Date.now();
    deliver(value);
  };
  return {
    flush,
    push(value) {
      held = { value };
      const wait = last + intervalMs - Date.now();
      if (wait <= 0) flush();
      else timer ??= setTimeout(flush, wait);
    },
  };
}
