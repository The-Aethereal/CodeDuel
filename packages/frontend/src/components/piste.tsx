import type { CSSProperties } from 'react';
import { cn } from '@/lib/cn';
import { pisteCells, pisteTotal } from '@/lib/piste';

/**
 * The signature element. Every cell is a test. The left player's passes fill from the left, the right
 * player's from the right; where they overlap the cell belongs to both. A side that reaches the far
 * end has passed everything. How a cell is drawn is up to the theme.
 */
export function Piste({
  total,
  left,
  right,
  size = 'md',
  active = false,
  numbered = false,
  leftName = 'You',
  rightName = 'Opponent',
  maxCells = 40,
  className,
}: {
  total?: number | undefined;
  left: number;
  right: number;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  /** The left player's submission is being judged: mark the next cell. */
  active?: boolean;
  /** Print the test numbers below. Only meaningful while each cell is exactly one test. */
  numbered?: boolean;
  leftName?: string;
  /** Empty when nobody is on that side. */
  rightName?: string;
  maxCells?: number;
  className?: string;
}) {
  const n = pisteTotal(total);
  const cells = pisteCells(n, left, right, maxCells);
  const next = cells.findIndex((c) => !c.left);
  const known = (total ?? 0) > 0;
  return (
    <div
      role="img"
      aria-label={known ? `${leftName} passed ${left} of ${n} tests${rightName && `, ${rightName} passed ${right} of ${n}`}` : 'No tests passed yet'}
      data-size={size}
      className={cn('piste', className)}
      style={{ '--count': cells.length } as CSSProperties}
    >
      <div className="piste-cells" data-dense={cells.length > 30 || undefined}>
        {cells.map((c, i) => (
          <span key={i} className="cell" data-l={c.left || undefined} data-r={c.right || undefined} data-next={(active && i === next) || undefined} />
        ))}
      </div>
      {numbered && n === cells.length && (
        <div aria-hidden className="piste-scale">
          {cells.map((_, i) => (
            <span key={i}>{i + 1}</span>
          ))}
        </div>
      )}
    </div>
  );
}
