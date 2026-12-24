import { ArrowCounterClockwise, CaretDown, Flag, PaperPlaneTilt, Play } from '@phosphor-icons/react';
import type { SubmissionStatus } from '@codeduel/shared';
import { useState } from 'react';
import { formatClock, formatMb, formatMs } from '../../../packages/frontend/src/lib/format';
import { DRAFT, ME, PROBLEM, RIVAL } from './data';
import { Button, Code, DifficultyMark, Digits, Piste, Tabs, TierMark, useInterval, Verdict } from './ui';

const TOTAL = PROBLEM.total;
type Run = 'idle' | 'running' | 'done';
const START = {
  left: 17 * 60 + 42,
  me: 7,
  opp: 9,
  tries: 1,
  oppTries: 2,
  phase: 'live' as 'live' | 'judging' | 'won',
  /** Tests of the attempt on screen: the first one ended on test 8. */
  shown: 7,
  verdict: 'wrong_answer' as SubmissionStatus,
};

function Meter({ label, value, limit, format }: { label: string; value: number; limit: number; format: (n: number) => string }) {
  return (
    <div className="meter">
      <span>
        <span className="muted">{label}</span>
        <span className="num">
          <span className="strong">{format(value)}</span> / {format(limit)}
        </span>
      </span>
      <i aria-hidden>
        <b style={{ transform: `scaleX(${value / limit})` }} />
      </i>
    </div>
  );
}

function Statement() {
  return (
    <article className="prose">
      <h1 className="h1">{PROBLEM.title}</h1>
      <p className="facts">
        <DifficultyMark value={PROBLEM.difficulty} />
        <span>
          <span className="num strong">1.5 s</span> time
        </span>
        <span>
          <span className="num strong">256 MB</span> memory
        </span>
      </p>
      <p>
        The armoury sells a blade for exactly <var>x</var> and never gives change. You have unlimited coins of <var>n</var> denominations.
      </p>
      <p>
        What is the smallest number of coins that adds up to exactly <var>x</var>?
      </p>
      <h2 className="h3">Input</h2>
      <p>
        The first line contains <var>n</var> and <var>x</var>. The second line contains the denominations{' '}
        <var>
          c<sub>1</sub>, …, c<sub>n</sub>
        </var>
        .
      </p>
      <h2 className="h3">Output</h2>
      <p>
        The minimum number of coins, or <code>-1</code> if <var>x</var> cannot be paid exactly.
      </p>
      <h2 className="h3">Constraints</h2>
      <ul>
        <li>
          1 ≤ <var>n</var> ≤ 50
        </li>
        <li>
          1 ≤ <var>x</var> ≤ 10<sup>6</sup>
        </li>
        <li>
          1 ≤{' '}
          <var>
            c<sub>i</sub>
          </var>{' '}
          ≤ 10<sup>6</sup>
        </li>
      </ul>
      <h2 className="h3">Samples</h2>
      {PROBLEM.samples.map((s, i) => (
        <figure key={i} className="sample">
          <div>
            <figcaption>Input {i + 1}</figcaption>
            <pre>{s.input}</pre>
          </div>
          <div>
            <figcaption>Output {i + 1}</figcaption>
            <pre>{s.output}</pre>
          </div>
          {s.note && <p>{s.note}</p>}
        </figure>
      ))}
    </article>
  );
}

