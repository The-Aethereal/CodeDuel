import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PageHeader } from '@/components/page-header';
import { SkeletonRows } from '@/components/ui/states';
import { ProblemTable } from '@/features/problems/problem-table';

export const metadata: Metadata = { title: 'Problems', description: 'Practice problems with full judging, stress tests and editorials.' };

export default function ProblemsPage() {
  return (
    <div className="page">
      <PageHeader title="Problems" />
      <Suspense fallback={<SkeletonRows rows={14} className="border-y border-line" />}>
        <ProblemTable />
      </Suspense>
    </div>
  );
}
