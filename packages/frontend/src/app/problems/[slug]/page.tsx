import type { Metadata } from 'next';
import { ProblemRoom } from '@/features/ide/problem-room';
import { getProblem } from '@/lib/server-api';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const problem = await getProblem((await params).slug);
  if (!problem) return { title: 'Problem', robots: { index: false } };
  const text = problem.description.replace(/[#*_`$\\]/g, '').replace(/\s+/g, ' ').trim();
  return { title: problem.title, description: text.length > 155 ? `${text.slice(0, 152)}...` : text };
}

export default async function ProblemPage({ params }: Props) {
  const { slug } = await params;
  return <ProblemRoom key={slug} slug={slug} initial={await getProblem(slug)} />;
}
