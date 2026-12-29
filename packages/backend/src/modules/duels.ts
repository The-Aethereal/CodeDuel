import { prisma, type Prisma } from '@codeduel/database';
import {
  claimDuel, createLobby, DomainError, getDuelView, getSpectators, ghostWon, loadGhost, joinLobby, leaveLobby, requestRematch, resignDuel, startLobby,
} from '@codeduel/server-kit';
import {
  codeParam, createDuelSchema, GHOST_ID, joinDuelSchema,
  type DuelRecap, type DuelRecapPlayer, type DuelReplay, type DuelTimelineEvent, type DuelView, type LiveDuel,
} from '@codeduel/shared';
import type { Ctx } from '../context';
import type { Api } from '../http/endpoint';
import { notFound } from '../http/errors';
import { leaveQueue } from '../jobs/matchmaker';
import { syncDuel } from '../realtime/presence';
import { assertCanView, assertCourseOpen, OPEN_STATUSES, solutionLocked } from './duelAccess';
import { selectFrameIds, type FrameSize } from './replayFrames';

/** Maximum total UTF-8 source bytes fetched for one replay. */
const REPLAY_MAX_BYTES = 8 * 1024 * 1024;

async function liveDuels(ctx: Ctx): Promise<LiveDuel[]> {
  const now = new Date();
  const rooms = await prisma.duelRoom.findMany({
    where: { status: 'ONGOING', allow_spectators: true, started_at: { lte: now }, ends_at: { gt: now } },
    orderBy: { started_at: 'desc' },
    take: 50,
    include: {
      participants: { orderBy: { seat: 'asc' }, include: { user: { select: { username: true, rating: true } } } },
      problem: { select: { title: true, _count: { select: { test_cases: true } } } },
      submissions: { select: { user_id: true, passed_tests: true } },
    },
  });
  return Promise.all(
    rooms.map(async (r) => ({
      code: r.code, difficulty: r.difficulty, rated: r.rated, ends_at: r.ends_at!.toISOString(), problem_title: r.problem?.title ?? 'Deleted problem',
      spectators: await getSpectators(ctx.redis, r.id),
      players: r.participants.map((p) => ({
        username: p.user.username, rating: Math.round(p.user.rating), total_tests: r.problem?._count.test_cases ?? 0,
        passed_tests: Math.max(0, ...r.submissions.filter((s) => s.user_id === p.user_id).map((s) => s.passed_tests)),
      })),
    })),
  );
}

async function finishedRoom<T extends Prisma.DuelRoomInclude>(code: string, include: T) {
  const room = await prisma.duelRoom.findUnique({ where: { code }, include });
  if (!room) throw notFound('Duel');
  if (room.status === 'CANCELLED') throw new DomainError('ROOM_CLOSED', 'This lobby was closed before a duel began', 409);
  if (room.status !== 'FINISHED' || !room.started_at || !room.ended_at) throw new DomainError('CONFLICT', 'This duel is not finished', 409);
  // A duel resigned during the countdown ends before it starts.
  const elapsed_ms = Math.max(0, room.ended_at.getTime() - room.started_at.getTime());
  return { room, startedAt: room.started_at, endedAt: room.ended_at, elapsed_ms };
}

const recapSubmission = {
  id: true, user_id: true, submitted_at: true, judged_at: true, status: true, passed_tests: true, total_tests: true, language: true,
  exec_time_ms: true, memory_used_mb: true, source_code: true,
} satisfies Prisma.SubmissionSelect;

