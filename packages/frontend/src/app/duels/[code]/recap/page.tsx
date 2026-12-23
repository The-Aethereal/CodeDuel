import type { Metadata } from 'next';
import { recapHeadline } from '@/features/duel/recap-text';
import { RecapView } from '@/features/duel/recap-view';
import { getRecap } from '@/lib/server-api';

type Props = { params: Promise<{ code: string }> };
const codeOf = async (params: Props['params']) => decodeURIComponent((await params).code).toUpperCase();

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const code = await codeOf(params);
  const recap = await getRecap(code);
  if (!recap) return { title: `Duel ${code}` };
  const { title, reason } = recapHeadline(recap);
  const description = recap.problem ? `${recap.problem.title}. ${reason}` : reason;
  return { title, description, openGraph: { title, description, type: 'article' } };
}

export default async function RecapPage({ params }: Props) {
  const code = await codeOf(params);
  return <RecapView code={code} initial={await getRecap(code)} />;
}
