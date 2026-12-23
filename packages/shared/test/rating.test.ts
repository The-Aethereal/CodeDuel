import { describe, expect, it } from 'vitest';
import { decayRd, newRating, rate, rateDuel, RATING_BASE, seasonSoftReset, tierFor, winProbability } from '../src';

describe('glicko-2', () => {
  it("matches the worked example in Glickman's paper", () => {
    // The paper centres on 1500; shift by our base because only differences matter.
    const s = RATING_BASE - 1500;
    const r = rate({ rating: 1500 + s, rd: 200, vol: 0.06 }, [
      { opponent: { rating: 1400 + s, rd: 30 }, score: 1 },
      { opponent: { rating: 1550 + s, rd: 100 }, score: 0 },
      { opponent: { rating: 1700 + s, rd: 300 }, score: 0 },
    ]);
    expect(r.rating - s).toBeCloseTo(1464.06, 1);
    expect(r.rd).toBeCloseTo(151.52, 1);
    expect(r.vol).toBeCloseTo(0.05999, 4);
  });

  it('is symmetric for equal players and neutral for a draw', () => {
    const [w, l] = rateDuel(newRating(), newRating(), 1);
    expect(w.rating - RATING_BASE).toBeCloseTo(RATING_BASE - l.rating, 6);
    const [d1, d2] = rateDuel(newRating(), newRating(), 0.5);
    expect(d1.rating).toBeCloseTo(RATING_BASE, 6);
    expect(d2.rd).toBeLessThan(350);
  });

  it('moves established players less than new ones', () => {
    const veteran = { rating: 1500, rd: 50, vol: 0.06 };
    const rookie = { rating: 1500, rd: 350, vol: 0.06 };
    const [v, r] = rateDuel(veteran, rookie, 0);
    expect(1500 - v.rating).toBeLessThan(r.rating - 1500);
  });

  it('decays confidence only after a day away, capped at the maximum', () => {
    const now = new Date('2026-06-01T00:00:00Z');
    const s = { rating: 1500, rd: 50, vol: 0.06 };
    expect(decayRd(s, new Date('2026-05-31T12:00:00Z'), now).rd).toBe(50);
    expect(decayRd(s, new Date('2026-05-01T00:00:00Z'), now).rd).toBeGreaterThan(50);
    expect(decayRd(s, new Date('2000-01-01T00:00:00Z'), now).rd).toBe(350);
  });

  it('soft-resets towards the centre', () => {
    expect(seasonSoftReset({ rating: 1600, rd: 50, vol: 0.06 })).toMatchObject({ rating: 1500, rd: 120 });
  });

  it('gives sane probabilities and tiers', () => {
    expect(winProbability({ rating: 1500, rd: 50 }, { rating: 1500, rd: 50 })).toBeCloseTo(0.5);
    expect(winProbability({ rating: 1900, rd: 50 }, { rating: 1500, rd: 50 })).toBeGreaterThan(0.85);
    expect(tierFor(1299).id).toBe('foil');
    expect(tierFor(-5).id).toBe('novice');
  });
});
