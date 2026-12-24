'use client';

import { VERDICT_META, type DuelRecap } from '@codeduel/shared';
import { useMemo, useState } from 'react';
import { ChartTip, LineKey, niceTicks, TableView } from '@/components/charts/parts';
import { VerdictLabel } from '@/components/verdict';
import { formatElapsed, verdictTone } from '@/lib/format';
import { chartTime, replayEnd, offlineSpans, scoreAt, scoreSteps } from '@/lib/replay';
import { useWidth } from '@/lib/use-width';

const PLOT = 170;
const LANE = 22;
const M = { top: 10, right: 14, bottom: 20, left: 30 };
const TONE_FILL = { pass: 'fill-pass', fail: 'fill-fail', slow: 'fill-slow', idle: 'fill-muted' };

/** Best score of each player over time, with every judged attempt on its own lane underneath. */
export function TimelineChart({ recap, playhead, onSeek, duration }: { duration?: number; recap: DuelRecap; playhead?: number | null; onSeek?: (ms: number) => void }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const [a, b] = recap.players;
  const end = duration ?? replayEnd(recap.elapsed_ms, recap.timeline);
  const position = (e: React.MouseEvent<SVGSVGElement>) =>
    chartTime(e.clientX - e.currentTarget.getBoundingClientRect().left - M.left, width - M.left - M.right, end);
  const data = useMemo(
    () =>
      [a, b].flatMap((p, i) =>
        p
          ? [
              {
                p,
                side: i === 0 ? ('you' as const) : ('opp' as const),
                steps: scoreSteps(recap.timeline, p.id),
                offline: offlineSpans(recap.timeline, p.id, end),
                attempts: recap.timeline.filter((e) => e.type === 'judged' && e.user_id === p.id && e.status),
              },
            ]
          : [],
      ),
    [recap, a, b, end],
  );
  const total = Math.max(1, ...recap.players.map((p) => p.total_tests));
  const x = (ms: number) => M.left + (Math.min(end, ms) / end) * Math.max(1, width - M.left - M.right);
  const y = (n: number) => M.top + (1 - n / total) * (PLOT - M.top);
  const lanes = PLOT + 10;
  const height = lanes + data.length * LANE + M.bottom;
  const minutes = niceTicks(0, end / 60_000, Math.max(2, Math.min(8, Math.floor(width / 90))));
  const cursor = hover ?? null;
  const yTicks = total <= 4 ? Array.from({ length: total + 1 }, (_, i) => i) : [0, Math.round(total / 2), total];
  return (
    <figure>
      <figcaption className="mb-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
        {data.map((d) => (
          <span key={d.p.id} className="flex items-center gap-2">
            <LineKey side={d.side} /> {d.p.username}
          </span>
        ))}
        <span className="text-faint">tests passed, best attempt so far</span>
      </figcaption>
      <div ref={ref} className="relative" style={{ height }}>
        {width > 0 && (
          <svg
            width={width}
            height={height}
            role="img"
            aria-label={`Tests passed over ${formatElapsed(end)}. ${data.map((d) => `${d.p.username} finished on ${d.p.best_passed} of ${total}`).join('. ')}.`}
            className={onSeek ? 'cursor-pointer' : undefined}
            onPointerMove={(e) => setHover(position(e))}
            onPointerLeave={() => setHover(null)}
            onClick={(e) => onSeek?.(position(e))}
          >
            {yTicks.map((t) => (
              <g key={t}>
                <line x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} className="stroke-line" />
                <text x={M.left - 7} y={y(t) + 3} textAnchor="end" className="num fill-faint text-[10px]">
                  {t}
                </text>
              </g>
            ))}
            {minutes.map((m) => (
              <text key={m} x={x(m * 60_000)} y={height - 5} textAnchor="middle" className="num fill-faint text-[10px]">
                {formatElapsed(m * 60_000)}
              </text>
            ))}
            {data.map((d) => {
              const path = d.steps.map((s, i) => (i === 0 ? `M${x(0)} ${y(0)}` : `H${x(s.at)}V${y(s.passed)}`)).join('') + `H${x(end)}`;
              return (
                <path key={d.p.id} d={path} fill="none" strokeWidth="2" strokeLinejoin="round" className={d.side === 'you' ? 'stroke-you-mark' : 'stroke-opp-mark'} strokeDasharray={d.side === 'opp' ? '7 3' : undefined} />
              );
            })}
            {data.map((d, i) => {
              const cy = lanes + i * LANE + LANE / 2;
              return (
                <g key={d.p.id}>
                  <line x1={M.left} x2={width - M.right} y1={cy} y2={cy} className="stroke-line" />
                  <rect x={M.left - 18} y={cy - 5} width="3" height="10" className={d.side === 'you' ? 'fill-you-mark' : 'fill-opp-mark'} />
                  {d.offline.map(([from, to]) => (
                    <line key={from} x1={x(from)} x2={Math.max(x(from) + 3, x(to))} y1={cy} y2={cy} strokeWidth="5" strokeDasharray="2 2" className="stroke-control">
                      <title>{`Offline from ${formatElapsed(from)} to ${formatElapsed(to)}`}</title>
                    </line>
                  ))}
                  {d.attempts.map((e, k) => {
                    const tone = verdictTone(e.status!);
                    return (
                      <g key={k}>
                        <title>{`${formatElapsed(e.at_ms)} ${VERDICT_META[e.status!].label}, ${e.passed_tests ?? 0} of ${total}`}</title>
                        {/* Shape as well as colour: only an accepted attempt is a full diamond. */}
                        <path
                          d={tone === 'pass' ? `M${x(e.at_ms)} ${cy - 6}l6 6-6 6-6-6z` : `M${x(e.at_ms) - 4} ${cy - 4}h8v8h-8z`}
                          className={`${TONE_FILL[tone]} stroke-bg`}
                          strokeWidth="2"
                          paintOrder="stroke"
                        />
                      </g>
                    );
                  })}
                </g>
              );
            })}
            {playhead != null && <line x1={x(playhead)} x2={x(playhead)} y1={M.top} y2={height - M.bottom} className="stroke-fg" strokeWidth="1.5" />}
            {cursor !== null && <line x1={x(cursor)} x2={x(cursor)} y1={M.top} y2={height - M.bottom} className="stroke-control" />}
          </svg>
        )}
        {cursor !== null && (
          <ChartTip x={x(cursor)} y={PLOT / 2} width={width}>
            <p className="num mb-0.5 text-faint">{formatElapsed(cursor)}</p>
            {data.map((d) => (
              <p key={d.p.id} className="flex items-center gap-2">
                <LineKey side={d.side} />
                <span className="num font-semibold">{scoreAt(d.steps, cursor).passed}</span>
                <span className="text-muted">{d.p.username}</span>
              </p>
            ))}
          </ChartTip>
        )}
      </div>
      <TableView
        head={['Time', 'Player', 'Verdict', 'Tests']}
        rows={recap.timeline
          .filter((e) => e.type === 'judged' && e.status)
          .map((e) => [
            onSeek ? (
              <button key="time" type="button" className="text-you underline underline-offset-2" onClick={() => onSeek(e.at_ms)}>
                {formatElapsed(e.at_ms)}
              </button>
            ) : formatElapsed(e.at_ms),
            recap.players.find((p) => p.id === e.user_id)?.username ?? '',
            <VerdictLabel key="v" status={e.status!} className="font-sans!" />,
            `${e.passed_tests ?? 0}/${e.total_tests ?? total}`,
          ])}
      />
    </figure>
  );
}
