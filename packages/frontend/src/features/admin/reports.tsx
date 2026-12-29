'use client';

import { reasonText, REPORT_OUTCOMES, type AdminReport, type ReportOutcome } from '@codeduel/shared';
import { useState } from 'react';
import { UserLink } from '@/components/player';
import { Button, ButtonLink } from '@/components/ui/button';
import { Field, Input, Segmented } from '@/components/ui/field';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState, InlineError, SkeletonRows } from '@/components/ui/states';
import { formatAgo, plural } from '@/lib/format';
import { useAdminReports, useAnswerReport } from '@/lib/queries';

function Item({ report: r }: { report: AdminReport }) {
  const [answer, setAnswer] = useState('');
  const act = useAnswerReport();
  const say = (outcome: ReportOutcome) => act.mutate({ id: r.id, outcome, answer });
  return (
    <li className="report">
      <div className="report-head">
        <p>
          <span className="strong">{reasonText(r)}</span>
          <span className="desk-sub">
            <UserLink username={r.reporter} /> {r.duel ? <>about <UserLink username={r.duel.about} /></> : <>about {r.problem?.title}</>}, {formatAgo(r.created_at)}
          </span>
        </p>
        <ButtonLink size="sm" href={r.duel ? `/duels/${r.duel.code}/recap` : `/admin/problems/${r.problem?.id}`}>
          {r.duel ? 'Watch the replay' : 'Open the problem'}
        </ButtonLink>
      </div>
      {r.note && <p className="report-note">{r.note}</p>}
      {r.answered ? (
        <p className="muted">
          {REPORT_OUTCOMES[r.answered.outcome]} {formatAgo(r.answered.at)}
          {r.answered.answer && `: ${r.answered.answer}`}
        </p>
      ) : (
        <div className="report-answer">
          <Field label={`Answer to ${r.reporter} (optional)`}>{(p) => <Input {...p} maxLength={1000} value={answer} onChange={(e) => setAnswer(e.target.value)} />}</Field>
          <div className="actions">
            <Button size="sm" pending={act.isPending && act.variables.outcome === 'acted'} onClick={() => say('acted')}>
              Acted on it
            </Button>
            <Button size="sm" pending={act.isPending && act.variables.outcome === 'nothing'} onClick={() => say('nothing')}>
              Nothing to act on
            </Button>
          </div>
        </div>
      )}
      <InlineError error={act.error} />
    </li>
  );
}

export function Reports() {
  const [state, setState] = useState<'open' | 'answered'>('open');
  const [page, setPage] = useState(1);
  const { data, error, refetch } = useAdminReports(state, page);
  // Answering the last one of a page leaves the page empty.
  const last = data ? Math.max(1, Math.ceil(data.total / data.limit)) : page;
  if (page > last) setPage(last);
  return (
    <section className="desk-section">
      <div className="desk-section-head">
        <h2 className="h2">Reports from players</h2>
        <Segmented
          label="Which reports"
          hideLabel
          value={state}
          onChange={(v) => {
            setState(v);
            setPage(1);
          }}
          options={[
            { value: 'open', label: 'Open' },
            { value: 'answered', label: 'Answered' },
          ]}
        />
      </div>
      {error && !data ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : !data ? (
        <SkeletonRows />
      ) : data.total === 0 ? (
        <EmptyState title={state === 'open' ? 'No open reports' : 'Nothing answered yet'}>Reports about players come from recaps, reports about problems from their statements. The sender sees your answer.</EmptyState>
      ) : (
        <>
          <ul className="reports">
            {data.items.map((r) => (
              <Item key={r.id} report={r} />
            ))}
          </ul>
          <Pagination page={page} limit={data.limit} total={data.total} onPage={setPage} />
        </>
      )}
      {!!data?.about_you && <p className="hint">{plural(data.about_you, 'more report')} about you. Another administrator has to look at {data.about_you === 1 ? 'it' : 'them'}.</p>}
    </section>
  );
}
