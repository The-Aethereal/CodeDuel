import { prisma, type Prisma } from '@codeduel/database';
import {
  awardForDuel,
  awardForSolve,
  finalizeSubmission,
  settleDuel,
  type DuelDeps,
  type FinalVerdict,
  type Logger,
  type Publish,
} from '@codeduel/server-kit';
import { effectiveLimits, isFinal, rooms, VERDICT_META, type SubmissionStatus, type Verdict } from '@codeduel/shared';
import type { Redis } from 'ioredis';
import { createChecker, ProblemError, type Checker } from '../judge/checker';
import { CompileError, type Judge, type Program } from '../judge/judge';
import { clip } from '../judge/text';
import { describeExit } from '../judge/verdict';
import { judgeDuration, verdicts } from '../metrics';
import { throttle } from './throttle';

export interface SubmissionDeps {
  judge: Judge;
  redis: Redis;
  publish: Publish;
  log: Logger;
}

const EVENT_INTERVAL_MS = 50;
const ROW_BATCH_INTERVAL_MS = 200;
const STORED_OUTPUT_BYTES = 4096;
const JUDGE_OUTPUT_BYTES = 16 * 1024;
const MAX_LIFETIME_S = 900;

const include = {
  problem: true,
  room: { select: { id: true, code: true } },
} satisfies Prisma.SubmissionInclude;
type Row = Prisma.SubmissionGetPayload<{ include: typeof include }>;

const load = (id: string) => prisma.submission.findUnique({ where: { id }, include });

/**
 * Judges one submission. Safe to repeat: results of an interrupted attempt are discarded, a stored
 * verdict is never overwritten, and everything that follows a verdict is idempotent.
 */
export async function judgeSubmission(deps: SubmissionDeps, id: string, lastAttempt: boolean): Promise<void> {
  const sub = await load(id);
  if (!sub) return; // deleted while queued
  if (isFinal(sub.status)) {
    // An earlier attempt stored the verdict but may have died before telling anyone.
    await announce(deps, sub, sub.status === 'accepted');
    return;
  }

  const stop = judgeDuration.startTimer({ language: sub.language });
  let verdict: FinalVerdict;
  try {
    verdict = await evaluate(deps, sub);
  } catch (err) {
    if (!lastAttempt) throw err;
    deps.log.error({ err, submission: id }, 'giving up on submission');
    verdict = judgeError();
  }
  stop();
  await conclude(deps, sub, verdict);
}

/** Last resort for a job that failed for good without reaching a verdict, such as one that stalled. */
export async function abandonSubmission(deps: SubmissionDeps, id: string): Promise<void> {
  const sub = await load(id);
  if (sub && !isFinal(sub.status)) await conclude(deps, sub, judgeError());
}

const judgeError = (): FinalVerdict => ({
  status: 'system_error',
  passed_tests: 0,
  total_tests: 0,
  exec_time_ms: null,
  memory_used_mb: null,
  judge_output: 'Something went wrong on our side while judging this submission. It does not count against you.',
});

async function conclude(deps: SubmissionDeps, sub: Row, verdict: FinalVerdict) {
  const { stored, first_solve } = await finalizeSubmission(sub.id, verdict);
  if (stored) {
    verdicts.inc({ language: sub.language, status: verdict.status });
    deps.log.info({ submission: sub.id, language: sub.language, status: verdict.status }, 'judged');
  }
  await announce(deps, (await load(sub.id)) ?? sub, first_solve);
}

async function announce(deps: SubmissionDeps, sub: Row, solved: boolean) {
  publishUpdate(deps, sub);
  if (sub.room) {
    await publishDuelProgress(deps, sub, sub.status, sub.passed_tests, sub.total_tests);
    const duel: DuelDeps = {
      redis: deps.redis,
      publish: deps.publish,
      onFinished: (roomId) => awardForDuel(roomId, deps.publish),
    };
    // Every verdict can decide a duel: an accepted solution may have been waiting for this one.
    await settleDuel(sub.room.id, duel);
  }
  if (solved && sub.user_id) await awardForSolve(sub.user_id, deps.publish);
}

function publishUpdate(deps: SubmissionDeps, sub: Row) {
  if (!sub.user_id) return;
  deps.publish(rooms.user(sub.user_id), 'submission:update', {
    submission_id: sub.id,
    status: sub.status,
    passed_tests: sub.passed_tests,
    total_tests: sub.total_tests,
    score: sub.score,
    exec_time_ms: sub.exec_time_ms,
    memory_used_mb: sub.memory_used_mb,
    judge_output: sub.judge_output,
  });
}

/** Counts only. The opponent sees this event too. */
async function publishDuelProgress(
  deps: SubmissionDeps,
  sub: Row,
  status: SubmissionStatus,
  passed: number,
  total: number,
  attempts?: number,
) {
  if (!sub.room || !sub.user_id) return;
  deps.publish(rooms.duel(sub.room.code), 'duel:progress', {
    code: sub.room.code,
    user_id: sub.user_id,
    passed_tests: passed,
    total_tests: total,
    attempts: attempts ?? (await countAttempts(sub)),
    status,
  });
}

const countAttempts = (sub: Row) =>
  prisma.submission.count({ where: { room_id: sub.room_id, user_id: sub.user_id } });

