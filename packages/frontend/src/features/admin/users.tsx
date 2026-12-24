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
  ban: {
    title: 'Suspend',
    body: 'They are signed out everywhere and cannot sign in, submit or duel. You can lift this later.',
    confirm: 'Suspend',
  },
  unban: {
    title: 'Lift the suspension of',
    body: 'They can sign in and play again.',
    confirm: 'Lift suspension',
  },
  promote: {
    title: 'Make an admin of',
    body: 'They get full access to problems, hidden tests, queues and users.',
    confirm: 'Make admin',
  },
  demote: {
    title: 'Remove admin rights from',
    body: 'They keep their account and lose access to this area.',
    confirm: 'Remove rights',
  },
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
      adminApi.updateUser(
        user.id,
        kind === 'ban'
          ? { is_banned: true }
          : kind === 'unban'
            ? { is_banned: false }
            : { role: kind === 'promote' ? 'admin' : 'participant' },
      ),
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
          <div className="desk-toolbar">
            <Input
              type="search"
              aria-label="Search users"
              placeholder="Username or email"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setPage(1);
              }}
            />
          </div>
        }
      />
      {error && !data ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : !data ? (
        <SkeletonRows />
      ) : data.items.length === 0 ? (
        <EmptyState title="Nobody matches that" />
      ) : (
        <>
          <div className="desk-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>User</th>
                  <th className="wide">Email</th>
                  <th className="r">Rating</th>
                  <th className="r mid">Submissions</th>
                  <th className="mid">Joined</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((u) => (
                  <tr key={u.id}>
                    <td className="desk-who">
                      <UserLink username={u.username} />
                      {u.role === 'admin' && <span className="desk-flag ml-2">admin</span>}
                      {u.is_banned && (
                        <span className="desk-flag ml-2" data-tone="fail">
                          suspended
                        </span>
                      )}
                      <span className="desk-sub hidden truncate max-[719px]:block">{u.email}</span>
                    </td>
                    <td className="muted wide max-w-60 truncate">{u.email}</td>
                    <td className="num r strong">{formatRating(u.rating)}</td>
                    <td className="num r muted mid">{formatCount(u.submissions)}</td>
                    <td className="muted mid whitespace-nowrap">{formatDate(u.created_at)}</td>
                    <td>
                      {u.id !== me?.id && (
                        <div className="desk-acts">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              setChange({
                                user: u,
                                kind: u.role === 'admin' ? 'demote' : 'promote',
                              })
                            }
                          >
                            {u.role === 'admin' ? 'Remove admin' : 'Make admin'}
                          </Button>
                          <Button
                            size="sm"
                            onClick={() =>
                              setChange({ user: u, kind: u.is_banned ? 'unban' : 'ban' })
                            }
                          >
                            {u.is_banned ? 'Lift suspension' : 'Suspend'}
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} limit={data.limit} total={data.total} onPage={setPage} />
        </>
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
