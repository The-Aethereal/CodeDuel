'use client';

import type { DuelView } from '@codeduel/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Epee } from '@/components/epee';
import { Rating, UserLink } from '@/components/player';
import { Button, ButtonLink } from '@/components/ui/button';
import { CopyButton, copyText } from '@/components/ui/copy-button';
import { InlineError } from '@/components/ui/states';
import { toast } from '@/components/ui/toast';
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
  // You are always on the left, in the accent colour. Everyone else sees the players in seat order.
  if (me && seats[1]?.id === me.id) seats.reverse();
  const side = (i: number) => (i === 0 ? ('you' as const) : ('opp' as const));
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
    <div className="page room">
      <header className="room-head">
        <div>
          <h1 className="label">Duel lobby</h1>
          <p className="room-code">
            <span className="sr-only">Room code {[...view.code].join(' ')}</span>
            {/* Built like Digits, but every character counts here, letters included. */}
            <span aria-hidden className="digits">
              {[...view.code].map((c, i) => (
                <span key={i}>
                  <span className="digit">{c}</span>
                </span>
              ))}
            </span>
          </p>
        </div>
        {me && !full && (
          <div className="room-share">
            <CopyButton text={link} label="Copy the invite link">
              Copy invite link
            </CopyButton>
            <CopyButton text={view.code} label="Copy the code">
              Copy code
            </CopyButton>
          </div>
        )}
      </header>

      <section className="seats" aria-label="Seats">
        <div className="engagement">
          <div className="lane">
            {seats.map((p, i) => (
              <Epee key={i} side={side(i)} reach={p?.connected ? 0.475 : 0.42} />
            ))}
          </div>
        </div>
        <ul>
          {seats.map((p, i) => (
            <li key={p?.id ?? i} className="seat" data-side={side(i)} data-state={p ? (p.connected ? 'here' : 'away') : 'free'}>
              {p ? (
                <>
                  <UserLink username={p.username} />
                  <Rating rating={p.rating} rd={p.rd} showTier />
                  <span className="seat-state">{p.id === meId ? (p.is_host ? 'You are hosting' : 'Your seat') : `${p.is_host ? 'Host' : 'Guest'}, ${p.connected ? 'here' : 'not here yet'}`}</span>
                </>
              ) : (
                <>
                  <span className="name">Free seat</span>
                  <span className="muted">Waiting for an opponent</span>
                </>
              )}
            </li>
          ))}
        </ul>
      </section>

      <div className="room-act">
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
          <>
            <ButtonLink variant="primary" size="lg" href={`/signup?next=/duels/${view.code}`}>
              Create an account to join
            </ButtonLink>
            <ButtonLink variant="ghost" size="lg" href={`/login?next=/duels/${view.code}`}>
              Sign in
            </ButtonLink>
          </>
        )}
        <p role="status">{waiting}</p>
      </div>
      <InlineError error={start.error ?? join.error} className="mt-3" />
      {!me && full && (
        <p className="mt-3 text-muted">
          Both seats are taken. {view.allow_spectators ? 'Stay here to watch when it starts, or ' : 'You can '}
          <Link className="text-you underline underline-offset-2" href="/duels">
            find your own duel
          </Link>
          .
        </p>
      )}

      <div className="room-terms">
        <dl>
          {(
            [
              ['Difficulty', capitalize(view.difficulty)],
              ['Time', `${view.duration_mins} min`],
              ['Rating', view.rated ? 'Rated' : 'Casual'],
              ['Spectators', view.allow_spectators ? (view.spectators > 0 ? `${view.spectators} watching` : 'Allowed') : 'Not allowed'],
            ] as const
          ).map(([k, v]) => (
            <div key={k}>
              <dt className="label">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <RecordingNotice />
      </div>
    </div>
  );
}
