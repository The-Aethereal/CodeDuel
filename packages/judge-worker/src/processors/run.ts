import { prisma } from '@codeduel/database';
import type { Logger, Publish } from '@codeduel/server-kit';
import {
  effectiveLimits,
  redisKeys,
  rooms,
  RUN_TTL_SECONDS,
  type CreateRunPayload,
  type RunCase,
  type RunJob,
  type RunResult,
  type Verdict,
} from '@codeduel/shared';
import type { Redis } from 'ioredis';
import { createChecker, ProblemError, type Checker, type CheckerConfig } from '../judge/checker';
import { CompileError, type Execution, type Judge, type Program, type Source } from '../judge/judge';
import { clip } from '../judge/text';
import { describeExit } from '../judge/verdict';
import { throttle } from './throttle';

export interface RunDeps {
  judge: Judge;
  redis: Redis;
  publish: Publish;
  log: Logger;
}

const UPDATE_INTERVAL_MS = 150;
const FIELD_BYTES = 8 * 1024;
/** Every update carries the whole result, so many cases have to share a budget. */
const RESULT_BYTES = 512 * 1024;
const STRESS_BUDGET_MS = 45_000;
const STRESS_PROGRESS_EVERY = 5;
/** A brute force is slow by design. */
const BRUTE_TIME_FACTOR = 5;
const DEFAULT_PROBLEM = {
  time_limit_ms: 2000,
  memory_limit_mb: 256,
  checker_type: 'tokens',
  float_tolerance: 1e-6,
  checker_language: null,
  checker_source: null,
} satisfies CheckerConfig & { time_limit_ms: number; memory_limit_mb: number };

type Which = NonNullable<RunResult['compile_error']>['which'];
type Update = (patch: Partial<RunResult>) => void;
type Problem = typeof DEFAULT_PROBLEM | NonNullable<Awaited<ReturnType<typeof prisma.problem.findUnique>>>;

/** Compile errors carry which of the up to three programs they belong to. */
class CompileFailure extends Error {
  constructor(
    readonly which: Which,
    readonly output: string,
  ) {
    super(`${which} does not compile`);
  }
}

export async function processRun(deps: RunDeps, job: RunJob, lastAttempt: boolean): Promise<void> {
  let result: RunResult = {
    id: job.runId,
    mode: job.payload.mode,
    status: 'running',
    compile_error: null,
    cases: [],
    stress: null,
    error: null,
  };
  let writes: Promise<unknown> = Promise.resolve();
  const updates = throttle<RunResult>(UPDATE_INTERVAL_MS, (r) => {
    // Chained, so a slow write can never land after a newer one.
    writes = writes
      .then(() => deps.redis.set(redisKeys.run(r.id), JSON.stringify(r), 'EX', RUN_TTL_SECONDS))
      .catch((err: unknown) => deps.log.warn({ err, run: r.id }, 'could not store run result'));
    deps.publish(rooms.user(job.userId), 'run:update', r);
  });
  const update: Update = (patch) => {
    result = { ...result, ...patch };
    updates.push(result);
  };

  update({});
  try {
    const { payload } = job;
    const problem = await loadProblem(payload.problem_id);
    if (payload.mode === 'stress') await stress(deps, payload, problem, update);
    else await runCases(deps, payload, problem, update);
    update({ status: 'done' });
  } catch (err) {
    if (err instanceof CompileFailure) {
      update({ status: 'done', compile_error: { which: err.which, output: err.output } });
    } else if (err instanceof ProblemError) {
      update({ status: 'failed', error: err.message });
    } else {
      if (!lastAttempt) throw err;
      deps.log.error({ err, run: job.runId }, 'run failed');
      update({ status: 'failed', error: 'Something went wrong on our side. Please try again.' });
    }
  } finally {
    updates.flush();
    await writes;
  }
}

/** For a job that failed for good without the processor getting a say. */
export async function abandonRun(deps: RunDeps, job: RunJob): Promise<void> {
  const failed: RunResult = {
    id: job.runId,
    mode: job.payload.mode,
    status: 'failed',
    compile_error: null,
    cases: [],
    stress: null,
    error: 'Something went wrong on our side. Please try again.',
  };
  const stored = await deps.redis.get(redisKeys.run(job.runId));
  const status = stored ? (JSON.parse(stored) as RunResult).status : null;
  if (status === 'done' || status === 'failed') return;
  await deps.redis.set(redisKeys.run(job.runId), JSON.stringify(failed), 'EX', RUN_TTL_SECONDS);
  deps.publish(rooms.user(job.userId), 'run:update', failed);
}

async function loadProblem(id: string | undefined): Promise<Problem> {
  if (!id) return DEFAULT_PROBLEM;
  const problem = await prisma.problem.findUnique({ where: { id } });
  if (!problem) throw new ProblemError('This problem no longer exists');
  return problem;
}

async function prepare(deps: RunDeps, which: Which, code: Source, problem: Problem, timeFactor = 1): Promise<Program> {
  const limits = effectiveLimits(code.language, problem);
  try {
    return await deps.judge.prepare(code, { ...limits, timeMs: limits.timeMs * timeFactor });
  } catch (err) {
    if (err instanceof CompileError) throw new CompileFailure(which, err.message);
    throw err;
  }
}

