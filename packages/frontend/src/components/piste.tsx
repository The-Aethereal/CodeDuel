import { cn } from '@/lib/cn';
import { pisteCells, pisteTotal } from '@/lib/piste';

const HEIGHT = { xs: '5px', sm: '8px', md: '14px', lg: '26px' };

/**
 * The signature element. Every cell is a test. The left player's passes fill from the left, the right
 * player's from the right; where they overlap the cell is cut in two. A side that reaches the far end
 * has passed everything.
 */
export function Piste({
  total,
  left,
  right,
  size = 'md',
  active = false,
  leftName = 'You',
  rightName = 'Opponent',
  maxCells = 40,
  marks = size === 'lg',
  className,
}: {
  total?: number | undefined;
  left: number;
  right: number;
  size?: keyof typeof HEIGHT;
  /** The left player's submission is being judged: pulse the next cell. */
  active?: boolean;
  leftName?: string;
  rightName?: string;
  maxCells?: number;
  /** Centre and on-guard lines below the strip, as on a real piste. */
  marks?: boolean;
  className?: string;
}) {
  const n = pisteTotal(total);
  const cells = pisteCells(n, left, right, maxCells);
  const next = cells.findIndex((c) => !c.left);
  const known = (total ?? 0) > 0;
  return (
    <div
      role="img"
      aria-label={known ? `${leftName} passed ${left} of ${n} tests, ${rightName} passed ${right} of ${n}` : 'No tests passed yet'}
      className={cn('w-full min-w-0', className)}
    >
      <div className="piste" style={{ '--piste-h': HEIGHT[size], '--piste-gap': size === 'xs' || cells.length > 30 ? '1px' : '2px' } as React.CSSProperties}>
        {cells.map((c, i) => (
          <span
            key={i}
            className="piste-cell"
            data-left={c.left || undefined}
            data-right={c.right || undefined}
            data-active={(active && i === next) || undefined}
          />
        ))}
      </div>
      {marks && (
        <div aria-hidden className="relative mt-1 h-1.5">
          <i className="absolute left-1/2 top-0 h-1.5 w-px bg-control" />
          <i className="absolute left-[36%] top-0 h-1 w-px bg-line-strong" />
          <i className="absolute left-[64%] top-0 h-1 w-px bg-line-strong" />
          <i className="absolute left-0 top-0 h-1.5 w-px bg-line-strong" />
          <i className="absolute right-0 top-0 h-1.5 w-px bg-line-strong" />
        </div>
      )}
    </div>
  );
}
