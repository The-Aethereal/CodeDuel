import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LeaderboardView } from '@/features/profile/leaderboard';

export const metadata: Metadata = { title: 'Leaderboard', description: 'Season standings and the all-time ladder.' };

export default function LeaderboardPage() {
  return (
    <Suspense>
      <LeaderboardView />
    </Suspense>
  );
}
