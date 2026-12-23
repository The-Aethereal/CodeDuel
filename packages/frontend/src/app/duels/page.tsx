import type { Metadata } from 'next';
import { Arena } from '@/features/arena/arena';

export const metadata: Metadata = { title: 'Arena', description: 'Find an opponent, open a lobby, or watch a live duel.' };

export default function ArenaPage() {
  return <Arena />;
}
