'use client';

import { LANGUAGE_LIST, LIMITS, type DuelView, type StartRunInput } from '@codeduel/shared';
import { useRouter } from 'next/navigation';
import type { ComponentProps, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { InlineError } from '@/components/ui/states';
import { keepDraft } from '@/lib/drafts';
import { formatDate } from '@/lib/format';
import { useGhostOffer, useStartRun } from '@/lib/queries';

/** Starts just the run it names and goes there. */
export function RaceButton({ want, children, ...rest }: { want: StartRunInput; children: ReactNode } & Pick<ComponentProps<typeof Button>, 'variant' | 'size' | 'disabled'>) {
  const router = useRouter();
  const start = useStartRun((run) => router.push(`/duels/${run.code}`));
  return (
    <>
      <Button {...rest} pending={start.isPending || start.isSuccess} onClick={() => start.mutate(want)}>
        {children}
      </Button>
      <InlineError error={start.error} />
    </>
  );
}

/** After a run: the next one, by the name of what it will be. */
export function NextRunButton() {
  const offer = useGhostOffer().data;
  if (!offer) return null;
  return <RaceButton want={{ recording: offer.recording }}>{offer.recording ? 'Race another recording' : 'Run against the clock'}</RaceButton>;
}

/** What there is to play when nobody is around. It says what it is before anyone clicks. */
export function RaceOffer({ title, disabled = false }: { title: string; disabled?: boolean }) {
  const offer = useGhostOffer().data;
  if (!offer) return null;
  return (
    <div className="race-offer">
      <div>
        <h3 className="h3">{title}</h3>
        <p>
          {offer.recording
            ? 'A real player solved a problem you have not tried. Start the same clock, and their side fills in just as it did for them. It is a recording, not a live opponent, and your rating does not change.'
            : `There is no recording for you yet, so this is you against the clock: a problem at your level and ${LIMITS.soloMins} minutes. Solve it, and you can race yourself another day. Your rating does not change.`}
        </p>
      </div>
      <RaceButton want={{ recording: offer.recording }} disabled={disabled}>{offer.recording ? 'Race a recording' : 'Run against the clock'}</RaceButton>
    </div>
  );
}

/** Takes what was written in a run over to the problem's own page, where it can be finished in peace. */
export function PractiseButton({ view, size, variant }: { view: DuelView } & Pick<ComponentProps<typeof Button>, 'size' | 'variant'>) {
  const router = useRouter();
  const slug = view.problem?.slug;
  if (!slug) return null;
  return (
    <Button
      size={size}
      variant={variant}
      onClick={() => {
        for (const { id } of LANGUAGE_LIST) keepDraft(`duel:${view.code}`, slug, id);
        router.push(`/problems/${slug}`);
      }}
    >
      Finish it in practice
    </Button>
  );
}

export const recordedOn = (at: string | null | undefined) => (at ? `recorded ${formatDate(at)}` : 'recording');
