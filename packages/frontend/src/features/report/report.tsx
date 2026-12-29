'use client';

import { Flag } from '@phosphor-icons/react';
import { DUEL_REASONS, PROBLEM_REASONS, reasonText, REPORT_OUTCOMES, type CreateReportInput, type Report } from '@codeduel/shared';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Select, Textarea } from '@/components/ui/field';
import { EmptyState, InlineError, Skeleton } from '@/components/ui/states';
import { formatAgo } from '@/lib/format';
import { useReports, useSendReport } from '@/lib/queries';
import { useSession } from '@/lib/use-session';

type Target = { duel: string; players: string[] } | { problem: string };
const isAbout = (r: Report, t: Target) => ('duel' in t ? r.duel?.code === t.duel : r.problem?.slug === t.problem);

/** What became of a report, in the words its sender reads. */
function Fate({ report }: { report: Report }) {
  if (!report.answered) return <span className="muted">Not looked at yet</span>;
  return (
    <>
      <span className="strong">{REPORT_OUTCOMES[report.answered.outcome]}</span>
      {report.answered.answer && <>: {report.answered.answer}</>}
    </>
  );
}

function ReportForm({ target, sent, onDone }: { target: Target; sent: Report[]; onDone: () => void }) {
  const players = 'duel' in target ? target.players : [];
  const [about, setAbout] = useState(players[0] ?? '');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const send = useSendReport();
  const reasons = 'duel' in target ? DUEL_REASONS : PROBLEM_REASONS;
  const earlier = sent.find((r) => !r.duel || r.duel.about === about);
  const body = ('duel' in target ? { duel: target.duel, about, reason, note } : { problem: target.problem, reason, note }) as CreateReportInput;
  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        send.mutate(body, { onSuccess: onDone });
      }}
    >
      <p className="muted">
        {'duel' in target
          ? 'An administrator watches the replay and decides. A report changes no result by itself, and the player is not told about it. If they are an administrator, only another one can see it.'
          : 'An administrator checks the statement and its tests.'}{' '}
        The answer appears under Settings, Your data.
      </p>
      {earlier && (
        <p className="hint">
          You reported this {formatAgo(earlier.created_at)}. <Fate report={earlier} />
          {!earlier.answered && '. Sending again replaces it'}.
        </p>
      )}
      {players.length > 1 && (
        <Field label="Who">
          {(p) => (
            <Select {...p} value={about} onChange={(e) => setAbout(e.target.value)}>
              {players.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </Select>
          )}
        </Field>
      )}
      <Field label="What is it about?">
        {(p) => (
          <Select {...p} required value={reason} onChange={(e) => setReason(e.target.value)}>
            <option value="" disabled>
              Choose one
            </option>
            {Object.entries(reasons).map(([id, text]) => (
              <option key={id} value={id}>
                {text}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label={reason === 'other' ? 'What is it?' : 'Anything that helps to find it (optional)'}>
        {(p) => <Textarea {...p} rows={4} maxLength={1000} required={reason === 'other'} value={note} onChange={(e) => setNote(e.target.value)} className="resize-y" />}
      </Field>
      <InlineError error={send.error} />
      <Button type="submit" variant="primary" className="justify-self-start" pending={send.isPending} disabled={!reason}>
        Send the report
      </Button>
    </form>
  );
}

/** Asks an administrator to look at a player of this duel or at this problem. For people with an account. */
export function ReportButton({ target, children }: { target: Target; children: string }) {
  const [open, setOpen] = useState(false);
  const [thanks, setThanks] = useState(false);
  const signedIn = useSession().status === 'authenticated';
  const { data } = useReports(open);
  if (!signedIn || ('players' in target && target.players.length === 0)) return null;
  const close = () => {
    setOpen(false);
    setThanks(false);
  };
  return (
    <>
      <Button variant="ghost" size="sm" icon={<Flag size={16} aria-hidden />} onClick={() => setOpen(true)}>
        {children}
      </Button>
      <Dialog open={open} onClose={close} title={children}>
        {thanks ? (
          <div className="grid gap-5">
            <p id="report-thanks">Thank you. An administrator will look at it, and the answer appears under Settings, Your data.</p>
            {/* The button that had the focus is gone. This one says what happened when it gets it. */}
            <Button autoFocus aria-describedby="report-thanks" className="justify-self-start" onClick={close}>
              Close
            </Button>
          </div>
        ) : (
          <ReportForm target={target} sent={(data ?? []).filter((r) => isAbout(r, target))} onDone={() => setThanks(true)} />
        )}
      </Dialog>
    </>
  );
}

/** Everything the reader has reported, and what came of it. */
export function MyReports() {
  const { data, error } = useReports(true);
  if (error) return <InlineError error={error} />;
  if (!data) return <Skeleton className="h-12" />;
  return (
    <div>
      <h3 className="h3 mt-8">Your reports</h3>
      {data.length === 0 ? (
        <EmptyState title="You have not reported anything">Reports are sent from the recap of a duel or from the end of a problem. The answers appear here.</EmptyState>
      ) : (
        <ul className="reports">
          {data.map((r) => (
            <li key={r.id}>
              <p>
                <span className="strong">{r.duel ? `${r.duel.about}, duel ${r.duel.code}` : r.problem?.title}</span> <span className="muted">{formatAgo(r.created_at)}</span>
              </p>
              <p className="muted">
                {reasonText(r)}
                {r.note && `: ${r.note}`}
              </p>
              <p>
                <Fate report={r} />
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
