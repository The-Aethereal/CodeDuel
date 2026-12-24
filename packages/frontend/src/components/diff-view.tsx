'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import type { CheckerType } from '@codeduel/shared';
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

function Side({ side, mark, visible }: { side: DiffRow['expected']; mark: string | null; visible: boolean }) {
  if (!side) return <div className="diff-line" data-kind="missing" aria-hidden />;
  const line = clip(side.segments, MAX_LINE);
  return (
    <div className="diff-line" data-kind={mark && side.segments.some((s) => s.changed) ? 'changed' : undefined} style={{ '--mark': mark ?? 'var(--control)' } as CSSProperties}>
      <span aria-hidden className="diff-no">
        {side.no}
      </span>
      <span className="diff-text">
        {line.segments.map((s, i) =>
          s.changed ? <mark key={i}>{showWhitespace(s.text)}</mark> : <span key={i}>{visible ? showWhitespace(s.text) : s.text}</span>,
        )}
        {line.cut && <span className="muted"> (line cut at {MAX_LINE} characters)</span>}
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
    <div className="slab">
      <div className="diff-grid diff-head">
        <div>Expected</div>
        <div>
          <span>Your output</span>
          <span>{differing === 0 ? 'no lines differ' : `${plural(differing, 'line')} ${differing === 1 ? 'differs' : 'differ'}`}</span>
        </div>
      </div>
      <div className="diff-body">
        {actual === '' && <p className="diff-skip">Your program printed nothing.</p>}
        {folded.slice(0, limit).map((r, i) =>
          r.kind === 'skip' ? (
            <div key={i} className="diff-skip">
              {plural(r.count, 'matching line')}
            </div>
          ) : (
            <div key={i} className="diff-grid">
              <Side side={r.expected} mark={r.kind === 'space' && lenient ? null : 'var(--pass)'} visible={r.kind === 'space'} />
              <Side side={r.actual} mark={r.kind === 'space' && lenient ? null : 'var(--fail)'} visible={r.kind === 'space'} />
            </div>
          ),
        )}
      </div>
      {(folded.length > limit || tooLong || spacing > 0) && (
        <div className="diff-foot">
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
