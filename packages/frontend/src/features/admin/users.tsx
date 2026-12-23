'use client';

import type { AdminUser } from '@codeduel/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { UserLink } from '@/components/player';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/field';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/states';
import { toast } from '@/components/ui/toast';
import { formatCount, formatDate, formatRating } from '@/lib/format';
import { adminApi, keys, useAdminUsers } from '@/lib/queries';
import { useSession } from '@/lib/use-session';
import { useDebounced } from './use-search';

type Change = { user: AdminUser; kind: 'ban' | 'unban' | 'promote' | 'demote' };
const COPY = {
  ban: { title: 'Suspend', body: 'They are signed out everywhere and cannot sign in, submit or duel. You can lift this later.', confirm: 'Suspend' },
  unban: { title: 'Lift the suspension of', body: 'They can sign in and play again.', confirm: 'Lift suspension' },
  promote: { title: 'Make an admin of', body: 'They get full access to problems, hidden tests, queues and users.', confirm: 'Make admin' },
  demote: { title: 'Remove admin rights from', body: 'They keep their account and lose access to this area.', confirm: 'Remove rights' },
};

export function Users() {
  const qc = useQueryClient();
  const me = useSession().user;
  const [text, setText] = useState('');
  const [page, setPage] = useState(1);
  const [change, setChange] = useState<Change | null>(null);
  const search = useDebounced(text.trim());
  const { data, error, refetch } = useAdminUsers({ search, page, limit: 50 });
  const save = useMutation({
    mutationFn: ({ user, kind }: Change) =>
      adminApi.updateUser(user.id, kind === 'ban' ? { is_banned: true } : kind === 'unban' ? { is_banned: false } : { role: kind === 'promote' ? 'admin' : 'participant' }),
    onSuccess: () => {
      setChange(null);
      void qc.invalidateQueries({ queryKey: [...keys.admin, 'users'] });
    },
    onError: (e) => toast.error('The account did not change', e),
  });
  return (
    <>
      <PageHeader
        title="Users"
        actions={
          <Input
            type="search"
            aria-label="Search users"
            placeholder="Username or email"
            className="w-60"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setPage(1);
            }}
          />
        }
      />
      {error && !data ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : !data ? (
        <SkeletonRows className="border-y border-line" />
      ) : data.items.length === 0 ? (
        <EmptyState title="Nobody matches that" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="text-left text-xs text-faint">
              <tr className="border-y border-line [&>th]:h-8 [&>th]:pr-4 [&>th]:font-normal">
                <th>User</th>
                <th>Email</th>
                <th className="text-right">Rating</th>
                <th className="text-right">Submissions</th>
                <th>Joined</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((u) => (
                <tr key={u.id} className="border-b border-line [&>td]:h-10 [&>td]:pr-4">
                  <td>
                    <UserLink username={u.username} />
                    {u.role === 'admin' && <span className="ml-2 text-xs text-you">admin</span>}
                    {u.is_banned && <span className="ml-2 text-xs text-fail">suspended</span>}
                  </td>
                  <td className="max-w-60 truncate text-xs text-muted">{u.email}</td>
                  <td className="num text-right">{formatRating(u.rating)}</td>
                  <td className="num text-right text-muted">{formatCount(u.submissions)}</td>
                  <td className="text-xs text-muted">{formatDate(u.created_at)}</td>
                  <td className="pr-0!">
                    {u.id !== me?.id && (
                      <div className="flex justify-end gap-1.5">
                        <Button size="sm" variant="ghost" onClick={() => setChange({ user: u, kind: u.role === 'admin' ? 'demote' : 'promote' })}>
                          {u.role === 'admin' ? 'Remove admin' : 'Make admin'}
                        </Button>
                        <Button size="sm" variant={u.is_banned ? 'secondary' : 'danger'} onClick={() => setChange({ user: u, kind: u.is_banned ? 'unban' : 'ban' })}>
                          {u.is_banned ? 'Lift suspension' : 'Suspend'}
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={page} limit={data.limit} total={data.total} onPage={setPage} />
        </div>
      )}
      <ConfirmDialog
        open={change !== null}
        onClose={() => setChange(null)}
        onConfirm={() => change && save.mutate(change)}
        pending={save.isPending}
        danger={change?.kind === 'ban'}
        title={change ? `${COPY[change.kind].title} ${change.user.username}?` : ''}
        body={change ? COPY[change.kind].body : ''}
        confirm={change ? COPY[change.kind].confirm : ''}
      />
    </>
  );
}
