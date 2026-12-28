import type { Prisma } from '@codeduel/database';
import { prisma } from '@codeduel/database';
import { DomainError } from '@codeduel/server-kit';
import {
  bulkTestCasesSchema, createProblemSchema, createTestCaseSchema, idParam, IN_FLIGHT_STATUSES, problemListQuery, reorderSchema,
  updateProblemSchema, updateTestCaseSchema, type AdminProblem, type AdminTestCase, type Page,
} from '@codeduel/shared';
import type { Ctx } from '../context';
import type { Api } from '../http/endpoint';
import { FieldError, notFound } from '../http/errors';
import { enqueueSubmission } from '../jobs/queues';
import { inOrder, problemSummary, searchProblems, toListItem, PROBLEM_KEYS } from './problems';

type Tx = Prisma.TransactionClient;

const include = { tags: problemSummary.tags, _count: { select: { test_cases: true } } } satisfies Prisma.ProblemInclude;

function toAdminProblem(p: Prisma.ProblemGetPayload<{ include: typeof include }>): AdminProblem {
  return {
    ...toListItem(p),
    description: p.description, input_format: p.input_format, output_format: p.output_format, constraints: p.constraints,
    time_limit_ms: p.time_limit_ms, memory_limit_mb: p.memory_limit_mb, checker_type: p.checker_type, is_published: p.is_published,
    editorial: p.editorial, float_tolerance: p.float_tolerance, checker_language: p.checker_language, checker_source: p.checker_source,
    reference_language: p.reference_language, reference_source: p.reference_source,
    generator_language: p.generator_language, generator_source: p.generator_source,
    test_case_count: p._count.test_cases, created_at: p.created_at.toISOString(), updated_at: p.updated_at.toISOString(),
  };
}

const testCaseSelect = { id: true, input_data: true, expected_output: true, is_sample: true, explanation: true, order_index: true } as const;
const testCaseOrder = [{ order_index: 'asc' }, { id: 'asc' }] satisfies Prisma.TestCaseOrderByWithRelationInput[];

