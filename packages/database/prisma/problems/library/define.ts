import { cpp, type Rng, type SeedProblem } from '../kit';

/** The library's shorter way to write a problem. `prisma/verify.ts` checks every claim made here. */
export interface LibraryProblem {
  slug: string;
  title: string;
  level: 'easy' | 'medium' | 'hard';
  tags: string[];
  text: string;
  input: string;
  output: string;
  limits: string;
  editorial: string;
  time_ms?: number;
  memory_mb?: number;
  checker?: { type: 'tokens' } | { type: 'float'; tolerance: number };
  /** Produces the expected outputs. Use another approach than `ref` where one exists. */
  solve: (input: string) => string;
  /** A slow, obviously correct solution, compared with the others on small inputs only. */
  brute?: (input: string) => string;
  /** Input and an optional explanation. The first sample should show the point of the problem. */
  samples: [input: string, explanation?: string][];
  /** One small random input that respects the limits; a few hundred of them are checked. */
  small: (rng: Rng) => string;
  /** Hidden tests: edge cases by hand, then random and adversarial ones up to the limits. */
  tests: (rng: Rng) => string[];
  /** Body of main() in C++; `helpers` goes above it. */
  ref: string;
  helpers?: string;
}

export const toSeed = (p: LibraryProblem): SeedProblem => ({
  slug: p.slug,
  title: p.title,
  difficulty: p.level,
  tags: p.tags,
  description: p.text,
  input_format: p.input,
  output_format: p.output,
  constraints: p.limits,
  editorial: p.editorial,
  solve: p.solve,
  samples: p.samples.map(([input, explanation]) => ({ input, ...(explanation && { explanation }) })),
  tests: p.tests,
  reference: cpp(p.ref, p.helpers),
  ...(p.time_ms && { time_limit_ms: p.time_ms }),
  ...(p.memory_mb && { memory_limit_mb: p.memory_mb }),
  ...(p.checker && { checker: p.checker }),
});
/** One line of input. */
export const line = (...xs: (number | string | bigint)[]) => `${xs.join(' ')}\n`;
