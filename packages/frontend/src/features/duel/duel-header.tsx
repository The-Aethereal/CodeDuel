'use client';

import { Flag, Info, WifiSlash } from '@phosphor-icons/react';
import { IN_FLIGHT_STATUSES, isFinal, LIMITS, shownName, VERDICT_META, type DuelPlayer, type DuelView } from '@codeduel/shared';
import { useMutation } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Digits } from '@/components/digits';
import { Piste } from '@/components/piste';
import { Rating, UserLink } from '@/components/player';
import { Button, IconButton } from '@/components/ui/button';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { toast } from '@/components/ui/toast';
import { VerdictLabel } from '@/components/verdict';
import { formatClock, plural } from '@/lib/format';
import { duelAction } from '@/lib/queries';
import type { ConnectionState } from '@/lib/realtime';
import { useServerNow } from '@/lib/use-now';
import { useOnline } from '@/lib/use-online';
import { recordedOn } from './race';
import { RecordingNotice } from './recording-notice';

export const isJudging = (p: DuelPlayer | undefined) =>
  !!p?.last_verdict && (IN_FLIGHT_STATUSES as readonly string[]).includes(p.last_verdict);

/**
 * An accepted solution does not end the duel while the opponent has an earlier submission in the
 * queue: submission order decides, not judging speed. Without a word, that pause looks like a bug.
 */
export const awaitingEarlier = (view: DuelView): DuelPlayer | undefined =>
  view.phase === 'live' ? view.players.find((p) => p.total_tests > 0 && p.passed_tests >= p.total_tests) : undefined;

export function EarlierPending({ solver }: { solver: DuelPlayer }) {
  return (
    <>
      <span className="strong">{solver.username} passed every test.</span>{' '}
      <span className="muted">An earlier submission is still being judged. If it is accepted too, the earlier one wins.</span>
    </>
  );
}

function Fencer({ player, side, me, link }: { player: DuelPlayer | undefined; side: 'you' | 'opp'; me: boolean; link: boolean }) {
  if (!player) return <div className="fencer" data-side={side} />;
  return (
    <div className="fencer" data-side={side}>
      {link ? <UserLink username={player.username} /> : <span className="name">{player.username}</span>}
      <span className="fencer-rating">
        {me && <span className="sr-only">you</span>}
        <Rating rating={player.rating} rd={player.rd} />
      </span>
      {player.ghost && <span className="ghost-tag">{recordedOn(player.ghost.recorded_at)}</span>}
      <span className="fencer-meta">
        {player.connected ? (
          <>
            <span>{player.attempts === 0 ? 'no attempts' : plural(player.attempts, 'attempt')}</span>
            {player.last_verdict && (isFinal(player.last_verdict) ? <VerdictLabel status={player.last_verdict} short /> : <span className="blink">judging</span>)}
          </>
        ) : (
          <span className="strong flex items-center gap-1.5">
            <WifiSlash size={14} aria-hidden /> disconnected
          </span>
        )}
      </span>
    </div>
  );
}

const Score = ({ player, side, total }: { player: DuelPlayer | undefined; side: 'you' | 'opp'; total: number }) => (
  // Alone against the clock there is no second score. Its place stays, so that the clock stays in the middle.
  <div className={player ? 'score' : 'score invisible'} data-side={side}>
    <Digits value={String(player?.passed_tests ?? 0).padStart(2, '0')} />
    {total > 0 && <span className="score-of">/{total}</span>}
  </div>
);

export function DuelClock({ view, now }: { view: DuelView; now: number }) {
  // Once it is over the clock shows what was left, rather than running on.
  const at = view.ended_at ? Date.parse(view.ended_at) : now;
  const left = view.ends_at && at ? Math.max(0, Date.parse(view.ends_at) - at) : null;
  const minutes = left === null ? null : Math.ceil(left / 60_000);
  // Announce milestones only; a clock that speaks every second is unusable.
  const milestone = left === null || left <= 0 || view.phase !== 'live' ? '' : left <= 10_000 ? '10 seconds left' : minutes === 1 ? '1 minute left' : minutes === 5 ? '5 minutes left' : '';
  const low = left !== null && left < 60_000 && left > 0 && view.phase === 'live';
  return (
    <div className="clock" data-low={low || undefined} data-last={(low && left <= 10_000) || undefined}>
      <span role="timer" aria-label="Time left">
        <Digits value={left === null ? '--:--' : formatClock(left)} />
      </span>
      {/* The last minute drains away below the digits: urgent to see, and nothing flashes. */}
      {low && <i aria-hidden className="clock-drain" style={{ transform: `scaleX(${Math.ceil(left / 1000) / 60})` }} />}
      <span role="status" className="sr-only">
        {milestone}
      </span>
    </div>
  );
}