/** Serialises edits of one problem, so "published problems have tests" cannot be broken from two sides at once. */
async function lockProblem(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT id FROM "Problem" WHERE id = ${id}::uuid FOR UPDATE`;
  const p = await tx.problem.findUnique({ where: { id }, include });
  if (!p) throw notFound('Problem');
  return p;
}

/** The players would lose the statement and could no longer submit. */
async function assertNoDuelOn(tx: Tx, id: string) {
  if (await tx.duelRoom.count({ where: { problem_id: id, status: 'ONGOING' } })) {
    throw new DomainError('CONFLICT', 'A duel is running on this problem. Try again when it is over', 409);
  }
}

interface Rules {
  is_published: boolean; checker_type: string;
  checker_source: string | null; checker_language: string | null;
}
function assertConsistent(p: Rules, testCases: number) {
  if (p.is_published && testCases === 0) throw new FieldError('is_published', 'Add at least one test case before publishing');
  if (p.checker_type === 'custom' && !p.checker_source?.trim()) throw new FieldError('checker_source', 'A custom checker needs source code');
  if (p.checker_type === 'custom' && !p.checker_language) throw new FieldError('checker_language', 'Choose the language of the checker');
}

async function assertSlugFree(tx: Tx, slug: string, exceptId?: string) {
  const clash = await tx.problem.findUnique({ where: { slug }, select: { id: true } });
  if (clash && clash.id !== exceptId) throw new FieldError('slug', 'Another problem uses this slug', 'CONFLICT', 409);
}

async function tagLinks(tx: Tx, ids: string[] | undefined) {
  if (!ids) return undefined;
  const unique = [...new Set(ids)];
  if ((await tx.tag.count({ where: { id: { in: unique } } })) !== unique.length) throw new FieldError('tag_ids', 'Unknown tag');
  return unique.map((id) => ({ id }));
}

/**
 * Puts judged practice submissions back in the queue. Duel submissions stay as they are: their verdicts
 * decided a result that has been published and rated. `finalizeSubmission` counts every verdict it
 * stores, so the counters restart from what is not being judged again.
 */
async function resetForRejudge(problemId: string): Promise<string[]> {
  return prisma.$transaction(
    async (tx) => {
      const { _count } = await lockProblem(tx, problemId);
      const again = await tx.submission.findMany({
        where: { problem_id: problemId, room_id: null, status: { notIn: [...IN_FLIGHT_STATUSES] } }, select: { id: true },
      });
      const ids = again.map((s) => s.id);
      await tx.submissionTestResult.deleteMany({ where: { submission: { problem_id: problemId, room_id: null, status: { notIn: [...IN_FLIGHT_STATUSES] } } } });
      await tx.$executeRaw`
        UPDATE "Submission" SET status = 'queued', score = 0, passed_tests = 0, total_tests = ${_count.test_cases},
          exec_time_ms = NULL, memory_used_mb = NULL, judge_output = NULL -- judged_at stays: it tells a second judging from a first
        WHERE id = ANY(${ids}::uuid[])`;
      await tx.$executeRaw`
        UPDATE "Problem" p SET submissions_count = c.n, accepted_count = c.ac FROM (
          SELECT count(*)::int AS n, count(*) FILTER (WHERE status = 'accepted')::int AS ac FROM "Submission"
          WHERE problem_id = ${problemId}::uuid AND status NOT IN ('pending', 'queued', 'running', 'system_error')) c
        WHERE p.id = ${problemId}::uuid`;
      return ids;
    },
    { timeout: 60_000 },
  );
}

export function adminProblemRoutes(api: Api, ctx: Ctx): void {
  const base = '/api/admin/problems';
  const auth = 'admin' as const;
  const drops = [PROBLEM_KEYS];

  api.add({
    method: 'get', path: base, auth, summary: 'All problems, drafts included', returns: 'Page<AdminProblem>', query: problemListQuery,
    async handler({ query, user }): Promise<Page<AdminProblem>> {
      const { ids, total } = await searchProblems(query, user.id, true);
      const rows = await prisma.problem.findMany({ where: { id: { in: ids } }, include });
      return { items: inOrder(ids, rows).map(toAdminProblem), total, page: query.page, limit: query.limit };
    },
  });
  api.add({
    method: 'post', path: base, auth, drops, summary: 'Create a problem', returns: 'AdminProblem', status: 201, body: createProblemSchema,
    async handler({ body: { tag_ids, ...data }, user }) {
      assertConsistent(
        {
          is_published: data.is_published ?? false, checker_type: data.checker_type ?? 'lines',
          checker_source: data.checker_source ?? null, checker_language: data.checker_language ?? null,
        },
        0,
      );
      return prisma.$transaction(async (tx) => {
        await assertSlugFree(tx, data.slug);
        const tags = await tagLinks(tx, tag_ids);
        const p = await tx.problem.create({ data: { ...data, author: { connect: { id: user.id } }, ...(tags ? { tags: { connect: tags } } : {}) }, include });
        return toAdminProblem(p);
      });
    },
  });
  api.add({
    method: 'get', path: `${base}/:id`, auth, summary: 'One problem with authoring fields', returns: 'AdminProblem', params: idParam,
    async handler({ params }) {
      const p = await prisma.problem.findUnique({ where: { id: params.id }, include });
      if (!p) throw notFound('Problem');
      return toAdminProblem(p);
    },
  });
  api.add({
    method: 'patch', path: `${base}/:id`, auth, drops, summary: 'Edit a problem', returns: 'AdminProblem', params: idParam, body: updateProblemSchema,
    async handler({ params, body: { tag_ids, ...data } }) {
      return prisma.$transaction(async (tx) => {
        const old = await lockProblem(tx, params.id);
        assertConsistent({ ...old, ...data } as Rules, old._count.test_cases);
        if (old.is_published && data.is_published === false) await assertNoDuelOn(tx, old.id);
        if (data.slug) await assertSlugFree(tx, data.slug, old.id);
        const tags = await tagLinks(tx, tag_ids);
        return toAdminProblem(await tx.problem.update({ where: { id: old.id }, data: { ...data, ...(tags ? { tags: { set: tags } } : {}) }, include }));
      });
    },
  });
  api.add({
    method: 'delete', path: `${base}/:id`, auth, drops, summary: 'Delete a problem with its tests and submissions', params: idParam,
    async handler({ params }) {
      await prisma.$transaction(async (tx) => {
        const p = await lockProblem(tx, params.id);
        await assertNoDuelOn(tx, p.id);
        await tx.user.updateMany({ where: { solved: { some: { problem_id: p.id } } }, data: { problems_solved_count: { decrement: 1 } } });
        await tx.problem.delete({ where: { id: p.id } });
      });
    },
  });
  api.add({
    method: 'post', path: `${base}/:id/rejudge`, auth, drops, summary: 'Judge all practice submissions again', returns: '{ requeued: number }', status: 202,
    params: idParam,
    async handler({ params }) {
      const ids = await resetForRejudge(params.id);
      try {
        for (let i = 0; i < ids.length; i += 50) {
          await Promise.all(ids.slice(i, i + 50).map((id) => enqueueSubmission(ctx, id, 'rejudge', true)));
        }
      } catch (err) {
        // They are marked as queued, so the sweeper picks up whatever did not make it.
        ctx.log.error({ err, problem: params.id }, 'rejudge only partly enqueued');
      }
      return { requeued: ids.length };
    },
  });

  // ── Test cases ────────────────────────────────────────────────────────────────────────────────
  api.add({
    method: 'get', path: `${base}/:id/testcases`, auth, summary: 'Test cases in judging order', returns: 'AdminTestCase[]', params: idParam,
    async handler({ params }): Promise<AdminTestCase[]> {
      if (!(await prisma.problem.count({ where: { id: params.id } }))) throw notFound('Problem');
      return prisma.testCase.findMany({ where: { problem_id: params.id }, orderBy: testCaseOrder, select: testCaseSelect });
    },
  });

  /** Appends cases after the existing ones; the caller holds the problem lock. */
  const append = async (tx: Tx, problemId: string, cases: Omit<Prisma.TestCaseCreateManyInput, 'problem_id'>[]) => {
    const last = await tx.testCase.aggregate({ where: { problem_id: problemId }, _max: { order_index: true } });
    const from = (last._max.order_index ?? -1) + 1;
    return tx.testCase.createManyAndReturn({
      data: cases.map((c, i) => ({ ...c, problem_id: problemId, order_index: from + i })), select: testCaseSelect,
    });
  };
  api.add({
    method: 'post', path: `${base}/:id/testcases`, auth, drops, summary: 'Add a test case', returns: 'AdminTestCase', status: 201,
    params: idParam, body: createTestCaseSchema, maxBody: '16mb',
    handler: ({ params, body }) =>
      prisma.$transaction(async (tx) => {
        await lockProblem(tx, params.id);
        return (await append(tx, params.id, [body]))[0]!;
      }),
  });
  api.add({
    method: 'post', path: `${base}/:id/testcases/bulk`, auth, drops, summary: 'Append many test cases, or replace all of them',
    returns: '{ created: number, total: number }', status: 201, params: idParam, body: bulkTestCasesSchema, maxBody: '64mb',
    handler: ({ params, body }) =>
      prisma.$transaction(
        async (tx) => {
          await lockProblem(tx, params.id);
          if (body.mode === 'replace') await tx.testCase.deleteMany({ where: { problem_id: params.id } });
          await append(tx, params.id, body.cases);
          return { created: body.cases.length, total: await tx.testCase.count({ where: { problem_id: params.id } }) };
        },
        { timeout: 60_000 },
      ),
  });
  api.add({
    method: 'post', path: `${base}/:id/testcases/reorder`, auth, drops, summary: 'Set the judging order; lists every test case id',
    params: idParam, body: reorderSchema,
    async handler({ params, body }) {
      await prisma.$transaction(async (tx) => {
        await lockProblem(tx, params.id);
        const have = new Set((await tx.testCase.findMany({ where: { problem_id: params.id }, select: { id: true } })).map((t) => t.id));
        if (new Set(body.ids).size !== body.ids.length || body.ids.length !== have.size || !body.ids.every((id) => have.has(id))) {
          throw new FieldError('ids', 'List every test case of the problem exactly once');
        }
        await tx.$executeRaw`UPDATE test_cases t SET order_index = o.pos - 1
          FROM unnest(${body.ids}::uuid[]) WITH ORDINALITY AS o(id, pos) WHERE t.id = o.id`;
      });
    },
  });
  api.add({
    method: 'patch', path: '/api/admin/testcases/:id', auth, drops, summary: 'Edit a test case', returns: 'AdminTestCase',
    params: idParam, body: updateTestCaseSchema, maxBody: '16mb',
    handler: ({ params, body }): Promise<AdminTestCase> =>
      prisma.testCase.update({ where: { id: params.id }, data: body, select: testCaseSelect }),
  });
  api.add({
    method: 'delete', path: '/api/admin/testcases/:id', auth, drops, summary: 'Delete a test case', params: idParam,
    async handler({ params }) {
      const row = await prisma.testCase.findUnique({ where: { id: params.id }, select: { problem_id: true } });
      if (!row) throw notFound('Test case');
      await prisma.$transaction(async (tx) => {
        const p = await lockProblem(tx, row.problem_id);
        if (p.is_published && p._count.test_cases <= 1) {
          throw new DomainError('CONFLICT', 'A published problem needs at least one test case; unpublish it first', 409);
        }
        await tx.testCase.deleteMany({ where: { id: params.id } });
      });
    },
  });
}
