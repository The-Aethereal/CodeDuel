import { cn } from '@/lib/cn';
import css from './fencers.module.css';

/* After the two figures in the original logo, redrawn so they still read at body-text size. */
const GUARD = String.raw`
        __
       (  )
       /--\
  __  / ++ \_____
 //==/  ++ ____  \)=+----------
 \\   | ++ |   \_/
  ~   |_++_|
      /+  +\__
     /+/  \_+ \
    /+/      \+\
   /_/        |_|
  (__         (__ `.slice(1);
const LUNGE = String.raw`
          __
         (  )
         /--\
  __    / ++ \_______
 //====/ ++ ________ \)=+------------
 \\   / ++ /        \/
  ~  /_++_/__
    /+ /  \_++\__
   /+=/      \_+ \
 /+=/           |+|
/_/             |_|
(_              (__ `.slice(1);

const SWAP: Record<string, string> = { '/': '\\', '\\': '/', '(': ')', ')': '(' };
/** Mirrors the art as text, so both fencers come from one drawing. */
export function mirror(art: string): string {
  const lines = art.split('\n');
  const width = Math.max(...lines.map((l) => l.length));
  return lines.map((l) => [...l.padEnd(width)].reverse().map((c) => SWAP[c] ?? c).join('')).join('\n');
}
const R_GUARD = mirror(GUARD);
const R_LUNGE = mirror(LUNGE);

export function Fencers({ still = false, className }: { still?: boolean; className?: string }) {
  return (
    <div aria-hidden className={cn(css.stage, 'h-[13.6em] max-w-full', still ? 'w-full' : 'w-[72ch]', className)}>
      <div className={cn(css.fencer, css.left, !still && css.moving, 'text-you')}>
        <span className={cn(css.pose, !still && css.guardL)}>{GUARD}</span>
        {!still && <span className={cn(css.pose, css.lungeL)}>{LUNGE}</span>}
      </div>
      <div className={cn(css.fencer, css.right, !still && css.moving, 'text-opp')}>
        <span className={cn(css.pose, !still && css.guardR)}>{R_GUARD}</span>
        {!still && <span className={cn(css.pose, css.lungeR)}>{R_LUNGE}</span>}
      </div>
    </div>
  );
}
