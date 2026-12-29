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
import { Reports } from './reports';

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
      <PageHeader title="Integrity" />
      <Reports />
      <section className="desk-section">
        <h2 className="h2">Signals from duels</h2>
        <p className="muted mt-1 max-w-3xl">
          Reasons to watch a replay, nothing more. People paste their own templates and answer the door. A signal is not evidence of cheating, and nothing here affects a result by itself.
        </p>
      </section>
      {error && !data ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : !data ? (
        <SkeletonRows />
      ) : data.items.length === 0 ? (
        <EmptyState title="No signals recorded">Large pastes, time away from the tab and duplicate tabs during live duels are listed here.</EmptyState>
      ) : (
        <>
          <div className="desk-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Player</th>
                  <th>What was recorded</th>
                  <th className="mid">Largest paste</th>
                  <th>Review priority</th>
                  <th className="wide">Played</th>
                  <th>
                    <span className="sr-only">Replay</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((r) => (
                  <tr key={`${r.duel_code}${r.user.id}`} className="desk-tall">
                    <td>
                      <UserLink username={r.user.username} />
                      <p className="desk-sub">
                        {r.user.won ? 'won' : 'did not win'}, {r.rated ? 'rated' : 'casual'}
                      </p>
                    </td>
                    <td>
                      <ul>
                        {r.signals.map((s) => (
                          <li key={s.kind}>{signalText(s)}</li>
                        ))}
                      </ul>
                    </td>
                    <td className="muted mid">{r.largest_paste_ratio === null ? '\u2013' : `${Math.round(r.largest_paste_ratio * 100)}% of the solution`}</td>
                    <td>
                      <span className="num strong">{r.attention}</span>
                      <p className="desk-sub">{attention(r.attention)}</p>
                    </td>
                    <td className="muted wide">{formatAgo(r.played_at)}</td>
                    <td className="r">
                      <ButtonLink size="sm" href={`/duels/${r.duel_code}/recap`}>
                        Watch<span className="max-sm:sr-only"> the replay</span>
                      </ButtonLink>
                    </td>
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
