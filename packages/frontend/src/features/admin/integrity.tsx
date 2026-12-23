'use client';

import type { IntegrityReport } from '@codeduel/shared';
import { useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { UserLink } from '@/components/player';
import { ButtonLink } from '@/components/ui/button';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/states';
import { formatAgo, formatCount, formatElapsed, plural } from '@/lib/format';
import { useIntegrity } from '@/lib/queries';

function signalText(s: IntegrityReport['signals'][number]): string {
  switch (s.kind) {
    case 'paste':
      return `${plural(s.count, 'large paste')}, ${formatCount(s.total)} characters`;
    case 'blur':
      return `Away ${plural(s.count, 'time')}, ${formatElapsed(s.total)} in all`;
    case 'multi_tab':
      return 'Open in several tabs';
    case 'fullscreen_exit':
      return `Left full screen ${plural(s.count, 'time')}`;
  }
}
const attention = (n: number) => (n >= 60 ? 'Look first' : n >= 30 ? 'Worth a look' : 'Low');

export function Integrity() {
  const [page, setPage] = useState(1);
  const { data, error, refetch } = useIntegrity(page);
  return (
    <>
      <PageHeader title="Integrity signals">
        Reasons to watch a replay, nothing more. People paste their own templates and answer the door. A signal is not evidence of cheating, and nothing here affects a result by itself.
      </PageHeader>
      {error && !data ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : !data ? (
        <SkeletonRows className="border-y border-line" />
      ) : data.items.length === 0 ? (
        <EmptyState title="No signals recorded">Large pastes, time away from the tab and duplicate tabs during live duels are listed here.</EmptyState>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="text-left text-xs text-faint">
              <tr className="border-y border-line [&>th]:h-8 [&>th]:pr-4 [&>th]:font-normal">
                <th>Player</th>
                <th>What was recorded</th>
                <th>Largest paste</th>
                <th>Review priority</th>
                <th>Played</th>
                <th>
                  <span className="sr-only">Replay</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((r) => (
                <tr key={`${r.duel_code}${r.user.id}`} className="border-b border-line align-top [&>td]:py-2.5 [&>td]:pr-4">
                  <td>
                    <UserLink username={r.user.username} />
                    <p className="text-xs text-faint">
                      {r.user.won ? 'won' : 'did not win'}, {r.rated ? 'rated' : 'casual'}
                    </p>
                  </td>
                  <td>
                    <ul className="text-xs leading-5 text-muted">
                      {r.signals.map((s) => (
                        <li key={s.kind}>{signalText(s)}</li>
                      ))}
                    </ul>
                  </td>
                  <td className="num text-xs text-muted">{r.largest_paste_ratio === null ? '\u2013' : `${Math.round(r.largest_paste_ratio * 100)}% of the solution`}</td>
                  <td className="text-xs">
                    <span className="num">{r.attention}</span> <span className="text-muted">{attention(r.attention)}</span>
                  </td>
                  <td className="text-xs text-muted">{formatAgo(r.played_at)}</td>
                  <td className="pr-0! text-right">
                    <ButtonLink size="sm" href={`/duels/${r.duel_code}/recap`}>
                      Watch the replay
                    </ButtonLink>
                  </td>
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
