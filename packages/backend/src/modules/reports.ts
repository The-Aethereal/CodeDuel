import { prisma, type Prisma } from '@codeduel/database';
import { DomainError } from '@codeduel/server-kit';
import { answerReportSchema, createReportSchema, idParam, reportQuery, type AdminReport, type AdminReports, type Report, type ReportOutcome } from '@codeduel/shared';
import type { Ctx } from '../context';
import type { Api } from '../http/endpoint';

/** Enough for somebody who meets several cheaters in a day, too few to bury the list. */
const PER_DAY = { name: 'report', limit: 20, windowSeconds: 86_400 };
const MINE = 50;

const include = {
  room: { select: { code: true } }, about: { select: { username: true } }, problem: { select: { id: true, slug: true, title: true } }, reporter: { select: { username: true } },
} satisfies Prisma.ReportInclude;
type Row = Prisma.ReportGetPayload<{ include: typeof include }>;

const toReport = (r: Row): Report => ({
  id: r.id, created_at: r.created_at.toISOString(), note: r.note, reason: r.reason,
  duel: r.room && r.about && { code: r.room.code, about: r.about.username },
  problem: r.problem,
  answered: r.handled_at && { at: r.handled_at.toISOString(), outcome: r.outcome as ReportOutcome, answer: r.answer },
});
const toAdminReport = (r: Row): AdminReport => ({ ...toReport(r), reporter: r.reporter.username });

/** An administrator neither reads nor answers what is said about them. Without this null, SQL would drop the reports about problems. */
const notAbout = (id: string): Prisma.ReportWhereInput => ({ OR: [{ about_id: null }, { about_id: { not: id } }] });
const answered = () => new DomainError('CONFLICT', 'This report has been answered. You find the answer under Settings', 409);

/**
 * Deleting an account takes the reports of it and about it along. The lock keeps one from being written
 * while that happens, or afterwards from an old recap, when nobody could remove it any more.
 */
async function stillThere(tx: Prisma.TransactionClient, ...ids: string[]): Promise<void> {
  const rows = await tx.$queryRaw<object[]>`SELECT 1 FROM "User" WHERE id = ANY(${ids}::uuid[]) AND deleted_at IS NULL ORDER BY id FOR SHARE`;
  if (rows.length !== ids.length) throw new DomainError('NOT_FOUND', 'That account no longer exists', 404);
}

/**
 * A report asks a person to look. It changes no result, and nobody but the administrators and its sender
 * learns of it. Until it is answered, sending it again corrects it.
 */
async function reportPlayer(reporterId: string, code: string, about: string, reason: string, note: string | undefined): Promise<string> {
  const room = await prisma.duelRoom.findUnique({ where: { code }, select: { id: true, status: true, solo: true, participants: { select: { user: { select: { id: true, username: true } } } } } });
  if (!room) throw new DomainError('NOT_FOUND', 'Duel not found', 404);
  if (room.status !== 'FINISHED' || room.solo) throw new DomainError('CONFLICT', 'You can report a player once a duel between two people is over', 409);
  const other = room.participants.find((p) => p.user.username === about)?.user;
  if (!other) throw new DomainError('NOT_FOUND', 'That player was not in this duel', 404);
  if (other.id === reporterId) throw new DomainError('CONFLICT', 'You cannot report yourself', 409);
  return prisma.$transaction(async (tx) => {
    await stillThere(tx, reporterId, other.id);
    const [row] = await tx.$queryRaw<{ id: string }[]>`
      INSERT INTO reports (reporter_id, room_id, about_id, reason, note) VALUES (${reporterId}::uuid, ${room.id}::uuid, ${other.id}::uuid, ${reason}, ${note ?? null})
      ON CONFLICT (reporter_id, room_id, about_id) DO UPDATE SET reason = EXCLUDED.reason, note = EXCLUDED.note WHERE reports.handled_at IS NULL RETURNING id`;
    if (!row) throw answered();
    return row.id;
  });
}

/** A problem may be reported again after an answer: it can have more than one mistake. */
async function reportProblem(reporterId: string, slug: string, reason: string, note: string | undefined): Promise<string> {
  const problem = await prisma.problem.findFirst({ where: { slug, is_published: true }, select: { id: true } });
  if (!problem) throw new DomainError('NOT_FOUND', 'Problem not found', 404);
  return prisma.$transaction(async (tx) => {
    await stillThere(tx, reporterId);
    const [row] = await tx.$queryRaw<{ id: string }[]>`
      INSERT INTO reports (reporter_id, problem_id, reason, note) VALUES (${reporterId}::uuid, ${problem.id}::uuid, ${reason}, ${note ?? null})
      ON CONFLICT (reporter_id, problem_id) WHERE handled_at IS NULL AND problem_id IS NOT NULL DO UPDATE SET reason = EXCLUDED.reason, note = EXCLUDED.note RETURNING id`;
    return row!.id;
  });
}

export function reportRoutes(api: Api, ctx: Ctx): void {
  api.add({
    method: 'post', path: '/api/reports', auth: 'user', summary: 'Report a player of a finished duel, or a problem', returns: 'Report', status: 201, body: createReportSchema, limit: PER_DAY,
    async handler({ user, body }) {
      const id = 'duel' in body ? await reportPlayer(user.id, body.duel, body.about, body.reason, body.note) : await reportProblem(user.id, body.problem, body.reason, body.note);
      return toReport(await prisma.report.findUniqueOrThrow({ where: { id }, include }));
    },
  });
  api.add({
    method: 'get', path: '/api/reports', auth: 'user', summary: 'Your own reports and their answers, newest first', returns: 'Report[]',
    handler: async ({ user }) => (await prisma.report.findMany({ where: { reporter_id: user.id }, include, orderBy: { created_at: 'desc' }, take: MINE })).map(toReport),
  });
  api.add({
    method: 'get', path: '/api/admin/reports', auth: 'admin', summary: 'Reports: open ones oldest first, answered ones newest first', returns: 'AdminReports', query: reportQuery,
    async handler({ user, query: { state, page, limit } }): Promise<AdminReports> {
      const handled_at = state === 'open' ? null : { not: null };
      const where: Prisma.ReportWhereInput = { handled_at, ...notAbout(user.id) };
      const [rows, total, about_you] = await Promise.all([
        prisma.report.findMany({ where, include, orderBy: state === 'open' ? { created_at: 'asc' } : { handled_at: 'desc' }, take: limit, skip: (page - 1) * limit }),
        prisma.report.count({ where }),
        prisma.report.count({ where: { handled_at, about_id: user.id } }),
      ]);
      return { items: rows.map(toAdminReport), total, page, limit, about_you };
    },
  });
  api.add({
    method: 'patch', path: '/api/admin/reports/:id', auth: 'admin', summary: 'Answer a report; its sender sees the answer', returns: 'AdminReport', params: idParam, body: answerReportSchema,
    async handler({ user, params: { id }, body }) {
      const { count } = await prisma.report.updateMany({ where: { id, handled_at: null, ...notAbout(user.id) }, data: { outcome: body.outcome, answer: body.answer ?? null, handled_at: new Date(), handled_by_id: user.id } });
      if (count === 0) {
        if (await prisma.report.count({ where: { id, handled_at: { not: null } } })) throw new DomainError('CONFLICT', 'Somebody has answered this report already', 409);
        throw new DomainError('NOT_FOUND', 'Report not found', 404);
      }
      ctx.log.info({ admin: user.id, report: id, outcome: body.outcome }, 'report answered');
      return toAdminReport(await prisma.report.findUniqueOrThrow({ where: { id }, include }));
    },
  });
}
