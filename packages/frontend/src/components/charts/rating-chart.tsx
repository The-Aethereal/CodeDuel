'use client';

import { TIERS, tierFor, type Profile } from '@codeduel/shared';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { formatDate, formatDelta, formatRating } from '@/lib/format';
import { useWidth } from '@/lib/use-width';
import { ChartTip, TableView } from './parts';

const H = 280;
const M = { top: 14, right: 60, bottom: 30, left: 10 };

export function RatingChart({ history }: { history: Profile['rating_history'] }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const g = useMemo(() => {
    const values = history.map((h) => h.rating);
    const lo = Math.floor((Math.min(...values) - 40) / 50) * 50;
    const hi = Math.ceil((Math.max(...values) + 40) / 50) * 50;
    const iw = Math.max(1, width - M.left - M.right);
    // One step per duel: a calendar axis would crush busy evenings into a vertical line.
    const x = (i: number) => M.left + (history.length > 1 ? (i / (history.length - 1)) * iw : iw / 2);
    const y = (r: number) => M.top + (1 - (r - lo) / (hi - lo)) * (H - M.top - M.bottom);
    const bands = TIERS.map((t, i) => ({ ...t, max: TIERS[i + 1]?.min ?? Infinity })).filter((t) => t.max > lo && t.min < hi);
    return { lo, hi, x, y, bands, path: history.map((h, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(h.rating).toFixed(1)}`).join('') };
  }, [history, width]);
  const last = history.length - 1;
  const lastY = width > 0 ? g.y(history[last]!.rating) : 0;
  const at = hover === null ? null : history[hover];
  const pick = (clientX: number, box: DOMRect) => {
    const t = (clientX - box.left - M.left) / Math.max(1, width - M.left - M.right);
    setHover(Math.min(last, Math.max(0, Math.round(t * last))));
  };
  return (
    <figure>
      <div ref={ref} className="rating-chart" style={{ height: H }}>
        {width > 0 && (
          <svg
            width={width}
            height={H}
            role="img"
            tabIndex={0}
            aria-label={`Rating over ${history.length} rated duels, from ${formatRating(history[0]!.rating)} to ${formatRating(history[last]!.rating)}. Use the arrow keys to read each point.`}
            onPointerMove={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
            onPointerLeave={() => setHover(null)}
            onBlur={() => setHover(null)}
            onKeyDown={(e) => {
              const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
              if (!step) return;
              e.preventDefault();
              setHover((h) => Math.min(last, Math.max(0, (h ?? last + (step < 0 ? 1 : 0)) + step)));
            }}
          >
            {g.bands.map((b, i) => {
              const top = g.y(Math.min(b.max, g.hi));
              const bottom = g.y(Math.max(b.min, g.lo));
              return (
                <g key={b.id}>
                  {i % 2 === 1 && <rect className="ch-band" x={M.left} y={top} width={width - M.left - M.right} height={bottom - top} />}
                  {b.min > g.lo && (
                    <>
                      <line x1={M.left} x2={width - M.right} y1={bottom} y2={bottom} className="ch-grid" />
                      {/* Your own number has the right to this spot. */}
                      {(hover !== null || Math.abs(bottom - lastY) > 15) && (
                        <text x={width - M.right + 10} y={bottom + 4} className="ch-text">
                          {b.min}
                        </text>
                      )}
                    </>
                  )}
                </g>
              );
            })}
            {history.length > 1 && <path className="ch-area" d={`${g.path}V${H - M.bottom}H${g.x(0)}Z`} />}
            <path className="ch-line ch-you" d={g.path} strokeLinejoin="round" />
            {/* After the line, with a halo, so a rating that crosses a tier name never strikes it out. */}
            {g.bands.map((b) => {
              const top = g.y(Math.min(b.max, g.hi));
              if (g.y(Math.max(b.min, g.lo)) - top <= 20) return null;
              return (
                <text key={b.id} x={M.left + 10} y={top + 18} className="ch-tier">
                  {b.name}
                </text>
              );
            })}
            <text x={M.left} y={H - 8} className="ch-text">
              {formatDate(history[0]!.at)}
            </text>
            {history.length > 1 && (
              <text x={width - M.right} y={H - 8} textAnchor="end" className="ch-text">
                {formatDate(history[last]!.at)}
              </text>
            )}
            {hover === null && (
              <>
                <circle cx={g.x(last)} cy={g.y(history[last]!.rating)} r="4" className="ch-dot" />
                <text x={width - M.right + 10} y={lastY + 5} className="ch-now">
                  {formatRating(history[last]!.rating)}
                </text>
              </>
            )}
            {hover !== null && at && (
              <>
                <line x1={g.x(hover)} x2={g.x(hover)} y1={M.top} y2={H - M.bottom} className="ch-cursor" />
                <circle cx={g.x(hover)} cy={g.y(at.rating)} r="4.5" className="ch-dot" />
              </>
            )}
          </svg>
        )}
        {hover !== null && at && (
          <ChartTip x={g.x(hover)} y={g.y(at.rating)} width={width}>
            <p className="num strong">
              {formatRating(at.rating)} <span className="font-normal text-muted">{formatDelta(at.change)}</span>
            </p>
            <p className="text-muted">
              {tierFor(at.rating).name}, {formatDate(at.at)}
            </p>
          </ChartTip>
        )}
      </div>
      <TableView
        head={['Date', 'Rating', 'Change', 'Duel']}
        rows={history.toReversed().map((h) => [
          formatDate(h.at),
          formatRating(h.rating),
          formatDelta(h.change),
          <Link key="l" className="hover:underline" href={`/duels/${h.code}/recap`}>
            {h.code}
          </Link>,
        ])}
      />
    </figure>
  );
}
