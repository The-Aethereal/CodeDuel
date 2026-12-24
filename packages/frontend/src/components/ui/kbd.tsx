'use client';

import { displayKeys, SHORTCUTS, type ShortcutId } from '@/lib/shortcuts';
import { useIsMac } from '@/lib/use-shortcut';
import { cn } from '@/lib/cn';

export function Kbd({ id, className }: { id: ShortcutId; className?: string }) {
  const steps = displayKeys(SHORTCUTS[id].keys, useIsMac());
  return (
    <kbd className={cn('kbd', className)}>
      {steps.map((chord, i) => (
        <span key={i} className="kbd-step">
          {i > 0 && <span className="kbd-then">then</span>}
          {chord.map((k) => (
            <span key={k} className="kbd-key">
              {k}
            </span>
          ))}
        </span>
      ))}
    </kbd>
  );
}
