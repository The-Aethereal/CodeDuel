'use client';

import { CheckCircle } from '@phosphor-icons/react';
import type { ProblemDetail } from '@codeduel/shared';
import { Markdown } from '@/components/markdown';
import { CopyButton } from '@/components/ui/copy-button';
import { DifficultyLabel } from '@/components/verdict';
import { formatCount, formatPercent } from '@/lib/format';

const CHECKER_NOTE: Record<ProblemDetail['checker_type'], string> = {
  lines: 'Output must match line by line. Spaces at the end of a line are ignored.',
  tokens: 'Spacing and line breaks in the output do not matter.',
  float: 'Decimal answers are accepted within the stated tolerance.',
  custom: 'Any answer that satisfies the statement is accepted.',
};

function Sample({ title, text }: { title: string; text: string }) {
  return (
    <div className="min-w-0">
      <div className="flex h-7 items-center justify-between pl-3 pr-1 text-xs text-muted">
        {title}
        <CopyButton text={text} label={`Copy ${title.toLowerCase()}`} />
      </div>
      <pre className="overflow-x-auto px-3 pb-2.5 font-mono text-[13px] leading-5">{text.replace(/\n$/, '')}</pre>
    </div>
  );
}

export function Statement({ problem, showStats = true, headingLevel = 'h1' }: { problem: ProblemDetail; showStats?: boolean; headingLevel?: 'h1' | 'h2' }) {
  const H = headingLevel;
  const section = (title: string, text: string | null) =>
    text && (
      <section>
        <h2 className="mb-1.5 mt-6 text-sm font-semibold">{title}</h2>
        <Markdown>{text}</Markdown>
      </section>
    );
  return (
    <article className="px-4 pb-10 pt-4 sm:px-5">
      <H className="text-xl font-semibold tracking-tight">{problem.title}</H>
      <div className="mb-5 mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        <DifficultyLabel value={problem.difficulty} />
        <span>
          <span className="num text-fg">{problem.time_limit_ms / 1000} s</span> time
        </span>
        <span>
          <span className="num text-fg">{problem.memory_limit_mb} MB</span> memory
        </span>
        {showStats && problem.submissions > 0 && (
          <span>
            <span className="num text-fg">{formatPercent(problem.accepted, problem.submissions)}</span> accepted of{' '}
            <span className="num">{formatCount(problem.submissions)}</span>
          </span>
        )}
        {showStats && problem.user_status === 'solved' && (
          <span className="flex items-center gap-1 text-pass">
            <CheckCircle size={14} /> Solved
          </span>
        )}
      </div>
      <Markdown>{problem.description}</Markdown>
      {section('Input', problem.input_format)}
      {section('Output', problem.output_format)}
      {section('Constraints', problem.constraints)}
      {problem.samples.length > 0 && (
        <section>
          <h2 className="mb-2 mt-6 text-sm font-semibold">{problem.samples.length === 1 ? 'Sample' : 'Samples'}</h2>
          <div className="flex flex-col gap-3">
            {problem.samples.map((s, i) => (
              <div key={s.id} className="overflow-hidden rounded-md border border-line bg-panel">
                <div className="grid divide-y divide-line @md:grid-cols-2 @md:divide-x @md:divide-y-0">
                  <Sample title={problem.samples.length > 1 ? `Input ${i + 1}` : 'Input'} text={s.input} />
                  <Sample title={problem.samples.length > 1 ? `Output ${i + 1}` : 'Output'} text={s.output} />
                </div>
                {s.explanation && (
                  <div className="border-t border-line px-3 py-2">
                    <Markdown className="!text-[13px] !text-muted">{s.explanation}</Markdown>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
      <p className="mt-5 text-xs text-faint">{CHECKER_NOTE[problem.checker_type]}</p>
      {showStats && problem.tags.length > 0 && (
        <details className="mt-3 text-xs text-muted">
          <summary className="w-fit text-faint hover:text-fg">Show tags</summary>
          <p className="mt-1">{problem.tags.map((t) => t.name).join(', ')}</p>
        </details>
      )}
    </article>
  );
}
