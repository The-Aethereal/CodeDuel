'use client';

import { ArrowRight } from '@phosphor-icons/react';
import { nextTier, shownName, tierFor, type DuelPlayer, type DuelView } from '@codeduel/shared';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Digits } from '@/components/digits';
import { Piste } from '@/components/piste';
import { Button, ButtonLink } from '@/components/ui/button';
import { InlineError } from '@/components/ui/states';
import { formatDelta, formatRating } from '@/lib/format';
import { duelAction } from '@/lib/queries';
import { NextRunButton, PractiseButton, recordedOn } from './race';

/** Whether there is anything left to do on the problem: not after solving it here, nor when it was a race against oneself. */
export function stillOpen(view: DuelView, runner: DuelPlayer): boolean {
  const ghost = view.players.find((p) => p.ghost);
  return runner.last_verdict !== 'accepted' && runner.passed_tests < Math.max(1, runner.total_tests) && ghost?.username !== runner.username;
}

/** A run is about one player. The second seat was a recording, or empty. */
function runText(view: DuelView, meId: string | null): { title: string; reason: string } {
  const runner = view.players.find((p) => !p.ghost)!;
  const ghost = view.players.find((p) => p.ghost);
  const me = runner.id === meId;
  const who = me ? 'You' : runner.username;
  const whose = !ghost ? 'the recording' : ghost.username === runner.username ? (me ? 'your own recording' : 'their own recording') : `${ghost.username}\u2019s recording`;
  const open = me && stillOpen(view, runner) ? ' The problem is still open for you.' : '';
  if (view.end_reason === 'SOLVED') {
    if (view.winner_id === runner.id) {
      return ghost ? { title: `${who} beat the recording`, reason: `The accepted solution came earlier than the one in ${whose}.` } : { title: 'Solved in time', reason: `${me ? 'Your' : `${who}\u2019s`} solution passed every test.` };
    }
    const late = runner.last_verdict === 'accepted' ? `${me ? 'Yours' : `${who}\u2019s`} was accepted too, and counts as solved.` : '';
    return { title: 'The recording was faster', reason: `The accepted solution in ${whose} came first. ${late}${open}`.trim() };
  }
  if (view.end_reason === 'RESIGNATION') return { title: `${who} stopped`, reason: `Nothing is counted.${open}` };
  return { title: 'Time ran out', reason: open.trim() };
}

