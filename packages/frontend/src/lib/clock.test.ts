import { describe, expect, it } from 'vitest';
import { estimateOffset } from './clock';

const sample = (offset: number, rtt: number, sentAt = 1000, skew = 0) => ({
  sentAt,
  receivedAt: sentAt + rtt,
  serverNow: sentAt + rtt / 2 + offset + skew,
});

describe('estimateOffset', () => {
  it('returns null without samples', () => expect(estimateOffset([])).toBeNull());
  it('recovers a constant offset', () => {
    expect(estimateOffset([sample(2500, 40), sample(2500, 60), sample(2500, 80)])).toBe(2500);
  });
  it('ignores slow samples whose halves are lopsided', () => {
    const good = [sample(-300, 20), sample(-300, 24), sample(-300, 22)];
    const bad = [sample(-300, 900, 1000, 400), sample(-300, 1200, 1000, -500)];
    expect(estimateOffset([...bad, ...good])).toBe(-300);
  });
});
