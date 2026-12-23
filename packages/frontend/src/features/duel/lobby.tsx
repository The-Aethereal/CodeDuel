'use client';

import type { DuelView } from '@codeduel/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Rating, UserLink } from '@/components/player';
import { Button, ButtonLink } from '@/components/ui/button';
import { CopyButton, copyText } from '@/components/ui/copy-button';
import { InlineError } from '@/components/ui/states';
import { toast } from '@/components/ui/toast';
import { cn } from '@/lib/cn';
import { capitalize } from '@/lib/format';
import { duelAction, keys, useJoinDuel } from '@/lib/queries';
import { useShortcut } from '@/lib/use-shortcut';
import { RecordingNotice } from './recording-notice';

export function Lobby({ view, meId, onView }: { view: DuelView; meId: string | null; onView: (v: DuelView) => void }) {
  const router = useRouter();
  const qc = useQueryClient();
  const join = useJoinDuel();
  const me = view.players.find((p) => p.id === meId);
  const guest = view.players.find((p) => !p.is_host);
  const full = view.players.length === 2;
  const everyoneHere = full && view.players.every((p) => p.connected);
  const link = typeof window === 'undefined' ? '' : `${window.location.origin}/duels/${view.code}`;
  const start = useMutation({
    mutationFn: () => duelAction(view.code, 'start'),
    onSuccess: (v) => v && onView(v),
  });
  const leave = useMutation({
    mutationFn: () => duelAction(view.code, 'leave'),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: keys.activeDuel });
      router.push('/duels');
    },
  });
  const canStart = !!me?.is_host && everyoneHere;
  useShortcut('duelStart', () => start.mutate(), canStart && !start.isPending);
  useShortcut('duelCopy', () => void copyText(link).then((ok) => ok && toast.success('Invite link copied')), !!me && !full);

  const seats = [0, 1].map((seat) => view.players.find((p) => p.seat === seat) ?? view.players.filter((p) => p.seat > 1)[seat]);
  const waiting = !full
    ? me
      ? 'Send the link to your opponent. This page updates when they arrive.'
      : 'One seat is free.'
    : !everyoneHere
      ? `Waiting for ${view.players.find((p) => !p.connected)?.username} to open this page.`
      : me?.is_host
        ? 'Both players are here. Start when you are ready.'
        : `Waiting for ${view.players.find((p) => p.is_host)?.username} to start.`;
  return (
    <div className="page max-w-3xl! pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xs text-muted">Duel lobby</h1>
          <p aria-label={`Room code ${[...view.code].join(' ')}`} className="num text-4xl font-semibold tracking-[0.12em]">
            {view.code}
          </p>
        </div>
        {me && !full && (
          <div className="flex gap-2">
            <CopyButton text={view.code} label="Copy the code">
              Copy code
            </CopyButton>
            <CopyButton text={link} label="Copy the invite link">
              Copy invite link
            </CopyButton>
          </div>
        )}
      </div>

      <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-2 border-y border-line py-2.5 text-sm">
        {(
          [
            ['Difficulty', capitalize(view.difficulty)],
            ['Time', `${view.duration_mins} min`],
            ['Rating', view.rated ? 'Rated' : 'Casual'],
            ['Spectators', view.allow_spectators ? (view.spectators > 0 ? `${view.spectators} watching` : 'Allowed') : 'Not allowed'],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="flex gap-2">
            <dt className="text-faint">{k}</dt>
            <dd className="num text-[13px]">{v}</dd>
          </div>
        ))}
      </dl>

      <ul className="divide-y divide-line border-b border-line" aria-label="Seats">
        {seats.map((p, i) => (
          <li key={p?.id ?? i} className="flex h-14 items-center gap-3">
            <i aria-hidden className={cn('h-6 w-1', p ? ((me ? p.id === me.id : i === 0) ? 'bg-you-mark' : 'bg-opp-mark') : 'border border-dashed border-control')} />
            {p ? (
              <>
                <UserLink username={p.username} />
                <Rating rating={p.rating} rd={p.rd} showTier className="text-sm" />
                <span className="ml-auto inline-block text-xs text-muted first-letter:uppercase">
                  {[p.is_host && 'host', p.id === meId && 'you', p.connected ? 'here' : 'not here yet'].filter(Boolean).join(', ')}
                </span>
              </>
            ) : (
              <span className="text-sm text-muted">Free seat</span>
            )}
          </li>
        ))}
      </ul>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        {me ? (
          <>
            {me.is_host && (
              <Button variant="primary" size="lg" shortcut="duelStart" disabled={!canStart} pending={start.isPending} onClick={() => start.mutate()}>
                Start the duel
              </Button>
            )}
            <Button variant="ghost" size="lg" pending={leave.isPending} onClick={() => leave.mutate()}>
              {guest ? 'Leave' : 'Close the lobby'}
            </Button>
          </>
        ) : full ? null : meId ? (
          <Button variant="primary" size="lg" pending={join.isPending} onClick={() => join.mutate(view.code, { onSuccess: onView })}>
            Take the seat
          </Button>
        ) : (
          <ButtonLink variant="primary" size="lg" href={`/login?next=/duels/${view.code}`}>
            Sign in to join
          </ButtonLink>
        )}
        <p role="status" className="text-sm text-muted">
          {waiting}
        </p>
      </div>
      <InlineError error={start.error ?? join.error} className="mt-3" />
      <div className="mt-10 border-t border-line pt-4">
        <RecordingNotice />
      </div>
      {!me && full && (
        <p className="mt-6 text-sm text-muted">
          Both seats are taken. {view.allow_spectators ? 'Stay here to watch when it starts, or ' : 'You can '}
          <Link className="text-you underline underline-offset-2" href="/duels">
            find your own duel
          </Link>
          .
        </p>
      )}
    </div>
  );
}
