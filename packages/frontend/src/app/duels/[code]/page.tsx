import type { Metadata } from 'next';
import { DuelRoom } from '@/features/duel/duel-room';

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const code = (await params).code.toUpperCase();
  return { title: `Duel ${code}`, description: 'Join or watch a live programming duel on CodeDuel.', robots: { index: false } };
}

export default async function DuelPage({ params }: Props) {
  const code = decodeURIComponent((await params).code).toUpperCase();
  // Keyed so that going to a rematch starts from a clean room instead of inheriting this one's state.
  return <DuelRoom key={code} code={code} />;
}
