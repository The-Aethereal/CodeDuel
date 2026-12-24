import { cn } from '@/lib/cn';

/**
 * A number whose characters sit in boxes of their own: clocks never shift, and a theme can print each
 * digit on a plate. A digit that changes is a new element, which is what lets a plate flip.
 */
export function Digits({ value, className }: { value: string; className?: string }) {
  return (
    <span className={cn('digits', className)}>
      <span className="sr-only">{value}</span>
      {[...value].map((c, i) => (
        <span key={value.length - i} aria-hidden data-sep={/\D/.test(c) || undefined}>
          <span key={c} className="digit">
            {c}
          </span>
        </span>
      ))}
    </span>
  );
}