async function recap(code: string, userId: string | undefined): Promise<DuelRecap> {
  const { room, startedAt, endedAt, elapsed_ms } = await finishedRoom(code, {
    problem: { select: { slug: true, title: true, difficulty: true } },
    participants: { orderBy: { seat: 'asc' }, include: { user: { select: { id: true, username: true, rating: true, rating_deviation: true } } } },
    match_histories: true,
    submissions: { orderBy: [{ submitted_at: 'asc' }, { id: 'asc' }], select: recapSubmission },
    events: { orderBy: { at: 'asc' } },
    _count: { select: { snapshots: true } },
  } satisfies Prisma.DuelRoomInclude);
  await assertCourseOpen(userId, room);
  const code_locked = await solutionLocked(userId, room.problem_id);
  const at = (d: Date) => Math.max(0, d.getTime() - startedAt.getTime());
  const ghost = room.solo ? await loadGhost(prisma, room) : null;
  const winner_id = ghostWon(room) ? GHOST_ID : room.winner_id;
  // The recording in full, also what came after this run had ended. Moved to when it would have happened here.
  const shift = ghost ? startedAt.getTime() - ghost.recorded_at.getTime() : 0;
  const moved = (d: Date) => new Date(d.getTime() + shift);
  const recorded = !ghost ? [] : (await prisma.submission.findMany({ where: { id: { in: ghost.moves.map((m) => m.id) } }, orderBy: [{ submitted_at: 'asc' }, { id: 'asc' }], select: recapSubmission }))
    .map((s) => ({ ...s, user_id: GHOST_ID, submitted_at: moved(s.submitted_at), judged_at: s.judged_at && moved(s.judged_at) }));
  const submissions = [...room.submissions, ...recorded];
  const people = [
    ...room.participants.map((p) => ({ user: p.user, recorded_at: null })), ...(ghost ? [{ user: { ...ghost.user, id: GHOST_ID }, recorded_at: ghost.recorded_at.toISOString() }] : []),
  ];

  const players = people.map(({ user, recorded_at }): DuelRecapPlayer => {
    const subs = submissions.filter((s) => s.user_id === user.id);
    const solved = subs.find((s) => s.status === 'accepted');
    const best = solved ?? subs.reduce<(typeof subs)[number] | undefined>((b, s) => (!b || s.passed_tests >= b.passed_tests ? s : b), undefined);
    const match = room.match_histories.find((m) => m.user_id === user.id);
    const rating_after = match?.new_elo ?? Math.round(user.rating);
    const rating_change = match?.elo_change ?? 0;
    return {
      id: user.id, username: user.username, rating: Math.round(user.rating), rd: Math.round(user.rating_deviation),
      ghost: recorded_at === null ? null : { recorded_at },
      is_winner: winner_id === user.id, result: winner_id === null ? 'tie' : winner_id === user.id ? 'win' : 'loss',
      rating_before: rating_after - rating_change, rating_after, rating_change,
      attempts: subs.length, best_passed: best?.passed_tests ?? 0, total_tests: best?.total_tests ?? 0,
      solved_at_ms: solved ? at(solved.submitted_at) : null,
      best: best ? { language: best.language, status: best.status, exec_time_ms: best.exec_time_ms, memory_used_mb: best.memory_used_mb } : null,
      source_code: userId && !code_locked ? best?.source_code || null : null, // empty once its author has deleted their account
    };
  });

  const timeline: DuelTimelineEvent[] = [
    { at_ms: 0, user_id: null, type: 'started' },
    ...submissions.flatMap((s): DuelTimelineEvent[] => [
      { at_ms: at(s.submitted_at), user_id: s.user_id, type: 'submitted' },
      ...(s.judged_at
        ? [{ at_ms: at(s.judged_at), user_id: s.user_id, type: 'judged' as const, status: s.status, passed_tests: s.passed_tests, total_tests: s.total_tests }]
        : []),
    ]),
    ...room.events.map((e): DuelTimelineEvent => ({ at_ms: at(e.at), user_id: e.user_id, type: e.type as DuelTimelineEvent['type'] })),
  ];
  timeline.sort((a, b) => a.at_ms - b.at_ms);
  timeline.push({ at_ms: elapsed_ms, user_id: winner_id, type: 'finished' });
  return {
    code: room.code, problem: room.problem, rated: room.rated, solo: room.solo, duration_mins: room.duration_mins, elapsed_ms,
    started_at: startedAt.toISOString(), ended_at: endedAt.toISOString(), end_reason: room.end_reason ?? 'TIMEOUT', winner_id,
    players, timeline, code_locked, has_replay: room._count.snapshots > 0 || (ghost !== null && (await prisma.duelSnapshot.count({ where: { room_id: ghost.room_id, user_id: ghost.user.id } })) > 0),
  };
}

async function replay(code: string, userId: string): Promise<DuelReplay> {
  const { room, elapsed_ms } = await finishedRoom(code, {
    participants: { orderBy: { seat: 'asc' }, include: { user: { select: { id: true, username: true } } } },
  } satisfies Prisma.DuelRoomInclude);
  if (await solutionLocked(userId, room.problem_id)) throw new DomainError('LOCKED', 'Replays are locked while your duel is running', 403);
  const ghost = room.solo ? await loadGhost(prisma, room) : null;
  // Told apart by the room, because someone may race a recording of themselves.
  const sizes = await prisma.$queryRaw<FrameSize[]>`
    SELECT id, CASE WHEN room_id = ${room.id}::uuid THEN user_id::text ELSE ${GHOST_ID} END AS user_id, octet_length(source) AS bytes FROM duel_snapshots
    WHERE room_id = ${room.id}::uuid OR (room_id = ${ghost?.room_id ?? null}::uuid AND user_id = ${ghost?.user.id ?? null}::uuid) ORDER BY 2, at_ms, id`;
  const frames = await prisma.duelSnapshot.findMany({
    where: { id: { in: selectFrameIds(sizes, REPLAY_MAX_BYTES) } }, orderBy: [{ at_ms: 'asc' }, { id: 'asc' }],
  });
  return {
    duration_ms: elapsed_ms,
    tracks: [...room.participants.map(({ user }) => ({ ...user, room_id: room.id, key: user.id })), ...(ghost ? [{ ...ghost.user, room_id: ghost.room_id, key: GHOST_ID }] : [])].map((p) => ({
      user_id: p.key, username: p.username,
      frames: frames.filter((f) => f.room_id === p.room_id && f.user_id === p.id).map((f) => ({ at_ms: f.at_ms, language: f.language, source: f.source })),
    })),
  };
}

