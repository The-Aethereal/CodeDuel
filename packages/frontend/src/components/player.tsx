import { PROVISIONAL_RD, tierFor, TIERS } from '@codeduel/shared';
import Link from 'next/link';
import { cn } from '@/lib/cn';
import { formatDelta, formatRating } from '@/lib/format';

/** Rank insignia: one stripe per tier, with the two master grades filled in. */
export function TierMark({ rating, className }: { rating: number; className?: string }) {
  const index = TIERS.findIndex((t) => t.id === tierFor(rating).id);
  const master = index >= 4;
  return (
    <svg viewBox="0 0 12 12" aria-hidden className={cn('size-3 shrink-0', className)} fill="none" stroke="currentColor" strokeWidth="1.3">
      {index === 0 && <circle cx="6" cy="6" r="2.4" />}
      {!master && index >= 1 && <path d="m2 5.2 4-3 4 3" />}
      {!master && index >= 2 && <path d="m2 8 4-3 4 3" />}
      {!master && index >= 3 && <path d="m2 10.8 4-3 4 3" />}
      {master && <path d="M6 1.2 10.8 6 6 10.8 1.2 6Z" fill={index === 5 ? 'currentColor' : 'none'} />}
      {index === 4 && <path d="M6 4.2 7.8 6 6 7.8 4.2 6Z" fill="currentColor" stroke="none" />}
    </svg>
  );
}

export function Rating({ rating, rd, showTier = false, className }: { rating: number; rd?: number; showTier?: boolean; className?: string }) {
  const tier = tierFor(rating);
  const provisional = rd !== undefined && rd > PROVISIONAL_RD;
  return (
    <span className={cn('inline-flex items-center gap-1 text-muted', className)} title={provisional ? `${tier.name}, provisional rating` : tier.name}>
      <TierMark rating={rating} />
      {showTier && <span className="text-xs">{tier.name}</span>}
      <span className="num">
        {formatRating(rating)}
        {provisional && <span aria-label="provisional">?</span>}
      </span>
    </span>
  );
}

export const UserLink = ({ username, className }: { username: string; className?: string }) => (
  <Link href={`/u/${encodeURIComponent(username)}`} className={cn('truncate font-medium hover:underline', className)}>
    {username}
  </Link>
);

/** Up and down are not verdicts, so they stay neutral and lean on the sign. */
export const RatingDelta = ({ value, className }: { value: number; className?: string }) => (
  <span className={cn('num', Math.round(value) > 0 ? 'text-fg' : 'text-muted', className)}>{formatDelta(value)}</span>
);
