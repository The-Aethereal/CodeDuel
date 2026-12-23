'use client';

import { CHECKER_TYPES, updateProblemSchema, type AdminProblem, type CheckerType, type Difficulty, type LanguageId, type ProblemDetail, type UpdateProblemInput } from '@codeduel/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { CodeEditor } from '@/components/code-editor';
import { Markdown } from '@/components/markdown';
import { Button, ButtonLink } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Field, Input, Segmented, Select, Switch, Textarea } from '@/components/ui/field';
import { ErrorState, InlineError, SkeletonRows } from '@/components/ui/states';
import { TabList, TabPanel } from '@/components/ui/tabs';
import { toast } from '@/components/ui/toast';
import { Statement } from '@/features/ide/statement';
import { plural } from '@/lib/format';
import { adminApi, keys, useAdminProblem, useAdminTests, useTags } from '@/lib/queries';
import { ProgramEditor } from './program-editor';
import { ReferenceTab } from './reference-tab';
import { TestsTab } from './tests-tab';

type TabId = 'statement' | 'tests' | 'checker' | 'reference' | 'editorial';
export type Draft = Omit<AdminProblem, 'tags' | 'test_case_count' | 'submissions' | 'accepted' | 'created_at' | 'updated_at' | 'user_status' | 'id'> & { tag_ids: string[] };

const toDraft = (p: AdminProblem): Draft => ({
  slug: p.slug, title: p.title, difficulty: p.difficulty, description: p.description, input_format: p.input_format, output_format: p.output_format,
  constraints: p.constraints, time_limit_ms: p.time_limit_ms, memory_limit_mb: p.memory_limit_mb, checker_type: p.checker_type,
  is_published: p.is_published, editorial: p.editorial, float_tolerance: p.float_tolerance, checker_language: p.checker_language,
  checker_source: p.checker_source, reference_language: p.reference_language, reference_source: p.reference_source,
  generator_language: p.generator_language, generator_source: p.generator_source, tag_ids: p.tags.map((t) => t.id),
});

const CHECKERS: Record<CheckerType, string> = {
  lines: 'Compare line by line, ignoring spaces at line ends',
  tokens: 'Compare tokens, ignoring all spacing',
  float: 'Compare numbers with a tolerance',
  custom: 'Run a checker program',
};

export function ProblemEditor({ id }: { id: string }) {
  const { data, error, refetch } = useAdminProblem(id);
  if (error && !data) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) return <SkeletonRows className="mt-20 border-y border-line" />;
  return <Editor problem={data} />;
}

