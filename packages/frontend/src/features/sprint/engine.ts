import { puzzles, type Example, type Puzzle } from './puzzles';

export const ROUNDS = 5;
export const LIMIT_MS = 30_000;
const MISS = LIMIT_MS / 10; // A miss costs the entire round. Time is stored in centiseconds.
export type Round = Omit<Puzzle, 'cases'> & { choices: Example[]; answer: number };
export interface Attempt {
  pick: number | null;
  time: number;
}
export interface Challenge {
  seed: number;
  times: number[];
}

export function dailySeed(now = new Date()) {
  return now.getFullYear() * 10_000 + (now.getMonth() + 1) * 100 + now.getDate();
}

/** Stable shuffle for sharing. Each group of four supplies one round. */
export function deal(seed: number): Round[] {
  // Mulberry32 mixes consecutive calendar dates before the very first draw.
  let state = seed;
  function draw(n: number) {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = Math.imul(state ^ (state >>> 15), state | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return Math.floor((((x ^ (x >>> 14)) >>> 0) / 2 ** 32) * n);
  }
  function sample<T>(items: T[]) {
    return items.splice(draw(items.length), 1)[0]!;
  }
  return Array.from({ length: ROUNDS }, (_, i) => {
    const { cases, ...puzzle } = puzzles[i * 4 + draw(4)]!;
    const good = cases.filter(([, expected, actual]) => expected === actual);
    const bad = cases.filter(([, expected, actual]) => expected !== actual);
    const choices = [sample(good), sample(good), sample(good)];
    const answer = draw(4);
    choices.splice(answer, 0, sample(bad));
    return { ...puzzle, choices, answer };
  });
}

export function judge(round: Round, pick: number | null, elapsed: number, timed: boolean): Attempt {
  const ms = Math.max(0, elapsed);
  if (timed && ms >= LIMIT_MS) pick = null;
  return { pick, time: pick === round.answer ? (timed ? Math.floor(ms / 10) : 0) : MISS };
}

export function score(times: number[]) {
  return {
    hits: times.filter((time) => time < MISS).length,
    cost: times.reduce((sum, time) => sum + time, 0),
  };
}

/** Positive if a wins. Accuracy always takes precedence over speed. */
export function compare(a: number[], b: number[]) {
  const left = score(a);
  const right = score(b);
  return left.hits - right.hits || right.cost - left.cost;
}

// Challenge links carry only the deal and round times. Never send these unverified
// results to the judge, rankings, achievements or matchmaking.
export function encodeChallenge({ seed, times }: Challenge) {
  return ['b1', seed.toString(36), ...times.map((t) => t.toString(36))].join('-');
}

export function decodeChallenge(raw: string | null): Challenge | null {
  if (!raw || raw.length > 32) return null;
  const code = raw.trim().toLowerCase();
  if (!/^b1-[a-z0-9]{1,7}(-[a-z0-9]{1,3}){5}$/.test(code)) return null;
  const parts = code.split('-');
  const seed = parseInt(parts[1]!, 36);
  const times = parts.slice(2).map((s) => parseInt(s, 36));
  if (seed > 0xffffffff || times.some((t) => t > MISS)) return null;
  return { seed, times };
}
