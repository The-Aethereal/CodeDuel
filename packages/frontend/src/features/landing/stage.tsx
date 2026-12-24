'use client';

import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { Digits } from '@/components/digits';
import { Epee } from '@/components/epee';
import { Piste } from '@/components/piste';
import { Button } from '@/components/ui/button';
import { useInterval } from '@/lib/use-interval';
import { Plate } from './plate';

const TOTAL = 24;
type Phase = 'ready' | 'running' | 'judging' | 'won' | 'lost';
interface Demo {
  phase: Phase;
  you: number;
  opp: number;
  /** Tests the attempt being judged will reach. */
  target: number;
  attempts: number;
}
/** Opens mid-bout: an empty strip would explain nothing. */
const OPENING: Demo = { phase: 'ready', you: 11, opp: 8, target: 0, attempts: 2 };

/** Each attempt fixes a few more cases, with luck, the way real ones do. */
const nextTarget = (from: number) => Math.min(TOTAL, from + 4 + Math.floor(Math.random() * 6));

/** What the running commentary under the strip says. */
function comment(d: Demo): string {
  switch (d.phase) {
    case 'ready':
      return 'Each cell is one test. Your blade reaches as far as your code does.';
    case 'judging':
      return `Judging attempt ${d.attempts}`;
    case 'running':
      return d.you + d.opp > TOTAL ? 'You have crossed. Shared cells are passed by both of you.' : 'Not there yet. Fix the next bug and submit again.';
    case 'won':
      return `Accepted: all ${TOTAL} tests, in ${d.attempts} ${d.attempts === 1 ? 'attempt' : 'attempts'}.`;
    case 'lost':
      return 'Your opponent\u2019s solution was accepted first.';
  }
}

function Tally({ side, name, passed }: { side: 'you' | 'opp'; name: string; passed: number }) {
  return (
    <div className="tally" data-side={side}>
      <span className="tally-name">{name}</span>
      <Digits className="tally-num" value={String(passed).padStart(2, '0')} />
      <span className="tally-of">of {TOTAL} tests</span>
    </div>
  );
}

/** A bout you can play against the clock, to learn the strip before the first real duel. */
export function Stage() {
  const [d, setD] = useState(OPENING);
  const judge = useCallback(() => {
    setD((s) => {
      if (s.phase !== 'judging') return s;
      if (s.you >= s.target) return { ...s, phase: 'running' };
      return { ...s, you: s.you + 1, phase: s.you + 1 === TOTAL ? 'won' : 'judging' };
    });
  }, []);
  const rival = useCallback(() => {
    setD((s) => {
      if (s.phase !== 'running' && s.phase !== 'judging') return s;
      const opp = Math.min(TOTAL, s.opp + 1 + Math.floor(Math.random() * 3));
      return { ...s, opp, phase: opp === TOTAL ? 'lost' : s.phase };
    });
  }, []);
  useInterval(judge, d.phase === 'judging' ? 90 : null);
  useInterval(rival, d.phase === 'running' || d.phase === 'judging' ? 2_000 : null);
  const [announce, setAnnounce] = useState('');
  useEffect(() => {
    const text = d.phase === 'won' ? 'Your solution was accepted first.' : d.phase === 'lost' ? 'The opponent\u2019s solution was accepted first.' : '';
    const t = setTimeout(() => setAnnounce(text), 100);
    return () => clearTimeout(t);
  }, [d.phase]);

  const over = d.phase === 'won' || d.phase === 'lost';
  const submit = () =>
    setD((s) => {
      const from = over ? { you: 0, opp: 0, attempts: 0 } : s;
      return { phase: 'judging', you: from.you, opp: from.opp, target: nextTarget(from.you), attempts: from.attempts + 1 };
    });
  return (
    <div className="stage" data-phase={d.phase} style={{ '--l': d.you / TOTAL, '--r': d.opp / TOTAL } as CSSProperties}>
      <i aria-hidden className="disc disc-you" />
      <i aria-hidden className="disc disc-opp" />
      <Plate />
      <Tally side="you" name="You" passed={d.you} />
      <Tally side="opp" name="Opponent" passed={d.opp} />
      <div className="engagement">
        <div className="lane">
          <Epee side="you" reach={d.you / TOTAL} />
          <Epee side="opp" reach={d.opp / TOTAL} />
        </div>
        <Piste size="xl" total={TOTAL} left={d.you} right={d.opp} active={d.phase === 'judging'} numbered />
      </div>
      <div className="stage-foot">
        <Button onClick={submit} pending={d.phase === 'judging'}>
          {over ? 'Go again' : 'Submit an attempt'}
        </Button>
        <p>{comment(d)}</p>
        <span role="status" className="sr-only">
          {announce}
        </span>
      </div>
    </div>
  );
}
