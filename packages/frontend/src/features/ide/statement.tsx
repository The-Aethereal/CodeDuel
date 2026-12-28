'use client';

import { CheckCircle } from '@phosphor-icons/react';
import type { ProblemDetail } from '@codeduel/shared';
import { Markdown } from '@/components/markdown';
import { CopyButton } from '@/components/ui/copy-button';
import { DifficultyLabel } from '@/components/verdict';
import { ReportButton } from '@/features/report/report';
import { formatCount, formatPercent } from '@/lib/format';

const CHECKER_NOTE: Record<ProblemDetail['checker_type'], string> = {
  lines: 'Output must match line by line. Spaces at the end of a line are ignored.',
  tokens: 'Spacing and line breaks in the output do not matter.',
  float: 'Decimal answers are accepted within the stated tolerance.',
  custom: 'Any answer that satisfies the statement is accepted.',
};

function Sample({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <figcaption>
        {title}
        <CopyButton text={text} label={`Copy ${title.toLowerCase()}`} />
      </figcaption>
      <pre>{text.replace(/\n$/, '')}</pre>
    </div>
  );
}

export function Statement({ problem, showStats = true, headingLevel = 'h1' }: { problem: ProblemDetail; showStats?: boolean; headingLevel?: 'h1' | 'h2' }) {
  const H = headingLevel;
  const section = (title: string, text: string | null) =>
    text && (
      <section>
        <h2 className="h3">{title}</h2>
        <Markdown>{text}</Markdown>
      </section>
    );
  return (
    <article className="prose statement">
      <H className="h1">{problem.title}</H>
      <div className="facts">
        <DifficultyLabel value={problem.difficulty} />
        <span>
          <span className="num strong">{problem.time_limit_ms / 1000} s</span> time
        </span>
        <span>
          <span className="num strong">{problem.memory_limit_mb} MB</span> memory
        </span>
        {showStats && problem.submissions > 0 && (
          <span>
            <span className="num strong">{formatPercent(problem.accepted, problem.submissions)}</span> accepted of{' '}
            <span className="num">{formatCount(problem.submissions)}</span>
          </span>
        )}
        {showStats && problem.user_status === 'solved' && (
          <span className="solved">
            <CheckCircle size={16} aria-hidden /> Solved
          </span>
        )}
      </div>
      <Markdown>{problem.description}</Markdown>
      {section('Input', problem.input_format)}
      {section('Output', problem.output_format)}
      {section('Constraints', problem.constraints)}
      {problem.samples.length > 0 && (
        <section>
          <h2 className="h3">{problem.samples.length === 1 ? 'Sample' : 'Samples'}</h2>
          <div className="samples">
            {problem.samples.map((s, i) => (
              <figure key={s.id} className="sample">
                <Sample title={problem.samples.length > 1 ? `Input ${i + 1}` : 'Input'} text={s.input} />
                <Sample title={problem.samples.length > 1 ? `Output ${i + 1}` : 'Output'} text={s.output} />
                {s.explanation && (
                  <section className="sample-note">
                    <Markdown>{s.explanation}</Markdown>
                  </section>
                )}
              </figure>
            ))}
          </div>
        </section>
      )}
      <p className="hint">{CHECKER_NOTE[problem.checker_type]}</p>
      {showStats && problem.tags.length > 0 && (
        <details>
          <summary>Show tags</summary>
          <p>{problem.tags.map((t) => t.name).join(', ')}</p>
        </details>
      )}
      {showStats && <ReportButton target={{ problem: problem.slug }}>Report a problem with this statement</ReportButton>}
    </article>
  );
}
