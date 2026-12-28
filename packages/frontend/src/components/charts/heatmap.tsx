'use client';

import { useMemo, useState } from 'react';
import { formatDate, plural } from '@/lib/format';
import { useWidth } from '@/lib/use-width';

const DAY = 86_400_000;
const WEEKS = 53;
const GAP = 3;
const HEAD = 20;
/** One hue from the empty cell to the full accent, so every theme keeps the same order of steps. */
const LEVELS = [0, 34, 56, 78, 100].map((n) => (n === 0 ? 'var(--cell)' : n === 100 ? 'var(--you)' : `color-mix(in oklab, var(--you) ${n}%, var(--cell))`));
const level = (n: number) => (n === 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : n < 12 ? 3 : 4);

export function Heatmap({ activity, today }: { activity: Record<string, number>; /** The player's own date. */ today: string }) {
  const [ref, width] = useWidth();
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null);
  const { days, months, active } = useMemo(() => {
    const end = Date.parse(today);
    const weekday = (new Date(end).getUTCDay() + 6) % 7;
    const start = end - ((WEEKS - 1) * 7 + weekday) * DAY;
    const list: { date: string; n: number; col: number; row: number }[] = [];
    const labels: { col: number; name: string }[] = [];
    for (let t = start, i = 0; t <= end; t += DAY, i++) {
      const date = new Date(t).toISOString().slice(0, 10);
      const col = Math.floor(i / 7);
      if (date.endsWith('-01')) {
        const name = new Date(t).toLocaleString('en', { month: 'short', timeZone: 'UTC' });
        if (col - (labels.at(-1)?.col ?? -9) >= 3 && col < WEEKS - 2) labels.push({ col, name });
      }
      list.push({ date, n: activity[date] ?? 0, col, row: i % 7 });
    }
    return { days: list, months: labels, active: list.filter((d) => d.n > 0).length };
  }, [activity, today]);
  // Fills the column where it can. On a phone the year scrolls, starting from today.
  const step = Math.max(14, Math.min(20, (width + GAP) / WEEKS));
  const cell = step - GAP;
  return (
    <div>
      <div ref={ref} className="heatmap" dir="rtl">
        <svg style={{ direction: 'ltr' }} width={WEEKS * step - GAP} height={HEAD + 7 * step - GAP} role="img" aria-label={`Activity over the last year: submissions on ${plural(active, 'day')}`} onPointerLeave={() => setTip(null)}>
          {months.map((m) => (
            <text key={m.col} x={m.col * step} y={11} className="ch-text">
              {m.name}
            </text>
          ))}
          {days.map((d) => (
            <rect
              key={d.date}
              x={d.col * step}
              y={HEAD + d.row * step}
              width={cell}
              height={cell}
              style={{ fill: LEVELS[level(d.n)], rx: 'var(--cell-r, 0px)' }}
              onPointerEnter={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setTip({ x: r.left + r.width / 2, y: r.top - 6, text: `${d.n === 0 ? 'No submissions' : plural(d.n, 'submission')}, ${formatDate(d.date)}` });
              }}
            />
          ))}
        </svg>
      </div>
      <div className="heatmap-key">
        <span>Less</span>
        {LEVELS.map((c) => (
          <i key={c} aria-hidden style={{ background: c }} />
        ))}
        <span>More</span>
        <span className="ml-auto">{plural(active, 'active day')}</span>
      </div>
      {tip && (
        <span className="tip" style={{ left: tip.x, top: tip.y, transform: 'translate(-50%, -100%)' }}>
          {tip.text}
        </span>
      )}
    </div>
  );
}
