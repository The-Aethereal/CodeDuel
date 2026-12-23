import 'server-only';
import { cache } from 'react';
import type { DuelRecap, Leaderboard, LiveDuel, ProblemDetail } from '@codeduel/shared';
import { internalApiUrl } from './server-env';

/**
 * Anonymous read used for first paint and metadata only. Any failure returns null: the client asks
 * again with the visitor's session and owns the error state.
 */
async function get<T>(path: string, revalidate: number): Promise<T | null> {
  try {
    const res = await fetch(`${internalApiUrl()}/api${path}`, {
      next: { revalidate },
      signal: AbortSignal.timeout(2500),
    });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

export const getProblem = cache((slug: string) => get<ProblemDetail>(`/problems/${encodeURIComponent(slug)}`, 60));
export const getRecap = cache((code: string) => get<DuelRecap>(`/duels/${encodeURIComponent(code)}/recap`, 60));
export const getLiveDuels = cache(() => get<LiveDuel[]>('/duels/live', 5));
export const getTopPlayers = cache(() => get<Leaderboard>('/leaderboard?season=all&limit=8', 30));
