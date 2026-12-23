'use client';

import { useMemo, useState } from 'react';
import { formatDate, plural } from '@/lib/format';

const DAY = 86_400_000;
const WEEKS = 53;
const CELL = 11;
const GAP = 2;
/** One hue, light to dark, with a neutral zero. Steps are mixes so both themes keep the same order. */
const LEVELS = [
  'var(--hover)',
  'color-mix(in oklab, var(--you-mark) 30%, var(--bg))',
  'color-mix(in oklab, var(--you-mark) 52%, var(--bg))',
  'color-mix(in oklab, var(--you-mark) 76%, var(--bg))',
  'var(--you-mark)',
];
const level = (n: number) => (n === 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : n < 12 ? 3 : 4);

export function Heatmap({ activity, today }: { activity: Record<string, number>; today: number }) {
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null);
  const { days, months, active } = useMemo(() => {
    const end = Math.floor(today / DAY) * DAY;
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
  const w = WEEKS * (CELL + GAP);
  return (
    <div>
      <div className="relative overflow-x-auto pb-1" dir="rtl">
        <svg style={{ direction: 'ltr' }} width={w} height={7 * (CELL + GAP) + 16} role="img" aria-label={`Activity over the last year: submissions on ${plural(active, 'day')}`} onPointerLeave={() => setTip(null)}>
          {months.map((m) => (
            <text key={m.col} x={m.col * (CELL + GAP)} y={9} className="fill-faint text-[10px]">
              {m.name}
            </text>
          ))}
          {days.map((d) => (
            <rect
              key={d.date}
              x={d.col * (CELL + GAP)}
              y={16 + d.row * (CELL + GAP)}
              width={CELL}
              height={CELL}
              rx={2}
              style={{ fill: LEVELS[level(d.n)] }}
              onPointerEnter={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setTip({ x: r.left + r.width / 2, y: r.top - 6, text: `${d.n === 0 ? 'No submissions' : plural(d.n, 'submission')}, ${formatDate(d.date)}` });
              }}
            />
          ))}
        </svg>
      </div>
      <div className="mt-1 flex items-center gap-1.5 text-2xs text-faint">
        <span>Less</span>
        {LEVELS.map((c) => (
          <i key={c} className="size-[10px] rounded-[2px]" style={{ background: c }} />
        ))}
        <span>More</span>
        <span className="ml-auto">{plural(active, 'active day')}</span>
      </div>
      {tip && (
        <span className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-md border border-line-strong bg-raised px-2 py-1 text-xs shadow-pop" style={{ left: tip.x, top: tip.y }}>
          {tip.text}
        </span>
      )}
    </div>
  );
}
