import type { DuelRecap } from '@codeduel/shared';
import { formatElapsed } from '@/lib/format';

/** A run has one player. The recording is named, and always as a recording. */
function runHeadline(recap: DuelRecap): { title: string; reason: string } {
  const me = recap.players.find((p) => !p.ghost)!;
  const ghost = recap.players.find((p) => p.ghost);
  const against = ghost ? `${ghost.id === me.id || ghost.username === me.username ? 'their own' : `${ghost.username}\u2019s`} recording` : 'the clock';
  if (me.is_winner) return { title: `${me.username} beat ${against}`, reason: `Accepted solution, submitted after ${formatElapsed(me.solved_at_ms ?? recap.elapsed_ms)}.` };
  const reason = recap.end_reason === 'SOLVED' ? 'The recording had its accepted solution first.' : recap.end_reason === 'RESIGNATION' ? `Stopped after ${formatElapsed(recap.elapsed_ms)}.` : 'Time ran out.';
  return { title: `${me.username} against ${against}`, reason };
}

/** Shared by the page, its metadata and the social image, so all three tell the same story. */
export function recapHeadline(recap: DuelRecap): { title: string; reason: string } {
  const winner = recap.players.find((p) => p.is_winner);
  const loser = recap.players.find((p) => p !== winner);
  if (recap.solo) return runHeadline(recap);
  if (!winner || !loser) {
    const [a, b] = recap.players;
    return { title: `${a?.username} and ${b?.username} drew`, reason: 'Time ran out before anyone passed every test.' };
  }
  const title = `${winner.username} beat ${loser.username}`;
  switch (recap.end_reason) {
    case 'SOLVED':
      return { title, reason: `First accepted solution, submitted after ${formatElapsed(winner.solved_at_ms ?? recap.elapsed_ms)}.` };
    case 'RESIGNATION':
      return { title, reason: `${loser.username} resigned after ${formatElapsed(recap.elapsed_ms)}.` };
    case 'ABANDONED':
      return { title, reason: `${loser.username} left and did not come back.` };
    default:
      return { title, reason: `Finished after ${formatElapsed(recap.elapsed_ms)}.` };
  }
}
