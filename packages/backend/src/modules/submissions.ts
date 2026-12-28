import { prisma, type Prisma } from '@codeduel/database';
import { broadcastDuel, DomainError, phaseOf } from '@codeduel/server-kit';
import {
  createSubmissionSchema, idParam, IN_FLIGHT_STATUSES, QUEUES, submissionListQuery,
  type Page, type SubmissionDetail, type SubmissionListItem, type SubmissionStatus, type TestResult, type Verdict,
} from '@codeduel/shared';
import type { z } from 'zod';
import type { Ctx } from '../context';
import type { Api } from '../http/endpoint';
import { notFound } from '../http/errors';
import { enqueueSubmission, failSubmission, jobsAhead } from '../jobs/queues';
import type { AuthUser } from '../lib/tokens';
import { runningDuelOf } from './duelAccess';

/** Counted apart for practice and for the duel, so a practice backlog never keeps a player from submitting in a duel. */
const MAX_IN_FLIGHT = 3;

export const submissionSummary = {
  id: true, language: true, status: true, score: true, passed_tests: true, total_tests: true, exec_time_ms: true, memory_used_mb: true,
  submitted_at: true, problem: { select: { slug: true, title: true } }, room: { select: { code: true } },
} satisfies Prisma.SubmissionSelect;

export const toSubmissionItem = (s: Prisma.SubmissionGetPayload<{ select: typeof submissionSummary }>): SubmissionListItem => ({
  id: s.id, problem: s.problem, language: s.language, status: s.status, score: s.score, passed_tests: s.passed_tests,
  total_tests: s.total_tests, exec_time_ms: s.exec_time_ms, memory_used_mb: s.memory_used_mb,
  submitted_at: s.submitted_at.toISOString(), duel_code: s.room?.code ?? null,
});

type NewSubmission = z.output<typeof createSubmissionSchema>;

/**
 * Stores a submission after checking it is allowed. The duel's row lock is held from the check to the
 * insert, so a duel cannot be settled in between, and `submitted_at` is taken under that lock because
 * it decides who was first.
 */
async function insertSubmission(user: AuthUser, body: NewSubmission) {
  const problem = await prisma.problem.findUnique({
    where: { id: body.problem_id }, select: { is_published: true, _count: { select: { test_cases: true } } },
  });
  if (!problem || !(problem.is_published || user.role === 'admin')) throw notFound('Problem');

  // Submitting from the plain problem page during a duel on that very problem is a duel submission.
  let code = body.duel_code;
  if (!code) {
    const duel = await runningDuelOf(user.id);
    if (duel?.live && !duel.over && duel.problem_id === body.problem_id) code = duel.code;
  }

  return prisma.$transaction(async (tx) => {
    let roomId: string | null = null;
    if (code) {
      await tx.$queryRaw`SELECT id FROM duel_rooms WHERE code = ${code} FOR UPDATE`;
      const room = await tx.duelRoom.findUnique({ where: { code }, include: { participants: { select: { user_id: true } } } });
      if (!room) throw notFound('Duel');
      if (!room.participants.some((p) => p.user_id === user.id)) throw new DomainError('NOT_PARTICIPANT', 'You are not playing in this duel', 403);
      // An automatic attachment that lost the race with the end of the duel is simply practice.
      const running = phaseOf(room) === 'live' && new Date() <= room.ends_at!;
      if (running && room.problem_id !== body.problem_id) throw new DomainError('WRONG_PROBLEM', 'That is not the problem of this duel', 409);
      if (running) roomId = room.id;
      else if (body.duel_code) throw new DomainError('DUEL_NOT_RUNNING', 'This duel is not running', 409);
    }
    const [account] = await tx.$queryRaw<{ is_banned: boolean }[]>`SELECT is_banned FROM "User" WHERE id = ${user.id}::uuid FOR UPDATE`;
    if (!account) throw new DomainError('UNAUTHENTICATED', 'This account no longer exists', 401);
    if (account.is_banned) throw new DomainError('BANNED', 'This account is suspended', 403);
    // Only first judgings. With `judged_at` set it is an administrator's rejudge, which nobody has to wait for.
    const inFlight = await tx.submission.count({ where: { user_id: user.id, room_id: roomId, status: { in: [...IN_FLIGHT_STATUSES] }, judged_at: null } });
    if (inFlight >= MAX_IN_FLIGHT) throw new DomainError('TOO_MANY_IN_FLIGHT', 'Wait for your earlier submissions to be judged', 429);
    return tx.submission.create({
      data: {
        user_id: user.id, problem_id: body.problem_id, language: body.language, source_code: body.source_code, status: 'queued',
        total_tests: problem._count.test_cases, room_id: roomId, submitted_at: new Date(),
      },
    });
  });
}