function Editor({ problem }: { problem: AdminProblem }) {
  const qc = useQueryClient();
  const router = useRouter();
  const base = useId();
  const [tab, setTab] = useState<TabId>('statement');
  const [saved, setSaved] = useState(() => toDraft(problem));
  const [draft, setDraft] = useState(saved);
  const [dialog, setDialog] = useState<'delete' | 'rejudge' | null>(null);
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  const changes = Object.fromEntries((Object.keys(draft) as (keyof Draft)[]).filter((k) => JSON.stringify(draft[k]) !== JSON.stringify(saved[k])).map((k) => [k, draft[k]])) as UpdateProblemInput;
  const dirty = Object.keys(changes).length > 0;
  const parsed = updateProblemSchema.safeParse(changes);
  const issue = (k: keyof Draft) => (parsed.success ? undefined : parsed.error.issues.find((i) => i.path[0] === k)?.message);

  const save = useMutation({
    mutationFn: (body: UpdateProblemInput) => adminApi.updateProblem(problem.id, body),
    onSuccess: (p) => {
      const next = toDraft(p);
      setSaved(next);
      // Whatever was typed while the request was in flight is kept as an unsaved change.
      setDraft((d) => ({ ...next, ...Object.fromEntries((Object.keys(d) as (keyof Draft)[]).filter((k) => JSON.stringify(d[k]) !== JSON.stringify(draft[k])).map((k) => [k, d[k]])) }));
      qc.setQueryData([...keys.admin, 'problem', problem.id], p);
      void qc.invalidateQueries({ queryKey: [...keys.admin, 'problems'] });
      void qc.invalidateQueries({ queryKey: keys.problems });
      toast.success('Saved');
    },
  });
  const remove = useMutation({
    mutationFn: () => adminApi.deleteProblem(problem.id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...keys.admin, 'problems'] });
      router.replace('/admin/problems');
    },
    onError: (e) => toast.error('The problem was not deleted', e),
  });
  const rejudge = useMutation({
    mutationFn: () => adminApi.rejudge(problem.id),
    onSuccess: ({ requeued }) => {
      setDialog(null);
      toast.success(`${plural(requeued, 'submission')} sent back to the judge`);
    },
    onError: (e) => toast.error('Rejudging did not start', e),
  });

  return (
    <div className="pb-10">
      <div className="sticky top-[44px] z-20 -mx-4 bg-bg px-4 pt-5 sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold tracking-tight">{draft.title || 'Untitled'}</h1>
            <p className="text-xs text-muted">
              {saved.is_published ? 'Published' : 'Draft'}, {plural(problem.test_case_count, 'test')}
              {dirty && <span className="text-slow">, unsaved changes</span>}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {saved.is_published && (
              <ButtonLink variant="ghost" href={`/problems/${saved.slug}`}>
                View
              </ButtonLink>
            )}
            <Button variant="ghost" onClick={() => setDialog('rejudge')}>
              Rejudge
            </Button>
            <Button onClick={() => save.mutate({ is_published: !saved.is_published })} pending={save.isPending} disabled={dirty}>
              {saved.is_published ? 'Unpublish' : 'Publish'}
            </Button>
            <Button variant="primary" disabled={!dirty || !parsed.success} pending={save.isPending} onClick={() => parsed.success && save.mutate(parsed.data)}>
              Save
            </Button>
          </div>
        </div>
        <InlineError error={save.error} className="mt-2" />
        {!parsed.success && <p className="mt-2 text-xs text-fail">{`${String(parsed.error.issues[0]?.path[0] ?? '').replace(/_/g, ' ')}: ${parsed.error.issues[0]?.message}`}</p>}
        <TabList
          label="Problem sections"
          idBase={base}
          value={tab}
          onChange={setTab}
          className="mt-2 border-b border-line"
          tabs={[
            { id: 'statement', label: 'Statement' },
            { id: 'tests', label: 'Tests' },
            { id: 'checker', label: 'Checker' },
            { id: 'reference', label: 'Reference and generator' },
            { id: 'editorial', label: 'Editorial' },
          ]}
        />
      </div>
      <TabPanel idBase={base} id={tab} className="pt-5">
        {tab === 'statement' && (
          <>
            <StatementTab problem={problem} draft={draft} set={set} issue={issue} />
            <div className="mt-12 flex items-center justify-between gap-4 border-t border-line pt-4">
              <p className="text-sm text-muted">Deleting a problem also deletes its tests and every submission to it.</p>
              <Button variant="danger" onClick={() => setDialog('delete')}>
                Delete problem
              </Button>
            </div>
          </>
        )}
        {tab === 'tests' && <TestsTab problem={problem} draft={draft} />}
        {tab === 'checker' && (
          <div className="flex max-w-4xl flex-col gap-5">
            <Field label="How an answer is judged" className="max-w-md">
              {(a) => (
                <Select {...a} value={draft.checker_type} onChange={(e) => set({ checker_type: e.target.value as CheckerType, ...(e.target.value === 'custom' && !draft.checker_language ? { checker_language: 'python' } : {}) })}>
                  {CHECKER_TYPES.map((c) => (
                    <option key={c} value={c}>
                      {CHECKERS[c]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            {draft.checker_type === 'float' && (
              <Field label="Tolerance" hint="Absolute, or relative for values above 1." error={issue('float_tolerance')} className="max-w-48">
                {(a) => <Input {...a} className="num" defaultValue={draft.float_tolerance} onBlur={(e) => Number(e.target.value) > 0 && set({ float_tolerance: Number(e.target.value) })} />}
              </Field>
            )}
            {draft.checker_type === 'custom' && (
              <ProgramEditor
                label="Checker"
                hint={"For problems with several right answers. It gets three file names as arguments: the input, the player\u2019s output and your answer. Exit with 0 to accept, 1 to reject. Anything else counts as a broken checker."}
                language={draft.checker_language}
                source={draft.checker_source}
                onChange={(checker_language: LanguageId, checker_source: string) => set({ checker_language, checker_source })}
              />
            )}
          </div>
        )}
        {tab === 'reference' && <ReferenceTab problem={problem} draft={draft} set={set} />}
        {tab === 'editorial' && (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="h-[60dvh] overflow-hidden rounded-md border border-line">
              <CodeEditor className="h-full" compact label="Editorial source" language="markdown" value={draft.editorial ?? ''} onChange={(editorial) => set({ editorial: editorial || null })} />
            </div>
            <div className="max-h-[60dvh] relative overflow-y-auto">
              {draft.editorial ? <Markdown>{draft.editorial}</Markdown> : <p className="text-sm text-muted">The preview appears here as you write. Players confirm before they see an editorial, and it stays locked during a duel on this problem.</p>}
            </div>
          </div>
        )}
      </TabPanel>
      <ConfirmDialog open={dialog === 'delete'} onClose={() => setDialog(null)} onConfirm={() => remove.mutate()} pending={remove.isPending} danger title={`Delete ${problem.title}?`} body={`This removes ${plural(problem.test_case_count, 'test')} and ${plural(problem.submissions, 'submission')}. It cannot be undone. Unpublishing hides the problem and keeps everything.`} confirm="Delete for good" />
      <ConfirmDialog open={dialog === 'rejudge'} onClose={() => setDialog(null)} onConfirm={() => rejudge.mutate()} pending={rejudge.isPending} title="Rejudge every practice submission?" body="Verdicts and solve counts may change. Submissions made during duels keep their verdicts, because those results are already rated." confirm="Rejudge" />
    </div>
  );
}

function StatementTab({ problem, draft, set, issue }: { problem: AdminProblem; draft: Draft; set: (p: Partial<Draft>) => void; issue: (k: keyof Draft) => string | undefined }) {
  const tags = useTags();
  const tests = useAdminTests(problem.id);
  const qc = useQueryClient();
  const [newTag, setNewTag] = useState('');
  const addTag = useMutation({
    mutationFn: () => adminApi.createTag(newTag),
    onSuccess: (t) => {
      setNewTag('');
      set({ tag_ids: [...draft.tag_ids, t.id] });
      void qc.invalidateQueries({ queryKey: ['tags'] });
    },
    onError: (e) => toast.error('The tag was not added', e),
  });
  const preview: ProblemDetail = {
    ...problem,
    ...draft,
    tags: (tags.data ?? problem.tags).filter((t) => draft.tag_ids.includes(t.id)),
    samples: (tests.data ?? []).filter((t) => t.is_sample).map((t) => ({ id: t.id, input: t.input_data, output: t.expected_output, explanation: t.explanation })),
    has_editorial: !!draft.editorial,
  };
  const area = 'font-mono text-xs leading-5';
  return (
    <div className="grid items-start gap-x-10 gap-y-8 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Title" error={issue('title')}>{(a) => <Input {...a} value={draft.title} onChange={(e) => set({ title: e.target.value })} />}</Field>
          <Field label="Address" error={issue('slug')}>{(a) => <Input {...a} className="num" value={draft.slug} onChange={(e) => set({ slug: e.target.value })} />}</Field>
        </div>
        <div className="flex flex-wrap gap-4">
          <Segmented
            label="Difficulty"
            value={draft.difficulty}
            onChange={(difficulty: Difficulty) => set({ difficulty })}
            options={[
              { value: 'easy', label: 'Easy' },
              { value: 'medium', label: 'Medium' },
              { value: 'hard', label: 'Hard' },
            ]}
          />
          <Field label="Time limit, ms" error={issue('time_limit_ms')} className="w-32">{(a) => <Input {...a} type="number" className="num" value={draft.time_limit_ms} onChange={(e) => set({ time_limit_ms: e.target.valueAsNumber || 0 })} />}</Field>
          <Field label="Memory limit, MB" error={issue('memory_limit_mb')} className="w-32">{(a) => <Input {...a} type="number" className="num" value={draft.memory_limit_mb} onChange={(e) => set({ memory_limit_mb: e.target.valueAsNumber || 0 })} />}</Field>
        </div>
        <Field label="Statement" hint="Markdown, with $math$ in LaTeX." error={issue('description')}>{(a) => <Textarea {...a} rows={12} className={area} value={draft.description} onChange={(e) => set({ description: e.target.value })} />}</Field>
        <Field label="Input format">{(a) => <Textarea {...a} rows={3} className={area} value={draft.input_format ?? ''} onChange={(e) => set({ input_format: e.target.value || null })} />}</Field>
        <Field label="Output format">{(a) => <Textarea {...a} rows={3} className={area} value={draft.output_format ?? ''} onChange={(e) => set({ output_format: e.target.value || null })} />}</Field>
        <Field label="Constraints">{(a) => <Textarea {...a} rows={3} className={area} value={draft.constraints ?? ''} onChange={(e) => set({ constraints: e.target.value || null })} />}</Field>
        <fieldset>
          <legend className="mb-1.5 text-xs font-medium text-muted">Tags</legend>
          <div className="flex flex-wrap gap-1.5">
            {tags.data?.map((t) => {
              const on = draft.tag_ids.includes(t.id);
              return (
                <button key={t.id} type="button" aria-pressed={on} onClick={() => set({ tag_ids: on ? draft.tag_ids.filter((x) => x !== t.id) : [...draft.tag_ids, t.id] })} className={`h-6 rounded-md border px-2 text-xs ${on ? 'border-you-mark bg-you-wash text-you' : 'border-line-strong text-muted hover:text-fg'}`}>
                  {t.name}
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex max-w-xs gap-2">
            <Input aria-label="New tag" placeholder="New tag" className="h-7 text-xs" value={newTag} onChange={(e) => setNewTag(e.target.value)} />
            <Button size="sm" disabled={newTag.trim().length < 2} pending={addTag.isPending} onClick={() => addTag.mutate()}>
              Add
            </Button>
          </div>
        </fieldset>
        <Switch label="Published" hint="Listed for everyone and used in duels. Needs at least one test." checked={draft.is_published} onChange={(is_published) => set({ is_published })} />
      </div>
      <div className="@container min-w-0 rounded-md border border-line lg:sticky lg:top-44 lg:max-h-[calc(100dvh-200px)] lg:overflow-y-auto">
        <p className="border-b border-line bg-panel px-4 py-1.5 text-xs text-faint">Preview</p>
        <Statement problem={preview} showStats={false} headingLevel="h2" />
      </div>
    </div>
  );
}