/** Opens everything at once; if one fails, closes the others instead of leaking them. */
async function openAll<T extends readonly Promise<Program | Checker>[]>(
  opening: T,
): Promise<{ -readonly [K in keyof T]: Awaited<T[K]> }> {
  try {
    return await Promise.all(opening);
  } catch (err) {
    for (const p of opening) void p.then((x) => x.close(), () => {});
    throw err;
  }
}

function toCase(
  index: number,
  verdict: Verdict | null,
  run: Execution,
  input: string,
  expected: string | null,
  fieldBytes = FIELD_BYTES,
): RunCase {
  const stderr = clip(run.result.stderr, fieldBytes);
  // A crash without any message is hard to act on, so say what happened.
  const note = run.failure === 'runtime_error' && !stderr.trim() ? describeExit(run.result) : '';
  return {
    index,
    verdict,
    exec_time_ms: run.timeMs,
    memory_used_mb: run.memoryMb,
    input: clip(input, fieldBytes),
    expected: expected === null ? null : clip(expected, fieldBytes),
    actual: clip(run.result.stdout, fieldBytes),
    stderr: stderr || note,
    exit_code: run.result.exitCode,
  };
}

async function runCases(
  deps: RunDeps,
  payload: Extract<CreateRunPayload, { mode: 'samples' | 'custom' }>,
  problem: Problem,
  update: Update,
) {
  const tests: { input: string; expected: string | null }[] =
    payload.mode === 'custom'
      ? payload.inputs.map((input) => ({ input, expected: null }))
      : (
          await prisma.testCase.findMany({
            where: { problem_id: payload.problem_id, is_sample: true },
            orderBy: [{ order_index: 'asc' }, { id: 'asc' }],
            select: { input_data: true, expected_output: true },
          })
        ).map((t) => ({ input: t.input_data, expected: t.expected_output }));
  if (tests.length === 0) throw new ProblemError('This problem has no sample tests');

  // Custom input has nothing to compare with, so do not start a checker for it.
  const config = payload.mode === 'custom' ? DEFAULT_PROBLEM : problem;
  const [program, checker] = await openAll([
    prepare(deps, 'solution', payload, problem),
    createChecker(deps.judge, config),
  ] as const);
  const fieldBytes = Math.min(FIELD_BYTES, Math.floor(RESULT_BYTES / tests.length / 4));
  const cases: RunCase[] = [];
  try {
    // All of them, even after a failure: seeing every sample is the point of running them.
    for (const [index, { input, expected }] of tests.entries()) {
      const run = await program.run(input);
      const verdict = run.failure ?? (expected === null ? null : await judge(checker, input, run, expected));
      cases.push(toCase(index, verdict, run, input, expected, fieldBytes));
      update({ cases: [...cases] });
    }
  } finally {
    void program.close();
    void checker.close();
  }
}

async function judge(checker: Checker, input: string, run: Execution, expected: string): Promise<Verdict> {
  return (await checker.accepts(input, run.result.stdout.toString('utf8'), expected)) ? 'accepted' : 'wrong_answer';
}

async function stress(
  deps: RunDeps,
  payload: Extract<CreateRunPayload, { mode: 'stress' }>,
  problem: Problem,
  update: Update,
) {
  const deadline = Date.now() + STRESS_BUDGET_MS;
  const state: NonNullable<RunResult['stress']> = {
    rounds_done: 0,
    rounds_total: payload.rounds,
    counterexample: null,
    note: null,
  };
  const report = (patch: Partial<typeof state> = {}) => update({ stress: { ...Object.assign(state, patch) } });
  report();

  const open = await openAll([
    prepare(deps, 'solution', payload, problem),
    prepare(deps, 'brute', payload.brute, problem, BRUTE_TIME_FACTOR),
    prepare(deps, 'generator', payload.generator, DEFAULT_PROBLEM),
    createChecker(deps.judge, problem),
  ] as const);
  const [solution, brute, generator, checker] = open;
  const why = (run: Execution) => `${run.failure!.replaceAll('_', ' ')}, ${describeExit(run.result)}`;
  try {
    for (let round = 1; round <= payload.rounds; round++) {
      if (Date.now() > deadline) return report({ note: `Stopped after ${STRESS_BUDGET_MS / 1000} seconds` });
      const generated = await generator.run(`${round}\n`);
      if (generated.failure) return report({ note: `The generator failed in round ${round} (${why(generated)})` });
      const input = generated.result.stdout.toString('utf8');

      const [run, reference] = await Promise.all([solution.run(input), brute.run(input)]);
      if (reference.failure) {
        return report({ note: `The brute force failed in round ${round} (${why(reference)})` });
      }
      const expected = reference.result.stdout.toString('utf8');
      const verdict = run.failure ?? (await judge(checker, input, run, expected));
      state.rounds_done = round;
      if (verdict !== 'accepted') {
        return report({ counterexample: toCase(round - 1, verdict, run, input, expected) });
      }
      if (round % STRESS_PROGRESS_EVERY === 0) report();
    }
    report();
  } finally {
    for (const x of open) void x.close();
  }
}
