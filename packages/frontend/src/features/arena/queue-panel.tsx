'use client';

import { SpeakerHigh, SpeakerSlash } from '@phosphor-icons/react';
import { LIMITS, nextTier, RATING_BASE, ratingWindow, tierFor, type QueueMode, type QueueStatus } from '@codeduel/shared';
import Link from 'next/link';
import { useState } from 'react';
import { Digits } from '@/components/digits';
import { Button, ButtonLink, IconButton } from '@/components/ui/button';
import { InlineError } from '@/components/ui/states';
import { formatElapsed, formatRating, plural } from '@/lib/format';
import { setPreferences, usePreferences } from '@/lib/preferences';
import { useQueueMutations, useQueueStatus } from '@/lib/queries';
import { useServerNow } from '@/lib/use-now';
import { useSession } from '@/lib/use-session';
import { RaceOffer } from '../duel/race';
import { RatingScope } from './rating-scope';

const MODES: { id: QueueMode; name: string; text: string }[] = [
  { id: 'ranked', name: 'Ranked', text: 'Changes your rating. The problem fits both of you.' },
  { id: 'casual', name: 'Casual', text: 'Same rules, nothing at stake.' },
];

function Waiting({ status, me }: { status: QueueStatus; me: { username: string; rating: number } }) {
  const now = useServerNow(1000);
  const { leave } = useQueueMutations();
  const { sound } = usePreferences();
  const waited = status.joined_at && now ? now - Date.parse(status.joined_at) : 0;
  const others = Math.max(0, status.players_waiting[status.mode ?? 'ranked'] - 1);
  return (
    <div className="queue" data-searching>
      <div className="queue-wait">
        <span role="status" className="label">
          Finding a {status.mode} opponent
        </span>
        <span role="timer" aria-label="Time in the queue">
          <Digits className="queue-clock" value={formatElapsed(waited)} />
        </span>
      </div>
      <RatingScope me={me} window={status.rating_window} />
      <div className="queue-act">
        <Button size="lg" onClick={() => leave.mutate()} pending={leave.isPending}>
          Leave the queue
        </Button>
        <IconButton label={sound ? 'Mute the match sound' : 'Play a sound when a match is found'} active={sound} onClick={() => setPreferences({ sound: !sound })}>
          {sound ? <SpeakerHigh size={18} aria-hidden /> : <SpeakerSlash size={18} aria-hidden />}
        </IconButton>
        <p className="queue-note">
          <span className="strong">{others === 0 ? 'Nobody else is waiting right now.' : `${plural(others, 'other player')} waiting.`}</span> Only real people are in this queue. You can browse problems meanwhile; we take you to the duel when it starts.
        </p>
        <InlineError error={leave.error} />
      </div>
      {waited >= LIMITS.ghostOfferAfterMs && <RaceOffer title="Rather not wait? Play at once" />}
    </div>
  );
}

export function QueuePanel({ blocked }: { blocked: boolean }) {
  const { user, status } = useSession();
  const queue = useQueueStatus();
  const { join } = useQueueMutations();
  const [mode, setMode] = useState<QueueMode>('ranked');
  const empty = queue.data?.players_waiting.ranked === 0 && queue.data.players_waiting.casual === 0;
  if (user && queue.data?.in_queue) return <Waiting status={queue.data} me={user} />;
  return (
    <div className="queue">
      <fieldset className="modes">
        <legend className="sr-only">Queue</legend>
        {MODES.map((m) => (
          <label key={m.id} className="mode" data-on={mode === m.id || undefined}>
            <input type="radio" name="mode" value={m.id} checked={mode === m.id} onChange={() => setMode(m.id)} />
            <span className="mode-name">{m.name}</span>
            <span className="mode-text">{m.text}</span>
            {queue.data && (
              <span className="mode-wait">
                <span className="num">{queue.data.players_waiting[m.id]}</span> waiting
              </span>
            )}
          </label>
        ))}
      </fieldset>
      <RatingScope me={user ?? null} window={user ? ratingWindow({ joinedAt: 0, rd: user.rd }, 0) : null} />
      <div className="queue-act">
        {status === 'anonymous' ? (
          <ButtonLink variant="primary" size="lg" href="/signup?next=/duels">
            Create an account to play
          </ButtonLink>
        ) : (
          <Button variant="primary" size="lg" disabled={blocked || !user} pending={join.isPending} onClick={() => join.mutate(mode)}>
            Find an opponent
          </Button>
        )}
        {blocked ? (
          <p className="queue-note">You already have a duel or a lobby open. Finish or leave it to queue again.</p>
        ) : user ? (
          <p className="queue-note">
            You are <span className="strong">{tierFor(user.rating).name}</span>, <span className="num strong">{formatRating(user.rating)}</span>.
            {nextTier(user.rating) && (
              <>
                {' '}
                <span className="num strong">{nextTier(user.rating)!.points}</span> more points make you {nextTier(user.rating)!.name}.
              </>
            )}
          </p>
        ) : status === 'anonymous' ? (
          <p className="queue-note">
            Everyone starts at {RATING_BASE}. Been here before? <Link className="link" href="/login?next=/duels">Sign in</Link>
          </p>
        ) : null}
        <InlineError error={join.error} />
      </div>
      {user && !blocked && queue.data && empty && <RaceOffer title="Nobody is waiting right now, so play at once" />}
    </div>
  );
}
