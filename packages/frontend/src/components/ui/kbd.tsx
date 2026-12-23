'use client';

import { displayKeys, SHORTCUTS, type ShortcutId } from '@/lib/shortcuts';
import { useIsMac } from '@/lib/use-shortcut';
import { cn } from '@/lib/cn';

export function Kbd({ id, className }: { id: ShortcutId; className?: string }) {
  const steps = displayKeys(SHORTCUTS[id].keys, useIsMac());
  return (
    <kbd className={cn('inline-flex items-center gap-1 font-mono text-2xs leading-none', className)}>
      {steps.map((chord, i) => (
        <span key={i} className="inline-flex items-center gap-0.5">
          {i > 0 && <span className="px-0.5 font-sans opacity-70">then</span>}
          {chord.map((k) => (
            <span key={k} className="inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-sm border border-current/25 px-1">
              {k}
            </span>
          ))}
        </span>
      ))}
    </kbd>
  );
}
