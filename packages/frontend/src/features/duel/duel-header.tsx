'use client';

import { Flag, Info, WifiSlash } from '@phosphor-icons/react';
import { IN_FLIGHT_STATUSES, isFinal, LIMITS, VERDICT_META, type DuelPlayer, type DuelView } from '@codeduel/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Piste } from '@/components/piste';
import { Rating } from '@/components/player';
import { Button, IconButton } from '@/components/ui/button';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { toast } from '@/components/ui/toast';
import { VerdictLabel } from '@/components/verdict';
import { cn } from '@/lib/cn';
import { formatClock, plural } from '@/lib/format';
import { duelAction } from '@/lib/queries';
import type { ConnectionState } from '@/lib/realtime';
import { useServerNow } from '@/lib/use-now';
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
      <span className="font-medium">{solver.username} passed every test.</span>{' '}
      <span className="text-muted">An earlier submission is still being judged. If it is accepted too, the earlier one wins.</span>
    </>
  );
}

export function PlayerScore({ player, side, me = false }: { player: DuelPlayer | undefined; side: 'left' | 'right'; me?: boolean }) {
  if (!player) return <div />;
  const right = side === 'right';
  return (
    <div className={cn('min-w-0', right && 'text-right')}>
      <div className={cn('flex items-baseline gap-2', right && 'flex-row-reverse')}>
        <span className={cn('truncate text-sm font-semibold', right ? 'text-opp' : 'text-you')}>{player.username}</span>
        {me && <span className="text-2xs text-faint">you</span>}
        <Rating rating={player.rating} rd={player.rd} className="text-xs max-sm:hidden" />
      </div>
      <div className={cn('flex items-center gap-x-2.5 whitespace-nowrap text-xs text-muted', right && 'flex-row-reverse')}>
        {player.connected ? (
          <>
            <span className="num text-fg">
              {player.passed_tests}
              {player.total_tests > 0 && <span className="text-faint">/{player.total_tests}</span>}
            </span>
            <span className="hidden sm:inline">{player.attempts === 0 ? 'no attempts' : plural(player.attempts, 'attempt')}</span>
            {player.last_verdict && (isFinal(player.last_verdict) ? <VerdictLabel status={player.last_verdict} short /> : <span className="animate-blink">judging</span>)}
          </>
        ) : (
          <span className="flex items-center gap-1 text-fg">
            <WifiSlash size={13} /> disconnected
          </span>
        )}
      </div>
    </div>
  );
}

export function DuelClock({ view, now, className }: { view: DuelView; now: number; className?: string }) {
  // Once it is over the clock shows what was left, rather than running on.
  const at = view.ended_at ? Date.parse(view.ended_at) : now;
  const left = view.ends_at && at ? Math.max(0, Date.parse(view.ends_at) - at) : null;
  const minutes = left === null ? null : Math.ceil(left / 60_000);
  // Announce milestones only; a clock that speaks every second is unusable.
  const milestone = left === null || left <= 0 || view.phase !== 'live' ? '' : left <= 10_000 ? '10 seconds left' : minutes === 1 ? '1 minute left' : minutes === 5 ? '5 minutes left' : '';
  return (
    <>
      <span role="timer" aria-label="Time left" className={cn('num font-semibold', left !== null && left < 60_000 && left > 0 && view.phase === 'live' && 'animate-blink', className)}>
        {left === null ? '--:--' : formatClock(left)}
      </span>
      <span role="status" className="sr-only">
        {milestone}
      </span>
    </>
  );
}

export function DuelHeader({ view, meId, connection, onView }: { view: DuelView; meId: string; connection: ConnectionState; onView: (v: DuelView) => void }) {
  const now = useServerNow(250);
  const [dialog, setDialog] = useState<'resign' | 'info' | null>(null);
  const me = view.players.find((p) => p.id === meId);
  const opp = view.players.find((p) => p.id !== meId);
  const total = Math.max(me?.total_tests ?? 0, opp?.total_tests ?? 0);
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
    <section aria-label="Duel" className="shrink-0 border-b border-line bg-panel">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-4 gap-y-1.5 px-3 py-2 lg:grid-cols-[minmax(0,200px)_minmax(0,1fr)_minmax(0,200px)_auto]">
        <PlayerScore player={me} side="left" me />
        <div className="order-last col-span-3 min-w-0 lg:order-none lg:col-span-1">
          <Piste size="lg" total={total} left={me?.passed_tests ?? 0} right={opp?.passed_tests ?? 0} active={isJudging(me)} rightName={opp?.username ?? 'Opponent'} />
        </div>
        <div className="flex justify-center lg:hidden">
          <DuelClock view={view} now={now} className="text-lg" />
        </div>
        <PlayerScore player={opp} side="right" />
        <div className="col-span-3 flex items-center justify-between gap-1.5 border-line lg:col-span-1 lg:border-l lg:pl-3">
          <div className="hidden w-[76px] justify-center lg:flex">
            <DuelClock view={view} now={now} className="text-xl" />
          </div>
          <IconButton label="What this duel records" onClick={() => setDialog('info')}>
            <Info size={16} />
          </IconButton>
          <Button size="sm" variant="ghost" icon={<Flag size={14} />} disabled={!running} onClick={() => setDialog('resign')}>
            Resign
          </Button>
        </div>
      </div>
      {connection !== 'online' ? (
        <p role="status" className="flex items-center gap-2 border-t border-line bg-bg px-3 py-1.5 text-xs">
          <WifiSlash size={14} /> <span className="font-medium">Reconnecting.</span>
          <span className="text-muted">Keep coding: your draft is saved and submissions still work. The scores catch up when you are back.</span>
        </p>
      ) : solver ? (
        <p role="status" className="border-t border-line bg-bg px-3 py-1.5 text-xs">
          <EarlierPending solver={solver} />
        </p>
      ) : running && over ? (
        <p role="status" className="border-t border-line bg-bg px-3 py-1.5 text-xs">
          <span className="font-medium">Time.</span> <span className="text-muted">Waiting for the last submissions to be judged.</span>
        </p>
      ) : goneFor > 5_000 && opp ? (
        <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line bg-bg px-3 py-1.5 text-xs">
          <span>
            <span className="font-medium">{opp.username} {opp.disconnected_at ? 'lost connection' : 'has not joined'}</span>{' '}
            <span className="text-muted">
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
            <span className="text-muted">
              You can claim the win in <span className="num">{formatClock(LIMITS.claimAfterMs - goneFor)}</span>.
            </span>
          )}
        </div>
      ) : null}
      <span role="status" className="sr-only">
        {opp?.last_verdict && isFinal(opp.last_verdict) ? `${opp.username}: ${VERDICT_META[opp.last_verdict].label}, ${opp.passed_tests} of ${opp.total_tests} tests` : ''}
      </span>
      <ConfirmDialog
        open={dialog === 'resign'}
        onClose={() => setDialog(null)}
        onConfirm={() => act.mutate('resign')}
        pending={act.isPending}
        danger
        title="Resign this duel?"
        body={view.rated ? `${opp?.username ?? 'Your opponent'} wins and your rating goes down. This cannot be undone.` : `${opp?.username ?? 'Your opponent'} wins. This duel is casual, so no rating changes.`}
        confirm="Resign"
      />
      <Dialog open={dialog === 'info'} onClose={() => setDialog(null)} title="Fair play">
        <RecordingNotice />
      </Dialog>
    </section>
  );
}
