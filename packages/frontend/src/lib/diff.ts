import type { CheckerType } from '@codeduel/shared';

export interface Segment {
  text: string;
  changed: boolean;
}
export interface DiffRow {
  /** `space`: the lines differ only in whitespace, which may or may not matter to the checker. */
  kind: 'same' | 'change' | 'missing' | 'extra' | 'space';
  expected: { no: number; segments: Segment[] } | null;
  actual: { no: number; segments: Segment[] } | null;
}
export interface SkippedRows {
  kind: 'skip';
  count: number;
}

const CELL_BUDGET = 1_000_000;

/**
 * Longest common subsequence as index pairs. Falls back to pairing by position when the table would
 * be too large: judge outputs can be megabytes and a frozen tab is worse than a coarser diff.
 */
export function lcsPairs<T>(a: readonly T[], b: readonly T[], eq: (x: T, y: T) => boolean = Object.is): [number, number][] {
  let start = 0;
  while (start < a.length && start < b.length && eq(a[start]!, b[start]!)) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && eq(a[endA - 1]!, b[endB - 1]!)) {
    endA--;
    endB--;
  }
  const pairs: [number, number][] = [];
  for (let i = 0; i < start; i++) pairs.push([i, i]);

  const n = endA - start;
  const m = endB - start;
  if (n > 0 && m > 0) {
    if (n * m > CELL_BUDGET) {
      for (let i = 0; i < Math.min(n, m); i++) if (eq(a[start + i]!, b[start + i]!)) pairs.push([start + i, start + i]);
    } else {
      const w = m + 1;
      const table = new Uint32Array((n + 1) * w);
      for (let i = n - 1; i >= 0; i--) {
        for (let j = m - 1; j >= 0; j--) {
          table[i * w + j] = eq(a[start + i]!, b[start + j]!)
            ? table[(i + 1) * w + j + 1]! + 1
            : Math.max(table[(i + 1) * w + j]!, table[i * w + j + 1]!);
        }
      }
      let i = 0;
      let j = 0;
      while (i < n && j < m) {
        if (eq(a[start + i]!, b[start + j]!)) pairs.push([start + i++, start + j++]);
        else if (table[(i + 1) * w + j]! >= table[i * w + j + 1]!) i++;
        else j++;
      }
    }
  }
  for (let i = endA, j = endB; i < a.length; i++, j++) pairs.push([i, j]);
  return pairs;
}

const tokenize = (line: string) => line.match(/\s+|[^\s]+/g) ?? [];
const plain = (text: string): Segment[] => (text ? [{ text, changed: false }] : []);

function merge(tokens: string[], common: Set<number>): Segment[] {
  const out: Segment[] = [];
  tokens.forEach((text, i) => {
    const changed = !common.has(i);
    const last = out.at(-1);
    if (last && last.changed === changed) last.text += text;
    else out.push({ text, changed });
  });
  return out;
}

export function diffLine(expected: string, actual: string): { expected: Segment[]; actual: Segment[] } {
  const a = tokenize(expected);
  const b = tokenize(actual);
  const pairs = lcsPairs(a, b);
  return {
    expected: merge(a, new Set(pairs.map((p) => p[0]))),
    actual: merge(b, new Set(pairs.map((p) => p[1]))),
  };
}

const splitLines = (s: string) => {
  const lines = s.replace(/\r\n?/g, '\n').split('\n');
  // The newline that ends the last line does not start another one.
  if (lines.at(-1) === '') lines.pop();
  return lines;
};
const squash = (s: string) => s.trim().split(/\s+/).join(' ');

export function diffOutputs(expected: string, actual: string): DiffRow[] {
  const a = splitLines(expected);
  const b = splitLines(actual);
  const rows: DiffRow[] = [];
  const gap = (fromA: number, toA: number, fromB: number, toB: number) => {
    const paired = Math.min(toA - fromA, toB - fromB);
    for (let k = 0; k < paired; k++) {
      const e = a[fromA + k]!;
      const g = b[fromB + k]!;
      const d = diffLine(e, g);
      rows.push({
        kind: squash(e) === squash(g) ? 'space' : 'change',
        expected: { no: fromA + k + 1, segments: d.expected },
        actual: { no: fromB + k + 1, segments: d.actual },
      });
    }
    for (let i = fromA + paired; i < toA; i++)
      rows.push({ kind: 'missing', expected: { no: i + 1, segments: [{ text: a[i]!, changed: true }] }, actual: null });
    for (let j = fromB + paired; j < toB; j++)
      rows.push({ kind: 'extra', expected: null, actual: { no: j + 1, segments: [{ text: b[j]!, changed: true }] } });
  };
  let i = 0;
  let j = 0;
  for (const [x, y] of lcsPairs(a, b)) {
    gap(i, x, j, y);
    rows.push({ kind: 'same', expected: { no: x + 1, segments: plain(a[x]!) }, actual: { no: y + 1, segments: plain(b[y]!) } });
    i = x + 1;
    j = y + 1;
  }
  gap(i, a.length, j, b.length);
  return rows;
}

/** Keeps `context` matching lines around each difference and folds the rest. */
export function foldRows(rows: DiffRow[], context = 3): (DiffRow | SkippedRows)[] {
  const keep = new Uint8Array(rows.length);
  rows.forEach((r, i) => {
    if (r.kind === 'same') return;
    for (let k = Math.max(0, i - context); k <= Math.min(rows.length - 1, i + context); k++) keep[k] = 1;
  });
  if (!keep.includes(1)) keep.fill(1, 0, context * 2);
  const out: (DiffRow | SkippedRows)[] = [];
  for (let i = 0; i < rows.length; i++) {
    if (keep[i]) {
      out.push(rows[i]!);
      continue;
    }
    let end = i;
    while (end < rows.length && !keep[end]) end++;
    // Folding one or two lines costs more attention than it saves.
    if (end - i <= 2) out.push(...rows.slice(i, end));
    else out.push({ kind: 'skip', count: end - i });
    i = end - 1;
  }
  return out;
}

export const toleratesSpacing = (checker: CheckerType) => checker !== 'custom' && checker !== 'lines';

/** Makes invisible characters visible without changing the column count of ordinary text. */
export const showWhitespace = (s: string) =>
  s.replace(/ /g, '\u00b7').replace(/\t/g, '\u2192\t').replace(/\u00a0/g, '\u237d').replace(/[\u200b\ufeff]/g, '\u2423');
