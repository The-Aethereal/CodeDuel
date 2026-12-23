import { effectiveLimits, runBuiltinChecker, type CheckerType, type LanguageId } from '@codeduel/shared';
import { CompileError, type Judge, type Program } from './judge';
import { describeExit } from './verdict';
import { clip } from './text';

export interface CheckerConfig {
  checker_type: CheckerType;
  float_tolerance: number;
  checker_language: LanguageId | null;
  checker_source: string | null;
}

/** The problem itself is broken. Retrying cannot help, so this becomes a verdict, not a failed job. */
export class ProblemError extends Error {
  override name = 'ProblemError';
}

/**
 * Compares output with the expected answer. This always happens outside the container that ran the
 * contestant's program, which therefore never holds the answer.
 */
export interface Checker {
  accepts(input: string, output: string, expected: string): Promise<boolean>;
  close(): Promise<void>;
}

const CHECKER_LIMITS = { time_limit_ms: 10_000, memory_limit_mb: 512 };

export async function createChecker(judge: Judge, cfg: CheckerConfig, lifetimeS?: number): Promise<Checker> {
  const { checker_type: type, float_tolerance: eps } = cfg;
  if (type !== 'custom') {
    return {
      accepts: async (_input, output, expected) => runBuiltinChecker(type, output, expected, eps),
      close: async () => {},
    };
  }
  if (!cfg.checker_language || !cfg.checker_source) throw new ProblemError('This problem has no checker program');
  let program: Program;
  try {
    program = await judge.prepare(
      { language: cfg.checker_language, source: cfg.checker_source },
      effectiveLimits(cfg.checker_language, CHECKER_LIMITS),
      lifetimeS,
    );
  } catch (err) {
    if (err instanceof CompileError) throw new ProblemError(`The checker does not compile:\n${clip(err.message, 2000)}`);
    throw err;
  }
  return {
    close: () => program.close(),
    async accepts(input, output, expected) {
      const run = await program.run('', ['input.txt', 'output.txt', 'answer.txt'], {
        'input.txt': input,
        'output.txt': output,
        'answer.txt': expected,
      });
      if (!run.failure) return true;
      if (run.failure === 'runtime_error' && run.result.exitCode === 1) return false;
      throw new ProblemError(`The checker failed (${run.failure.replaceAll('_', ' ')}: ${describeExit(run.result)})`);
    },
  };
}
