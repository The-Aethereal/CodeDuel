'use client';

import { useMemo, useState } from 'react';
import type { CheckerType } from '@codeduel/shared';
import { cn } from '@/lib/cn';
import { diffOutputs, foldRows, showWhitespace, toleratesSpacing, type DiffRow } from '@/lib/diff';
import { formatBytes, plural } from '@/lib/format';
import { Button } from './ui/button';

const PAGE = 200;
const MAX_CHARS = 200_000;
const MAX_LINE = 1_000;

/** Keeps the first `max` characters, across segment boundaries. */
function clip(segments: NonNullable<DiffRow['expected']>['segments'], max: number) {
  const out: typeof segments = [];
  let left = max;
  for (const s of segments) {
    if (left <= 0) break;
    out.push({ ...s, text: s.text.slice(0, left) });
    left -= s.text.length;
  }
  return { segments: out, cut: left < 0 };
}

function Side({ side, tone, visible }: { side: DiffRow['expected']; tone: string; visible: boolean }) {
  if (!side) return <div className="bg-hover/40" aria-hidden />;
  const line = clip(side.segments, MAX_LINE);
  return (
    <div className="flex min-w-0">
      <span aria-hidden className="w-9 shrink-0 select-none pr-2 text-right text-faint">
        {side.no}
      </span>
      <span className="min-w-0 flex-1 whitespace-pre-wrap break-all pr-2">
        {line.segments.map((s, i) =>
          s.changed ? (
            <mark key={i} className={cn('rounded-[2px] text-fg', tone)}>
              {showWhitespace(s.text)}
            </mark>
          ) : (
            <span key={i}>{visible ? showWhitespace(s.text) : s.text}</span>
          ),
        )}
        {line.cut && <span className="text-faint"> (line cut at {MAX_LINE} characters)</span>}
      </span>
    </div>
  );
}

/** Expected on the left, yours on the right, aligned line by line. */
export function DiffView({ expected, actual, checker }: { expected: string; actual: string; checker: CheckerType }) {
  const [limit, setLimit] = useState(PAGE);
  const tooLong = expected.length > MAX_CHARS || actual.length > MAX_CHARS;
  const rows = useMemo(() => diffOutputs(expected.slice(0, MAX_CHARS), actual.slice(0, MAX_CHARS)), [expected, actual]);
  const folded = useMemo(() => foldRows(rows), [rows]);
  const lenient = toleratesSpacing(checker);
  const differing = rows.filter((r) => r.kind !== 'same' && !(r.kind === 'space' && lenient)).length;
  const spacing = rows.filter((r) => r.kind === 'space').length;
  return (
    <div className="overflow-hidden rounded-md border border-line">
      <div className="grid grid-cols-2 divide-x divide-line border-b border-line bg-panel text-xs text-muted">
        <div className="px-3 py-1.5">Expected</div>
        <div className="flex justify-between gap-2 px-3 py-1.5">
          <span>Your output</span>
          <span className="text-faint">{differing === 0 ? 'no lines differ' : `${plural(differing, 'line')} ${differing === 1 ? 'differs' : 'differ'}`}</span>
        </div>
      </div>
      <div className="max-h-[420px] relative overflow-y-auto py-1 font-mono text-xs leading-5">
        {actual === '' && <p className="px-3 py-1 font-sans text-muted">Your program printed nothing.</p>}
        {folded.slice(0, limit).map((r, i) =>
          r.kind === 'skip' ? (
            <div key={i} className="my-0.5 border-y border-line bg-panel px-3 font-sans text-faint">
              {plural(r.count, 'matching line')}
            </div>
          ) : (
            <div key={i} className={cn('grid grid-cols-2 divide-x divide-line', r.kind === 'space' && lenient && 'opacity-80')}>
              <Side side={r.expected} tone={r.kind === 'space' && lenient ? 'bg-hover' : 'bg-pass-wash outline outline-1 outline-pass/40'} visible={r.kind === 'space'} />
              <Side side={r.actual} tone={r.kind === 'space' && lenient ? 'bg-hover' : 'bg-fail-wash outline outline-1 outline-fail/50'} visible={r.kind === 'space'} />
            </div>
          ),
        )}
      </div>
      {(folded.length > limit || tooLong || spacing > 0) && (
        <div className="flex flex-wrap items-center gap-3 border-t border-line bg-panel px-3 py-1.5 text-xs text-faint">
          {folded.length > limit && (
            <Button size="sm" onClick={() => setLimit((l) => l + PAGE * 5)}>
              Show more lines
            </Button>
          )}
          {tooLong && <span>Comparing the first {formatBytes(MAX_CHARS)} only.</span>}
          {spacing > 0 && (
            <span>
              {plural(spacing, 'line')} differ only in spacing, {lenient ? 'which this checker ignores.' : 'which counts for this problem except at line ends.'}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
