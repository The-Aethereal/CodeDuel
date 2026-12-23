export interface SourceFile {
  path: string;
  text: string;
}
export interface PairedCase {
  name: string;
  input: string;
  output: string | null;
  isSample: boolean;
}
export interface PairingResult {
  cases: PairedCase[];
  /** Files that look like expected outputs with no input to go with them. */
  orphans: string[];
}

type Role = 'in' | 'out' | null;
const IN_EXT = /\.(in|inp|input)$/i;
const OUT_EXT = /\.(out|output|ans|answer|a|ok|sol|expected)$/i;
const IN_WORD = /(^|[^a-z])(inputs?|in)(?=$|[^a-z])/i;
const OUT_WORD = /(^|[^a-z])(outputs?|out|answers?|ans|expected)(?=$|[^a-z])/i;

/**
 * Splits a path into its role and a key shared by both halves of a pair. Covers the layouts problem
 * setters actually ship: `1.in/1.out`, `input1.txt/output1.txt`, Polygon's `01/01.a`, and
 * `input/3.txt` next to `output/3.txt`.
 */
function classify(path: string): { key: string; role: Role } {
  const lower = path.toLowerCase();
  if (IN_EXT.test(lower)) return { key: strip(lower.replace(IN_EXT, '')), role: 'in' };
  if (OUT_EXT.test(lower)) return { key: strip(lower.replace(OUT_EXT, '')), role: 'out' };
  const stem = lower.replace(/\.(txt|dat|data)$/, '');
  if (OUT_WORD.test(stem)) return { key: strip(stem), role: 'out' };
  if (IN_WORD.test(stem)) return { key: strip(stem), role: 'in' };
  return { key: strip(stem), role: null };
}
/** Drops the role words so `tests/input/03` and `tests/output/03` agree. */
const strip = (s: string) =>
  s
    .replace(new RegExp(IN_WORD, 'gi'), '$1')
    .replace(new RegExp(OUT_WORD, 'gi'), '$1')
    .replace(/[\s._-]+(?=\/|$)/g, '')
    .replace(/(^|\/)[\s._-]+/g, '$1')
    .replace(/\/+/g, '/');

const natural = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

export function pairTestFiles(files: SourceFile[]): PairingResult {
  const usable = files.filter((f) => !/(^|\/)(__MACOSX\/|\.)/.test(f.path) && !f.path.endsWith('/'));
  const inputs = new Map<string, SourceFile>();
  const outputs = new Map<string, SourceFile>();
  for (const f of usable) {
    const { key, role } = classify(f.path);
    if (role === 'out') outputs.set(key, f);
    // A bare `01` is an input when nothing says otherwise.
    else if (role === 'in' || !inputs.has(key)) inputs.set(key, f);
  }
  const cases = [...inputs]
    .sort((x, y) => natural.compare(x[1].path, y[1].path))
    .map(([key, f]) => ({
      name: f.path,
      input: f.text,
      output: outputs.get(key)?.text ?? null,
      isSample: /sample|example/i.test(f.path),
    }));
  return { cases, orphans: [...outputs].filter(([k]) => !inputs.has(k)).map(([, f]) => f.path) };
}

/** Accepts an array of cases, or an object with a `cases`/`tests` array, under the usual names. */
export function parseJsonCases(text: string): PairedCase[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('That is not valid JSON.');
  }
  const wrapper = data as { cases?: unknown; tests?: unknown } | null;
  const list = Array.isArray(data) ? data : (wrapper?.cases ?? wrapper?.tests);
  if (!Array.isArray(list)) throw new Error('Expected an array of cases, or an object with a "cases" array.');
  return list.map((raw, i) => {
    const c = raw as Record<string, unknown>;
    const input = c?.input ?? c?.input_data ?? c?.in;
    const output = c?.output ?? c?.expected_output ?? c?.expected ?? c?.out;
    if (typeof input !== 'string') throw new Error(`Case ${i + 1} has no "input" text.`);
    if (output != null && typeof output !== 'string') throw new Error(`The output of case ${i + 1} is not text.`);
    return {
      name: typeof c.name === 'string' ? c.name : `case ${i + 1}`,
      input,
      output: output ?? null,
      isSample: Boolean(c.is_sample ?? c.sample),
    };
  });
}
