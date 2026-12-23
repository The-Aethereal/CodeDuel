'use client';

import { useCallback, useEffect, useState } from 'react';
import { Fencers } from '@/components/fencers';
import { Piste } from '@/components/piste';
import { Button } from '@/components/ui/button';
import { useInterval } from '@/lib/use-interval';

const TOTAL = 24;
type Phase = 'idle' | 'running' | 'judging' | 'won' | 'lost';
interface Demo {
  phase: Phase;
  you: number;
  opp: number;
  /** Tests the attempt being judged will reach. */
  target: number;
  attempts: number;
}
const START: Demo = { phase: 'idle', you: 0, opp: 0, target: 0, attempts: 0 };

/** Each attempt fixes a few more cases, with luck, the way real ones do. */
const nextTarget = (from: number) => Math.min(TOTAL, from + 4 + Math.floor(Math.random() * 6));

export function PisteDemo() {
  const [d, setD] = useState(START);
  const judge = useCallback(() => {
    setD((s) => {
      if (s.phase !== 'judging') return s;
      if (s.you < s.target) {
        const you = s.you + 1;
        return { ...s, you, phase: you === TOTAL ? 'won' : 'judging' };
      }
      return { ...s, phase: 'running' };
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
  useInterval(rival, d.phase === 'running' || d.phase === 'judging' ? 1_700 : null);
  const [announce, setAnnounce] = useState('');
  useEffect(() => {
    const text = d.phase === 'won' ? 'Your solution was accepted first.' : d.phase === 'lost' ? 'The opponent\u2019s solution was accepted first.' : '';
    const t = setTimeout(() => setAnnounce(text), 100);
    return () => clearTimeout(t);
  }, [d.phase]);

  const over = d.phase === 'won' || d.phase === 'lost';
  const submit = () => setD((s) => (over ? { ...START, phase: 'judging', target: nextTarget(0), attempts: 1 } : { ...s, phase: 'judging', target: nextTarget(s.you), attempts: s.attempts + 1 }));
  const line =
    d.phase === 'idle'
      ? 'Try it. Each cell is one test.'
      : d.phase === 'won'
        ? `Accepted: all ${TOTAL} tests, in ${d.attempts} ${d.attempts === 1 ? 'attempt' : 'attempts'}.`
        : d.phase === 'lost'
          ? 'Your opponent\u2019s solution was accepted first.'
          : d.phase === 'judging'
            ? `Judging attempt ${d.attempts}`
            : d.you + d.opp > TOTAL
              ? 'Cut cells have been passed by both of you.'
              : 'Fix the next bug and submit again.';
  return (
    <div>
      <div className="overflow-hidden">
        <Fencers className="mx-auto text-[7.4px] min-[420px]:text-[8.6px] sm:text-[13px] lg:text-[12.5px] xl:text-[14px]" />
      </div>
      <Piste size="lg" total={TOTAL} left={d.you} right={d.opp} active={d.phase === 'judging'} />
      <div className="mt-2 flex items-center justify-between gap-4">
        <span className="num text-sm">
          <span className="text-you">you {d.you}</span>
          <span className="text-faint">/{TOTAL}</span>
        </span>
        <span className="num text-sm">
          <span className="text-opp">opponent {d.opp}</span>
          <span className="text-faint">/{TOTAL}</span>
        </span>
      </div>
      <div className="mt-3 flex min-h-8 flex-wrap items-center gap-x-4 gap-y-2">
        <Button onClick={submit} disabled={d.phase === 'judging'}>
          {over ? 'Go again' : 'Submit an attempt'}
        </Button>
        <p className="text-sm text-muted">{line}</p>
        <span role="status" className="sr-only">
          {announce}
        </span>
      </div>
    </div>
  );
}
