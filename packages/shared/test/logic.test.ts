import { describe, expect, it } from 'vitest';
import {
  compareFloats, compareLines, compareTokens, createRunSchema, effectiveLimits, loginSchema, pairQueue, passwordSchema,
  roomCodeSchema, signupSchema, type QueueEntry,
} from '../src';

describe('checkers', () => {
  it('lines: forgives trailing whitespace and CRLF, not layout', () => {
    expect(compareLines('1 2 \r\n3\n\n', '1 2\n3')).toBe(true);
    expect(compareLines('1 2 3', '1 2\n3')).toBe(false);
    expect(compareLines(' 1', '1')).toBe(false);
  });
  it('tokens: forgives layout, not extra or missing tokens', () => {
    expect(compareTokens('1\n2   3', '1 2 3')).toBe(true);
    expect(compareTokens('1 2', '1 2 3')).toBe(false);
    expect(compareTokens('', '  ')).toBe(true);
    expect(compareTokens('', '0')).toBe(false);
  });
  it('float: absolute or relative tolerance, and never NaN, Infinity or hex', () => {
    expect(compareFloats('0.3333333', '0.33333333', 1e-6)).toBe(true);
    expect(compareFloats('1000000.5', '1000000', 1e-6)).toBe(true);
    expect(compareFloats('0.34', '0.33', 1e-6)).toBe(false);
    for (const bad of ['nan', 'NaN', 'Infinity', '0x1', '']) expect(compareFloats(bad, '1', 1)).toBe(false);
    expect(compareFloats('YES 1.0', 'YES 1', 1e-9)).toBe(true);
  });
});

describe('matchmaking', () => {
  const now = 1_000_000;
  const e = (userId: string, rating: number, waited: number): QueueEntry => ({
    userId, rating, rd: 80, joinedAt: now - waited * 1000,
  });
  it('pairs the closest ratings inside both windows', () => {
    const pairs = pairQueue([e('a', 1500, 5), e('b', 1590, 4), e('c', 1510, 3)], now);
    expect(pairs.map((p) => p.map((x) => x.userId))).toEqual([['a', 'c']]);
  });
  it('does not drag a fresh arrival into a lopsided match', () => {
    expect(pairQueue([e('old', 1200, 600), e('new', 1900, 0)], now)).toHaveLength(0);
    expect(pairQueue([e('old', 1200, 600), e('new', 1900, 90)], now)).toHaveLength(1);
  });
  it('never pairs a player twice and honours vetoes', () => {
    const q = [e('a', 1500, 9), e('b', 1500, 8), e('c', 1500, 7)];
    expect(pairQueue(q, now)).toHaveLength(1);
    expect(pairQueue(q.slice(0, 2), now, () => false)).toHaveLength(0);
  });
});

describe('request schemas', () => {
  it('normalises emails and room codes', () => {
    expect(signupSchema.parse({ email: 'A@Ex.com', username: 'blade_1', password: 'longenough' }).email).toBe('a@ex.com');
    expect(roomCodeSchema.parse(' ab12cd ')).toBe('AB12CD');
  });
  it('refuses passwords bcrypt would truncate', () => {
    expect(passwordSchema.safeParse('é'.repeat(37)).success).toBe(false);
    expect(loginSchema.safeParse({ identifier: '', password: 'x' }).success).toBe(false);
  });
  it('applies run defaults per mode', () => {
    const code = { language: 'python', source: 'print(1)' } as const;
    const r = createRunSchema.parse({ mode: 'stress', ...code, brute: code, generator: code });
    expect(r.mode === 'stress' && r.rounds).toBe(50);
    expect(createRunSchema.safeParse({ mode: 'samples', ...code }).success).toBe(false);
  });
  it('scales limits per language', () => {
    expect(effectiveLimits('python', { time_limit_ms: 1000, memory_limit_mb: 256 })).toEqual({ timeMs: 3000, memoryMb: 272 });
  });
});
