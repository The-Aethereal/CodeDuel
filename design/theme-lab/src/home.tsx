import { LANGUAGE_LIST } from '@codeduel/shared';
import { useState } from 'react';
import { JUDGING, LADDER, LIVE, SITUATIONS } from './data';
import { LiveList } from './arena';
import { Button, Digits, Epee, Piste, TierMark, useInterval } from './ui';

const TOTAL = 24;
type Phase = 'ready' | 'judging' | 'running' | 'won' | 'lost';
/** Opens mid-bout: an empty strip would explain nothing. */
const OPENING = { phase: 'ready' as Phase, you: 11, opp: 8, target: 0, tries: 2 };

/** Circle, chords and paces, after the plates in 17th-century fencing manuals. Only one theme shows it. */
function Plate() {
  const pts = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
    return [500 + Math.cos(a) * 460, 500 + Math.sin(a) * 460] as const;
  });
  const line = (a: number, b: number) => `M${pts[a]!.map((n) => n.toFixed(1)).join(' ')}L${pts[b]!.map((n) => n.toFixed(1)).join(' ')}`;
  return (
    <svg className="plate" viewBox="0 0 1000 1000" aria-hidden>
      <circle cx="500" cy="500" r="484" />
      <circle cx="500" cy="500" r="476" />
      <circle cx="500" cy="500" r="460" />
      <path d={[0, 4, 8, 12].map((i) => line(i, (i + 4) % 16)).join('')} />
      <path d={[2, 6, 10, 14].map((i) => line(i, (i + 4) % 16)).join('')} />
      <path d={[0, 2, 4, 6].map((i) => line(i, i + 8)).join('')} />
      <path className="plate-fine" d={Array.from({ length: 16 }, (_, i) => line(i, (i + 6) % 16)).join('')} />
      {pts.map(([x, y], i) => (
        <text key={i} x={500 + (x - 500) * 0.955} y={500 + (y - 500) * 0.955 + 6} textAnchor="middle">
          {'ABCDEFGHIKLMNOPQ'[i]}
        </text>
      ))}
    </svg>
  );
}

function Stage() {
  const [d, setD] = useState(OPENING);
  useInterval(
    () =>
      setD((s) => {
        if (s.phase !== 'judging') return s;
        if (s.you >= s.target) return { ...s, phase: 'running' };
        return { ...s, you: s.you + 1, phase: s.you + 1 === TOTAL ? 'won' : 'judging' };
      }),
    d.phase === 'judging' ? 95 : null,
  );
  useInterval(
    () =>
      setD((s) => {
        const opp = Math.min(TOTAL, s.opp + 1 + Math.floor(Math.random() * 3));
        return { ...s, opp, phase: opp === TOTAL ? 'lost' : s.phase };
      }),
    d.phase === 'running' || d.phase === 'judging' ? 2200 : null,
  );
  const over = d.phase === 'won' || d.phase === 'lost';
  const submit = () =>
    setD((s) => {
      const from = over ? 0 : s.you;
      return { phase: 'judging', you: from, opp: over ? 0 : s.opp, target: Math.min(TOTAL, from + 4 + Math.floor(Math.random() * 6)), tries: over ? 1 : s.tries + 1 };
    });
  const line = {
    ready: 'Each cell is one test. Your blade reaches as far as your code does.',
    judging: `Judging attempt ${d.tries}`,
    running: d.you + d.opp > TOTAL ? 'You have crossed. Shared cells are passed by both of you.' : 'Not there yet. Fix the next bug and submit again.',
    won: `Accepted: all ${TOTAL} tests, in ${d.tries} ${d.tries === 1 ? 'attempt' : 'attempts'}.`,
    lost: 'Your opponent\u2019s solution was accepted first.',
  }[d.phase];
  return (
    <div className="stage" data-phase={d.phase} style={{ '--l': d.you / TOTAL, '--r': d.opp / TOTAL } as React.CSSProperties}>
      <i className="disc disc-you" aria-hidden />
      <i className="disc disc-opp" aria-hidden />
      <Plate />
      <div className="tally" data-side="you">
        <span className="tally-name">You</span>
        <Digits className="tally-num" value={String(d.you).padStart(2, '0')} />
        <span className="tally-of">of {TOTAL} tests</span>
      </div>
      <div className="tally" data-side="opp">
        <span className="tally-name">Opponent</span>
        <Digits className="tally-num" value={String(d.opp).padStart(2, '0')} />
        <span className="tally-of">of {TOTAL} tests</span>
      </div>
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
        <p>{line}</p>
      </div>
    </div>
  );
}

export function Home({ go }: { go: (s: string) => void }) {
  return (
    <div className="home">
      <section className="hero">
        <h1 className="display">
          <span>One problem. </span>
          <span>Two people. </span>
          <span>First solve wins.</span>
        </h1>
        <div className="hero-side">
          <p className="lede">CodeDuel pairs you with someone at your level and starts the clock. Write the solution before they do.</p>
          <div className="actions">
            <Button variant="primary" size="lg" onClick={() => go('arena')}>
              Find an opponent
            </Button>
            <Button size="lg" onClick={() => go('duel')}>
              Practise alone
            </Button>
          </div>
        </div>
        <Stage />
      </section>

      <section className="reading">
        <h2 className="h2">Reading the strip</h2>
        <ol>
          {SITUATIONS.map((s, i) => (
            <li key={s.title} className="situation" data-at={i}>
              <Piste size="lg" total={24} left={s.left} right={s.right} />
              <div className="situation-note">
                <h3 className="h3">{s.title}</h3>
                <p>{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="now">
        <div>
          <h2 className="h2">Live now</h2>
          <LiveList duels={LIVE} />
        </div>
        <div>
          <h2 className="h2">Top of the ladder</h2>
          <ol className="rank-list">
            {LADDER.slice(0, 6).map((p) => (
              <li key={p.name}>
                <span className="rank num">{p.rank}</span>
                <span className="name">{p.name}</span>
                <TierMark rating={p.rating} />
                <span className="num strong">{p.rating}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="judging">
        <div>
          <h2 className="h2">How your code is judged</h2>
          <dl>
            {JUDGING.map(([t, x]) => (
              <div key={t}>
                <dt>{t}</dt>
                <dd>{x}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <h2 className="h2">Languages</h2>
          <table className="table">
            <thead className="sr-only">
              <tr>
                <th>Language</th>
                <th>Version</th>
                <th>Time allowance</th>
              </tr>
            </thead>
            <tbody>
              {LANGUAGE_LIST.map((l) => (
                <tr key={l.id}>
                  <td className="strong">{l.name}</td>
                  <td className="num muted">{l.version}</td>
                  <td className="num r">{l.timeFactor}x</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="hint">Slower runtimes get a multiple of the time limit, so the language you know is a fair choice.</p>
        </div>
      </section>
    </div>
  );
}