export function submissionRoutes(api: Api, ctx: Ctx): void {
  api.add({
    method: 'post', path: '/api/submissions', auth: 'user', summary: 'Submit a solution', returns: '{ submission_id, status }', status: 202,
    limit: { name: 'submit', limit: 12, windowSeconds: 60 }, body: createSubmissionSchema,
    async handler({ user, body }) {
      const sub = await insertSubmission(user, body);
      try {
        await enqueueSubmission(ctx, sub.id, sub.room_id ? 'duel' : 'practice');
      } catch (err) {
        ctx.log.error({ err, submission: sub.id }, 'could not enqueue submission');
        await failSubmission(ctx, sub);
        throw new DomainError('UNAVAILABLE', 'The judge is unavailable right now, please try again', 503);
      }
      // The opponent's view counts attempts. It is a courtesy; the submission is already in.
      if (sub.room_id) await broadcastDuel({ id: sub.room_id }, ctx.duel).catch((err: unknown) => ctx.log.warn({ err }, 'duel broadcast failed'));
      return { submission_id: sub.id, status: sub.status as SubmissionStatus };
    },
  });

  api.add({
    method: 'get', path: '/api/submissions', auth: 'user', summary: 'Your submissions, newest first', returns: 'Page<SubmissionListItem>', query: submissionListQuery,
    async handler({ user, query }): Promise<Page<SubmissionListItem>> {
      const where = {
        user_id: user.id, ...(query.problem_id ? { problem_id: query.problem_id } : {}), ...(query.status ? { status: query.status } : {}),
      };
      const [rows, total] = await Promise.all([
        prisma.submission.findMany({
          where, select: submissionSummary, orderBy: [{ submitted_at: 'desc' }, { id: 'asc' }], take: query.limit, skip: (query.page - 1) * query.limit,
        }),
        prisma.submission.count({ where }),
      ]);
      return { items: rows.map(toSubmissionItem), total, page: query.page, limit: query.limit };
    },
  });

  api.add({
    method: 'get', path: '/api/submissions/:id', auth: 'user', summary: 'One of your submissions with per-test results', returns: 'SubmissionDetail', params: idParam,
    async handler({ user, params }): Promise<SubmissionDetail> {
      const admin = user.role === 'admin';
      const s = await prisma.submission.findUnique({
        where: { id: params.id },
        select: { ...submissionSummary, source_code: true, judge_output: true, judged_at: true, user: { select: { id: true, username: true } } },
      });
      // 404 for someone else's submission too: whether an id exists is nobody's business.
      if (!s || !(admin || s.user?.id === user.id)) throw notFound('Submission');
      const results = await prisma.submissionTestResult.findMany({
        where: { submission_id: s.id }, orderBy: { order_index: 'asc' },
        select: {
          order_index: true, status: true, exec_time_ms: true, memory_used_mb: true, actual_output: true, stderr: true,
          test_case: { select: { id: true, is_sample: true } },
        },
      });
      // Hidden inputs are not even read from the database unless they may be shown.
      const visible = results.filter((r) => admin || r.test_case.is_sample).map((r) => r.test_case.id);
      const data = new Map(
        (await prisma.testCase.findMany({ where: { id: { in: visible } }, select: { id: true, input_data: true, expected_output: true } })).map((t) => [t.id, t]),
      );
      return {
        ...toSubmissionItem(s),
        ahead: s.status === 'queued' ? await jobsAhead(ctx, QUEUES.submissions, s.id) : null,
        user: s.user, source_code: s.source_code, judge_output: s.judge_output, judged_at: s.judged_at?.toISOString() ?? null,
        results: results.map((r): TestResult => {
          const test = data.get(r.test_case.id);
          return {
            index: r.order_index, status: r.status as Verdict, exec_time_ms: r.exec_time_ms, memory_used_mb: r.memory_used_mb,
            is_sample: r.test_case.is_sample,
            ...(test ? { input: test.input_data, expected: test.expected_output, actual: r.actual_output ?? '', stderr: r.stderr ?? '' } : {}),
          };
        }),
      };
    },
  });
}
