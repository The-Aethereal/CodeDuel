import { Copy, Pause, Play } from '@phosphor-icons/react';
import { VERDICT_META } from '@codeduel/shared';
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { formatDelta, formatElapsed, formatMb, formatMs, verdictTone } from '../../../packages/frontend/src/lib/format';
import { RECAP, SOLUTIONS } from './data';
import { Button, Code, DifficultyMark, Piste, TierMark, useInterval, Verdict } from './ui';

const END = RECAP.elapsed;
const best = (side: 0 | 1, at: number) => Math.max(0, ...RECAP.attempts.filter((a) => a.side === side && a.at <= at).map((a) => a.passed));
/** What the editor held at that moment. The product replays saved snapshots; here the text simply grows. */
const typed = (side: 0 | 1, at: number) => {
  const lines = SOLUTIONS[side]!.replace(/\n$/, '').split('\n');
  return lines.slice(0, Math.max(1, Math.ceil(lines.length * Math.min(1, at / (END * (side ? 0.8 : 0.94)))))).join('\n');
};

function Timeline({ at, onSeek }: { at: number; onSeek: (ms: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(e!.contentRect.width));
    ro.observe(ref.current!);
    return () => ro.disconnect();
  }, []);
  const m = { l: 34, r: 12, t: 12 };
  const H = 200;
  const lane = 26;
  const x = (ms: number) => m.l + (ms / END) * Math.max(1, w - m.l - m.r);
  const y = (n: number) => m.t + (1 - n / RECAP.total) * (H - m.t);
  const path = (side: 0 | 1) =>
    RECAP.attempts
      .filter((a) => a.side === side)
      .reduce<[string, number]>(([p, top], a) => (a.passed > top ? [`${p}H${x(a.at)}V${y(a.passed)}`, a.passed] : [p, top]), [`M${x(0)} ${y(0)}`, 0])[0] + `H${x(END)}`;
  const seek = (e: React.PointerEvent) => {
    const box = e.currentTarget.getBoundingClientRect();
    onSeek(Math.round(Math.min(1, Math.max(0, (e.clientX - box.left - m.l) / (w - m.l - m.r))) * END));
  };
  const step = w < 520 ? 4 : 2;
  return (
    <div
      ref={ref}
      className="timeline"
      role="slider"
      tabIndex={0}
      aria-label="Moment in the duel"
      aria-valuemin={0}
      aria-valuemax={END / 1000}
      aria-valuenow={Math.round(at / 1000)}
      aria-valuetext={`${formatElapsed(at)}: ${best(0, at)} to ${best(1, at)}`}
      onKeyDown={(e) => {
        const by = { ArrowRight: 10_000, ArrowLeft: -10_000, PageUp: 60_000, PageDown: -60_000, Home: -END, End: END }[e.key];
        if (by === undefined) return;
        e.preventDefault();
        onSeek(Math.min(END, Math.max(0, at + by)));
      }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        seek(e);
      }}
      onPointerMove={(e) => e.buttons === 1 && seek(e)}
    >
      {w > 0 && (
        <svg width={w} height={H + lane * 2 + 34} aria-hidden>
          {[0, 9, 17].map((t) => (
            <g key={t}>
              <path className="ch-grid" d={`M${m.l} ${y(t)}H${w - m.r}`} />
              <text className="ch-text" x={m.l - 8} y={y(t) + 4} textAnchor="end">
                {t}
              </text>
            </g>
          ))}
          {Array.from({ length: Math.floor(END / 60_000 / step) + 1 }, (_, i) => i * step).map((min) => (
            <text key={min} className="ch-text" x={x(min * 60_000)} y={H + lane * 2 + 28} textAnchor={min ? 'middle' : 'start'}>
              {formatElapsed(min * 60_000)}
            </text>
          ))}
          <path className="ch-area ch-area-you" d={`${path(0)}V${y(0)}H${x(0)}Z`} />
          <path className="ch-line ch-opp" d={path(1)} />
          <path className="ch-line ch-you" d={path(0)} />
          {([0, 1] as const).map((s) => {
            const cy = H + 14 + lane * s + 8;
            return (
              <g key={s}>
                <path className="ch-grid" d={`M${m.l} ${cy}H${w - m.r}`} />
                <rect className={s ? 'ch-key ch-key-opp' : 'ch-key ch-key-you'} x={m.l - 20} y={cy - 6} width="10" height="12" />
                {RECAP.attempts
                  .filter((a) => a.side === s)
                  .map((a) => {
                    const tone = verdictTone(a.status);
                    return (
                      <path key={a.at} className="ch-mark" data-tone={tone} data-past={a.at <= at || undefined} d={tone === 'pass' ? `M${x(a.at)} ${cy - 8}l8 8-8 8-8-8z` : tone === 'slow' ? `M${x(a.at)} ${cy - 7}l7 12h-14z` : `M${x(a.at) - 5} ${cy - 5}h10v10h-10z`}>
                        <title>{`${formatElapsed(a.at)} ${VERDICT_META[a.status].label}, ${a.passed} of ${RECAP.total}`}</title>
                      </path>
                    );
                  })}
              </g>
            );
          })}
          <g className="ch-head" transform={`translate(${x(at)} 0)`}>
            <path d={`M0 ${m.t - 6}V${H + lane * 2 + 10}`} />
            <path className="ch-handle" d="M-6 0H6V7L0 13-6 7Z" />
          </g>
        </svg>
      )}
    </div>
  );
}

