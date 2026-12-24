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
      <Link href={`/duels/${duel.code}`}>
        <span className="live-player" data-side="you">
          <span className="name">{a?.username}</span>
          <span className="num muted">{a && formatRating(a.rating)}</span>
        </span>
        <span className="live-mid">
          <Piste total={total} left={a?.passed_tests ?? 0} right={b?.passed_tests ?? 0} leftName={a?.username ?? ''} rightName={b?.username ?? ''} />
          <span className="live-meta">
            <span className="num" aria-hidden>
              {a?.passed_tests}
            </span>
            <span className="live-title">{duel.problem_title}</span>
            <span className="num" aria-hidden>
              {b?.passed_tests}
            </span>
          </span>
        </span>
        <span className="live-player" data-side="opp">
          <span className="name">{b?.username}</span>
          <span className="num muted">{b && formatRating(b.rating)}</span>
        </span>
        <span className="live-end">
          <span className="num strong">{now ? formatClock(Date.parse(duel.ends_at) - now) : '--:--'}</span>
          <span className="watching muted">
            <Eye size={14} aria-hidden />
            <span className="num">{duel.spectators}</span>
            <span className="sr-only">watching</span>
          </span>
        </span>
      </Link>
    </li>
  );
}

export function LiveDuelList({ duels }: { duels: LiveDuel[] }) {
  const now = useServerNow(1000, duels.length > 0);
  return (
    <ul className="live">
      {duels.map((d) => (
        <LiveDuelRow key={d.code} duel={d} now={now} />
      ))}
    </ul>
  );
}

export function LiveDuelSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading live duels" className="live">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="live-loading">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-3.5" />
          <Skeleton className="ml-auto h-4 w-20" />
        </div>
      ))}
    </div>
  );
}
