import { type DuelRoom, type Prisma, prisma, type Difficulty } from '@codeduel/database';
import { GHOST_ID, IN_FLIGHT_STATUSES, type SubmissionStatus } from '@codeduel/shared';
import { DomainError } from './errors';

type Db = Prisma.TransactionClient;

/** One submission of a recording, in milliseconds since the recorded duel began. */
export interface GhostMove {
  id: string;
  submitted_ms: number;
  judged_ms: number;
  status: SubmissionStatus;
  passed_tests: number;
  total_tests: number;
}
export interface Ghost {
  id: typeof GHOST_ID;
  user: { id: string; username: string; rating: number; rating_deviation: number };
  room_id: string;
  recorded_at: Date;
  moves: GhostMove[];
}

/**
 * The recording a run is played against. It is read from the submissions of the recorded duel and never
 * copied, so there is one truth about what happened. Null for a run on one's own, and when the recorded
 * duel is gone.
 */
export async function loadGhost(db: Db, room: Pick<DuelRoom, 'ghost_room_id' | 'ghost_user_id'>): Promise<Ghost | null> {
  if (!room.ghost_room_id || !room.ghost_user_id) return null;
  const [recorded, user] = await Promise.all([
    db.duelRoom.findUnique({
      where: { id: room.ghost_room_id },
      select: {
        id: true, started_at: true,
        submissions: {
          where: { user_id: room.ghost_user_id, status: { notIn: [...IN_FLIGHT_STATUSES, 'system_error'] } },
          orderBy: [{ submitted_at: 'asc' }, { id: 'asc' }],
          select: { id: true, submitted_at: true, judged_at: true, status: true, passed_tests: true, total_tests: true },
        },
      },
    }),
    db.user.findUnique({ where: { id: room.ghost_user_id }, select: { id: true, username: true, rating: true, rating_deviation: true } }),
  ]);
  if (!recorded?.started_at || !user) return null;
  const start = recorded.started_at.getTime();
  return {
    id: GHOST_ID, user, room_id: recorded.id, recorded_at: recorded.started_at,
    moves: recorded.submissions.map(({ submitted_at, judged_at, ...s }) => {
      const submitted_ms = Math.max(0, submitted_at.getTime() - start);
      return { ...s, submitted_ms, judged_ms: Math.max(submitted_ms, (judged_at ?? submitted_at).getTime() - start) };
    }),
  };
}

/**
 * What the recording had done after `elapsed` milliseconds. Later submissions do not exist yet, and one
 * that was still being judged then is still being judged now. Everything players are told about a running
 * ghost goes through here, which is what keeps its future on the server.
 */
export const ghostUntil = (moves: GhostMove[], elapsed: number): GhostMove[] =>
  moves.filter((m) => m.submitted_ms <= elapsed).map((m) => (m.judged_ms <= elapsed ? m : { ...m, status: 'running', passed_tests: 0 }));

/** When the picture changes next, or null when the recording has nothing more to show. */
export function nextGhostMove(moves: Pick<GhostMove, 'submitted_ms' | 'judged_ms'>[], elapsed: number): number | null {
  const later = moves.flatMap((m) => [m.submitted_ms, m.judged_ms]).filter((ms) => ms > elapsed);
  return later.length ? Math.min(...later) : null;
}

export interface Recording { room_id: string; user_id: string; problem_id: string; difficulty: Difficulty; duration_mins: number }

/**
 * Recordings that would make a fair race for this player, closest rating first: a first solve, in a duel
 * or a run, of a problem they have neither tried nor met, against as many tests as the problem has
 * today, by someone who allows it.
 */
export function findRecordings(db: Db, player: { id: string; rating: number }, difficulty: Difficulty, limit: number): Promise<Recording[]> {
  return db.$queryRaw<Recording[]>`
    SELECT r.id AS room_id, u.id AS user_id, p.id AS problem_id, p.difficulty, r.duration_mins
    FROM duel_rooms r
    JOIN "Problem" p ON p.id = r.problem_id AND p.is_published AND p.difficulty = ${difficulty}::"Difficulty"
    JOIN "Submission" s ON s.room_id = r.id AND s.status = 'accepted'
    JOIN "User" u ON u.id = s.user_id AND u.ghosts_allowed AND NOT u.is_banned
    JOIN solved_problems first ON first.user_id = u.id AND first.problem_id = p.id AND first.solved_at >= r.started_at
    WHERE r.status = 'FINISHED' AND u.id <> ${player.id}::uuid
      AND s.total_tests = (SELECT count(*) FROM test_cases t WHERE t.problem_id = p.id)
      AND NOT EXISTS (SELECT 1 FROM solved_problems x WHERE x.user_id = ${player.id}::uuid AND x.problem_id = p.id)
      AND NOT EXISTS (SELECT 1 FROM "Submission" x WHERE x.user_id = ${player.id}::uuid AND x.problem_id = p.id)
      AND NOT EXISTS (SELECT 1 FROM duel_participants m JOIN duel_rooms mine ON mine.id = m.room_id
        WHERE m.user_id = ${player.id}::uuid AND mine.problem_id = p.id)
    GROUP BY r.id, u.id, p.id ORDER BY abs(u.rating - ${player.rating}), r.id LIMIT ${limit}`;
}

/** A player's own solve in one of their finished duels or runs, to race against themselves. */
export async function ownRecording(db: Db, userId: string, code: string): Promise<Recording> {
  const room = await db.duelRoom.findUnique({
    where: { code },
    select: {
      id: true, status: true, duration_mins: true, participants: { select: { user_id: true } },
      problem: { select: { id: true, difficulty: true, is_published: true, _count: { select: { test_cases: true } } } },
      submissions: { where: { user_id: userId, status: 'accepted' }, take: 1, select: { total_tests: true } },
    },
  });
  if (!room?.participants.some((p) => p.user_id === userId)) throw new DomainError('NOT_FOUND', 'You have no recording under that code', 404);
  if (room.status !== 'FINISHED' || !room.problem?.is_published || room.submissions.length === 0) {
    throw new DomainError('CONFLICT', 'You can race a recording of yours in which you solved the problem', 409);
  }
  if (room.submissions[0]!.total_tests !== room.problem._count.test_cases) throw new DomainError('CONFLICT', 'The tests of this problem have changed since your recording', 409);
  return { room_id: room.id, user_id: userId, problem_id: room.problem.id, difficulty: room.problem.difficulty, duration_mins: room.duration_mins };
}

/** For checks outside a transaction. */
export const hasRecordings = async (player: { id: string; rating: number }, difficulty: Difficulty) => (await findRecordings(prisma, player, difficulty, 1)).length > 0;
