import { prisma, type DuelStatus } from '@codeduel/database';
import { DomainError } from '@codeduel/server-kit';

/** Whether a user is playing in the duel; throws when they are not even allowed to look at it. */
export async function assertCanView(code: string, userId: string | undefined): Promise<'player' | 'spectator'> {
  const room = await prisma.duelRoom.findUnique({
    where: { code },
    select: { id: true, status: true, allow_spectators: true, problem_id: true, participants: { select: { user_id: true } } },
  });
  if (!room) throw new DomainError('NOT_FOUND', 'That duel room does not exist', 404);
  if (room.status === 'FINISHED') await assertCourseOpen(userId, room);
  if (room.participants.some((p) => p.user_id === userId)) return 'player';
  const joinable = room.status === 'WAITING' && room.participants.length < 2;
  if (joinable || room.allow_spectators || room.status === 'FINISHED') return 'spectator';
  throw new DomainError('FORBIDDEN', 'This duel is private', 403);
}

/** The duel a user is currently playing. During the countdown `live` is false and its problem is secret. */
export async function runningDuelOf(userId: string) {
  const room = await prisma.duelRoom.findFirst({
    where: { status: 'ONGOING', participants: { some: { user_id: userId } } },
    select: { id: true, code: true, problem_id: true, started_at: true, ends_at: true, solo: true },
  });
  if (!room) return null;
  const now = new Date();
  return { ...room, live: room.started_at! <= now, over: room.ends_at! < now };
}

/**
 * Whether anything that gives a solution away must stay closed to this player: editorials, and the code
 * in recaps and replays. During the countdown that is everything, because locking only the right problem
 * would reveal which one it is.
 */
export async function solutionLocked(userId: string | undefined, problemId: string | null): Promise<boolean> {
  const duel = userId ? await runningDuelOf(userId) : null;
  return duel !== null && (!duel.live || duel.problem_id === problemId);
}

/**
 * Keeps even the course of a finished duel from someone racing a recording on the same problem: the
 * recorded duel would tell them when it is going to be solved.
 *
 * Whoever is signed out could be that person, and our own web server asks signed out for the page they
 * open. So for as long as somebody races a recording, its duel is for signed-in readers only.
 */
export async function assertCourseOpen(userId: string | undefined, room: { id: string; problem_id: string | null }): Promise<void> {
  if (!userId) {
    const raced = await prisma.duelRoom.count({ where: { ghost_room_id: room.id, status: 'ONGOING' } });
    if (raced) throw new DomainError('LOCKED', 'Somebody is racing this recording right now. Sign in to see it', 403);
    return;
  }
  if ((await racedProblemOf(userId)) === room.problem_id && room.problem_id !== null) throw new DomainError('LOCKED', 'This opens again once your run is over', 403);
}

/** The problem of the run a player is in the middle of. Null in a countdown, when they cannot know it yet. */
export async function racedProblemOf(userId: string): Promise<string | null> {
  const duel = await runningDuelOf(userId);
  return duel?.solo && duel.live ? duel.problem_id : null;
}

export const OPEN_STATUSES = ['WAITING', 'ONGOING'] satisfies DuelStatus[];
