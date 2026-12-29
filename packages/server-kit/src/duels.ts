import { randomInt } from 'node:crypto';
import { prisma, type DuelEndReason, type DuelRoom, type Prisma } from '@codeduel/database';
import {
  decayRd, difficultyForRating, GHOST_ID, IN_FLIGHT_STATUSES, LIMITS, rateDuel, ROOM_CODE_ALPHABET, rooms,
  type Difficulty, type DuelPhase, type DuelPlayer, type DuelView, type RatingState, type StartRunInput, type SubmissionStatus,
} from '@codeduel/shared';
import type { Redis } from 'ioredis';
import { DomainError } from './errors';
import { findRecordings, ghostUntil, loadGhost, nextGhostMove, ownRecording, type Ghost, type Recording } from './ghosts';
import { duelsFinished } from './metrics';
import { getPresence, getRematchOffers, getSpectators, offerRematch } from './presence';
import type { Publish } from './publisher';
import { ensureSeason, holdSeason } from './seasons';
import { announceStale, staleAfterDuel } from './stale';

type Tx = Prisma.TransactionClient;
/** Holds `rematch_code` while the rematch is being created; never shown to clients. */
const CREATING = 'PENDING';

export interface DuelDeps {
  redis: Redis;
  publish: Publish;
  /** Schedules the "problem revealed" and "time is up" callbacks, and the moves of a recording. Only the API needs this. */
  scheduleClock?: (room: { id: string; started_at: Date; ends_at: Date; solo?: boolean; ghost_room_id?: string | null }) => Promise<void>;
  /** Drops these cached reads in this process at once. The others hear of it through Redis. */
  onStale?: (prefixes: string[]) => void;
  /** Runs after a duel is over and committed (achievements). */
  onFinished?: (roomId: string) => Promise<void>;
}

const now = () => new Date();

// ── Locking ─────────────────────────────────────────────────────────────────────────────────────
// Order is always room, then season, then users by id. Every transition goes through the room lock, so
// two of them can never interleave.

async function lockRoom(tx: Tx, where: { id: string } | { code: string }): Promise<DuelRoom | null> {
  const rows =
    'id' in where
      ? await tx.$queryRaw<{ id: string }[]>`SELECT id FROM duel_rooms WHERE id = ${where.id}::uuid FOR UPDATE`
      : await tx.$queryRaw<{ id: string }[]>`SELECT id FROM duel_rooms WHERE code = ${where.code} FOR UPDATE`;
  const id = rows[0]?.id;
  return id ? tx.duelRoom.findUnique({ where: { id } }) : null;
}

