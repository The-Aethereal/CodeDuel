export interface QueueEntry {
  userId: string;
  rating: number;
  rd: number;
  joinedAt: number;
}

/** Acceptable rating gap grows with waiting time: tight at first, wide enough to always find someone. */
export function ratingWindow(entry: Pick<QueueEntry, 'joinedAt' | 'rd'>, now: number): number {
  const waited = Math.max(0, (now - entry.joinedAt) / 1000);
  return Math.min(1000, 80 + entry.rd * 0.25 + waited * 8);
}

/**
 * Greedy pairing, longest wait first. A pair is valid only if the gap fits inside *both* windows, so
 * a fresh arrival is never dragged into a lopsided match by someone who has waited longer.
 */
export function pairQueue(
  entries: QueueEntry[],
  now: number,
  canPair: (a: string, b: string) => boolean = () => true,
): [QueueEntry, QueueEntry][] {
  const waiting = [...entries].sort((a, b) => a.joinedAt - b.joinedAt);
  const taken = new Set<string>();
  const pairs: [QueueEntry, QueueEntry][] = [];
  for (const a of waiting) {
    if (taken.has(a.userId)) continue;
    let best: QueueEntry | undefined;
    let bestGap = Infinity;
    for (const b of waiting) {
      if (b.userId === a.userId || taken.has(b.userId) || !canPair(a.userId, b.userId)) continue;
      const gap = Math.abs(a.rating - b.rating);
      if (gap <= Math.min(ratingWindow(a, now), ratingWindow(b, now)) && gap < bestGap) {
        best = b;
        bestGap = gap;
      }
    }
    if (best) {
      taken.add(a.userId).add(best.userId);
      pairs.push([a, best]);
    }
  }
  return pairs;
}

export function difficultyForRating(averageRating: number): 'easy' | 'medium' | 'hard' {
  if (averageRating < 1300) return 'easy';
  return averageRating < 1700 ? 'medium' : 'hard';
}
