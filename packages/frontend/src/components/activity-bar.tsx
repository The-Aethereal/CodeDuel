'use client';

import { Sword, X } from '@phosphor-icons/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useActiveDuel, useQueueMutations, useQueueStatus } from '@/lib/queries';
import { formatClock, formatElapsed } from '@/lib/format';
import { useServerNow } from '@/lib/use-now';
import { IconButton } from './ui/button';

/** Follows you across pages while you wait for a match or have a duel going. */
export function ActivityIndicator() {
  const path = usePathname();
  const duel = useActiveDuel().data;
  const queue = useQueueStatus().data;
  const { leave } = useQueueMutations();
  const show = duel ?? (queue?.in_queue ? queue : null);
  const now = useServerNow(1000, !!show);
  if (duel && !path.startsWith(`/duels/${duel.code}`)) {
    // Away from the duel page nobody pushes the start to us, so go by the clock.
    const started = duel.phase === 'live' || (duel.phase === 'countdown' && now > 0 && !!duel.starts_at && now >= Date.parse(duel.starts_at));
    const running = started && duel.ends_at;
    return (
      <Link href={`/duels/${duel.code}`} className="flex h-7 items-center gap-2 rounded-md bg-you-wash px-2.5 text-xs text-you hover:bg-you-wash/80">
        <Sword size={14} />
        <span className="hidden sm:inline">{running ? 'Duel in progress' : duel.phase === 'countdown' ? 'Duel starting' : 'Your lobby is open'}</span>
        {running && now > 0 && <span className="num">{formatClock(Date.parse(duel.ends_at!) - now)}</span>}
      </Link>
    );
  }
  if (!duel && queue?.in_queue && path !== '/duels') {
    return (
      <span className="flex h-7 items-center gap-1 rounded-md bg-you-wash pl-2.5 text-xs text-you">
        <Link href="/duels" className="flex items-center gap-2">
          <i aria-hidden className="size-1.5 animate-blink rounded-full bg-you-mark" />
          <span className="hidden sm:inline">Finding a {queue.mode} match</span>
          {queue.joined_at && now > 0 && <span className="num">{formatElapsed(now - Date.parse(queue.joined_at))}</span>}
        </Link>
        <IconButton size="sm" label="Leave the queue" onClick={() => leave.mutate()}>
          <X size={12} />
        </IconButton>
      </span>
    );
  }
  return null;
}
