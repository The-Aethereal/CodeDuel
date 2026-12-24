import type { Metadata } from 'next';
import { Sprint } from '@/features/sprint/sprint';

export const metadata: Metadata = {
  title: 'Bug Sprint',
  description: 'Find the input that breaks each Python function. Play five rounds, then challenge a friend on the same code.',
};

export default function SprintPage() {
  return <Sprint />;
}
