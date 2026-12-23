'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Follows the pointer inside a `relative` chart box and flips before it would leave it. */
export function ChartTip({ x, y, width, children }: { x: number; y: number; width: number; children: ReactNode }) {
  const flip = x > width / 2;
  return (
    <div
      className="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-line-strong bg-raised px-2.5 py-1.5 text-xs shadow-pop"
      style={{ left: x, top: y, transform: `translate(${flip ? 'calc(-100% - 10px)' : '10px'}, -50%)` }}
    >
      {children}
    </div>
  );
}

export const LineKey = ({ side }: { side: 'you' | 'opp' }) => (
  <svg aria-hidden width="14" height="6" className="inline-block shrink-0">
    <line x1="0" x2="14" y1="3" y2="3" strokeWidth="2" className={side === 'you' ? 'stroke-you-mark' : 'stroke-opp-mark'} strokeDasharray={side === 'opp' ? '5 2' : undefined} />
  </svg>
);

/** The same numbers as a table, for screen readers and for anyone who prefers reading them. */
export function TableView({ head, rows, className }: { head: string[]; rows: ReactNode[][]; className?: string }) {
  return (
    <details className={cn('mt-2 text-xs', className)}>
      <summary className="w-fit text-faint hover:text-fg">Show as a table</summary>
      <div className="mt-2 max-h-64 relative overflow-auto border-y border-line">
        <table className="w-full">
          <thead className="sticky top-0 bg-bg text-left text-faint">
            <tr>
              {head.map((h) => (
                <th key={h} className="h-7 border-b border-line pr-4 font-normal">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-line last:border-0">
                {r.map((c, j) => (
                  <td key={j} className="num h-7 pr-4">
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function niceTicks(min: number, max: number, count: number): number[] {
  const span = Math.max(1, max - min);
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw);
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}