export function resultText(view: DuelView, meId: string | null): { title: string; reason: string } {
  if (view.solo) return runText(view, meId);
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

export function RematchButton({ view, meId, onView, size = 'md' }: { view: DuelView; meId: string; onView: (v: DuelView) => void; size?: 'sm' | 'md' }) {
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
  if (next) return <ButtonLink size={size} href={`/duels/${next}`}>Go to the rematch</ButtonLink>;
  return (
    <>
      <Button size={size} variant={theirs ? 'primary' : 'secondary'} disabled={offered} pending={m.isPending} onClick={() => m.mutate()}>
        {offered ? 'Rematch offered' : theirs ? 'Accept the rematch' : 'Offer a rematch'}
      </Button>
      <InlineError error={m.error} />
    </>
  );
}

/** How it ended for the person looking. A spectator sees a neutral result in the winner's colour. */
function side(view: DuelView, meId: string | null): 'win' | 'loss' | 'draw' {
  if (!view.winner_id) return 'draw';
  const left = view.players.find((p) => p.id === meId) ?? view.players[0];
  return view.winner_id === left?.id ? 'win' : 'loss';
}
const offeredByOther = (view: DuelView, meId: string | null) => view.rematch.offered_by.some((id) => id !== meId);

/** What stays above the code once the result has been put away. */
export function OutcomeStrip({ view, meId, onView }: { view: DuelView; meId: string; onView: (v: DuelView) => void }) {
  const { title, reason } = resultText(view, meId);
  const me = view.players.find((p) => p.id === meId);
  return (
    <div className="outcome" data-result={side(view, meId)}>
      <p className="outcome-title">{title}</p>
      <p className="outcome-text">
        {reason}
        {view.rated && me?.rating_change != null && (
          <>
            {' '}
            Rating <span className="num strong">{formatRating(me.rating)}</span> <span className="num">({formatDelta(me.rating_change)})</span>.
          </>
        )}
      </p>
      <div className="outcome-act">
        {!view.solo ? <RematchButton view={view} meId={meId} onView={onView} size="sm" /> : me && stillOpen(view, me) && <PractiseButton view={view} size="sm" />}
        <ButtonLink size="sm" href={`/duels/${view.code}/recap`}>
          Recap and replay
        </ButtonLink>
      </div>
    </div>
  );
}

export function ResultSummary({ view, meId, onView }: { view: DuelView; meId: string | null; onView: (v: DuelView) => void }) {
  const me = view.players.find((p) => p.id === meId);
  const left = me ?? view.players[0];
  const right = view.players.find((p) => p.id !== left?.id);
  const { title, reason } = resultText(view, meId);
  const total = Math.max(left?.total_tests ?? 0, right?.total_tests ?? 0);
  const rated = view.rated && left?.rating_change != null && right?.rating_change != null;
  return (
    <div className="result" data-result={side(view, meId)}>
      <div role="status">
        <p className="result-word">{title}</p>
        <p className="result-reason">{reason}</p>
      </div>
      <div className="result-bout">
        {([[left, 'you'], [right, 'opp']] as const).map(
          ([p, s]) =>
            p && (
              <div key={p.id} className="result-side" data-side={s}>
                <span className="name">{p.username}</span>
                <span className="score" data-side={s}>
                  <Digits value={String(p.passed_tests).padStart(2, '0')} />
                  <span className="score-of">/{p.total_tests || '\u2013'}</span>
                </span>
                <span className="muted">
                  in <span className="num">{p.attempts}</span> {p.attempts === 1 ? 'attempt' : 'attempts'}
                </span>
                {p.ghost && <span className="ghost-tag">{recordedOn(p.ghost.recorded_at)}</span>}
              </div>
            ),
        )}
        <Piste size="lg" total={total} left={left?.passed_tests ?? 0} right={right?.passed_tests ?? 0} leftName={left?.username ?? ''} rightName={right ? shownName(right) : ''} />
      </div>
      {rated ? (
        <div className="result-ratings">
          {[left, right].map((p, i) => (
            <div key={p.id} data-side={i ? 'opp' : 'you'}>
              <p className="label">{i ? right.username : me ? 'Your rating' : left.username}</p>
              <p>
                <span className="num muted">{formatRating(p.rating - p.rating_change!)}</span>
                <ArrowRight size={16} aria-label="to" />
                <span className="result-rating num">{formatRating(p.rating)}</span>
                <span className="num">{formatDelta(p.rating_change!)}</span>
              </p>
              {p.id === me?.id && (
                <p className="hint">
                  {tierFor(p.rating).name}
                  {nextTier(p.rating) && `, ${nextTier(p.rating)!.points} points to ${nextTier(p.rating)!.name}`}
                </p>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="result-none">{view.solo ? 'Runs never change your rating or your record.' : view.rated ? 'No rating changed.' : 'A casual duel, so no rating changed.'}</p>
      )}
      <div className="flex flex-wrap items-center gap-2.5">
        {me && view.solo && stillOpen(view, me) && <PractiseButton view={view} variant="primary" />}
        <ButtonLink variant={offeredByOther(view, meId) || (view.solo && me && stillOpen(view, me)) ? 'secondary' : 'primary'} href={`/duels/${view.code}/recap`}>
          Recap and replay
        </ButtonLink>
        {me && meId && !view.solo && <RematchButton view={view} meId={meId} onView={onView} />}
        {me && view.solo && <NextRunButton />}
        <ButtonLink variant="ghost" href="/duels">
          Back to the arena
        </ButtonLink>
      </div>
    </div>
  );
}
