'use client';

import { cn } from '@/lib/cn';
import { TIERS, tierFor, type Profile } from '@codeduel/shared';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { formatDate, formatDelta, formatRating } from '@/lib/format';
import { useWidth } from '@/lib/use-width';
import { ChartTip, TableView } from './parts';

const H = 220;
const M = { top: 12, right: 52, bottom: 22, left: 8 };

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
  const at = hover === null ? null : history[hover];
  const pick = (clientX: number, box: DOMRect) => {
    const t = (clientX - box.left - M.left) / Math.max(1, width - M.left - M.right);
    setHover(Math.min(last, Math.max(0, Math.round(t * last))));
  };
  return (
    <figure>
      <div ref={ref} className="relative" style={{ height: H }}>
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
                  {i % 2 === 1 && <rect x={M.left} y={top} width={width - M.left - M.right} height={bottom - top} className="fill-panel" />}
                  {b.min > g.lo && (
                    <>
                      <line x1={M.left} x2={width - M.right} y1={bottom} y2={bottom} className="stroke-line" />
                      <text x={width - M.right + 6} y={bottom + 3} className="num fill-faint text-[10px]">
                        {b.min}
                      </text>
                    </>
                  )}
                </g>
              );
            })}
            <path d={g.path} fill="none" className="stroke-you-mark" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
            {/* After the line, with a halo, so a rating that crosses a tier name never strikes it out. */}
            {g.bands.map((b, i) => {
              const top = g.y(Math.min(b.max, g.hi));
              if (g.y(Math.max(b.min, g.lo)) - top <= 16) return null;
              return (
                <text key={b.id} x={M.left + 6} y={top + 13} strokeWidth="3" style={{ paintOrder: 'stroke' }} className={cn('fill-faint text-[10px]', i % 2 === 1 ? 'stroke-panel' : 'stroke-bg')}>
                  {b.name}
                </text>
              );
            })}
            <text x={M.left} y={H - 6} className="fill-faint text-[10px]">
              {formatDate(history[0]!.at)}
            </text>
            {history.length > 1 && (
              <text x={width - M.right} y={H - 6} textAnchor="end" className="fill-faint text-[10px]">
                {formatDate(history[last]!.at)}
              </text>
            )}
            {hover === null && (
              <>
                <circle cx={g.x(last)} cy={g.y(history[last]!.rating)} r="4" className="fill-you-mark stroke-bg" strokeWidth="2" />
                <text x={g.x(last) + 9} y={g.y(history[last]!.rating) - 7} className="num fill-fg text-[11px] font-semibold">
                  {formatRating(history[last]!.rating)}
                </text>
              </>
            )}
            {hover !== null && at && (
              <>
                <line x1={g.x(hover)} x2={g.x(hover)} y1={M.top} y2={H - M.bottom} className="stroke-control" />
                <circle cx={g.x(hover)} cy={g.y(at.rating)} r="4.5" className="fill-you-mark stroke-bg" strokeWidth="2" />
              </>
            )}
          </svg>
        )}
        {hover !== null && at && (
          <ChartTip x={g.x(hover)} y={g.y(at.rating)} width={width}>
            <p className="num text-sm font-semibold">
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
