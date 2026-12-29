import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

vi.mock('@codeduel/database', () => ({ prisma: {} }));
const { parseEnv, phaseOf } = await import('../src');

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