export function Recap({ go }: { go: (s: string) => void }) {
  const [at, setAt] = useState(END);
  const [playing, setPlaying] = useState(false);
  useInterval(() => setAt((t) => (t + 4000 >= END ? (setPlaying(false), END) : t + 4000)), playing ? 80 : null);
  const [a, b] = RECAP.players as [(typeof RECAP.players)[0], (typeof RECAP.players)[0]];
  const code = useMemo(() => [typed(0, at), typed(1, at)], [at]);
  const rows: [string, (p: typeof a) => ReactNode][] = [
    ['Tests passed', (p) => `${p.passed}/${RECAP.total}`],
    ['Attempts', (p) => p.attempts],
    ['Solved at', (p) => (p.solved ? formatElapsed(p.solved) : '\u2013')],
    ['Best verdict', (p) => <Verdict status={p.status} />],
    ['Slowest test', (p) => formatMs(p.ms)],
    ['Peak memory', (p) => formatMb(p.mb)],
    ['Rating', (p) => <>{p.after} <span className="muted">{formatDelta(p.after - p.before)}</span></>],
  ];
  return (
    <div className="page recap">
      <header className="recap-head">
        <div>
          <h1 className="display-2">
            <span className="you">parry_queen</span> beat <span className="opp">big_o_no</span>
          </h1>
          <p>First accepted solution, submitted after 13:48.</p>
        </div>
        <div className="actions">
          <Button variant="primary" onClick={() => go('duel')}>
            Offer a rematch
          </Button>
          <Button icon={<Copy size={16} aria-hidden />}>Copy link</Button>
        </div>
      </header>
      <p className="facts recap-facts">
        <a href="#duel" onClick={(e) => (e.preventDefault(), go('duel'))}>
          {RECAP.problem}
        </a>
        <DifficultyMark value="medium" />
        <span>Rated</span>
        <span>
          <span className="num strong">13:51</span> of 30 min
        </span>
        <span>{RECAP.date}</span>
      </p>

      <section className="replay" aria-label="Replay">
        <div className="replay-bar">
          <Button
            icon={playing ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}
            onClick={() => {
              if (!playing && at >= END) setAt(0);
              setPlaying(!playing);
            }}
          >
            {playing ? 'Pause' : 'Replay'}
          </Button>
          <p className="replay-time num">
            <span className="strong">{formatElapsed(at)}</span> / {formatElapsed(END)}
          </p>
          <p className="replay-score num">
            <span className="you">{best(0, at)}</span>
            <span className="muted"> to </span>
            <span className="opp">{best(1, at)}</span>
          </p>
        </div>
        <Piste size="lg" total={RECAP.total} left={best(0, at)} right={best(1, at)} names={[a.name, b.name]} />
        <div className="recap-grid">
          <div>
            <h2 className="h2">How it went</h2>
            <p className="legend">
              <span data-side="you">{a.name}</span>
              <span data-side="opp">{b.name}</span>
              <span className="muted">tests passed. Drag to replay the duel.</span>
            </p>
            <Timeline at={at} onSeek={(t) => (setPlaying(false), setAt(t))} />
          </div>
          <div>
            <h2 className="h2">Side by side</h2>
            <table className="table compare">
              <thead>
                <tr>
                  <th>
                    <span className="sr-only">Measure</span>
                  </th>
                  {[a, b].map((p, i) => (
                    <th key={p.name} className={i ? 'opp' : 'you'}>
                      {p.name} <TierMark rating={p.after} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(([t, f]) => (
                  <tr key={t}>
                    <td className="muted">{t}</td>
                    <td className="num">{f(a)}</td>
                    <td className="num">{f(b)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="solutions">
          {[a, b].map((p, i) => (
            <section key={p.name} className="pane" data-side={i ? 'opp' : 'you'} aria-label={`${p.name}'s code`}>
              <div className="pane-bar">
                <span className="name">{p.name}</span>
                <span className="muted">C++20</span>
                <span className="spring" />
                <span className="num">
                  {best(i as 0 | 1, at)}/{RECAP.total}
                </span>
              </div>
              <Code source={code[i]!} label={`${p.name}'s code at ${formatElapsed(at)}`} />
            </section>
          ))}
        </div>
      </section>
    </div>
  );
}
