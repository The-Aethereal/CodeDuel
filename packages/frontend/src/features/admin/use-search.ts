'use client';

import { useEffect, useState } from 'react';

/** Text as typed, plus the value that settles 200 ms later. */
export function useDebounced(text: string, ms = 200): string {
  const [value, setValue] = useState(text);
  useEffect(() => {
    const t = setTimeout(() => setValue(text), ms);
    return () => clearTimeout(t);
  }, [text, ms]);
  return value;
}
