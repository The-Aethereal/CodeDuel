'use client';

import type { AdminOverview } from '@codeduel/shared';
import { useState } from 'react';
import { formatCount } from '@/lib/format';
import { useWidth } from '@/lib/use-width';
import { ChartTip, niceTicks, TableView } from './parts';

const H = 190;
const M = { top: 10, right: 4, bottom: 26, left: 38 };
const hour = (iso: string) => `${String(new Date(iso).getHours()).padStart(2, '0')}:00`;

export function HourlyChart({ data }: { data: AdminOverview['hourly'] }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(4, ...data.map((d) => d.submissions));
  const ticks = niceTicks(0, max, 4);
  const top = Math.max(max, ticks.at(-1) ?? max);
  const band = Math.max(1, (width - M.left - M.right) / Math.max(1, data.length));
  const y = (v: number) => M.top + (1 - v / top) * (H - M.top - M.bottom);
  const bar = Math.min(26, band - 3);
  const every = width < 420 ? 6 : 4;
  const at = hover === null ? null : data[hover];
  return (
    <figure>
      <div className="desk-chart">
        <div ref={ref} className="relative" style={{ height: H }}>
          {width > 0 && (
            <svg width={width} height={H} role="img" aria-label="Submissions per hour over the last 24 hours" onPointerLeave={() => setHover(null)}>
              {ticks.map((t) => (
                <g key={t}>
                  <line x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} className="desk-chart-grid" />
                  <text x={M.left - 8} y={y(t) + 4} textAnchor="end">
                    {formatCount(t)}
                  </text>
                </g>
              ))}
              {data.map((d, i) => {
                const x = M.left + i * band + (band - bar) / 2;
                return (
                  <g key={d.hour} onPointerEnter={() => setHover(i)}>
                    <rect x={M.left + i * band} y={M.top} width={band} height={H - M.top - M.bottom} className="desk-chart-hit" />
                    {d.submissions > 0 && <rect x={x} y={y(d.submissions)} width={bar} height={H - M.bottom - y(d.submissions)} className="desk-chart-bar" data-on={hover === i || undefined} />}
                    {i % every === 0 && (
                      <text x={x} y={H - 6}>
                        {hour(d.hour)}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          )}
          {hover !== null && at && (
            <ChartTip x={M.left + (hover + 0.5) * band} y={Math.max(28, y(at.submissions))} width={width}>
              <p className="num strong">{formatCount(at.submissions)}</p>
              <p className="text-muted">submissions from {hour(at.hour)}</p>
            </ChartTip>
          )}
        </div>
      </div>
      <TableView head={['Hour', 'Submissions']} rows={data.map((d) => [hour(d.hour), formatCount(d.submissions)])} />
    </figure>
  );
}
