/**
 * Glicko-2 (Glickman, 2013), one duel per rating period, plus inactivity decay of confidence.
 * Ratings are displayed on a scale centred on 1200 to stay continuous with the original Elo ladder;
 * only differences between ratings matter to the maths, so the centre is cosmetic.
 */
export const RATING_BASE = 1200;
export const RD_MAX = 350;
export const RD_MIN = 45;
export const VOL_DEFAULT = 0.06;
export const PROVISIONAL_RD = 110;
const SCALE = 173.7178;
const TAU = 0.5;
const DAY_MS = 86_400_000;

export interface RatingState {
  rating: number;
  rd: number;
  vol: number;
}
export type Score = 0 | 0.5 | 1;

export const newRating = (): RatingState => ({ rating: RATING_BASE, rd: RD_MAX, vol: VOL_DEFAULT });

const g = (phi: number) => 1 / Math.sqrt(1 + (3 * phi * phi) / (Math.PI * Math.PI));
const E = (mu: number, muJ: number, phiJ: number) => 1 / (1 + Math.exp(-g(phiJ) * (mu - muJ)));

export function rate(
  player: RatingState,
  results: { opponent: Pick<RatingState, 'rating' | 'rd'>; score: Score }[],
): RatingState {
  const phi = player.rd / SCALE;
  if (results.length === 0) {
    return { ...player, rd: Math.min(RD_MAX, Math.hypot(phi, player.vol) * SCALE) };
  }
  const mu = (player.rating - RATING_BASE) / SCALE;
  let vInv = 0;
  let sum = 0;
  for (const { opponent, score } of results) {
    const muJ = (opponent.rating - RATING_BASE) / SCALE;
    const phiJ = opponent.rd / SCALE;
    const gj = g(phiJ);
    const e = E(mu, muJ, phiJ);
    vInv += gj * gj * e * (1 - e);
    sum += gj * (score - e);
  }
  const v = 1 / vInv;
  const delta = v * sum;

  // Illinois variant of regula falsi for the new volatility (step 5 of the paper).
  const a = Math.log(player.vol ** 2);
  const f = (x: number) => {
    const ex = Math.exp(x);
    const d = phi * phi + v + ex;
    return (ex * (delta * delta - d)) / (2 * d * d) - (x - a) / (TAU * TAU);
  };
  let A = a;
  let B: number;
  if (delta * delta > phi * phi + v) {
    B = Math.log(delta * delta - phi * phi - v);
  } else {
    let k = 1;
    while (f(a - k * TAU) < 0) k++;
    B = a - k * TAU;
  }
  let fA = f(A);
  let fB = f(B);
  for (let i = 0; i < 100 && Math.abs(B - A) > 1e-6; i++) {
    const C = A + ((A - B) * fA) / (fB - fA);
    const fC = f(C);
    if (fC * fB <= 0) {
      A = B;
      fA = fB;
    } else {
      fA /= 2;
    }
    B = C;
    fB = fC;
  }
  const vol = Math.exp(A / 2);
  const phiStar = Math.hypot(phi, vol);
  const phiNew = 1 / Math.sqrt(1 / (phiStar * phiStar) + 1 / v);
  return {
    rating: mu * SCALE + RATING_BASE + phiNew * phiNew * sum * SCALE,
    rd: Math.min(RD_MAX, phiNew * SCALE),
    vol,
  };
}

/** Confidence decays with time away: about 100 days takes an established player back to provisional. */
export function decayRd(state: RatingState, lastRatedAt: Date | null, now = new Date()): RatingState {
  if (!lastRatedAt) return state;
  const days = Math.max(0, (now.getTime() - lastRatedAt.getTime()) / DAY_MS);
  if (days < 1) return state;
  const cPerDay = 100 / 10; // sqrt(100 days) * 10 = 100 rating points of added deviation
  return { ...state, rd: Math.min(RD_MAX, Math.sqrt(state.rd ** 2 + cPerDay ** 2 * days)) };
}

export function rateDuel(a: RatingState, b: RatingState, scoreA: Score): [RatingState, RatingState] {
  const clamp = (s: RatingState): RatingState => ({
    rating: Math.max(100, s.rating),
    rd: Math.max(RD_MIN, s.rd),
    vol: s.vol,
  });
  return [
    clamp(rate(a, [{ opponent: b, score: scoreA }])),
    clamp(rate(b, [{ opponent: a, score: (1 - scoreA) as Score }])),
  ];
}

export function winProbability(a: Pick<RatingState, 'rating' | 'rd'>, b: Pick<RatingState, 'rating' | 'rd'>) {
  const phi = Math.hypot(a.rd, b.rd) / SCALE;
  return 1 / (1 + Math.exp((-g(phi) * (a.rating - b.rating)) / SCALE));
}

/** Start of a new season: pull ratings a quarter of the way to the centre and loosen confidence. */
export function seasonSoftReset(s: RatingState): RatingState {
  return {
    rating: RATING_BASE + (s.rating - RATING_BASE) * 0.75,
    rd: Math.min(RD_MAX, Math.max(s.rd, 120)),
    vol: s.vol,
  };
}

export const TIERS = [
  { id: 'novice', name: 'Novice', min: 0 },
  { id: 'foil', name: 'Foil', min: 1100 },
  { id: 'epee', name: 'Épée', min: 1300 },
  { id: 'sabre', name: 'Sabre', min: 1500 },
  { id: 'maitre', name: 'Maître', min: 1750 },
  { id: 'maestro', name: 'Maestro', min: 2000 },
] as const;
export type TierId = (typeof TIERS)[number]['id'];

/** The rank after this one and the points to it, or null at the top. */
export function nextTier(rating: number): { name: string; points: number } | null {
  const next = TIERS.find((t) => t.min > Math.round(rating));
  return next ? { name: next.name, points: next.min - Math.round(rating) } : null;
}

/** By the whole number on screen, so that 1300 is never called by the rank below it. */
export function tierFor(rating: number): (typeof TIERS)[number] {
  return TIERS.findLast((t) => Math.round(rating) >= t.min) ?? TIERS[0];
}
