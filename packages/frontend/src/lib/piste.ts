export interface PisteCell {
  left: boolean;
  right: boolean;
}

/**
 * Lays two scores on one strip: the left player fills from the left, the right player from the
 * right. With more tests than fit, each cell stands for a slice and lights up only when the whole
 * slice is passed, so a full strip always means every test.
 */
export function pisteCells(total: number, left: number, right: number, maxCells = 40): PisteCell[] {
  const tests = Math.max(0, Math.floor(total));
  const n = Math.min(tests, Math.max(1, maxCells));
  if (n === 0) return [];
  const scale = (passed: number) => {
    const p = Math.min(Math.max(0, passed), tests);
    if (p === 0) return 0;
    // Show at least one cell once anything passed: "nothing yet" and "a little" must look different.
    return Math.max(1, Math.floor((p * n) / tests));
  };
  const l = scale(left);
  const r = scale(right);
  return Array.from({ length: n }, (_, i) => ({ left: i < l, right: i >= n - r }));
}

/** Before anyone submits the API does not reveal the test count; draw a neutral strip. */
export const pisteTotal = (...totals: (number | undefined)[]) => Math.max(0, ...totals.map((t) => t ?? 0)) || 12;
