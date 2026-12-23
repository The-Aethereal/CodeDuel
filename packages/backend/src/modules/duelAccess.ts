import { prisma, type DuelStatus } from '@codeduel/database';
import { DomainError } from '@codeduel/server-kit';

/** Whether a user is playing in the duel; throws when they are not even allowed to look at it. */
export async function assertCanView(code: string, userId: string | undefined): Promise<'player' | 'spectator'> {
  const room = await prisma.duelRoom.findUnique({
    where: { code },
    select: { status: true, allow_spectators: true, participants: { select: { user_id: true } } },
  });
  if (!room) throw new DomainError('NOT_FOUND', 'That duel room does not exist', 404);
  if (room.participants.some((p) => p.user_id === userId)) return 'player';
  const joinable = room.status === 'WAITING' && room.participants.length < 2;
  if (joinable || room.allow_spectators || room.status === 'FINISHED') return 'spectator';
  throw new DomainError('FORBIDDEN', 'This duel is private', 403);
}

/** The duel a user is currently playing. During the countdown `live` is false and its problem is secret. */
export async function runningDuelOf(userId: string) {
  const room = await prisma.duelRoom.findFirst({
    where: { status: 'ONGOING', participants: { some: { user_id: userId } } },
    select: { id: true, code: true, problem_id: true, started_at: true, ends_at: true },
  });
  if (!room) return null;
  const now = new Date();
  return { ...room, live: room.started_at! <= now, over: room.ends_at! < now };
}

export const OPEN_STATUSES = ['WAITING', 'ONGOING'] satisfies DuelStatus[];
