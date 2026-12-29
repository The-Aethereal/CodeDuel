'use client';

import { isFinal, VERDICT_META, type CheckerType, type RunResult } from '@codeduel/shared';
import { useMemo, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { EmptyState, InlineError } from '@/components/ui/states';
import { VerdictLabel } from '@/components/verdict';
import { formatMs, isTruncated, verdictTone, placeInQueue } from '@/lib/format';
import type { SubmissionProgress } from '@/lib/use-judge';
import { CaseStrip, CaseView, TextBlock, type CaseCell } from './case-result';

type Limits = { timeMs: number; memoryMb: number };

export function Live({ children }: { children: string }) {
  return (
    <p role="status" aria-live="polite" className="sr-only">
      {children}
    </p>
  );
}

export function RunPanel({ result, isActive, isUsed, error, checker, limits, expectedCases, empty, onUseInput }: {
  result: RunResult | undefined;
  isActive: boolean;
  isUsed: boolean;
  error: unknown;
  checker: CheckerType;
  limits: Limits;
  expectedCases: number;
  empty: ReactNode;
  onUseInput?: (input: string) => void;
}) {
  const [picked, setPicked] = useState<{ run: string; index: number } | null>(null);
  if (error) return <InlineError error={error} className="m-4" />;
  if (!isUsed) return empty && <div className="results">{empty}</div>;
  const cases = result?.cases ?? [];
  const cells = new Map<number, CaseCell>(cases.map((c, i) => [i, { key: i, verdict: c.verdict, sample: true }]));
  const total = Math.max(expectedCases, cases.length);
  // Until you pick a case yourself, show the first one that needs attention.
  const failing = cases.findIndex((c) => c.verdict !== null && c.verdict !== 'accepted');
  const index = picked && picked.run === result?.id ? picked.index : failing >= 0 ? failing : 0;
  const c = cases[index];
  const passed = cases.filter((x) => x.verdict === 'accepted').length;
  const judged = cases.some((x) => x.verdict !== null);
  const done = !!result && !isActive;
  const summary = result?.compile_error
    ? 'Compile error'
    : result?.error
      ? result.error
      : done
        ? judged
          ? passed === cases.length
            ? cases.length === 1
              ? 'The sample passed'
              : `All ${cases.length} samples passed`
            : `${passed} of ${cases.length} samples passed`
          : `Finished in ${formatMs(Math.max(0, ...cases.map((x) => x.exec_time_ms)))}`
        : result?.status === 'running'
          ? 'Running'
          : ['Waiting for a judge', placeInQueue(result?.ahead)].filter(Boolean).join(', ');
  const tone = !done || !judged ? (result?.compile_error || result?.error ? 'fail' : undefined) : passed === cases.length ? 'pass' : verdictTone(cases[failing]?.verdict ?? 'wrong_answer');
  return (
    <div className="results">
      <Live>{done ? summary : ''}</Live>
      <div className="result-head">
        <p className="result-title">
          <span className="verdict" data-tone={isActive ? 'idle' : tone}>
            {summary}
          </span>
        </p>
      </div>
      {!result?.compile_error && !result?.error && total > 1 && (
        <CaseStrip cells={cells} total={total} selected={c ? index : null} running={isActive} onSelect={(i) => result && setPicked({ run: result.id, index: i })} />
      )}
      {result?.compile_error && <TextBlock title="Compiler output" text={result.compile_error.output} tone="fail" />}
      {c && (
        <CaseView
          checker={checker}
          limits={limits}
          actions={
            onUseInput && !isTruncated(c.input) && (
              <Button size="sm" variant="ghost" onClick={() => onUseInput(c.input)}>
                Edit as custom input
              </Button>
            )
          }
          c={{
            name: judged ? `Sample ${index + 1}` : `Input ${index + 1}`,
            verdict: c.verdict,
            time: c.exec_time_ms,
            memory: c.memory_used_mb,
            input: c.input,
            expected: c.expected,
            actual: c.actual,
            stderr: c.stderr,
            exitCode: c.exit_code,
          }}
        />
      )}
    </div>
  );
}

export function SubmissionPanel({ progress, isActive, isUsed, error, checker, limits, emptyText, onStress }: {
  progress: SubmissionProgress | undefined;
  isActive: boolean;
  isUsed: boolean;
  error: unknown;
  checker: CheckerType;
  limits: Limits;
  emptyText: string;
  /** Opens the stress test, where there is one to open. */
  onStress?: (() => void) | undefined;
}) {
  const [picked, setPicked] = useState<{ id: string; index: number } | null>(null);
  const detail = progress?.detail;
  const { cells, base } = useMemo(() => {
    const entries = Object.entries(progress?.tests ?? {}).map(([k, t]) => [Number(k), t.verdict] as const);
    // Order indexes normally start at zero, but older problems may start at one.
    const min = entries.length && !entries.some(([k]) => k === 0) && entries.some(([k]) => k >= (progress?.total ?? 0)) ? 1 : 0;
    const samples = new Set(detail?.results.filter((r) => r.is_sample).map((r) => r.index));
    return {
      base: min,
      cells: new Map<number, CaseCell>(entries.map(([k, verdict]) => [k - min, { key: k, verdict, sample: samples.has(k) }])),
    };
  }, [progress?.tests, progress?.total, detail]);
  if (error) return <InlineError error={error} className="m-4" />;
  if (!isUsed || !progress) {
    return isUsed ? (
      <div className="results">
        <p className="result-title">
          <span className="verdict" data-tone="idle">
            Sending your code
          </span>
        </p>
      </div>
    ) : (
      <div className="results">
        <EmptyState title="Nothing submitted yet">{emptyText}</EmptyState>
      </div>
    );
  }
  const final = isFinal(progress.status);
  const failing = detail?.results.find((r) => r.status !== 'accepted');
  const index = picked?.id === progress.id ? picked.index : failing ? failing.index - base : null;
  const shown = index === null ? undefined : detail?.results.find((r) => r.index - base === index);
  const total = Math.max(progress.total, cells.size);
  return (
    <div className="results">
      <Live>{final ? `${VERDICT_META[progress.status].label}. ${progress.passed} of ${total} tests passed.` : ''}</Live>
      <div className="result-head">
        <p className="result-title">
          <VerdictLabel status={progress.status} />
        </p>
        {progress.ahead ? <p className="muted">{placeInQueue(progress.ahead)}</p> : null}
        {total > 0 && progress.status !== 'compile_error' && (
          <p className="num muted">
            {progress.passed} of {total} tests
          </p>
        )}
        {detail?.exec_time_ms != null && <p className="num muted">slowest {formatMs(detail.exec_time_ms)}</p>}
      </div>
      {total > 0 && progress.status !== 'compile_error' && (
        <CaseStrip cells={cells} total={total} selected={index} running={isActive} onSelect={(i) => setPicked({ id: progress.id, index: i })} />
      )}
      {detail?.judge_output && progress.status === 'compile_error' && <TextBlock title="Compiler output" text={detail.judge_output} tone="fail" />}
      {shown && (
        <CaseView
          checker={checker}
          limits={limits}
          c={{
            name: `${shown.is_sample ? 'Sample' : 'Test'} ${shown.index - base + 1}`,
            verdict: shown.status,
            time: shown.exec_time_ms,
            memory: shown.memory_used_mb,
            input: shown.input,
            expected: shown.expected,
            actual: shown.actual,
            stderr: shown.stderr,
          }}
        />
      )}
      {/* A sample shows its own difference. A hidden test says no more than that it failed. */}
      {onStress && progress.status === 'wrong_answer' && failing?.is_sample === false && (
        <div className="start-next">
          <p>
            <span className="strong">Cannot see why?</span> Write a simple solution you trust and a small program that makes inputs. The stress test then shows you the first input where the two solutions differ.
          </p>
          <Button onClick={onStress}>Open the stress test</Button>
        </div>
      )}
      {detail?.judge_output && progress.status !== 'compile_error' && <TextBlock title="Judge output" text={detail.judge_output} tone="fail" />}
      {final && progress.status === 'accepted' && !shown && (
        <p className="muted">Every test passed. Pick a cell to see its time and memory.</p>
      )}
    </div>
  );
}
