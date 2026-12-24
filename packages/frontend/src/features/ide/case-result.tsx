'use client';

import { VERDICT_META, type CheckerType, type Verdict } from '@codeduel/shared';
import { DiffView } from '@/components/diff-view';
import { CopyButton } from '@/components/ui/copy-button';
import { VerdictLabel } from '@/components/verdict';
import { formatMb, formatMs, verdictTone } from '@/lib/format';

export function TextBlock({ title, text, tone, max = 40_000 }: { title: string; text: string; tone?: 'fail'; max?: number }) {
  return (
    <figure className="slab" data-tone={tone}>
      <figcaption className="slab-head">
        {title}
        <CopyButton text={text} label={`Copy ${title.toLowerCase()}`} />
      </figcaption>
      <pre>
        {text === '' ? <span className="none">empty</span> : text.slice(0, max)}
        {text.length > max && <span className="none">{'\n'}Cut here. Copy to get all of it.</span>}
      </pre>
    </figure>
  );
}

/** Value against its limit. The number carries the meaning; the bar only makes a near miss visible. */
export function Meter({ label, value, limit, format }: { label: string; value: number | null; limit: number; format: (n: number | null) => string }) {
  const ratio = value === null ? 0 : Math.min(1, value / limit);
  return (
    <div className="meter" data-near={ratio > 0.85 || undefined}>
      <span>
        <span className="muted">{label}</span>
        <span className="num">
          <span className="strong">{format(value)}</span> / {format(limit)}
        </span>
      </span>
      <i aria-hidden>
        <b style={{ transform: `scaleX(${ratio})` }} />
      </i>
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
    <div className="cases" role="group" aria-label="Tests">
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
            data-tone={tone}
            data-next={(running && i === next) || undefined}
            className="case num"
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
    <section aria-label={c.name} className="case-view">
      <div className="case-detail">
        <h3 className="h3">
          <span>{c.name}</span>
          {c.verdict && (
            <>
              {' '}
              <VerdictLabel status={c.verdict} />
            </>
          )}
          {!!c.exitCode && <span className="num muted">exit code {c.exitCode}</span>}
        </h3>
        <Meter label="Time" value={c.time} limit={limits.timeMs} format={formatMs} />
        <Meter label="Memory" value={c.memory} limit={limits.memoryMb} format={formatMb} />
        {actions}
      </div>
      {hidden ? (
        <p className="hint">This is a hidden test. Its input and output are not shown, so nobody can hard-code the answer.</p>
      ) : (
        <div className="case-io">
          <TextBlock title="Input" text={c.input ?? ''} />
          {c.expected != null && c.verdict !== 'accepted' ? (
            <DiffView expected={c.expected} actual={c.actual ?? ''} checker={checker} />
          ) : (
            <TextBlock title="Your output" text={c.actual ?? ''} />
          )}
          {c.stderr ? <TextBlock title="Error output" text={c.stderr} tone="fail" /> : null}
        </div>
      )}
    </section>
  );
}