export function Duel({ go }: { go: (s: string) => void }) {
  const [d, setD] = useState(START);
  const [code, setCode] = useState(DRAFT);
  const [left, setLeft] = useState<'problem' | 'attempts'>('problem');
  const [tab, setTab] = useState<'samples' | 'custom' | 'stress' | 'submission'>('submission');
  const [pane, setPane] = useState<'problem' | 'code' | 'results'>('problem');
  const [run, setRun] = useState<Run>('idle');
  const [picked, setPicked] = useState<number | null>(null);
  const over = d.phase === 'won';

  useInterval(
    () =>
      setD((s) => {
        const next = { ...s, left: Math.max(0, s.left - 1) };
        // The opponent submits once while you read.
        return s.left === 17 * 60 + 24 ? { ...next, opp: 13, oppTries: 3 } : next;
      }),
    over ? null : 1000,
  );
  useInterval(
    () =>
      setD((s) => {
        const shown = s.shown + 1;
        const won = shown >= TOTAL;
        return { ...s, shown, me: Math.max(s.me, shown), phase: won ? 'won' : 'judging', verdict: won ? 'accepted' : 'running' };
      }),
    d.phase === 'judging' ? 130 : null,
  );
  useInterval(() => setRun('done'), run === 'running' ? 700 : null);

  const submit = () => {
    setTab('submission');
    setPane('results');
    setPicked(null);
    setD((s) => ({ ...s, phase: 'judging', shown: 0, tries: s.tries + 1, verdict: 'running' }));
  };
  const runSamples = () => {
    setTab('samples');
    setPane('results');
    setRun('running');
  };
  const again = () => {
    setD(START);
    setRun('idle');
    setPicked(null);
  };

  const failedAt = d.verdict === 'wrong_answer' ? d.shown : -1;
  const pick = picked ?? (failedAt >= 0 ? failedAt : null);
  const actions = (
    <>
      <Button size="sm" icon={<Play size={14} aria-hidden />} keys="Ctrl '" onClick={runSamples} pending={run === 'running'} disabled={over}>
        Run
      </Button>
      <Button size="sm" variant="primary" icon={<PaperPlaneTilt size={14} aria-hidden />} keys="Ctrl Enter" onClick={submit} pending={d.phase === 'judging'} disabled={over}>
        Submit
      </Button>
    </>
  );
  return (
    <div className="duel" data-phase={d.phase}>
      <section className="bout" aria-label="Duel">
        <div className="fencer" data-side="you">
          <span className="name">{ME.name}</span>
          <span className="fencer-rating">
            <TierMark rating={ME.rating} />
            <span className="num">{ME.rating}</span>
          </span>
          <span className="fencer-meta">
            {d.tries} {d.tries === 1 ? 'attempt' : 'attempts'}
            {d.phase === 'judging' ? <span className="blink">judging</span> : <Verdict status={d.verdict} short />}
          </span>
        </div>
        <div className="score" data-side="you">
          <Digits value={String(d.me).padStart(2, '0')} />
          <span className="score-of">/{TOTAL}</span>
        </div>
        <div className="clock" role="timer" aria-label="Time left" data-low={d.left < 60 || undefined}>
          <Digits value={formatClock(d.left * 1000)} />
        </div>
        <div className="score" data-side="opp">
          <Digits value={String(d.opp).padStart(2, '0')} />
          <span className="score-of">/{TOTAL}</span>
        </div>
        <div className="fencer" data-side="opp">
          <span className="name">{RIVAL.name}</span>
          <span className="fencer-rating">
            <TierMark rating={RIVAL.rating} />
            <span className="num">{RIVAL.rating}</span>
          </span>
          <span className="fencer-meta">
            {d.oppTries} attempts
            <Verdict status="time_limit_exceeded" short />
          </span>
        </div>
        <Piste size="lg" total={TOTAL} left={d.me} right={d.opp} active={d.phase === 'judging'} names={[ME.name, RIVAL.name]} />
      </section>

      {over && (
        <section className="outcome" role="status">
          <p className="outcome-title">You won</p>
          <p className="outcome-text">
            Every test passed, with {formatClock(d.left * 1000)} to spare. Rating <span className="num">1458</span> to <span className="num strong">1474</span>.
          </p>
          <div className="outcome-act">
            <Button size="sm" onClick={again}>
              Rematch
            </Button>
            <Button size="sm" onClick={() => go('recap')}>
              See the recap
            </Button>
          </div>
        </section>
      )}

      <div className="pane-tabs">
        <Tabs label="Panes" value={pane} onChange={setPane} tabs={[['problem', 'Problem'], ['code', 'Code'], ['results', 'Results']]} />
      </div>
      <div className="bench" data-pane={pane}>
        <section className="pane pane-problem" aria-label="Problem">
          <div className="pane-bar">
            <Tabs label="Problem" value={left} onChange={setLeft} tabs={[['problem', 'Problem'], ['attempts', 'Your attempts']]} />
          </div>
          <div className="pane-body">
            {left === 'problem' ? (
              <Statement />
            ) : (
              <table className="table attempts">
                <tbody>
                  <tr>
                    <td>
                      <Verdict status="wrong_answer" />
                    </td>
                    <td className="num r">7/{TOTAL}</td>
                    <td className="num r">9:06</td>
                  </tr>
                </tbody>
              </table>
            )}
          </div>
        </section>
        <section className="pane pane-code" aria-label="Your solution">
          <div className="pane-bar">
            <button type="button" className="lang">
              C++20 <CaretDown size={12} aria-hidden />
            </button>
            <span className="num muted limits">GCC 13, 1.5 s, 256 MB</span>
            <span className="spring" />
            <button type="button" className="icon-btn" aria-label="Restore the draft" title="Restore the draft" onClick={() => setCode(DRAFT)}>
              <ArrowCounterClockwise size={16} />
            </button>
            <button type="button" className="icon-btn" aria-label="Resign" title="Resign">
              <Flag size={16} />
            </button>
            <span className="bar-actions">{actions}</span>
          </div>
          <Code source={code} onChange={setCode} label="Your solution" />
        </section>
        <section className="pane pane-results" aria-label="Results">
          <div className="pane-bar">
            <Tabs label="Results" value={tab} onChange={setTab} tabs={[['samples', 'Samples'], ['custom', 'Custom input'], ['stress', 'Stress'], ['submission', 'Submission']]} />
          </div>
          <div className="pane-body results">
            {tab === 'submission' && (
              <>
                <div className="result-head">
                  <p className="result-title">
                    <Verdict status={d.verdict} />
                  </p>
                  <p className="num muted">
                    {d.shown} of {TOTAL} tests
                  </p>
                </div>
                <div className="cases" role="group" aria-label="Tests">
                  {Array.from({ length: TOTAL }, (_, i) => {
                    const tone = i < d.shown ? 'pass' : i === failedAt ? 'fail' : 'idle';
                    return (
                      <button key={i} type="button" className="case num" data-tone={tone} data-next={(d.phase === 'judging' && i === d.shown) || undefined} disabled={tone === 'idle'} aria-pressed={pick === i} aria-label={`Test ${i + 1}: ${tone === 'pass' ? 'Accepted' : tone === 'fail' ? 'Wrong answer' : 'not run'}`} onClick={() => setPicked(i)}>
                        {tone === 'fail' ? 'WA' : i + 1}
                      </button>
                    );
                  })}
                </div>
                {pick !== null && d.phase !== 'judging' && (
                  <div className="case-detail">
                    <p>
                      <span className="strong">Test {pick + 1}</span> <Verdict status={pick === failedAt ? 'wrong_answer' : 'accepted'} />
                    </p>
                    <Meter label="Time" value={(24 + pick * 11) % 190} limit={1500} format={formatMs} />
                    <Meter label="Memory" value={(4 + pick * 0.9) % 16} limit={256} format={formatMb} />
                    <p className="hint">This is a hidden test. Its input and output are not shown, so nobody can hard-code the answer.</p>
                  </div>
                )}
              </>
            )}
            {tab === 'samples' &&
              (run === 'done' ? (
                <>
                  <div className="result-head">
                    <p className="result-title">
                      <span className="verdict" data-tone="pass">
                        All 2 samples passed
                      </span>
                    </p>
                  </div>
                  <figure className="sample">
                    <div>
                      <figcaption>Input</figcaption>
                      <pre>{PROBLEM.samples[0]!.input}</pre>
                    </div>
                    <div>
                      <figcaption>Your output</figcaption>
                      <pre>{PROBLEM.samples[0]!.output}</pre>
                    </div>
                  </figure>
                </>
              ) : (
                <div className="empty">
                  <p className="strong">{run === 'running' ? <span className="blink">Running</span> : 'Samples have not been run'}</p>
                  <p className="muted">Run checks your code against the samples in the statement. It does not count as an attempt.</p>
                </div>
              ))}
            {(tab === 'custom' || tab === 'stress') && (
              <div className="empty">
                <p className="strong">{tab === 'custom' ? 'Try your own input' : 'Look for a counterexample'}</p>
                <p className="muted">{tab === 'custom' ? 'Type the input your program should read, then run it.' : 'Give a generator and a slow, correct solution. The judge compares them with yours until they differ.'}</p>
              </div>
            )}
          </div>
        </section>
      </div>
      <div className="thumb-bar">{actions}</div>
    </div>
  );
}