async function evaluate(deps: SubmissionDeps, sub: Row): Promise<FinalVerdict> {
  const { problem } = sub;
  const [tests, attempts] = await Promise.all([
    // Ids only: the data of all tests together can be far larger than we want in memory.
    prisma.testCase.findMany({
      where: { problem_id: problem.id },
      orderBy: [{ order_index: 'asc' }, { id: 'asc' }],
      select: { id: true, is_sample: true },
    }),
    sub.room_id ? countAttempts(sub) : 0,
    prisma.submissionTestResult.deleteMany({ where: { submission_id: sub.id } }),
  ]);
  const total = tests.length;
  const running = await prisma.submission.update({
    where: { id: sub.id },
    data: { status: 'running', passed_tests: 0, total_tests: total },
    include,
  });
  publishUpdate(deps, running);
  await publishDuelProgress(deps, sub, 'running', 0, total, attempts);

  const outcome = (status: Verdict, passed: number, message: string | null, peak?: Peak): FinalVerdict => ({
    status,
    passed_tests: passed,
    total_tests: total,
    exec_time_ms: peak?.timeMs ?? null,
    memory_used_mb: peak?.memoryMb ?? null,
    judge_output: message && clip(message, JUDGE_OUTPUT_BYTES),
  });
  if (total === 0) return outcome('system_error', 0, 'This problem has no test cases yet.');

  const limits = effectiveLimits(sub.language, problem);
  const lifetimeS = Math.min(MAX_LIFETIME_S, 60 + Math.ceil((total * (limits.timeMs * 2 + 1000)) / 1000));
  const opening = [
    deps.judge.prepare({ language: sub.language, source: sub.source_code }, limits, lifetimeS),
    createChecker(deps.judge, problem, lifetimeS),
  ] as const;
  let program: Program;
  let checker: Checker;
  try {
    [program, checker] = await Promise.all(opening);
  } catch (err) {
    for (const p of opening) void p.then((x) => x.close(), () => {});
    if (err instanceof CompileError) return outcome('compile_error', 0, err.message);
    if (err instanceof ProblemError) return outcome('system_error', 0, err.message);
    throw err;
  }

  const peak: Peak = { timeMs: 0, memoryMb: 0 };
  const events = throttle<{ index: number; verdict: Verdict; timeMs: number; passed: number }>(
    EVENT_INTERVAL_MS,
    (e) => {
      if (sub.user_id) {
        deps.publish(rooms.user(sub.user_id), 'submission:test', {
          submission_id: sub.id,
          index: e.index,
          total,
          verdict: e.verdict,
          exec_time_ms: e.timeMs,
        });
      }
      void publishDuelProgress(deps, sub, 'running', e.passed, total, attempts);
    },
  );
  let rows: Prisma.SubmissionTestResultCreateManyInput[] = [];
  let savedAt = Date.now();
  const save = async (passed: number) => {
    const batch = rows;
    rows = [];
    savedAt = Date.now();
    await prisma.$transaction([
      prisma.submissionTestResult.createMany({ data: batch }),
      prisma.submission.update({ where: { id: sub.id }, data: { passed_tests: passed } }),
    ]);
  };

  const fetchTest = (i: number) => {
    const ref = tests[i];
    if (!ref) return null;
    const data = prisma.testCase.findUnique({
      where: { id: ref.id },
      select: { input_data: true, expected_output: true },
    });
    // Issued now, awaited later or never.
    const promise = data.then((d) => d);
    promise.catch(() => {});
    return promise;
  };

  try {
    let upcoming = fetchTest(0);
    for (let i = 0; i < total; i++) {
      const test = await upcoming;
      if (!test) throw new Error('A test case was deleted while judging'); // retried with the new set
      upcoming = fetchTest(i + 1);

      const run = await program.run(test.input_data);
      const stdout = run.result.stdout;
      const verdict: Verdict =
        run.failure ??
        ((await checker.accepts(test.input_data, stdout.toString('utf8'), test.expected_output))
          ? 'accepted'
          : 'wrong_answer');
      peak.timeMs = Math.max(peak.timeMs, run.timeMs);
      peak.memoryMb = Math.max(peak.memoryMb, run.memoryMb);
      const passed = verdict === 'accepted' ? i + 1 : i;
      rows.push({
        submission_id: sub.id,
        test_case_id: tests[i]!.id,
        status: verdict,
        exec_time_ms: run.timeMs,
        memory_used_mb: run.memoryMb,
        actual_output: clip(stdout, STORED_OUTPUT_BYTES),
        stderr: clip(run.result.stderr, STORED_OUTPUT_BYTES),
        order_index: i,
      });
      events.push({ index: i, verdict, timeMs: run.timeMs, passed });

      if (verdict !== 'accepted') {
        await save(passed);
        let message = `${VERDICT_META[verdict].label} on test ${i + 1}`;
        // Exit codes and signals of hidden tests stay hidden: they can leak the input bit by bit.
        if (verdict === 'runtime_error' && tests[i]!.is_sample) message += `\n${describeExit(run.result)}`;
        return outcome(verdict, passed, message, peak);
      }
      if (Date.now() - savedAt >= ROW_BATCH_INTERVAL_MS) await save(passed);
    }
    await save(total);
    return outcome('accepted', total, null, peak);
  } catch (err) {
    if (err instanceof ProblemError) return outcome('system_error', 0, err.message, peak);
    throw err;
  } finally {
    events.flush();
    void program.close();
    void checker.close();
  }
}

interface Peak {
  timeMs: number;
  memoryMb: number;
}
