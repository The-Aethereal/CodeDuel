'use client';

import { effectiveLimits, LANGUAGE_LIST, type CheckerType, type LanguageId, type RunResult } from '@codeduel/shared';
import { useId, useState } from 'react';
import { CodeEditor } from '@/components/code-editor';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/field';
import { InlineError } from '@/components/ui/states';
import { TabList, TabPanel } from '@/components/ui/tabs';
import { isTruncated } from '@/lib/format';
import { readLocal, writeLocal } from '@/lib/storage';
import { useRun } from '@/lib/use-judge';
import { CaseView, TextBlock } from './case-result';
import { Live } from './run-panel';

interface Program {
  language: LanguageId;
  source: string;
}
interface Setup {
  brute: Program;
  generator: Program;
  rounds: number;
}
const DEFAULT: Setup = {
  brute: { language: 'python', source: '# A slow solution you are sure is correct.\n' },
  generator: {
    language: 'python',
    source: `import random

seed = int(input())  # the round number
random.seed(seed)

n = random.randint(1, 6)
print(n)
print(*[random.randint(-9, 9) for _ in range(n)])
`,
  },
  rounds: 50,
};
const CULPRIT = { solution: 'Your solution', brute: 'The brute force', generator: 'The generator' } as const;

function loadSetup(key: string): Setup {
  try {
    return { ...DEFAULT, ...(JSON.parse(readLocal(key) ?? '{}') as Partial<Setup>) };
  } catch {
    return DEFAULT;
  }
}

export function StressResult({ result, isActive, checker, limits, onUseInput }: {
  result: RunResult | undefined;
  isActive: boolean;
  checker: CheckerType;
  limits: { timeMs: number; memoryMb: number };
  onUseInput?: (input: string) => void;
}) {
  if (!result) return isActive ? <p className="animate-blink text-sm text-muted">Waiting for a judge</p> : null;
  if (result.compile_error) {
    return <TextBlock title={`${CULPRIT[result.compile_error.which]} did not compile`} text={result.compile_error.output} tone="fail" />;
  }
  if (result.error) return <p role="alert" className="text-sm text-fail">{result.error}</p>;
  const s = result.stress;
  if (!s) return null;
  const c = s.counterexample;
  const summary = c ? `Round ${s.rounds_done}: the programs disagree` : isActive ? `Round ${s.rounds_done} of ${s.rounds_total}` : `No difference in ${s.rounds_done} rounds`;
  return (
    <div className="flex flex-col gap-3">
      <Live>{isActive ? '' : summary}</Live>
      <div className="flex items-center gap-3">
        <p className={isActive ? 'num text-sm text-muted' : 'text-sm font-medium'}>{summary}</p>
        <div aria-hidden className="h-[3px] max-w-48 flex-1 overflow-hidden rounded-full bg-line">
          <div className="h-full origin-left bg-control transition-transform" style={{ transform: `scaleX(${s.rounds_done / Math.max(1, s.rounds_total)})` }} />
        </div>
      </div>
      {s.note && <p className="text-sm text-muted">{s.note}</p>}
      {!c && !isActive && !s.note && <p className="text-sm text-muted">Try more rounds, or make the generator produce edge cases: one element, repeats, extremes.</p>}
      {c && (
        <CaseView
          checker={checker}
          limits={limits}
          actions={onUseInput && !isTruncated(c.input) && <Button size="sm" onClick={() => onUseInput(c.input)}>Copy to custom input</Button>}
          c={{ name: 'First counterexample', verdict: c.verdict, time: c.exec_time_ms, memory: c.memory_used_mb, input: c.input, expected: c.expected, actual: c.actual, stderr: c.stderr, exitCode: c.exit_code }}
        />
      )}
    </div>
  );
}

export function StressPanel({ scope, problem, language, code, onUseInput }: {
  scope: string;
  problem: { id: string; checker_type: CheckerType; time_limit_ms: number; memory_limit_mb: number };
  language: LanguageId;
  code: string;
  onUseInput: (input: string) => void;
}) {
  const key = `cd-stress:${scope}`;
  const [setup, setSetup] = useState(() => loadSetup(key));
  const [which, setWhich] = useState<'brute' | 'generator'>('generator');
  const run = useRun();
  const id = useId();
  const update = (patch: Partial<Setup>) => {
    const next = { ...setup, ...patch };
    setSetup(next);
    writeLocal(key, JSON.stringify(next));
  };
  const program = setup[which];
  return (
    <div className="flex flex-col gap-3 p-4">
      <p className="max-w-[75ch] text-sm text-muted">
        Finds an input where your solution is wrong. The generator gets the round number on standard input and prints one test; your solution and the brute force both run on it until their answers differ.
      </p>
      <div className="overflow-hidden rounded-md border border-line">
        <div className="flex items-center justify-between gap-2 border-b border-line bg-panel pr-1.5">
          <TabList
            label="Stress programs"
            idBase={id}
            value={which}
            onChange={setWhich}
            tabs={[
              { id: 'generator', label: 'Generator' },
              { id: 'brute', label: 'Brute force' },
            ]}
          />
          <Select
            aria-label={`Language of the ${which === 'brute' ? 'brute force' : 'generator'}`}
            className="h-7 w-32 text-xs"
            value={program.language}
            onChange={(e) => update({ [which]: { ...program, language: e.target.value as LanguageId } })}
          >
            {LANGUAGE_LIST.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </Select>
        </div>
        <TabPanel idBase={id} id={which} className="h-52">
          <CodeEditor
            key={which}
            compact
            className="h-full"
            label={which === 'brute' ? 'Brute force source' : 'Generator source'}
            language={program.language}
            value={program.source}
            onChange={(source) => update({ [which]: { ...program, source } })}
          />
        </TabPanel>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-xs text-muted">
          Rounds
          <Input
            type="number"
            min={1}
            max={200}
            className="num h-7 w-20"
            value={setup.rounds}
            onChange={(e) => update({ rounds: Math.min(200, Math.max(1, e.target.valueAsNumber || 1)) })}
          />
        </label>
        <Button
          size="sm"
          variant="primary"
          pending={run.isActive}
          onClick={() => run.start({ mode: 'stress', problem_id: problem.id, language, source: code, brute: setup.brute, generator: setup.generator, rounds: setup.rounds })}
        >
          {run.isActive ? 'Searching' : 'Find a counterexample'}
        </Button>
      </div>
      <InlineError error={run.error} />
      <StressResult result={run.result} isActive={run.isActive} checker={problem.checker_type} limits={effectiveLimits(language, problem)} onUseInput={onUseInput} />
    </div>
  );
}
