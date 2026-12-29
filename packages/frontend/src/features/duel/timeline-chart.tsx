'use client';

import { shownName, VERDICT_META, type DuelRecap, type DuelTimelineEvent } from '@codeduel/shared';
import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ChartTip, LineKey, niceTicks, TableView } from '@/components/charts/parts';
import { VerdictLabel } from '@/components/verdict';
import { formatElapsed, verdictTone, type Tone } from '@/lib/format';
import { chartTime, offlineSpans, scoreAt, scoreSteps } from '@/lib/replay';
import { useWidth } from '@/lib/use-width';

const PLOT = 210;
const LANE = 26;
const M = { top: 16, right: 12, bottom: 24, left: 34 };
const LANES = PLOT + 10;

/** Shape as well as colour: a diamond is accepted, a triangle ran out of time or memory, a square is wrong. */
const MARK: Record<Tone, (x: number, y: number) => string> = {
  pass: (x, y) => `M${x} ${y - 8}l8 8-8 8-8-8z`,
  slow: (x, y) => `M${x} ${y - 7}l7 12h-14z`,
  fail: (x, y) => `M${x - 5} ${y - 5}h10v10h-10z`,
  idle: (x, y) => `M${x - 6} ${y - 2}h12v4h-12z`,
};

/**
 * Best score of each player over time, with every judged attempt on a lane of its own underneath. Given
 * `onSeek` it is also the replay's control: drag, click or use the keyboard to move the playhead.
 */
