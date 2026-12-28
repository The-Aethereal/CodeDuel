'use client';

import type { DuelView } from '@codeduel/shared';
import { useEffect } from 'react';
import { Digits } from '@/components/digits';
import { Epee } from '@/components/epee';
import { Piste } from '@/components/piste';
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
  // The blades close in second by second and all but touch at the start.
  const reach = 0.485 - Math.min(8, seconds ?? 8) * 0.026;
  return (
    <div className="onguard">
      <div className="onguard-count" data-due={due || undefined}>
        <p aria-hidden className="onguard-number">
          {seconds === null ? '' : <Digits value={String(seconds)} />}
        </p>
        <p className="onguard-call" role="status">
          {seconds === null ? '' : call(seconds)}
        </p>
      </div>
      <div className="engagement">
        <div className="lane">
          <Epee side="you" reach={reach} />
          <Epee side="opp" reach={reach} />
        </div>
        <Piste size="lg" left={0} right={0} />
      </div>
      <div className="onguard-names">
        {[a, b].map(
          (p, i) =>
            p && (
              <div key={p.id} className="seat" data-side={i ? 'opp' : 'you'}>
                <span className="name">{p.username}</span>
                {p.ghost ? <span className="muted">Whose it is shows with the problem</span> : <Rating rating={p.rating} rd={p.rd} showTier />}
              </div>
            ),
        )}
      </div>
      <p className="onguard-terms">
        {capitalize(view.difficulty)} problem, <span className="num">{view.duration_mins}</span> minutes,{' '}
        {view.solo
          ? b
            ? 'against a recording. Whoever has the accepted solution after less time wins. Your rating does not change.'
            : 'on your own. Your rating does not change.'
          : `${view.rated ? 'rated' : 'casual'}. The first accepted solution submitted wins. If time runs out, it is a draw.`}
      </p>
    </div>
  );
}
