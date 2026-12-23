'use client';

import type { DuelView } from '@codeduel/shared';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Piste } from '@/components/piste';
import { Button, ButtonLink } from '@/components/ui/button';
import { InlineError } from '@/components/ui/states';
import { formatDelta, formatRating } from '@/lib/format';
import { duelAction } from '@/lib/queries';

export function resultText(view: DuelView, meId: string | null): { title: string; reason: string } {
  const winner = view.players.find((p) => p.id === view.winner_id);
  const loser = view.players.find((p) => p.id !== view.winner_id);
  const title = !winner ? 'A draw' : winner.id === meId ? 'You won' : `${winner.username} won`;
  const w = winner?.id === meId ? 'You' : (winner?.username ?? '');
  const l = loser?.id === meId ? 'You' : (loser?.username ?? '');
  switch (view.end_reason) {
    case 'SOLVED':
      return { title, reason: `${w} submitted the first accepted solution.` };
    case 'RESIGNATION':
      return { title, reason: `${l} resigned.` };
    case 'ABANDONED':
      return { title, reason: `${l} left and did not come back.` };
    default:
      return { title, reason: 'Time ran out before anyone passed every test.' };
  }
}

export function RematchButton({ view, meId, onView }: { view: DuelView; meId: string; onView: (v: DuelView) => void }) {
  const router = useRouter();
  const offered = view.rematch.offered_by.includes(meId);
  const theirs = view.rematch.offered_by.some((id) => id !== meId);
  const next = view.rematch.next_code;
  // A rematch that already existed when this opened is history; following it would make the recap unreachable.
  const [old] = useState(next);
  const m = useMutation({ mutationFn: () => duelAction(view.code, 'rematch'), onSuccess: (v) => v && onView(v) });
  useEffect(() => {
    // Only pull people who agreed to a rematch; someone reading the recap should not be moved.
    if (next && next !== old && offered) router.push(`/duels/${next}`);
  }, [next, old, offered, router]);
  if (next) return <ButtonLink href={`/duels/${next}`}>Go to the rematch</ButtonLink>;
  return (
    <>
      <Button variant={theirs ? 'primary' : 'secondary'} disabled={offered} pending={m.isPending} onClick={() => m.mutate()}>
        {offered ? 'Rematch offered' : theirs ? 'Accept the rematch' : 'Offer a rematch'}
      </Button>
      <InlineError error={m.error} />
    </>
  );
}

export function ResultSummary({ view, meId, onView }: { view: DuelView; meId: string | null; onView: (v: DuelView) => void }) {
  const me = view.players.find((p) => p.id === meId);
  const left = me ?? view.players[0];
  const right = view.players.find((p) => p.id !== left?.id);
  const { title, reason } = resultText(view, meId);
  return (
    <div className="flex flex-col gap-5">
      <div role="status">
        <p className="text-2xl font-semibold tracking-tight">{title}</p>
        <p className="mt-0.5 text-sm text-muted">{reason}</p>
      </div>
      <div>
        <div className="mb-1.5 flex justify-between text-sm">
          <span className="font-medium text-you">{left?.username}</span>
          <span className="font-medium text-opp">{right?.username}</span>
        </div>
        <Piste size="lg" total={Math.max(left?.total_tests ?? 0, right?.total_tests ?? 0)} left={left?.passed_tests ?? 0} right={right?.passed_tests ?? 0} leftName={left?.username ?? ''} rightName={right?.username ?? ''} />
        <div className="mt-1 flex justify-between text-xs text-muted">
          {[left, right].map((p) => p && (
            <span key={p.id} className="num">
              {p.passed_tests}/{p.total_tests || '\u2013'} in {p.attempts} {p.attempts === 1 ? 'attempt' : 'attempts'}
            </span>
          ))}
        </div>
      </div>
      {view.rated && left?.rating_change != null && right?.rating_change != null ? (
        <div className="flex justify-between border-y border-line py-3">
          {[left, right].map((p, i) => (
            <div key={p.id} className={i ? 'text-right' : ''}>
              <p className="text-xs text-faint">{i ? right.username : me ? 'Your rating' : left.username}</p>
              <p className="num text-lg">
                {formatRating(p.rating)} <span className="text-sm text-muted">{formatDelta(p.rating_change!)}</span>
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p className="border-y border-line py-2.5 text-xs text-muted">{view.rated ? 'No rating changed.' : 'A casual duel, so no rating changed.'}</p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <ButtonLink variant={view.rematch.offered_by.some((id) => id !== meId) ? 'secondary' : 'primary'} href={`/duels/${view.code}/recap`}>
          Recap and replay
        </ButtonLink>
        {me && meId && <RematchButton view={view} meId={meId} onView={onView} />}
        <ButtonLink variant="ghost" href="/duels">
          Back to the arena
        </ButtonLink>
      </div>
    </div>
  );
}