export function duelRoutes(api: Api, ctx: Ctx): void {
  const auth = 'user' as const;
  const params = codeParam;
  const returns = 'DuelView';
  /** Membership changed over HTTP; sockets already in the room may now be players, or no longer welcome. */
  const resync = (code: string) => syncDuel(ctx, code).catch((err: unknown) => ctx.log.warn({ err, code }, 'presence sync failed'));

  api.add({
    method: 'post', path: '/api/duels', auth, summary: 'Open a lobby', returns, status: 201, body: createDuelSchema,
    limit: { name: 'duel-create', limit: 20, windowSeconds: 60 },
    async handler({ user, body }) {
      const view = await createLobby(user.id, body, ctx.duel);
      await leaveQueue(ctx, user.id);
      return view;
    },
  });
  api.add({
    method: 'post', path: '/api/duels/join', auth, summary: 'Take the free seat in a lobby', returns, body: joinDuelSchema,
    // Tight enough that room codes cannot be guessed by trying them.
    limit: { name: 'duel-join', limit: 30, windowSeconds: 60 },
    async handler({ user, body }) {
      await joinLobby(user.id, body.code, ctx.duel);
      await Promise.all([leaveQueue(ctx, user.id), resync(body.code)]);
      return getDuelView({ code: body.code }, ctx.redis);
    },
  });
  api.add({
    method: 'get', path: '/api/duels/active', auth, summary: 'Your open lobby or running duel', returns: 'DuelView | null',
    async handler({ user }): Promise<DuelView | null> {
      const room = await prisma.duelRoom.findFirst({
        where: { status: { in: OPEN_STATUSES }, participants: { some: { user_id: user.id } } },
        orderBy: [{ status: 'desc' }, { created_at: 'desc' }], // ONGOING sorts after WAITING
        select: { id: true },
      });
      return room && getDuelView({ id: room.id }, ctx.redis);
    },
  });
  api.add({
    method: 'get', path: '/api/duels/live', auth: 'public', summary: 'Running duels open to spectators', returns: 'LiveDuel[]',
    handler: () => ctx.cache.get('live', 2_000, () => liveDuels(ctx)),
  });
  api.add({
    method: 'get', path: '/api/duels/:code', auth: 'optional', summary: 'State of a duel you may watch', returns, params,
    async handler({ params: { code }, user }) {
      await assertCanView(code, user?.id);
      return getDuelView({ code }, ctx.redis);
    },
  });
  api.add({
    method: 'post', path: '/api/duels/:code/start', auth, summary: 'Start the countdown (host)', returns, params,
    async handler({ params: { code }, user }) {
      const view = await startLobby(user.id, code, ctx.duel);
      await Promise.all([leaveQueue(ctx, ...view.players.map((p) => p.id)), resync(code)]);
      return view;
    },
  });
  api.add({
    method: 'post', path: '/api/duels/:code/leave', auth, summary: 'Leave a lobby', params,
    async handler({ params: { code }, user }) {
      await leaveLobby(user.id, code, ctx.duel);
      await resync(code);
    },
  });
  const act = (action: string, summary: string, run: (userId: string, code: string) => Promise<unknown>) =>
    api.add({
      method: 'post', path: `/api/duels/:code/${action}`, auth, summary, returns, params,
      async handler({ params: { code }, user }) {
        await run(user.id, code);
        return getDuelView({ code }, ctx.redis);
      },
    });
  act('resign', 'Give up', (id, code) => resignDuel(id, code, ctx.duel));
  act('claim', 'Take the win from an opponent who has been gone for 90 s', (id, code) => claimDuel(id, code, ctx.duel));
  act('rematch', 'Offer or accept a rematch', async (id, code) => {
    const view = await requestRematch(id, code, ctx.duel);
    if (view.rematch.next_code) await leaveQueue(ctx, ...view.players.map((p) => p.id));
  });
  api.add({
    method: 'get', path: '/api/duels/:code/recap', auth: 'optional', summary: 'Result and timeline of a finished duel; source code for signed-in callers',
    returns: 'DuelRecap', params, handler: ({ params: { code }, user }) => recap(code, user?.id),
  });
  api.add({
    method: 'get', path: '/api/duels/:code/replay', auth, summary: 'Editor contents over time', returns: 'DuelReplay', params,
    handler: ({ params: { code }, user }) => replay(code, user.id),
  });
}
