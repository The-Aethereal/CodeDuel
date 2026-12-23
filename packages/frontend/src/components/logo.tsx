import { cn } from '@/lib/cn';

/** Two blades crossing at a terminal prompt: `>` and `<` meeting tip to tip. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden className={cn('size-5', className)} fill="none" strokeWidth="2" strokeLinecap="square">
      <path d="M3 4.5 14.5 16" stroke="var(--you-mark)" />
      <path d="M17 4.5 11.4 10.1M8.6 12.9 5.5 16" stroke="var(--opp-mark)" />
      <path d="M12 17.2 16.2 13M8 17.2 3.8 13" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export const Wordmark = ({ className }: { className?: string }) => (
  <span className={cn('inline-flex items-center gap-2', className)}>
    <LogoMark />
    <span className="font-mono text-[15px] font-semibold tracking-tight">CodeDuel</span>
  </span>
);