/** The scoreboard every running duel hangs from, for players and spectators alike. */
export function Bout({ view, left, right, now, meId, link = false, tools }: { view: DuelView; left: DuelPlayer | undefined; right: DuelPlayer | undefined; now: number; meId?: string; link?: boolean; tools?: ReactNode }) {
  const total = Math.max(left?.total_tests ?? 0, right?.total_tests ?? 0);
  return (
    <div className="bout" data-tools={!!tools || undefined}>
      <Fencer player={left} side="you" me={!!meId && left?.id === meId} link={link} />
      {tools && <div className="bout-tools">{tools}</div>}
      <Score player={left} side="you" total={total} />
      <DuelClock view={view} now={now} />
      <Score player={right} side="opp" total={total} />
      <Fencer player={right} side="opp" me={false} link={link} />
      <Piste
        size="lg"
        total={total}
        left={left?.passed_tests ?? 0}
        right={right?.passed_tests ?? 0}
        active={isJudging(left)}
        {...(!meId && { leftName: left?.username ?? '' })}
        rightName={right ? shownName(right) : view.solo ? '' : 'Opponent'}
      />
    </div>
  );
}

export function DuelHeader({ view, meId, connection, onView, outcome }: { view: DuelView; meId: string; connection: ConnectionState; onView: (v: DuelView) => void; outcome?: ReactNode }) {
  const now = useServerNow(250);
  const online = useOnline();
  const [dialog, setDialog] = useState<'resign' | 'info' | null>(null);
  const me = view.players.find((p) => p.id === meId);
  const opp = view.players.find((p) => p.id !== meId);
  const act = useMutation({
    mutationFn: (a: 'resign' | 'claim') => duelAction(view.code, a),
    onSuccess: (v) => {
      setDialog(null);
      if (v) onView(v);
    },
    onError: (e) => toast.error('That did not go through', e),
  });
  const running = view.phase === 'live';
  const over = !!view.ends_at && now > Date.parse(view.ends_at);
  const solver = awaitingEarlier(view);
  // Someone who never opened the duel has no disconnect time; the server counts them as gone since the start.
  const goneSince = Math.max(Date.parse(opp?.disconnected_at ?? '') || 0, Date.parse(view.starts_at ?? '') || 0);
  const goneFor = running && opp && !opp.connected && goneSince && now ? now - goneSince : 0;
  return (
    <section aria-label="Duel" className="shrink-0">
      <Bout
        view={view}
        left={me}
        right={opp}
        now={now}
        meId={meId}
        tools={
          <>
            <IconButton label="What this duel records" onClick={() => setDialog('info')}>
              <Info size={18} aria-hidden />
            </IconButton>
            <IconButton label={view.solo ? 'Stop the run' : 'Resign'} disabled={!running} onClick={() => setDialog('resign')}>
              <Flag size={18} aria-hidden />
            </IconButton>
          </>
        }
      />
      {connection !== 'online' ? (
        <p role="status" className="bout-note">
          <WifiSlash size={16} aria-hidden /> <span className="strong">{online ? 'Reconnecting.' : 'You are offline.'}</span>
          <span className="muted">
            {online ? 'Keep coding: your draft is saved and submissions still work. The scores catch up when you are back.' : 'Keep coding: your draft is saved in this browser. You can submit again as soon as you have a connection.'}
          </span>
        </p>
      ) : solver ? (
        <p role="status" className="bout-note">
          <span>
            <EarlierPending solver={solver} />
          </span>
        </p>
      ) : running && over ? (
        <p role="status" className="bout-note">
          <span className="strong">Time.</span> <span className="muted">Waiting for the last submissions to be judged.</span>
        </p>
      ) : goneFor > 5_000 && opp ? (
        <div role="status" className="bout-note" data-claim={goneFor >= LIMITS.claimAfterMs || undefined}>
          <span>
            <span className="strong">{opp.username} {opp.disconnected_at ? 'lost connection' : 'has not joined'}</span>{' '}
            <span className="muted">
              {opp.disconnected_at ? '' : 'for '}
              <span className="num">{formatClock(goneFor)}</span>
              {opp.disconnected_at ? ' ago.' : '.'}
            </span>
          </span>
          {goneFor >= LIMITS.claimAfterMs ? (
            <Button size="sm" variant="primary" pending={act.isPending} onClick={() => act.mutate('claim')}>
              Claim the win
            </Button>
          ) : (
            <span className="muted">
              You can claim the win in <span className="num">{formatClock(LIMITS.claimAfterMs - goneFor)}</span>.
            </span>
          )}
        </div>
      ) : null}
      {outcome}
      <span role="status" className="sr-only">
        {opp?.last_verdict && isFinal(opp.last_verdict) ? `${opp.username}: ${VERDICT_META[opp.last_verdict].label}, ${opp.passed_tests} of ${opp.total_tests} tests` : ''}
      </span>
      <ConfirmDialog
        open={dialog === 'resign'}
        onClose={() => setDialog(null)}
        onConfirm={() => act.mutate('resign')}
        pending={act.isPending}
        danger
        title={view.solo ? 'Stop this run?' : 'Resign this duel?'}
        body={view.solo ? 'Your code stays in this browser, and you can finish the problem in practice.' : view.rated ? `${opp?.username ?? 'Your opponent'} wins and your rating goes down. This cannot be undone.` : `${opp?.username ?? 'Your opponent'} wins. This duel is casual, so no rating changes.`}
        confirm={view.solo ? 'Stop' : 'Resign'}
      />
      <Dialog open={dialog === 'info'} onClose={() => setDialog(null)} title="Fair play">
        <RecordingNotice solo={view.solo} />
      </Dialog>
    </section>
  );
}
