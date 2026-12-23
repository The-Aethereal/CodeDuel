'use client';

import type { DuelView } from '@codeduel/shared';
import { useEffect } from 'react';
import { Fencers } from '@/components/fencers';
import { Rating } from '@/components/player';
import { capitalize, youFirst } from '@/lib/format';
import { useServerNow } from '@/lib/use-now';

/** The referee's calls in fencing, which happen to be a countdown. */
const call = (s: number) => (s > 3 ? 'En garde' : s > 0 ? 'Pr\u00eats' : 'Allez');

export function Countdown({ view, meId, onDue }: { view: DuelView; meId: string | null; onDue: () => void }) {
  const now = useServerNow(100);
  const left = view.starts_at && now ? Date.parse(view.starts_at) - now : null;
  const seconds = left === null ? null : Math.max(0, Math.ceil(left / 1000));
  const due = left !== null && left <= 0;
  useEffect(() => {
    if (!due) return;
    // The server normally announces the start. Ask as well, in case that message was lost.
    const t = setInterval(onDue, 800);
    return () => clearInterval(t);
  }, [due, onDue]);
  const [a, b] = youFirst(view.players, meId);
  return (
    <div className="flex flex-1 flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-[640px]">
        <Fencers still className="text-[7.5px] min-[420px]:text-[9px] sm:text-[10.4px]" />
        <div className="mt-2 border-t-2 border-line-strong" />
        <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-start gap-4">
          <div>
            <p className="truncate font-semibold text-you">{a?.username}</p>
            {a && <Rating rating={a.rating} rd={a.rd} showTier className="text-sm" />}
          </div>
          <div className="text-center">
            <p aria-hidden className="num text-4xl font-semibold leading-none">
              {seconds ?? ''}
            </p>
            <p className="mt-1.5 text-sm text-muted" role="status">
              {seconds === null ? '' : call(seconds)}
            </p>
          </div>
          <div className="text-right">
            <p className="truncate font-semibold text-opp">{b?.username}</p>
            {b && <Rating rating={b.rating} rd={b.rd} showTier className="text-sm" />}
          </div>
        </div>
        <p className="mt-8 text-sm text-muted">
          {capitalize(view.difficulty)} problem, <span className="num">{view.duration_mins}</span> minutes, {view.rated ? 'rated' : 'casual'}. The first accepted solution submitted wins. If time runs out, it is a draw.
        </p>
      </div>
    </div>
  );
}