async function lockUsers(tx: Tx, ids: string[]) {
  const sorted = [...ids].sort();
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ANY(${sorted}::uuid[]) ORDER BY id FOR UPDATE`;
}

/** Holding the user locks makes "one running duel per player" safe against simultaneous joins. */
async function assertFree(tx: Tx, userIds: string[]) {
  await lockUsers(tx, userIds);
  if (await tx.user.count({ where: { id: { in: userIds }, is_banned: true } })) throw new DomainError('CONFLICT', 'A player is unavailable', 409);
  const busy = await tx.duelParticipant.findFirst({
    where: { user_id: { in: userIds }, room: { status: 'ONGOING' } },
    select: { user_id: true },
  });
  if (busy) throw new DomainError('ALREADY_IN_DUEL', userIds.length > 1 ? 'One of you is in another duel' : 'You are already in a duel', 409);
}

/** `leaveLobbies` runs before the lock, so a second device may have opened or joined one since. */
async function assertNoLobby(tx: Tx, userId: string) {
  const open = await tx.duelParticipant.count({ where: { user_id: userId, room: { status: 'WAITING' } } });
  if (open) throw new DomainError('CONFLICT', 'You already have a lobby open on another device', 409);
}

function mustExist(room: DuelRoom | null): DuelRoom {
  if (!room) throw new DomainError('NOT_FOUND', 'That duel room does not exist', 404);
  return room;
}

// ── Views ───────────────────────────────────────────────────────────────────────────────────────

export function phaseOf(room: Pick<DuelRoom, 'status' | 'started_at'>, at = now()): DuelPhase {
  switch (room.status) {
    case 'WAITING':
      return 'lobby';
    case 'CANCELLED':
      return 'cancelled';
    case 'FINISHED':
      return 'finished';
    case 'ONGOING':
      return room.started_at && room.started_at > at ? 'countdown' : 'live';
  }
}

/** The recording as a player, with nothing it has not done yet. */
function ghostPlayer(ghost: Ghost, room: DuelRoom, phase: DuelPhase, at: Date, total_tests: number): DuelPlayer {
  const known = phase === 'live' || phase === 'finished';
  const elapsed = !known ? -1 : (room.ended_at ?? at).getTime() - room.started_at!.getTime();
  // A run that is over was decided by everything submitted until then, so that may be shown with its verdict.
  const moves = phase === 'finished' ? ghost.moves.filter((m) => m.submitted_ms <= elapsed) : ghostUntil(ghost.moves, elapsed);
  return {
    id: GHOST_ID, username: known ? ghost.user.username : 'A recording', rating: known ? ghost.user.rating : 0, rd: known ? ghost.user.rating_deviation : 0,
    ghost: { recorded_at: known ? ghost.recorded_at.toISOString() : null },
    seat: 1, is_host: false, connected: true, disconnected_at: null, total_tests, rating_change: null,
    passed_tests: Math.max(0, ...moves.map((m) => m.passed_tests)), attempts: moves.length, last_verdict: moves.at(-1)?.status ?? null,
  };
}
/** The database has nobody to name as the winner when a recording was faster. */
export const ghostWon = (room: Pick<DuelRoom, 'solo' | 'end_reason' | 'winner_id'>) => room.solo && room.end_reason === 'SOLVED' && room.winner_id === null;

export async function getDuelView(where: { id: string } | { code: string }, redis: Redis): Promise<DuelView> {
  const room = await prisma.duelRoom.findUnique({
    where: 'id' in where ? { id: where.id } : { code: where.code },
    include: {
      participants: {
        orderBy: { seat: 'asc' },
        include: { user: { select: { id: true, username: true, rating: true, rating_deviation: true } } },
      },
      problem: { select: { id: true, slug: true, title: true, _count: { select: { test_cases: true } } } },
      submissions: {
        orderBy: { submitted_at: 'asc' },
        select: { user_id: true, status: true, passed_tests: true, total_tests: true },
      },
      match_histories: { select: { user_id: true, elo_change: true } },
    },
  });
  if (!room) throw new DomainError('NOT_FOUND', 'That duel room does not exist', 404);
  const [ghost, presence, spectators, offers] = await Promise.all([
    room.solo ? loadGhost(prisma, room) : null,
    getPresence(redis, room.id),
    getSpectators(redis, room.id),
    room.status === 'FINISHED' ? getRematchOffers(redis, room.id) : [],
  ]);
  const at = now();
  const phase = phaseOf(room, at);
  const revealed = phase === 'live' || phase === 'finished';
  const total_tests = revealed ? (room.problem?._count.test_cases ?? 0) : 0;
  return {
    id: room.id,
    code: room.code,
    phase,
    status: room.status,
    difficulty: room.difficulty,
    duration_mins: room.duration_mins,
    rated: room.rated,
    source: room.source,
    allow_spectators: room.allow_spectators,
    solo: room.solo,
    problem: revealed && room.problem ? { id: room.problem.id, slug: room.problem.slug, title: room.problem.title } : null,
    players: room.participants.map((p): DuelPlayer => {
      const subs = room.submissions.filter((s) => s.user_id === p.user_id);
      const pres = presence.get(p.user_id);
      return {
        id: p.user.id,
        username: p.user.username,
        ghost: null,
        rating: p.user.rating,
        rd: p.user.rating_deviation,
        seat: p.seat,
        is_host: p.user_id === room.creator_id,
        connected: pres?.connected ?? false,
        disconnected_at: pres && !pres.connected ? new Date(pres.since).toISOString() : null,
        passed_tests: Math.max(0, ...subs.map((s) => s.passed_tests)),
        total_tests,
        attempts: subs.length,
        last_verdict: subs.at(-1)?.status ?? null,
        rating_change: room.match_histories.find((m) => m.user_id === p.user_id)?.elo_change ?? null,
      };
    }).concat(ghost ? [ghostPlayer(ghost, room, phase, at, total_tests)] : []),
    spectators,
    created_at: room.created_at.toISOString(),
    starts_at: room.started_at?.toISOString() ?? null,
    ends_at: room.ends_at?.toISOString() ?? null,
    ended_at: room.ended_at?.toISOString() ?? null,
    winner_id: ghostWon(room) ? GHOST_ID : room.winner_id,
    end_reason: room.end_reason,
    rematch: { offered_by: offers, next_code: room.rematch_code === CREATING ? null : room.rematch_code },
    server_time: at.toISOString(),
  };
}

export async function broadcastDuel(where: { id: string } | { code: string }, deps: DuelDeps): Promise<DuelView> {
  const view = await getDuelView(where, deps.redis);
  deps.publish(rooms.duel(view.code), 'duel:state', view);
  return view;
}

// ── Lobby ───────────────────────────────────────────────────────────────────────────────────────

const newCode = () =>
  Array.from({ length: 6 }, () => ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)]).join('');

export interface LobbyOptions {
  difficulty: Difficulty;
  duration_mins: number;
  rated: boolean;
  allow_spectators: boolean;
}

export async function createLobby(userId: string, opts: LobbyOptions, deps: DuelDeps): Promise<DuelView> {
  await leaveLobbies(userId, deps);
  const room = await prisma.$transaction(async (tx) => {
    await assertFree(tx, [userId]);
    await assertNoLobby(tx, userId);
    return insertRoom(tx, { ...opts, creator_id: userId, participants: { create: { user_id: userId, seat: 0 } } });
  });
  return getDuelView({ id: room.id }, deps.redis);
}

/** 31^6 codes make collisions rare, but a clash would abort the transaction, so check before inserting. */
async function insertRoom(tx: Tx, data: Omit<Prisma.DuelRoomUncheckedCreateInput, 'code'>) {
  for (let i = 0; i < 10; i++) {
    const code = newCode();
    if (!(await tx.duelRoom.findUnique({ where: { code }, select: { id: true } }))) {
      return tx.duelRoom.create({ data: { ...data, code } });
    }
  }
  throw new DomainError('UNAVAILABLE', 'Could not allocate a room code, try again', 503);
}

export async function joinLobby(userId: string, code: string, deps: DuelDeps): Promise<DuelView> {
  const target = await prisma.duelRoom.findUnique({
    where: { code },
    select: { id: true, participants: { select: { user_id: true } } },
  });
  if (!target) throw new DomainError('NOT_FOUND', 'No room with that code', 404);
  if (target.participants.some((p) => p.user_id === userId)) return getDuelView({ code }, deps.redis);
  await leaveLobbies(userId, deps);
  await prisma.$transaction(async (tx) => {
    const room = mustExist(await lockRoom(tx, { code }));
    if (room.status !== 'WAITING') throw new DomainError('ROOM_CLOSED', 'That duel has already started', 409);
    const seats = await tx.duelParticipant.findMany({ where: { room_id: room.id } });
    if (seats.some((s) => s.user_id === userId)) return;
    if (seats.length >= 2) throw new DomainError('ROOM_FULL', 'That room already has two players', 409);
    await assertFree(tx, [userId]);
    await assertNoLobby(tx, userId);
    const seat = seats.some((s) => s.seat === 0) ? 1 : 0;
    await tx.duelParticipant.create({ data: { room_id: room.id, user_id: userId, seat } });
  });
  return broadcastDuel({ code }, deps);
}

/** The host leaving hands the room to whoever is left; the last one out closes it. */
export async function leaveLobby(userId: string, code: string, deps: DuelDeps): Promise<void> {
  const changed = await prisma.$transaction(async (tx) => {
    const room = mustExist(await lockRoom(tx, { code }));
    if (room.status !== 'WAITING') throw new DomainError('ROOM_CLOSED', 'The duel has started; resign instead', 409);
    const gone = await tx.duelParticipant.deleteMany({ where: { room_id: room.id, user_id: userId } });
    if (gone.count === 0) return false;
    const heir = await tx.duelParticipant.findFirst({ where: { room_id: room.id } });
    await tx.duelRoom.update({
      where: { id: room.id },
      data: heir
        ? { creator_id: heir.user_id }
        : { status: 'CANCELLED', end_reason: 'CANCELLED', ended_at: now() },
    });
    return true;
  });
  if (changed) await broadcastDuel({ code }, deps);
}

export async function leaveLobbies(userId: string, deps: DuelDeps): Promise<void> {
  const open = await prisma.duelRoom.findMany({
    where: { status: 'WAITING', participants: { some: { user_id: userId } } },
    select: { code: true },
  });
  for (const { code } of open) {
    await leaveLobby(userId, code, deps).catch((err: unknown) => {
      if (!(err instanceof DomainError)) throw err; // it started or closed in the meantime
    });
  }
}

// ── Start ───────────────────────────────────────────────────────────────────────────────────────

/**
 * A random published problem neither player has solved. When both have exhausted the tier it falls
 * back to one they have not duelled on recently, because refusing to start is worse than a repeat.
 */
export async function pickProblem(tx: Tx, userIds: string[], difficulty: Difficulty): Promise<string> {
  const pool = await tx.problem.findMany({
    where: { difficulty, is_published: true, test_cases: { some: {} } },
    select: {
      id: true,
      solved_by: { where: { user_id: { in: userIds } }, select: { user_id: true } },
      duels: {
        where: { participants: { some: { user_id: { in: userIds } } } },
        orderBy: { created_at: 'desc' },
        take: 1,
        select: { created_at: true },
      },
    },
  });
  if (pool.length === 0) throw new DomainError('NO_PROBLEMS', `There are no published ${difficulty} problems yet`, 409);
  const lastSeen = (p: (typeof pool)[number]) => p.duels[0]?.created_at.getTime() ?? 0;
  const fresh = pool.filter((p) => p.solved_by.length === 0);
  // Among unsolved problems, prefer ones this pair has never met in a duel at all.
  const unseen = fresh.filter((p) => lastSeen(p) === 0);
  const candidates = unseen.length ? unseen : fresh.length ? fresh : [...pool].sort((a, b) => lastSeen(a) - lastSeen(b)).slice(0, 3);
  return candidates[randomInt(candidates.length)]!.id;
}

/** Stops two accounts from trading rated wins: past the daily cap the duel still runs, unrated. */
async function ratedAllowed(tx: Tx, [a, b]: string[]): Promise<boolean> {
  const n = await tx.matchHistory.count({
    where: { user_id: a, opponent_id: b, rated: true, created_at: { gt: new Date(Date.now() - 86_400_000) } },
  });
  return n < LIMITS.ratedPairPerDay;
}

function clockFor(durationMins: number, countdownMs: number) {
  const started_at = new Date(Date.now() + countdownMs);
  return { started_at, ends_at: new Date(started_at.getTime() + durationMins * 60_000) };
}

export async function startLobby(userId: string, code: string, deps: DuelDeps): Promise<DuelView> {
  const season = await ensureSeason();
  const room = await prisma.$transaction(async (tx) => {
    const r = mustExist(await lockRoom(tx, { code }));
    if (r.creator_id !== userId) throw new DomainError('FORBIDDEN', 'Only the host can start the duel', 403);
    if (r.status !== 'WAITING') throw new DomainError('ROOM_CLOSED', 'That duel has already started', 409);
    const ids = (await tx.duelParticipant.findMany({ where: { room_id: r.id } })).map((p) => p.user_id);
    if (ids.length !== 2) throw new DomainError('CONFLICT', 'Waiting for a second player', 409);
    await assertFree(tx, ids);
    return tx.duelRoom.update({
      where: { id: r.id },
      data: {
        status: 'ONGOING',
        problem_id: await pickProblem(tx, ids, r.difficulty),
        rated: r.rated && (await ratedAllowed(tx, ids)),
        season_id: season.id,
        ...clockFor(r.duration_mins, LIMITS.countdownMs),
      },
    });
  });
  await deps.scheduleClock?.({ id: room.id, started_at: room.started_at!, ends_at: room.ends_at! });
  return broadcastDuel({ id: room.id }, deps);
}

/** Creates a running duel directly; used by matchmaking and rematches. */
export async function createStartedDuel(
  playerIds: [string, string],
  opts: { rated: boolean; duration_mins: number; difficulty?: Difficulty; source: 'LOBBY' | 'MATCHMAKING'; countdownMs?: number },
  deps: DuelDeps,
): Promise<DuelRoom> {
  const season = await ensureSeason();
  for (const id of playerIds) await leaveLobbies(id, deps);
  const room = await prisma.$transaction(async (tx) => {
    await assertFree(tx, playerIds);
    const users = await tx.user.findMany({ where: { id: { in: playerIds } }, select: { rating: true } });
    if (users.length !== 2) throw new DomainError('CONFLICT', 'A player is unavailable', 409);
    const difficulty = opts.difficulty ?? difficultyForRating((users[0]!.rating + users[1]!.rating) / 2);
    return insertRoom(tx, {
      difficulty,
      duration_mins: opts.duration_mins,
      status: 'ONGOING',
      source: opts.source,
      rated: opts.rated && (await ratedAllowed(tx, playerIds)),
      creator_id: playerIds[0],
      season_id: season.id,
      problem_id: await pickProblem(tx, playerIds, difficulty),
      ...clockFor(opts.duration_mins, opts.countdownMs ?? LIMITS.matchCountdownMs),
      participants: { create: playerIds.map((user_id, seat) => ({ user_id, seat })) },
    });
  });
  await deps.scheduleClock?.({ id: room.id, started_at: room.started_at!, ends_at: room.ends_at! });
  return room;
}

/**
 * Starts the run a player asked for: against a recording of someone near their rating, against their own,
 * or alone. If a recording they were offered is gone, they are told instead of getting something else.
 * It is a duel room with one seat taken, so the
 * countdown, the clock, submissions, reconnecting and the secrecy of the problem work as in any duel.
 */
export async function startRun(userId: string, want: StartRunInput, deps: DuelDeps): Promise<DuelView> {
  const { rating } = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { rating: true } });
  const difficulty = difficultyForRating(rating);
  const gone = () => new DomainError('CONFLICT', 'That recording is not available any more', 409);
  let ghost: Recording | null = null;
  if ('own' in want) ghost = await ownRecording(prisma, userId, want.own);
  else if (want.recording) {
    const near = await findRecordings(prisma, { id: userId, rating }, difficulty, 8);
    if (near.length === 0) throw gone();
    ghost = near[randomInt(near.length)]!;
  }
  // Only now that there is something to play.
  await leaveLobbies(userId, deps);
  const room = await prisma.$transaction(async (tx) => {
    // The room will refer to both people, which locks both rows. In id order, or two who race each other's
    // recordings at the same moment would wait for one another.
    await lockUsers(tx, [...new Set([userId, ghost?.user_id ?? userId])]);
    await assertFree(tx, [userId]);
    await assertNoLobby(tx, userId);
    // They may have said no, or left, since the recording was found.
    if (ghost && ghost.user_id !== userId && !(await tx.user.count({ where: { id: ghost.user_id, ghosts_allowed: true, is_banned: false } }))) throw gone();
    return insertRoom(tx, {
      solo: true, rated: false, allow_spectators: false, status: 'ONGOING', creator_id: userId,
      difficulty: ghost?.difficulty ?? difficulty,
      duration_mins: ghost?.duration_mins ?? LIMITS.soloMins,
      problem_id: ghost?.problem_id ?? (await pickProblem(tx, [userId], difficulty)),
      ghost_room_id: ghost?.room_id ?? null,
      ghost_user_id: ghost?.user_id ?? null,
      ...clockFor(ghost?.duration_mins ?? LIMITS.soloMins, LIMITS.countdownMs),
      participants: { create: { user_id: userId, seat: 0 } },
    });
  });
  await deps.scheduleClock?.({ id: room.id, started_at: room.started_at!, ends_at: room.ends_at!, solo: true, ghost_room_id: room.ghost_room_id });
  return getDuelView({ id: room.id }, deps.redis);
}

/**
 * Shows what the recording has done by now and ends the run if that decides it. Returns the milliseconds
 * until its next move, or null when there is none. Repeating it is harmless.
 */
export async function playGhost(roomId: string, deps: DuelDeps): Promise<number | null> {
  // Taken first: a move that falls due while this runs has not been shown yet, so it is still the next one.
  const at = Date.now();
  if ((await settleDuel(roomId, deps)) !== 'pending') return null;
  const room = await prisma.duelRoom.findUnique({ where: { id: roomId } });
  const ghost = room && (await loadGhost(prisma, room));
  if (!room?.started_at || !ghost) return null;
  await broadcastDuel({ id: roomId }, deps);
  const next = nextGhostMove(ghost.moves, at - room.started_at.getTime());
  return next === null || next > room.duration_mins * 60_000 ? null : Math.max(0, room.started_at.getTime() + next - Date.now());
}

// ── Finish ──────────────────────────────────────────────────────────────────────────────────────

/**
 * Decides a running duel if it can be decided. Called after every verdict and when the clock runs
 * out, from any process, any number of times.
 *
 * The winner is whoever *submitted* the first accepted solution, not whoever's judging finished
 * first: a slower language or a busier worker must not cost anyone the duel. So an accepted
 * solution waits while the opponent still has an earlier submission in flight.
 *
 * A recording plays by the same rules. Its submissions join the list as far as time has come, placed by
 * how long after the start they were made.
 */
export async function settleDuel(roomId: string, deps: DuelDeps): Promise<'finished' | 'pending' | 'noop'> {
  const outcome = await prisma.$transaction(async (tx) => {
    const room = await lockRoom(tx, { id: roomId });
    if (!room || room.status !== 'ONGOING' || !room.ends_at) return 'noop' as const;
    const theirs = await tx.submission.findMany({
      where: { room_id: room.id, submitted_at: { lte: room.ends_at } },
      orderBy: [{ submitted_at: 'asc' }, { id: 'asc' }],
      select: { user_id: true, status: true, submitted_at: true },
    });
    const over = now() >= room.ends_at;
    const elapsed = (d: Date) => d.getTime() - room.started_at!.getTime();
    let subs: { by: string | null; status: SubmissionStatus }[] = theirs.map((s) => ({ by: s.user_id, status: s.status }));
    const ghost = room.solo ? await loadGhost(tx, room) : null;
    if (ghost) {
      // Once the player is done or the time is up nobody has to wait for a verdict that is known already.
      const closing = over || theirs.some((s) => s.status === 'accepted');
      const due = Math.min(elapsed(now()), elapsed(room.ends_at));
      const moves = closing ? ghost.moves.filter((m) => m.submitted_ms <= due) : ghostUntil(ghost.moves, due);
      subs = [...theirs.map((s) => ({ at: elapsed(s.submitted_at), by: s.user_id, status: s.status })), ...moves.map((m) => ({ at: m.submitted_ms, by: GHOST_ID, status: m.status }))]
        .sort((x, y) => x.at - y.at); // stable, so the player wins a tie
    }
    const inFlight = (s: SubmissionStatus) => (IN_FLIGHT_STATUSES as readonly string[]).includes(s);
    const first = subs.findIndex((s) => s.status === 'accepted');
    if (first >= 0) {
      const winner = subs[first]!.by!;
      if (subs.slice(0, first).some((s) => inFlight(s.status) && s.by !== winner)) return 'pending' as const;
      await finish(tx, room, winner === GHOST_ID ? null : winner, 'SOLVED');
      return 'finished' as const;
    }
    if (!over || subs.some((s) => inFlight(s.status))) return 'pending' as const;
    await finish(tx, room, null, 'TIMEOUT');
    return 'finished' as const;
  });
  if (outcome === 'finished') await afterFinish(roomId, deps);
  return outcome;
}

async function afterFinish(roomId: string, deps: DuelDeps) {
  const view = await broadcastDuel({ id: roomId }, deps);
  const outdated = staleAfterDuel(view.players.map((p) => p.username));
  const drop = () => {
    deps.onStale?.(outdated);
    announceStale(deps.redis, outdated);
  };
  drop();
  if (!view.solo) duelsFinished.inc({ reason: view.end_reason ?? 'unknown' });
  await deps.onFinished?.(roomId);
  drop(); // profiles show achievements too
}

async function concede(code: string, reason: 'RESIGNATION' | 'ABANDONED', pickLoser: (room: DuelRoom, ids: string[], tx: Tx) => Promise<string>, deps: DuelDeps) {
  const id = await prisma.$transaction(async (tx) => {
    const room = mustExist(await lockRoom(tx, { code }));
    if (room.status !== 'ONGOING') throw new DomainError('DUEL_NOT_RUNNING', 'This duel is not running', 409);
    const ids = (await tx.duelParticipant.findMany({ where: { room_id: room.id } })).map((p) => p.user_id);
    const loser = await pickLoser(room, ids, tx);
    const winner = ids.find((i) => i !== loser) ?? null;
    if (reason === 'RESIGNATION') await tx.duelEvent.create({ data: { room_id: room.id, user_id: loser, type: 'resigned' } });
    await finish(tx, room, winner, reason);
    return room.id;
  });
  await afterFinish(id, deps);
}

const notPlaying = () => new DomainError('NOT_PARTICIPANT', 'You are not playing in this duel', 403);

export function resignDuel(userId: string, code: string, deps: DuelDeps): Promise<void> {
  return concede(code, 'RESIGNATION', async (_room, ids) => {
    if (!ids.includes(userId)) throw notPlaying();
    return userId;
  }, deps);
}

/**
 * Lets a player take the win once the opponent has been gone for `LIMITS.claimAfterMs`.
 *
 * Leaving does not undo a submission, so the claim has to wait while one could still decide the duel,
 * as `settleDuel` does. The wait is bounded: a judge that never answers must not hold a player here.
 */
export function claimDuel(userId: string, code: string, deps: DuelDeps): Promise<void> {
  return concede(code, 'ABANDONED', async (room, ids, tx) => {
    if (!ids.includes(userId)) throw notPlaying();
    if (room.solo) throw new DomainError('CONFLICT', 'There is nobody to claim the win from', 409);
    const opponent = ids.find((i) => i !== userId)!;
    const seen = (await getPresence(deps.redis, room.id)).get(opponent);
    // Someone who never showed up counts as gone since the start.
    const goneSince = seen ? (seen.connected ? Infinity : seen.since) : room.started_at!.getTime();
    if (Date.now() - Math.max(goneSince, room.started_at!.getTime()) < LIMITS.claimAfterMs) {
      throw new DomainError('CONFLICT', 'Your opponent is still here, or has not been gone long enough', 409);
    }
    const deciding = await tx.submission.findFirst({
      where: {
        room_id: room.id,
        OR: [
          { user_id: opponent, status: 'accepted' }, // theirs, unless something before it is accepted too
          { user_id: opponent, status: { in: [...IN_FLIGHT_STATUSES] }, submitted_at: { gt: new Date(Date.now() - LIMITS.claimVerdictWaitMs) } },
        ],
      },
      select: { id: true },
    });
    if (deciding) throw new DomainError('CONFLICT', 'A submission is still being judged. If it does not decide the duel, you can claim the win', 409);
    return opponent;
  }, deps);
}

/** Second offer starts the duel. The room lock makes simultaneous clicks create one rematch, not two. */
export async function requestRematch(userId: string, code: string, deps: DuelDeps): Promise<DuelView> {
  const room = await prisma.duelRoom.findUnique({ where: { code }, include: { participants: { orderBy: { seat: 'asc' } } } });
  if (!room) throw new DomainError('NOT_FOUND', 'That duel room does not exist', 404);
  const ids = room.participants.map((p) => p.user_id);
  if (!ids.includes(userId)) throw notPlaying();
  if (room.status !== 'FINISHED') throw new DomainError('CONFLICT', 'The duel is still running', 409);
  if (room.solo) throw new DomainError('CONFLICT', 'There is nobody to ask for a rematch', 409);
  if (room.rematch_code) return getDuelView({ code }, deps.redis);
  const offers = await offerRematch(deps.redis, room.id, userId);
  if (ids.length === 2 && ids.every((i) => offers.includes(i))) {
    const claimed = await prisma.duelRoom.updateMany({ where: { id: room.id, rematch_code: null }, data: { rematch_code: CREATING } });
    // Someone else is creating it and will broadcast; our older view could overwrite theirs on clients.
    if (claimed.count === 0) return getDuelView({ code }, deps.redis);
    try {
      const next = await createStartedDuel([ids[1]!, ids[0]!], {
        rated: room.rated, duration_mins: room.duration_mins, difficulty: room.difficulty, source: room.source,
      }, deps);
      await prisma.duelRoom.update({ where: { id: room.id }, data: { rematch_code: next.code } });
    } catch (err) {
      await prisma.duelRoom.update({ where: { id: room.id }, data: { rematch_code: null } });
      throw err;
    }
  }
  return broadcastDuel({ code }, deps);
}

/** Writes the result. The caller holds the room lock and has checked the status. */
async function finish(tx: Tx, room: DuelRoom, winnerId: string | null, reason: DuelEndReason): Promise<void> {
  const endedAt = now();
  const players = await tx.duelParticipant.findMany({ where: { room_id: room.id }, orderBy: { seat: 'asc' } });
  await tx.duelRoom.update({
    where: { id: room.id },
    data: { status: 'FINISHED', winner_id: winnerId, end_reason: reason, ended_at: endedAt },
  });
  // A run changes nothing about anyone: no rating, standing, record or achievement.
  if (room.solo || players.length !== 2) return;
  // The season that is open now, not the one the duel began in: closed standings are final.
  const season_id = await holdSeason(tx);
  const ids = players.map((p) => p.user_id) as [string, string];
  await lockUsers(tx, ids);
  const users = await tx.user.findMany({ where: { id: { in: ids } } });
  const [a, b] = ids.map((id) => users.find((u) => u.id === id)!) as [(typeof users)[0], (typeof users)[0]];
  const before = [a, b].map(
    (u): RatingState => ({ rating: u.rating, rd: u.rating_deviation, vol: u.volatility }),
  ) as [RatingState, RatingState];
  const score = winnerId === null ? 0.5 : winnerId === a.id ? 1 : 0;
  const after = room.rated
    ? rateDuel(decayRd(before[0], a.last_rated_at, endedAt), decayRd(before[1], b.last_rated_at, endedAt), score)
    : before;

  for (const [i, user] of [a, b].entries()) {
    const other = i === 0 ? b : a;
    const result = winnerId === null ? 'tie' : winnerId === user.id ? 'win' : 'loss';
    const next = after[i]!;
    const newRating = Math.round(next.rating);
    await tx.matchHistory.create({
      data: {
        user_id: user.id, opponent_id: other.id, room_id: room.id, season_id, result, rated: room.rated,
        elo_change: newRating - Math.round(user.rating), new_elo: newRating, created_at: endedAt,
      },
    });
    if (!room.rated) continue;
    const peak = Math.max(user.peak_rating, next.rating);
    await tx.user.update({
      where: { id: user.id },
      data: { rating: next.rating, rating_deviation: next.rd, volatility: next.vol, peak_rating: peak, last_rated_at: endedAt },
    });
    if (!season_id) continue;
    const tally = { wins: +(result === 'win'), losses: +(result === 'loss'), draws: +(result === 'tie') };
    const standing = await tx.seasonStanding.findUnique({
      where: { season_id_user_id: { season_id, user_id: user.id } },
    });
    await tx.seasonStanding.upsert({
      where: { season_id_user_id: { season_id, user_id: user.id } },
      create: { season_id, user_id: user.id, rating: next.rating, peak_rating: next.rating, ...tally },
      update: {
        rating: next.rating,
        peak_rating: Math.max(standing?.peak_rating ?? 0, next.rating),
        wins: { increment: tally.wins }, losses: { increment: tally.losses }, draws: { increment: tally.draws },
      },
    });
  }
}
