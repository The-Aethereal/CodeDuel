import { prisma } from '@codeduel/database';
import { rooms, type AchievementId } from '@codeduel/shared';
import type { Publish } from './publisher';

const dayOf = (d: Date) => Math.floor(d.getTime() / 86_400_000);

async function grant(userId: string, ids: AchievementId[], publish: Publish) {
  for (const id of ids) {
    const { count } = await prisma.userAchievement.createMany({
      data: { user_id: userId, achievement_id: id },
      skipDuplicates: true,
    });
    if (count) publish(rooms.user(userId), 'achievement:earned', { id });
  }
}

/** Current run of consecutive UTC days with a first solve, ending today or yesterday, and the best ever. */
export function streaks(dates: Date[], now = new Date()): { current: number; best: number } {
  const days = [...new Set(dates.map(dayOf))].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  let prev = NaN;
  for (const d of days) {
    run = d === prev + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return { current: dayOf(now) - prev <= 1 ? run : 0, best };
}

export async function awardForSolve(userId: string, publish: Publish): Promise<void> {
  const [solved, languages] = await Promise.all([
    prisma.solvedProblem.findMany({ where: { user_id: userId }, select: { solved_at: true } }),
    prisma.submission.findMany({ where: { user_id: userId, status: 'accepted' }, distinct: ['language'], select: { language: true } }),
  ]);
  const earned: AchievementId[] = [];
  if (solved.length >= 1) earned.push('first_blood');
  if (solved.length >= 10) earned.push('ten_solved');
  if (solved.length >= 50) earned.push('fifty_solved');
  if (languages.length >= 3) earned.push('polyglot');
  if (streaks(solved.map((s) => s.solved_at)).best >= 7) earned.push('week_streak');
  await grant(userId, earned, publish);
}

export async function awardForDuel(roomId: string, publish: Publish): Promise<void> {
  const room = await prisma.duelRoom.findUnique({
    where: { id: roomId },
    include: { match_histories: true, submissions: { select: { user_id: true } } },
  });
  if (!room?.winner_id || room.solo) return; // these are for duels between people
  const winner = room.winner_id;
  const recent = await prisma.matchHistory.findMany({
    where: { user_id: winner },
    orderBy: { created_at: 'desc' },
    take: 200,
    select: { result: true },
  });
  const wins = recent.filter((m) => m.result === 'win').length;
  const earned: AchievementId[] = ['first_win'];
  if (wins >= 10) earned.push('ten_wins');
  if (recent.length >= 5 && recent.slice(0, 5).every((m) => m.result === 'win')) earned.push('win_streak_5');
  const mine = room.match_histories.find((m) => m.user_id === winner);
  const theirs = room.match_histories.find((m) => m.user_id !== winner);
  if (room.rated && mine && theirs && theirs.new_elo - theirs.elo_change - (mine.new_elo - mine.elo_change) >= 150) {
    earned.push('giant_slayer');
  }
  if (room.end_reason === 'SOLVED') {
    if (room.ended_at!.getTime() - room.started_at!.getTime() < 180_000) earned.push('speedrun');
    if (room.submissions.filter((s) => s.user_id === winner).length === 1) earned.push('one_shot');
  }
  await grant(winner, earned, publish);
}
