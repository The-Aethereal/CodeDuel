'use client';

import { SpeakerHigh, SpeakerSlash } from '@phosphor-icons/react';
import { tierFor, type QueueMode, type QueueStatus } from '@codeduel/shared';
import { useState } from 'react';
import { Button, ButtonLink, IconButton } from '@/components/ui/button';
import { InlineError } from '@/components/ui/states';
import { cn } from '@/lib/cn';
import { formatElapsed, formatRating, plural } from '@/lib/format';
import { setPreferences, usePreferences } from '@/lib/preferences';
import { useQueueMutations, useQueueStatus } from '@/lib/queries';
import { useServerNow } from '@/lib/use-now';
import { useSession } from '@/lib/use-session';

const MODES: { id: QueueMode; name: string; text: string }[] = [
  { id: 'ranked', name: 'Ranked', text: 'Changes your rating. The problem fits both of you.' },
  { id: 'casual', name: 'Casual', text: 'Same rules, nothing at stake.' },
];

/** The span of ratings you would accept, drawn around your own. It widens while you wait. */
function RatingWindow({ rating, window }: { rating: number; window: number }) {
  const scale = 1000;
  const half = Math.min(1, window / scale) * 50;
  return (
    <div>
      <div className="relative h-8" role="img" aria-label={`Looking for players rated ${formatRating(rating - window)} to ${formatRating(rating + window)}`}>
        <i className="absolute inset-x-0 top-1/2 h-px bg-line-strong" />
        <i className="absolute inset-y-2 left-0 w-full origin-center border-x-2 border-you-mark bg-you-wash transition-transform duration-700 ease-out" style={{ transform: `scaleX(${half / 50})` }} />
        <i className="absolute left-1/2 top-1 h-6 w-0.5 -translate-x-1/2 bg-fg" />
      </div>
      <div className="num flex justify-between text-xs text-muted">
        <span>{formatRating(Math.max(0, rating - window))}</span>
        <span className="text-fg">{formatRating(rating)}</span>
        <span>{formatRating(rating + window)}</span>
      </div>
    </div>
  );
}

function Waiting({ status, rating }: { status: QueueStatus; rating: number }) {
  const now = useServerNow(1000);
  const { leave } = useQueueMutations();
  const { sound } = usePreferences();
  const waited = status.joined_at && now ? now - Date.parse(status.joined_at) : 0;
  const others = Math.max(0, status.players_waiting[status.mode ?? 'ranked'] - 1);
  return (
    <div>
      <div className="flex items-end justify-between gap-4">
        <div role="status">
          <p className="text-sm text-muted">Finding a {status.mode} opponent</p>
          <p className="num text-4xl font-semibold leading-none">{formatElapsed(waited)}</p>
        </div>
        <div className="flex items-center gap-1">
          <IconButton label={sound ? 'Mute the match sound' : 'Play a sound when a match is found'} active={sound} onClick={() => setPreferences({ sound: !sound })}>
            {sound ? <SpeakerHigh size={16} /> : <SpeakerSlash size={16} />}
          </IconButton>
          <Button onClick={() => leave.mutate()} pending={leave.isPending}>
            Leave the queue
          </Button>
        </div>
      </div>
      {status.rating_window !== null && (
        <div className="mt-5">
          <RatingWindow rating={rating} window={status.rating_window} />
        </div>
      )}
      <p className="mt-3 text-sm text-muted">
        {others === 0 ? 'Nobody else is waiting right now.' : `${plural(others, 'other player')} waiting.`} The rating range widens every second. You can browse problems meanwhile; we take you to the duel when it starts.
      </p>
      <InlineError error={leave.error} className="mt-2" />
    </div>
  );
}

export function QueuePanel({ blocked }: { blocked: boolean }) {
  const { user, status } = useSession();
  const queue = useQueueStatus();
  const { join } = useQueueMutations();
  const [mode, setMode] = useState<QueueMode>('ranked');
  if (user && queue.data?.in_queue) return <Waiting status={queue.data} rating={user.rating} />;
  return (
    <div>
      <fieldset>
        <legend className="sr-only">Queue</legend>
        <div className="divide-y divide-line border-y border-line">
          {MODES.map((m) => (
            <label key={m.id} className={cn('flex cursor-pointer items-center gap-3 px-2 py-2.5 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-you-mark', mode === m.id ? 'bg-hover' : 'hover:bg-hover/60')}>
              <input type="radio" name="mode" value={m.id} checked={mode === m.id} onChange={() => setMode(m.id)} className="size-3.5 accent-you-mark" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{m.name}</span>
                <span className="block text-xs text-muted">{m.text}</span>
              </span>
              {queue.data && <span className="num text-xs text-muted">{queue.data.players_waiting[m.id]} waiting</span>}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {status === 'anonymous' ? (
          <ButtonLink variant="primary" size="lg" href="/login?next=/duels">
            Sign in to play
          </ButtonLink>
        ) : (
          <Button variant="primary" size="lg" disabled={blocked || !user} pending={join.isPending} onClick={() => join.mutate(mode)}>
            Find an opponent
          </Button>
        )}
        {user && (
          <p className="text-xs text-muted">
            You are <span className="text-fg">{tierFor(user.rating).name}</span>, <span className="num">{formatRating(user.rating)}</span>
          </p>
        )}
      </div>
      <InlineError error={join.error} className="mt-3" />
    </div>
  );
}
