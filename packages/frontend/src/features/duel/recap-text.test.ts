import type { DuelRecap } from '@codeduel/shared';
import { describe, expect, it } from 'vitest';
import { recapHeadline } from './recap-text';

const recap = (over: Partial<DuelRecap>, winner: number | null, solvedAt: number | null = null) =>
  ({
    end_reason: 'SOLVED',
    elapsed_ms: 501_000,
    ...over,
    players: ['touche_42', 'nullbyte'].map((username, i) => ({ username, is_winner: i === winner, solved_at_ms: i === winner ? solvedAt : null })),
  }) as DuelRecap;

describe('recapHeadline', () => {
  it('times a win by when it was submitted, not when the duel ended', () => {
    expect(recapHeadline(recap({}, 1, 498_000))).toEqual({
      title: 'nullbyte beat touche_42',
      reason: 'First accepted solution, submitted after 8:18.',
    });
  });

  it('calls a timeout a draw, whoever passed more tests', () => {
    const text = recapHeadline(recap({ end_reason: 'TIMEOUT' }, null));
    expect(text.title).toBe('touche_42 and nullbyte drew');
    expect(text.reason).not.toMatch(/ahead|level/);
  });

  it('names the player who gave up, not the winner', () => {
    expect(recapHeadline(recap({ end_reason: 'RESIGNATION' }, 0)).reason).toMatch(/^nullbyte resigned/);
    expect(recapHeadline(recap({ end_reason: 'ABANDONED' }, 0)).reason).toMatch(/^nullbyte left/);
  });
});
