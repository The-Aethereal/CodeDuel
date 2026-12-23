'use client';

import { Plus } from '@phosphor-icons/react';
import Link from 'next/link';
import { useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { ButtonLink } from '@/components/ui/button';
import { Input } from '@/components/ui/field';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/states';
import { DifficultyLabel } from '@/components/verdict';
import { formatAgo, formatCount } from '@/lib/format';
import { useAdminProblems } from '@/lib/queries';
import { useDebounced } from './use-search';

export function ProblemList() {
  const [text, setText] = useState('');
  const [page, setPage] = useState(1);
  const search = useDebounced(text.trim());
  const { data, error, refetch } = useAdminProblems({ search, page, limit: 50 });
  return (
    <>
      <PageHeader
        title="Problems"
        actions={
          <div className="flex gap-2">
            <Input
              type="search"
              aria-label="Search problems"
              placeholder="Search by title"
              className="w-52"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setPage(1);
              }}
            />
            <ButtonLink variant="primary" href="/admin/problems/new" icon={<Plus size={14} />}>
              New problem
            </ButtonLink>
          </div>
        }
      />
      {error && !data ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : !data ? (
        <SkeletonRows className="border-y border-line" />
      ) : data.items.length === 0 ? (
        <EmptyState title={search ? 'No problem matches that' : 'No problems yet'}>{search ? 'Try part of the title.' : 'Create one, add tests, then publish it.'}</EmptyState>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs text-faint">
              <tr className="border-y border-line [&>th]:h-8 [&>th]:px-3 [&>th]:font-normal">
                <th>Title</th>
                <th>State</th>
                <th>Difficulty</th>
                <th className="text-right">Tests</th>
                <th className="text-right">Attempts</th>
                <th className="text-right">Edited</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((p) => (
                <tr key={p.id} className="relative border-b border-line hover:bg-hover [&>td]:h-9 [&>td]:px-3">
                  <td>
                    <Link href={`/admin/problems/${p.id}`} className="font-medium after:absolute after:inset-0">
                      {p.title}
                    </Link>
                  </td>
                  <td className="text-xs">{p.is_published ? <span className="text-muted">Published</span> : <span className="text-slow">Draft</span>}</td>
                  <td>
                    <DifficultyLabel value={p.difficulty} />
                  </td>
                  <td className={`num text-right text-xs ${p.test_case_count === 0 ? 'text-fail' : 'text-muted'}`}>{p.test_case_count}</td>
                  <td className="num text-right text-xs text-muted">{formatCount(p.submissions)}</td>
                  <td className="text-right text-xs text-muted">{formatAgo(p.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={page} limit={data.limit} total={data.total} onPage={setPage} />
        </div>
      )}
    </>
  );
}
