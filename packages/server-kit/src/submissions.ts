import { prisma } from '@codeduel/database';
import { IN_FLIGHT_STATUSES, type Verdict } from '@codeduel/shared';

export interface FinalVerdict {
  status: Verdict;
  passed_tests: number;
  total_tests: number;
  exec_time_ms: number | null;
  memory_used_mb: number | null;
  judge_output: string | null;
}

/**
 * Stores a verdict exactly once and keeps the derived counters in step. Returns false when the
 * submission was already final, which happens when a stalled job is picked up a second time.
 */
export async function finalizeSubmission(id: string, v: FinalVerdict): Promise<{ stored: boolean; first_solve: boolean }> {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.submission.updateMany({
      where: { id, status: { in: [...IN_FLIGHT_STATUSES] } },
      data: {
        ...v,
        score: v.total_tests > 0 ? Math.floor((v.passed_tests / v.total_tests) * 100) : 0,
        judged_at: new Date(),
      },
    });
    if (updated.count === 0) return { stored: false, first_solve: false };
    const sub = await tx.submission.findUniqueOrThrow({ where: { id }, select: { user_id: true, problem_id: true, submitted_at: true } });
    const ac = v.status === 'accepted';
    if (v.status !== 'system_error') {
      await tx.problem.update({
        where: { id: sub.problem_id },
        data: { submissions_count: { increment: 1 }, ...(ac ? { accepted_count: { increment: 1 } } : {}) },
      });
    }
    if (!sub.user_id) return { stored: true, first_solve: false };
    const key = { user_id: sub.user_id, problem_id: sub.problem_id };
    if (ac) {
      const { count } = await tx.solvedProblem.createMany({ data: { ...key, solved_at: sub.submitted_at }, skipDuplicates: true });
      if (count) await tx.user.update({ where: { id: sub.user_id }, data: { problems_solved_count: { increment: 1 } } });
      return { stored: true, first_solve: count > 0 };
    }
    // A rejudge can take a solve away. Only when nothing accepted or still pending backs it up.
    const backing = await tx.submission.count({ where: { ...key, status: { in: ['accepted', ...IN_FLIGHT_STATUSES] } } });
    if (backing === 0) {
      const { count } = await tx.solvedProblem.deleteMany({ where: key });
      if (count) await tx.user.update({ where: { id: sub.user_id }, data: { problems_solved_count: { decrement: 1 } } });
    }
    return { stored: true, first_solve: false };
  });
}
