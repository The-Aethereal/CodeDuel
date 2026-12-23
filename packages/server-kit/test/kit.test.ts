import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

vi.mock('@codeduel/database', () => ({ prisma: {} }));
const { parseEnv, phaseOf, streaks } = await import('../src');

const day = (s: string) => new Date(`${s}T12:00:00Z`);

describe('streaks', () => {
  const now = day('2026-03-10');
  it('counts consecutive UTC days and survives until the end of the next day', () => {
    expect(streaks([day('2026-03-10'), day('2026-03-09'), day('2026-03-09'), day('2026-03-07')], now)).toEqual({ current: 2, best: 2 });
    expect(streaks([day('2026-03-09'), day('2026-03-08')], now).current).toBe(2);
    expect(streaks([day('2026-03-08'), day('2026-03-07'), day('2026-03-06')], now)).toEqual({ current: 0, best: 3 });
  });
  it('handles no activity', () => expect(streaks([], now)).toEqual({ current: 0, best: 0 }));
});

describe('phaseOf', () => {
  const now = new Date();
  it('derives the countdown from a start time in the future', () => {
    expect(phaseOf({ status: 'ONGOING', started_at: new Date(now.getTime() + 1) }, now)).toBe('countdown');
    expect(phaseOf({ status: 'ONGOING', started_at: now }, now)).toBe('live');
    expect(phaseOf({ status: 'WAITING', started_at: null }, now)).toBe('lobby');
  });
});

describe('parseEnv', () => {
  it('treats empty strings as unset and names what is wrong', () => {
    vi.stubEnv('KIT_A', '');
    expect(parseEnv(z.object({ KIT_A: z.string().default('fallback') })).KIT_A).toBe('fallback');
    expect(() => parseEnv(z.object({ KIT_A: z.string() }))).toThrow(/KIT_A/);
  });
});
