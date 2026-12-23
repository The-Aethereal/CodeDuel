import { VERDICT_META, type Difficulty, type SubmissionStatus } from '@codeduel/shared';
import { cn } from '@/lib/cn';
import { capitalize, verdictTone, type Tone } from '@/lib/format';

export const TONE_TEXT: Record<Tone, string> = { pass: 'text-pass', fail: 'text-fail', slow: 'text-slow', idle: 'text-muted' };
export const TONE_CELL: Record<Tone, string> = {
  pass: 'bg-pass-wash text-pass border-pass/45',
  fail: 'bg-fail-wash text-fail border-fail/50',
  slow: 'bg-slow-wash text-slow border-slow/50',
  idle: 'bg-transparent text-faint border-line-strong',
};

/** Always the word or its standard abbreviation as well as the colour. */
export function VerdictLabel({ status, short = false, className }: { status: SubmissionStatus; short?: boolean; className?: string }) {
  const meta = VERDICT_META[status];
  const tone = verdictTone(status);
  return short ? (
    <abbr title={meta.label} className={cn('font-mono text-xs no-underline', TONE_TEXT[tone], className)}>
      {meta.short}
    </abbr>
  ) : (
    <span className={cn(TONE_TEXT[tone], tone === 'idle' && 'animate-blink', className)}>{meta.label}</span>
  );
}

const BARS: Record<Difficulty, number> = { easy: 1, medium: 2, hard: 3 };
export function DifficultyLabel({ value, className }: { value: Difficulty; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs text-muted', className)}>
      <span aria-hidden className="flex items-end gap-px">
        {[1, 2, 3].map((n) => (
          <i key={n} className={cn('w-[3px]', n <= BARS[value] ? 'bg-muted' : 'bg-line-strong')} style={{ height: 3 + n * 2 }} />
        ))}
      </span>
      {capitalize(value)}
    </span>
  );
}