export function TimelineChart({ recap, end, at, onSeek }: { recap: DuelRecap; end: number; at: number; onSeek?: ((ms: number) => void) | undefined }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const dragging = useRef(false);
  const total = Math.max(1, ...recap.players.map((p) => p.total_tests));
  const data = useMemo(
    () =>
      recap.players.slice(0, 2).map((p, i) => ({
        p,
        side: i === 0 ? ('you' as const) : ('opp' as const),
        steps: scoreSteps(recap.timeline, p.id),
        offline: offlineSpans(recap.timeline, p.id, end),
        attempts: recap.timeline.filter((e): e is DuelTimelineEvent & { status: NonNullable<DuelTimelineEvent['status']> } => e.type === 'judged' && e.user_id === p.id && !!e.status),
      })),
    [recap, end],
  );
  const inner = Math.max(1, width - M.left - M.right);
  const x = (ms: number) => M.left + (Math.min(end, ms) / end) * inner;
  const y = (n: number) => M.top + (1 - n / total) * (PLOT - M.top);
  const height = LANES + data.length * LANE + M.bottom;
  const minutes = niceTicks(0, end / 60_000, Math.max(2, Math.min(8, Math.floor(width / 90))));
  const yTicks = total <= 4 ? Array.from({ length: total + 1 }, (_, i) => i) : [0, Math.round(total / 2), total];
  const path = (d: (typeof data)[number]) => d.steps.map((s, i) => (i === 0 ? `M${x(0)} ${y(0)}` : `H${x(s.at)}V${y(s.passed)}`)).join('') + `H${x(end)}`;
  const describe = (ms: number) => data.map((d) => `${shownName(d.p)} ${scoreAt(d.steps, ms).passed}`).join(', ');

  const msAt = (e: PointerEvent<SVGSVGElement>) => chartTime(e.clientX - e.currentTarget.getBoundingClientRect().left - M.left, inner, end);
  const onKeyDown = (e: KeyboardEvent) => {
    // Finer than the page's own shortcuts, which move five seconds from anywhere.
    const step = e.shiftKey ? 5_000 : 1_000;
    const to = { ArrowRight: at + step, ArrowLeft: at - step, ArrowUp: at + 5_000, ArrowDown: at - 5_000, PageUp: at + 60_000, PageDown: at - 60_000, Home: 0, End: end }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    onSeek?.(to);
  };
  const slider = onSeek && {
    role: 'slider',
    tabIndex: 0,
    'aria-label': 'Moment in the duel',
    'aria-valuemin': 0,
    'aria-valuemax': Math.round(end / 1000),
    'aria-valuenow': Math.round(at / 1000),
    'aria-valuetext': `${formatElapsed(at)}: ${describe(at)}`,
    onKeyDown,
  };
  return (
    <figure>
      <figcaption className="legend">
        {data.map((d) => (
          <span key={d.p.id} data-side={d.side}>
            {shownName(d.p)}
          </span>
        ))}
        <span className="muted">{onSeek ? 'tests passed. Drag to replay the duel.' : 'tests passed, best attempt so far'}</span>
      </figcaption>
      <div className="timeline" data-live={!!onSeek || undefined} {...slider}>
        <div ref={ref} className="relative" style={{ height }}>
          {width > 0 && (
            <svg
              width={width}
              height={height}
              {...(onSeek ? { 'aria-hidden': true } : { role: 'img', 'aria-label': `Tests passed over ${formatElapsed(end)}. ${data.map((d) => `${shownName(d.p)} finished on ${d.p.best_passed} of ${total}`).join('. ')}.` })}
              onPointerDown={(e) => {
                if (!onSeek || e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                dragging.current = true;
                // A finger may be about to scroll the page; it moves the playhead once it slides or lifts.
                if (e.pointerType === 'mouse') onSeek(msAt(e));
              }}
              onPointerMove={(e) => {
                if (dragging.current) {
                  setHover(null);
                  onSeek?.(msAt(e));
                } else setHover(msAt(e));
              }}
              onPointerUp={(e) => {
                if (dragging.current) onSeek?.(msAt(e));
                dragging.current = false;
              }}
              onPointerCancel={() => {
                dragging.current = false;
                setHover(null);
              }}
              onPointerLeave={() => setHover(null)}
            >
              {yTicks.map((t) => (
                <g key={t}>
                  <path className="ch-grid" d={`M${M.left} ${y(t)}H${width - M.right}`} />
                  <text className="ch-text" x={M.left - 8} y={y(t) + 4} textAnchor="end">
                    {t}
                  </text>
                </g>
              ))}
              {minutes.map((m) => (
                <text key={m} className="ch-text" x={x(m * 60_000)} y={height - 5} textAnchor={m === 0 ? 'start' : x(m * 60_000) > width - 28 ? 'end' : 'middle'}>
                  {formatElapsed(m * 60_000)}
                </text>
              ))}
              {data[0] && <path className="ch-area" d={`${path(data[0])}V${y(0)}H${x(0)}Z`} />}
              {data.toReversed().map((d) => (
                <path key={d.p.id} className={`ch-line ch-${d.side}`} d={path(d)} />
              ))}
              {data.map((d, i) => {
                const cy = LANES + i * LANE + LANE / 2;
                return (
                  <g key={d.p.id}>
                    <path className="ch-grid" d={`M${M.left} ${cy}H${width - M.right}`} />
                    <rect className={`ch-key-${d.side}`} x={M.left - 20} y={cy - 6} width="10" height="12" />
                    {d.offline.map(([from, to]) => (
                      <path key={from} className="ch-offline" d={`M${x(from)} ${cy}H${Math.max(x(from) + 3, x(to))}`}>
                        <title>{`Offline from ${formatElapsed(from)} to ${formatElapsed(to)}`}</title>
                      </path>
                    ))}
                    {d.attempts.map((e, k) => {
                      const tone = verdictTone(e.status);
                      return (
                        <path key={k} className="ch-mark" data-tone={tone} data-past={e.at_ms <= at || undefined} d={MARK[tone](x(e.at_ms), cy)}>
                          <title>{`${formatElapsed(e.at_ms)} ${VERDICT_META[e.status].label}, ${e.passed_tests ?? 0} of ${total}`}</title>
                        </path>
                      );
                    })}
                  </g>
                );
              })}
              {hover !== null && <path className="ch-cursor" d={`M${x(hover)} ${M.top}V${height - M.bottom}`} />}
              {onSeek && (
                <g className="ch-head" transform={`translate(${x(at)} 0)`}>
                  <path d={`M0 ${M.top - 8}V${height - M.bottom}`} />
                  <path className="ch-handle" d={`M-7 ${M.top - 14}H7V${M.top - 6}L0 ${M.top + 1}-7 ${M.top - 6}Z`} />
                </g>
              )}
            </svg>
          )}
          {hover !== null && (
            <ChartTip x={x(hover)} y={PLOT / 2} width={width}>
              <p className="num mb-0.5 text-muted">{formatElapsed(hover)}</p>
              {data.map((d) => (
                <p key={d.p.id} className="flex items-center gap-2">
                  <LineKey side={d.side} />
                  <span className="num strong">{scoreAt(d.steps, hover).passed}</span>
                  <span className="text-muted">{shownName(d.p)}</span>
                </p>
              ))}
            </ChartTip>
          )}
        </div>
      </div>
      <TableView
        head={['Time', 'Player', 'Verdict', 'Tests']}
        rows={recap.timeline
          .filter((e) => e.type === 'judged' && e.status)
          .map((e) => [
            onSeek ? (
              <button key="time" type="button" className="jump" onClick={() => onSeek(e.at_ms)}>
                {formatElapsed(e.at_ms)}
              </button>
            ) : (
              formatElapsed(e.at_ms)
            ),
            recap.players.filter((p) => p.id === e.user_id).map(shownName)[0] ?? '',
            <VerdictLabel key="v" status={e.status!} />,
            `${e.passed_tests ?? 0}/${e.total_tests ?? total}`,
          ])}
      />
    </figure>
  );
}
