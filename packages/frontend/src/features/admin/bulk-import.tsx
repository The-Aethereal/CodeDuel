'use client';

import { WarningCircle } from '@phosphor-icons/react';
import { LIMITS, type AdminProblem } from '@codeduel/shared';
import { useMutation } from '@tanstack/react-query';
import { unzipSync, strFromU8 } from 'fflate';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Segmented } from '@/components/ui/field';
import { InlineError } from '@/components/ui/states';
import { cn } from '@/lib/cn';
import { formatBytes, isTruncated, plural } from '@/lib/format';
import { adminApi } from '@/lib/queries';
import { runToEnd } from '@/lib/run-to-end';
import { pairTestFiles, parseJsonCases, type PairedCase, type PairingResult, type SourceFile } from '@/lib/test-files';
import type { Draft } from './problem-editor';

/** Results share one size budget, so a small batch keeps each output as long as the judge allows (8 KB). */
const BATCH = 16;
const MAX_UNPACKED = 128 * 1024 * 1024;

async function readFiles(list: File[]): Promise<PairingResult> {
  const json = list.filter((f) => f.name.toLowerCase().endsWith('.json'));
  if (json.length === 1 && list.length === 1) return { cases: parseJsonCases(await json[0]!.text()), orphans: [] };
  const files: SourceFile[] = [];
  for (const f of list) {
    if (f.name.toLowerCase().endsWith('.zip')) {
      let size = 0;
      const entries = unzipSync(new Uint8Array(await f.arrayBuffer()), {
        // Checked from the headers, before anything is inflated, so a zip bomb cannot take the tab down.
        filter: (e) => {
          size += e.originalSize;
          if (size > MAX_UNPACKED) throw new Error('That archive unpacks to more than 128 MB. Split it up.');
          return !e.name.endsWith('/');
        },
      });
      for (const [path, bytes] of Object.entries(entries)) files.push({ path, text: strFromU8(bytes) });
    } else files.push({ path: f.webkitRelativePath || f.name, text: await f.text() });
  }
  const result = pairTestFiles(files);
  if (result.cases.length === 0) throw new Error('No tests found. Expected pairs such as 1.in and 1.out, or input1.txt and output1.txt.');
  return result;
}

