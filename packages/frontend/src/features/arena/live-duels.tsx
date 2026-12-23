'use client';

import { Eye } from '@phosphor-icons/react';
import type { LiveDuel } from '@codeduel/shared';
import Link from 'next/link';
import { Piste } from '@/components/piste';
import { Skeleton } from '@/components/ui/states';
import { formatClock, formatRating } from '@/lib/format';
import { useServerNow } from '@/lib/use-now';

export function LiveDuelRow({ duel, now }: { duel: LiveDuel; now: number }) {
  const [a, b] = duel.players;
  const total = Math.max(a?.total_tests ?? 0, b?.total_tests ?? 0);
  return (
    <li>
      <Link href={`/duels/${duel.code}`} className="grid grid-cols-[1fr_auto_1fr] items-center gap-x-3 gap-y-1.5 px-2 py-2.5 hover:bg-hover sm:grid-cols-[150px_minmax(0,1fr)_150px_84px]">
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium text-you">{a?.username}</span>
          <span className="num text-xs text-muted">{a && formatRating(a.rating)}</span>
        </span>
        <span className="order-last col-span-3 min-w-0 sm:order-none sm:col-span-1">
          <Piste size="sm" total={total} left={a?.passed_tests ?? 0} right={b?.passed_tests ?? 0} leftName={a?.username ?? ''} rightName={b?.username ?? ''} />
          <span className="mt-1 flex justify-between gap-3 text-2xs text-faint">
            <span className="num">{a?.passed_tests}</span>
            <span className="truncate">{duel.problem_title}</span>
            <span className="num">{b?.passed_tests}</span>
          </span>
        </span>
        <span className="num text-center text-sm sm:hidden">{now ? formatClock(Date.parse(duel.ends_at) - now) : ''}</span>
        <span className="min-w-0 text-right">
          <span className="block truncate text-sm font-medium text-opp">{b?.username}</span>
          <span className="num text-xs text-muted">{b && formatRating(b.rating)}</span>
        </span>
        <span className="hidden text-right sm:block">
          <span className="num block text-sm">{now ? formatClock(Date.parse(duel.ends_at) - now) : '--:--'}</span>
          <span className="flex items-center justify-end gap-1 text-xs text-faint">
            <Eye size={12} />
            <span className="num">{duel.spectators}</span>
          </span>
        </span>
      </Link>
    </li>
  );
}

export function LiveDuelList({ duels }: { duels: LiveDuel[] }) {
  const now = useServerNow(1000, duels.length > 0);
  return (
    <ul className="divide-y divide-line border-y border-line">
      {duels.map((d) => (
        <LiveDuelRow key={d.code} duel={d} now={now} />
      ))}
    </ul>
  );
}

export function LiveDuelSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading live duels" className="divide-y divide-line border-y border-line">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="grid h-[62px] grid-cols-[1fr_2fr_1fr] items-center gap-4 px-2">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-2" />
          <Skeleton className="ml-auto h-3 w-16" />
        </div>
      ))}
    </div>
  );
}
