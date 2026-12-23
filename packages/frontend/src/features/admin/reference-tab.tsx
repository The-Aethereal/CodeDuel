'use client';

import { effectiveLimits, type AdminProblem, type LanguageId } from '@codeduel/shared';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/field';
import { InlineError } from '@/components/ui/states';
import { StressResult } from '@/features/ide/stress-panel';
import { useRun } from '@/lib/use-judge';
import type { Draft } from './problem-editor';
import { ProgramEditor } from './program-editor';

export function ReferenceTab({ problem, draft, set }: { problem: AdminProblem; draft: Draft; set: (p: Partial<Draft>) => void }) {
  const run = useRun();
  const [candidate, setCandidate] = useState<{ language: LanguageId; source: string }>({ language: 'python', source: '' });
  const [rounds, setRounds] = useState(50);
  const ready = !!draft.reference_source?.trim() && !!draft.generator_source?.trim() && !!candidate.source.trim();
  return (
    <div className="flex flex-col gap-9">
      <div className="grid gap-x-8 gap-y-8 lg:grid-cols-2">
        <ProgramEditor
          label="Reference solution"
          hint="Used to generate expected outputs. Never shown to players."
          language={draft.reference_language}
          source={draft.reference_source}
          onChange={(reference_language, reference_source) => set({ reference_language, reference_source: reference_source || null })}
        />
        <ProgramEditor
          label="Generator"
          hint="Reads a round number, prints one input. The number is its random seed."
          language={draft.generator_language}
          source={draft.generator_source}
          onChange={(generator_language, generator_source) => set({ generator_language, generator_source: generator_source || null })}
        />
      </div>
      <section>
        <ProgramEditor
          className="h-56"
          label="Stress another solution"
          hint="Paste a slow brute force to check the reference, or a wrong solution to check that it gets caught."
          language={candidate.language}
          source={candidate.source}
          onChange={(language, source) => setCandidate({ language, source })}
        />
        <div className="my-3 flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-muted">
            Rounds
            <Input type="number" min={1} max={200} className="num h-7 w-20" value={rounds} onChange={(e) => setRounds(Math.min(200, Math.max(1, e.target.valueAsNumber || 1)))} />
          </label>
          <Button
            size="sm"
            disabled={!ready}
            pending={run.isActive}
            onClick={() =>
              run.start({
                mode: 'stress',
                problem_id: problem.id,
                language: candidate.language,
                source: candidate.source,
                brute: { language: draft.reference_language ?? 'python', source: draft.reference_source ?? '' },
                generator: { language: draft.generator_language ?? 'python', source: draft.generator_source ?? '' },
                rounds,
              })
            }
          >
            {run.isActive ? 'Searching' : 'Compare with the reference'}
          </Button>
          {!ready && <span className="text-xs text-faint">Needs a reference, a generator and a solution to compare.</span>}
        </div>
        <InlineError error={run.error} />
        <StressResult result={run.result} isActive={run.isActive} checker={draft.checker_type} limits={effectiveLimits(candidate.language, draft)} />
      </section>
    </div>
  );
}
