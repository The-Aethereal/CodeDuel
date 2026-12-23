/** Deterministic test data: the same seed always produces the same tests, so reseeding is reproducible. */
export class Rng {
  constructor(private state: number) {}
  next(): number {
    // mulberry32
    this.state = (this.state + 0x6d2b79f5) | 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(lo: number, hi: number): number {
    return lo + Math.floor(this.next() * (hi - lo + 1));
  }
  ints(n: number, lo: number, hi: number): number[] {
    return Array.from({ length: n }, () => this.int(lo, hi));
  }
  pick<T>(xs: readonly T[]): T {
    return xs[this.int(0, xs.length - 1)]!;
  }
  string(n: number, alphabet: string): string {
    return Array.from({ length: n }, () => alphabet[this.int(0, alphabet.length - 1)]).join('');
  }
}

export interface SeedProblem {
  slug: string;
  title: string;
  difficulty: 'easy' | 'medium' | 'hard';
  tags: string[];
  time_limit_ms?: number;
  memory_limit_mb?: number;
  description: string;
  input_format: string;
  output_format: string;
  constraints: string;
  editorial: string;
  checker?: { type: 'tokens' } | { type: 'float'; tolerance: number } | { type: 'custom'; python: string };
  /** Computes the expected output independently of the C++ reference, which the judge is checked against. */
  solve: (input: string) => string;
  samples: { input: string; explanation?: string }[];
  tests: (rng: Rng) => string[];
  reference: string;
  /** Python generator for stress testing: reads a seed on stdin, prints one small input. */
  generator?: string;
}

export const nums = (s: string) => s.trim().split(/\s+/).map(Number);
export const join = (xs: readonly (number | string)[]) => xs.join(' ');
const CPP = `#include <bits/stdc++.h>
using namespace std;
using ll = long long;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
`;
/** Wraps a body in the usual C++ preamble. */
export const cpp = (body: string, before = '') =>
  (before ? CPP.replace('int main', `${before.trim()}\n\nint main`) : CPP) +
  body
    .trim()
    .split('\n')
    .map((l) => (l ? `    ${l}` : l))
    .join('\n') +
  '\n}\n';
