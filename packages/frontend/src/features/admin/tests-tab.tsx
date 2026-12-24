'use client';

import { ArrowDown, ArrowUp, CaretDown, CaretRight, Plus, Trash, UploadSimple } from '@phosphor-icons/react';
import { createTestCaseSchema, type AdminProblem, type AdminTestCase, type TestCaseInput } from '@codeduel/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button, IconButton } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Field, Switch, Textarea } from '@/components/ui/field';
import { EmptyState, ErrorState, InlineError, SkeletonRows } from '@/components/ui/states';
import { toast } from '@/components/ui/toast';
import { formatBytes, plural } from '@/lib/format';
import { adminApi, keys, useAdminTests } from '@/lib/queries';
import { BulkImport } from './bulk-import';
import type { Draft } from './problem-editor';

const mono = 'mono-area';
const firstLine = (s: string) => {
  const line = s.split('\n').find((l) => l.trim()) ?? '';
  return line.length > 60 ? `${line.slice(0, 60)}...` : line || 'empty';
};

function TestForm({ initial, submit, pending, error, onCancel, label }: { initial: TestCaseInput; submit: (v: TestCaseInput) => void; pending: boolean; error: unknown; onCancel: () => void; label: string }) {
  const [v, setV] = useState(initial);
  const parsed = createTestCaseSchema.safeParse(v);
  return (
    <form
      className="test-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (parsed.success) submit(v);
      }}
    >
      <div className="desk-half">
        <Field label="Input">{(a) => <Textarea {...a} rows={8} spellCheck={false} className={mono} value={v.input_data} onChange={(e) => setV({ ...v, input_data: e.target.value })} />}</Field>
        <Field label="Expected output">{(a) => <Textarea {...a} rows={8} spellCheck={false} className={mono} value={v.expected_output} onChange={(e) => setV({ ...v, expected_output: e.target.value })} />}</Field>
      </div>
      <div className="max-w-md">
        <Switch label="Sample" hint="Shown in the statement and used by Run." checked={!!v.is_sample} onChange={(is_sample) => setV({ ...v, is_sample })} />
      </div>
      {v.is_sample && <Field label="Explanation">{(a) => <Textarea {...a} rows={2} value={v.explanation ?? ''} onChange={(e) => setV({ ...v, explanation: e.target.value || null })} />}</Field>}
      {!parsed.success && <p className="error">{parsed.error.issues[0]?.message}</p>}
      <InlineError error={error} />
      <div className="flex gap-2">
        <Button type="submit" variant="primary" pending={pending} disabled={!parsed.success}>
          {label}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function TestsTab({ problem, draft }: { problem: AdminProblem; draft: Draft }) {
  const qc = useQueryClient();
  const queryKey = [...keys.admin, 'tests', problem.id];
  const { data, error, refetch } = useAdminTests(problem.id);
  const [open, setOpen] = useState<string | 'new' | null>(null);
  const [importing, setImporting] = useState(false);
  const [removing, setRemoving] = useState<AdminTestCase | null>(null);
  const settle = () => {
    void qc.invalidateQueries({ queryKey });
    void qc.invalidateQueries({ queryKey: [...keys.admin, 'problem', problem.id] });
  };
  const create = useMutation({
    mutationFn: (v: TestCaseInput) => adminApi.createTest(problem.id, v),
    onSuccess: () => {
      setOpen(null);
      settle();
    },
  });
  const update = useMutation({
    mutationFn: ({ id, v }: { id: string; v: TestCaseInput }) => adminApi.updateTest(id, v),
    onSuccess: () => {
      setOpen(null);
      settle();
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.deleteTest(id),
    onSuccess: () => {
      setRemoving(null);
      settle();
    },
    onError: (e) => toast.error('The test was not deleted', e),
  });
  const reorder = useMutation({
    mutationFn: (list: AdminTestCase[]) => adminApi.reorderTests(problem.id, list.map((t) => t.id)),
    onMutate: (list) => qc.setQueryData(queryKey, list),
    onError: (e) => toast.error('The order was not saved', e),
    onSettled: settle,
  });
  const move = (i: number, d: 1 | -1) => {
    if (!data) return;
    const list = [...data];
    const [t] = list.splice(i, 1);
    list.splice(i + d, 0, t!);
    reorder.mutate(list);
  };
  if (error && !data) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) return <SkeletonRows />;
  const samples = data.filter((t) => t.is_sample).length;
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <p className="muted max-w-[68ch]">
          {plural(data.length, 'test')}, {plural(samples, 'sample')}. They run in this order, so put quick and revealing ones first.
        </p>
        <div className="flex gap-2">
          <Button icon={<UploadSimple size={16} aria-hidden />} onClick={() => setImporting(true)}>
            Import
          </Button>
          <Button icon={<Plus size={16} aria-hidden />} onClick={() => setOpen('new')}>
            Add a test
          </Button>
        </div>
      </div>
      <div>
        {data.length === 0 && open !== 'new' && <EmptyState title="No tests yet">Add them one by one, or import a zip of input and output files.</EmptyState>}
        <ol className={data.length > 0 ? 'test-list' : undefined}>
          {data.map((t, i) => {
            const expanded = open === t.id;
            return (
              <li key={t.id}>
                <div className="test-row">
                  <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : t.id)} className="test-open">
                    {expanded ? <CaretDown size={14} aria-hidden /> : <CaretRight size={14} aria-hidden />}
                    <span className="num test-no">{i + 1}</span>
                    <span className="num test-peek">{firstLine(t.input_data)}</span>
                    {t.is_sample && <span className="desk-flag">sample</span>}
                    <span className="num test-size">
                      {formatBytes(t.input_data.length)} / {formatBytes(t.expected_output.length)}
                    </span>
                  </button>
                  <IconButton size="sm" label={`Move test ${i + 1} up`} disabled={i === 0 || reorder.isPending} onClick={() => move(i, -1)}>
                    <ArrowUp size={16} />
                  </IconButton>
                  <IconButton size="sm" label={`Move test ${i + 1} down`} disabled={i === data.length - 1 || reorder.isPending} onClick={() => move(i, 1)}>
                    <ArrowDown size={16} />
                  </IconButton>
                  <IconButton size="sm" label={`Delete test ${i + 1}`} onClick={() => setRemoving(t)}>
                    <Trash size={16} />
                  </IconButton>
                </div>
                {expanded && <TestForm label="Save the test" initial={{ input_data: t.input_data, expected_output: t.expected_output, is_sample: t.is_sample, explanation: t.explanation }} pending={update.isPending} error={update.error} onCancel={() => setOpen(null)} submit={(v) => update.mutate({ id: t.id, v })} />}
              </li>
            );
          })}
        </ol>
        {open === 'new' && <TestForm label="Add the test" initial={{ input_data: '', expected_output: '', is_sample: samples === 0, explanation: null }} pending={create.isPending} error={create.error} onCancel={() => setOpen(null)} submit={(v) => create.mutate(v)} />}
      </div>
      {importing && (
        <BulkImport
          problem={problem}
          draft={draft}
          existing={data.length}
          onClose={() => setImporting(false)}
          onDone={(n) => {
            setImporting(false);
            toast.success(`${plural(n, 'test')} imported`);
            settle();
          }}
        />
      )}
      <ConfirmDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={() => removing && remove.mutate(removing.id)}
        pending={remove.isPending}
        danger
        title="Delete this test?"
        body="Submissions that were already judged keep their verdicts until you rejudge."
        confirm="Delete"
      />
    </div>
  );
}
