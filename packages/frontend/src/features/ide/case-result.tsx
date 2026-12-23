'use client';

import { VERDICT_META, type CheckerType, type Verdict } from '@codeduel/shared';
import { DiffView } from '@/components/diff-view';
import { CopyButton } from '@/components/ui/copy-button';
import { TONE_CELL, VerdictLabel } from '@/components/verdict';
import { cn } from '@/lib/cn';
import { formatMb, formatMs, verdictTone } from '@/lib/format';

export function TextBlock({ title, text, tone, max = 40_000 }: { title: string; text: string; tone?: 'fail'; max?: number }) {
  return (
    <figure className="min-w-0 overflow-hidden rounded-md border border-line">
      <figcaption className="flex h-7 items-center justify-between border-b border-line bg-panel pl-3 pr-1 text-xs text-muted">
        {title}
        <CopyButton text={text} label={`Copy ${title.toLowerCase()}`} />
      </figcaption>
      <pre className={cn('max-h-64 relative overflow-auto px-3 py-2 font-mono text-xs leading-5', tone === 'fail' && 'text-fail')}>
        {text === '' ? <span className="font-sans text-faint">empty</span> : text.slice(0, max)}
        {text.length > max && <span className="font-sans text-faint">{'\n'}Cut here. Copy to get all of it.</span>}
      </pre>
    </figure>
  );
}

/** Value against its limit. The number carries the meaning; the bar only makes a near miss visible. */
export function Meter({ label, value, limit, format }: { label: string; value: number | null; limit: number; format: (n: number | null) => string }) {
  const ratio = value === null ? 0 : Math.min(1, value / limit);
  return (
    <div className="min-w-32">
      <div className="flex justify-between gap-3 text-xs">
        <span className="text-muted">{label}</span>
        <span className="num">
          {format(value)} <span className="text-faint">/ {format(limit)}</span>
        </span>
      </div>
      <div aria-hidden className="mt-1 h-[3px] overflow-hidden rounded-full bg-line">
        <div className={cn('h-full origin-left', ratio > 0.85 ? 'bg-slow' : 'bg-control')} style={{ transform: `scaleX(${ratio})` }} />
      </div>
    </div>
  );
}

export interface CaseCell {
  key: number;
  verdict: Verdict | null;
  sample?: boolean;
}

/** One small cell per test. Selectable when there is something to look at. */
export function CaseStrip({ cells, total, selected, onSelect, running }: { cells: ReadonlyMap<number, CaseCell>; total: number; selected: number | null; onSelect: (i: number) => void; running: boolean }) {
  const next = Array.from({ length: total }, (_, i) => i).find((i) => !cells.has(i));
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label="Tests">
      {Array.from({ length: total }, (_, i) => {
        const cell = cells.get(i);
        const status = cell?.verdict;
        const tone = status ? verdictTone(status) : 'idle';
        return (
          <button
            key={i}
            type="button"
            disabled={!cell}
            aria-pressed={selected === i}
            aria-label={`${cell?.sample ? 'Sample' : 'Test'} ${i + 1}: ${status ? VERDICT_META[status].label : cell ? 'finished' : 'not run'}`}
            onClick={() => onSelect(i)}
            className={cn(
              'num flex h-6 min-w-6 items-center justify-center rounded-sm border px-1 text-2xs disabled:cursor-default',
              TONE_CELL[tone],
              cell && 'animate-fade',
              selected === i && 'outline-2 outline-offset-1 outline-fg/70',
              running && i === next && 'animate-blink border-control',
            )}
          >
            {status && status !== 'accepted' ? VERDICT_META[status].short : i + 1}
          </button>
        );
      })}
    </div>
  );
}

export interface CaseDetail {
  name: string;
  verdict: Verdict | null;
  time: number | null;
  memory: number | null;
  input?: string | undefined;
  expected?: string | null | undefined;
  actual?: string | undefined;
  stderr?: string | undefined;
  exitCode?: number | null | undefined;
}

export function CaseView({ c, checker, limits, actions }: { c: CaseDetail; checker: CheckerType; limits: { timeMs: number; memoryMb: number }; actions?: React.ReactNode }) {
  const hidden = c.input === undefined;
  return (
    <section aria-label={c.name} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
        <h3 className="text-sm">
          <span className="font-medium">{c.name}</span>
          {c.verdict && (
            <>
              {' '}
              <VerdictLabel status={c.verdict} className="ml-1" />
            </>
          )}
          {!!c.exitCode && <span className="num ml-2 text-xs text-muted">exit code {c.exitCode}</span>}
        </h3>
        <Meter label="Time" value={c.time} limit={limits.timeMs} format={formatMs} />
        <Meter label="Memory" value={c.memory} limit={limits.memoryMb} format={formatMb} />
        {actions}
      </div>
      {hidden ? (
        <p className="text-sm text-muted">This is a hidden test. Its input and output are not shown, so nobody can hard-code the answer.</p>
      ) : (
        <>
          <TextBlock title="Input" text={c.input ?? ''} />
          {c.expected != null && c.verdict !== 'accepted' ? (
            <DiffView expected={c.expected} actual={c.actual ?? ''} checker={checker} />
          ) : (
            <TextBlock title="Your output" text={c.actual ?? ''} />
          )}
          {c.stderr ? <TextBlock title="Error output" text={c.stderr} tone="fail" /> : null}
        </>
      )}
    </section>
  );
}