export function BulkImport({ problem, draft, existing, onClose, onDone }: { problem: AdminProblem; draft: Draft; existing: number; onClose: () => void; onDone: (created: number) => void }) {
  const [cases, setCases] = useState<PairedCase[] | null>(null);
  const [orphans, setOrphans] = useState<string[]>([]);
  const [mode, setMode] = useState<'append' | 'replace'>('append');
  const [progress, setProgress] = useState<number | null>(null);
  const [over, setOver] = useState(false);

  const read = useMutation({
    mutationFn: readFiles,
    onSuccess: (r) => {
      setCases(r.cases);
      setOrphans(r.orphans);
    },
  });
  const missing = cases?.filter((c) => c.output === null).length ?? 0;
  const generate = useMutation({
    mutationFn: async () => {
      const next = [...cases!];
      const todo = next.flatMap((c, i) => (c.output === null ? [i] : []));
      for (let at = 0; at < todo.length; at += BATCH) {
        const batch = todo.slice(at, at + BATCH);
        setProgress(at / todo.length);
        const r = await runToEnd({ mode: 'custom', problem_id: problem.id, language: draft.reference_language ?? 'python', source: draft.reference_source ?? '', inputs: batch.map((i) => next[i]!.input) });
        if (r.compile_error) throw new Error(`The reference solution did not compile: ${r.compile_error.output.split('\n')[0]}`);
        if (r.error) throw new Error(r.error);
        batch.forEach((i, k) => {
          const c = r.cases[k];
          if (!c) throw new Error(`The judge returned no output for ${next[i]!.name}.`);
          if (c.exit_code !== 0 || (c.verdict && c.verdict !== 'accepted')) throw new Error(`The reference solution failed on ${next[i]!.name}. Nothing was imported.`);
          if (isTruncated(c.actual)) throw new Error(`The output for ${next[i]!.name} is over 8 KB, more than a run returns. Generate that file yourself and import it with the input.`);
          next[i] = { ...next[i]!, output: c.actual };
        });
        setCases([...next]);
      }
    },
    onSettled: () => setProgress(null),
  });
  const commit = useMutation({
    mutationFn: () => adminApi.bulkTests(problem.id, { mode, cases: cases!.map((c) => ({ input_data: c.input, expected_output: c.output!, is_sample: c.isSample })) }),
    onSuccess: (r) => onDone(r.created),
  });
  const tooMany = (cases?.length ?? 0) > LIMITS.bulkCases;
  const hasReference = !!draft.reference_source?.trim();
  const accept = (files: FileList | null) => files && files.length > 0 && read.mutate([...files]);
  return (
    <Dialog
      open
      onClose={onClose}
      wide
      title="Import tests"
      footer={
        cases && (
          <>
            <Button
              onClick={() => {
                setCases(null);
                read.reset();
                generate.reset();
              }}
            >
              Choose other files
            </Button>
            <Button variant="primary" disabled={missing > 0 || tooMany || generate.isPending} pending={commit.isPending} onClick={() => commit.mutate()}>
              {mode === 'replace' ? `Replace with ${plural(cases.length, 'test')}` : `Add ${plural(cases.length, 'test')}`}
            </Button>
          </>
        )
      }
    >
      {!cases ? (
        <div className="flex flex-col gap-4">
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              accept(e.dataTransfer.files);
            }}
            className={cn('flex cursor-pointer flex-col items-start gap-1 rounded-md border border-dashed px-5 py-8 has-focus-visible:outline-2 has-focus-visible:outline-you-mark', over ? 'border-you-mark bg-you-wash' : 'border-control hover:bg-hover')}
          >
            <span className="text-sm font-medium">{read.isPending ? 'Reading the files' : 'Choose files, or drop them here'}</span>
            <span className="text-sm text-muted">One .zip, one .json, or any number of text files.</span>
            <input type="file" multiple className="sr-only" onChange={(e) => accept(e.target.files)} />
          </label>
          <InlineError error={read.error} />
          <dl className="grid grid-cols-[150px_1fr] gap-y-1 text-xs text-muted">
            <dt className="num text-fg">1.in, 1.out</dt>
            <dd>also .ans and .a</dd>
            <dt className="num text-fg">input1.txt, output1.txt</dt>
            <dd>or the same names in input/ and output/ folders</dd>
            <dt className="num text-fg">01, 01.a</dt>
            <dd>a Polygon package&rsquo;s tests folder</dd>
            <dt className="num text-fg">tests.json</dt>
            <dd className="num">[{'{ "input": "...", "output": "...", "sample": false }'}]</dd>
          </dl>
          <p className="text-xs text-muted">Files with &ldquo;sample&rdquo; or &ldquo;example&rdquo; in the name are marked as samples. Nothing is saved until you confirm the preview.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {existing > 0 && (
            <Segmented
              label={`The problem already has ${plural(existing, 'test')}`}
              value={mode}
              onChange={setMode}
              options={[
                { value: 'append', label: 'Add after them' },
                { value: 'replace', label: 'Replace them all' },
              ]}
            />
          )}
          {tooMany && <p className="text-sm text-fail">One import can hold {LIMITS.bulkCases} tests. Split the files into smaller sets.</p>}
          {missing > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-l-2 border-slow bg-slow-wash px-3 py-2 text-sm">
              <span>
                {plural(missing, 'input')} {missing === 1 ? 'has' : 'have'} no output file.{' '}
                {!hasReference && <span className="text-muted">Add a reference solution to generate them.</span>}
              </span>
              <Button size="sm" disabled={!hasReference} pending={generate.isPending} onClick={() => generate.mutate()}>
                {progress === null ? 'Generate expected outputs' : `Generating, ${Math.round(progress * 100)}%`}
              </Button>
            </div>
          )}
          <InlineError error={generate.error ?? commit.error} />
          {orphans.length > 0 && (
            <p className="flex items-start gap-1.5 text-xs text-slow">
              <WarningCircle size={14} className="mt-px shrink-0" /> Skipped {plural(orphans.length, 'output')} without an input: {orphans.slice(0, 4).join(', ')}
              {orphans.length > 4 && ` and ${orphans.length - 4} more`}
            </p>
          )}
          <div className="max-h-[46dvh] relative overflow-auto border-y border-line">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-raised text-left text-faint">
                <tr className="[&>th]:h-8 [&>th]:border-b [&>th]:border-line [&>th]:pr-4 [&>th]:font-normal">
                  <th className="w-10 text-right">No.</th>
                  <th>File</th>
                  <th>Input</th>
                  <th>Expected</th>
                  <th className="w-16">Sample</th>
                </tr>
              </thead>
              <tbody>
                {cases.map((c, i) => (
                  <tr key={i} className="border-b border-line last:border-0 [&>td]:h-8 [&>td]:pr-4">
                    <td className="num text-right text-faint">{i + 1}</td>
                    <td className="num max-w-40 truncate">{c.name}</td>
                    <td className="num max-w-52 truncate text-muted" title={c.input.slice(0, 400)}>
                      {c.input.slice(0, 50).trim().replace(/\n/g, ' ')} <span className="ml-2 font-sans text-faint">({formatBytes(c.input.length)})</span>
                    </td>
                    <td className="num max-w-52 truncate text-muted">{c.output === null ? <span className="font-sans text-slow">missing</span> : c.output.slice(0, 50).replace(/\n/g, ' ')}</td>
                    <td>
                      <input type="checkbox" aria-label={`Test ${i + 1} is a sample`} checked={c.isSample} className="accent-you-mark" onChange={(e) => setCases(cases.with(i, { ...c, isSample: e.target.checked }))} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Dialog>
  );
}
