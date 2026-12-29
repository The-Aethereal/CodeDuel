'use client';

import { CheckCircle, Circle, CircleDashed } from '@phosphor-icons/react';
import type { GettingStarted as Start, StartStep } from '@codeduel/shared';
import type { ReactNode } from 'react';
import { Button, ButtonLink } from '@/components/ui/button';
import { InlineError } from '@/components/ui/states';
import { RaceButton } from '@/features/duel/race';
import { formatOpening } from '@/lib/format';
import { useDaily, usePutStartAway, useStart } from '@/lib/queries';
import { useServerNow } from '@/lib/use-now';

interface Step { title: string; text: ReactNode; go?: ReactNode }

function describe(start: Start, now: number, daily: string | undefined, next: StartStep | undefined): Record<StartStep, Step> {
  // One bright button at a time. Nobody has to keep to the order, so the others work too.
  const look = (id: StartStep) => (id === next ? 'primary' : 'secondary');
  const first = start.first_problem;
  const opens = start.opens_at ? Date.parse(start.opens_at) : null;
  const open = opens !== null && now >= opens;
  return {
    account: { title: 'Create your account', text: '' },
    solve: {
      title: 'Solve your first problem',
      text: first ? `\u201c${first.title}\u201d is short: about five minutes, in any of seven languages.` : 'Pick any easy one from the list.',
      go: <ButtonLink variant={look('solve')} href={first ? `/problems/${first.slug}` : '/problems?difficulty=easy'}>{first ? `Open ${first.title}` : 'Show the easy ones'}</ButtonLink>,
    },
    duel: {
      title: 'Finish your first duel',
      text: 'Against someone who is online. If nobody is, against a recording of a real player or the clock.',
      go: <ButtonLink variant={look('duel')} href="/duels">Go to the arena</ButtonLink>,
    },
    return: !open
      ? { title: 'Come back tomorrow', text: opens === null ? 'Opens the day after your first solved problem.' : `${start.own_recording ? 'Race your own recording and see if you got faster.' : 'A new problem at your level will be waiting.'} Opens ${formatOpening(opens, now)}.` }
      : start.own_recording
        ? { title: 'Race yourself', text: 'The same problem against your own recording. Are you faster now?', go: <RaceButton variant={look('return')} want={{ own: start.own_recording }}>Race my recording</RaceButton> }
        : { title: 'Solve today\u2019s problem', text: 'It is picked for your level and changes at midnight.', go: daily && <ButtonLink variant={look('return')} href={`/problems/${daily}`}>Open it</ButtonLink> },
  };
}

/** Four steps that follow the account from device to device. It can be put away at any time and goes by itself when done. */
export function GettingStarted() {
  const { data } = useStart();
  const daily = useDaily().data?.problem.slug;
  const away = usePutStartAway();
  const now = useServerNow(30_000);
  if (!data?.show) return null;
  const left = data.steps.filter((s) => !s.done_at);
  const steps = describe(data, now || Date.parse(data.steps[0]!.done_at!), daily, left[0]?.id);
  return (
    <section aria-labelledby="start-title" className="start">
      <div className="start-head">
        <h2 id="start-title" className="h2">
          {left.length ? 'Getting started' : 'All four done'}
        </h2>
        <Button size="sm" variant="ghost" pending={away.isPending} onClick={() => away.mutate()}>
          {left.length ? 'Put this away' : 'Close'}
        </Button>
      </div>
      <ol className="start-steps">
        {data.steps.map(({ id, done_at }) => {
          const step = steps[id];
          const next = left[0]?.id === id;
          return (
            <li key={id} className="start-step" data-done={done_at !== null || undefined}>
              {done_at ? <CheckCircle size={22} weight="fill" className="text-pass" aria-label="Done" /> : next ? <Circle size={22} className="text-you" aria-label="Next" /> : <CircleDashed size={22} className="text-muted" aria-label="Later" />}
              <h3>{step.title}</h3>
              {!done_at && <p>{step.text}</p>}
              {!done_at && step.go && <div className="start-go">{step.go}</div>}
            </li>
          );
        })}
      </ol>
      <InlineError error={away.error} />
    </section>
  );
}

/** Where to go from a problem that has just been accepted. Says nothing to people who know their way. */
export function NextStep() {
  const { data } = useStart();
  if (!data?.show) return null;
  const next = data.steps.find((s) => !s.done_at)?.id;
  if (next === 'duel') {
    return (
      <div className="start-next">
        <p>
          <span className="strong">That is how a duel is won.</span> Do it against someone else next, live or recorded.
        </p>
        <ButtonLink variant="primary" href="/duels">
          Finish your first duel
        </ButtonLink>
      </div>
    );
  }
  return null;
}
