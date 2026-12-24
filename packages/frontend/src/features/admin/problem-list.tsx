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
import { cn } from '@/lib/cn';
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
          <div className="desk-toolbar">
            <Input
              type="search"
              aria-label="Search problems"
              placeholder="Search by title"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setPage(1);
              }}
            />
            <ButtonLink variant="primary" href="/admin/problems/new" icon={<Plus size={16} aria-hidden />}>
              New problem
            </ButtonLink>
          </div>
        }
      />
      {error && !data ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : !data ? (
        <SkeletonRows />
      ) : data.items.length === 0 ? (
        <EmptyState title={search ? 'No problem matches that' : 'No problems yet'}>{search ? 'Try part of the title.' : 'Create one, add tests, then publish it.'}</EmptyState>
      ) : (
        <>
          <div className="desk-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>State</th>
                  <th className="wide">Difficulty</th>
                  <th className="r">Tests</th>
                  <th className="r wide">Attempts</th>
                  <th className="r mid">Edited</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <Link href={`/admin/problems/${p.id}`} className="desk-title">
                        {p.title}
                      </Link>
                    </td>
                    <td>
                      {p.is_published ? (
                        <span className="muted">Published</span>
                      ) : (
                        <span className="desk-flag" data-tone="slow">
                          Draft
                        </span>
                      )}
                    </td>
                    <td className="wide">
                      <DifficultyLabel value={p.difficulty} />
                    </td>
                    <td className={cn('num r', p.test_case_count === 0 && 'desk-alarm')}>{p.test_case_count}</td>
                    <td className="num r muted wide">{formatCount(p.submissions)}</td>
                    <td className="r muted mid whitespace-nowrap">{formatAgo(p.updated_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} limit={data.limit} total={data.total} onPage={setPage} />
        </>
      )}
    </>
  );
}
