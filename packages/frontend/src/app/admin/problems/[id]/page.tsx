import { ProblemEditor } from '@/features/admin/problem-editor';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProblemEditor key={id} id={id} />;
}
