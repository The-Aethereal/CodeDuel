export const CHECKER_TYPES = ['lines', 'tokens', 'float', 'custom'] as const;
export type CheckerType = (typeof CHECKER_TYPES)[number];

const NUMERIC = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

/** Ignores trailing whitespace on each line and trailing blank lines; everything else must match. */
export function compareLines(actual: string, expected: string): boolean {
  const norm = (s: string) =>
    s
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .map((l) => l.trimEnd())
      .join('\n')
      .trimEnd();
  return norm(actual) === norm(expected);
}

function tokens(s: string): string[] {
  const t = s.trim();
  return t === '' ? [] : t.split(/\s+/);
}

export function compareTokens(actual: string, expected: string): boolean {
  const a = tokens(actual);
  const b = tokens(expected);
  return a.length === b.length && a.every((t, i) => t === b[i]);
}

/** Token comparison where numbers may differ by `eps`, absolutely or relatively. */
export function compareFloats(actual: string, expected: string, eps: number): boolean {
  const a = tokens(actual);
  const b = tokens(expected);
  if (a.length !== b.length) return false;
  return a.every((tok, i) => {
    const exp = b[i]!;
    if (tok === exp) return true;
    // Reject NaN/Infinity and hex spellings explicitly: Number() would happily parse some of them.
    if (!NUMERIC.test(tok) || !NUMERIC.test(exp)) return false;
    const x = Number(tok);
    const y = Number(exp);
    return Math.abs(x - y) <= eps * Math.max(1, Math.abs(y));
  });
}

export function runBuiltinChecker(
  type: Exclude<CheckerType, 'custom'>,
  actual: string,
  expected: string,
  eps = 1e-6,
): boolean {
  switch (type) {
    case 'lines':
      return compareLines(actual, expected);
    case 'tokens':
      return compareTokens(actual, expected);
    case 'float':
      return compareFloats(actual, expected, eps);
  }
}
