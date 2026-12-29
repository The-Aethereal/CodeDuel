import type { Redis } from 'ioredis';

/**
 * Tells every API process which cached public reads are out of date. Any process can end a duel, the
 * judge included, and the winner looks at the leaderboard a second later. A lost message costs a few
 * seconds of an old page, no more, so nothing waits for it.
 */
export const STALE_CHANNEL = 'codeduel:stale';
export const announceStale = (redis: Redis, prefixes: string[]) => void redis.publish(STALE_CHANNEL, JSON.stringify(prefixes)).catch(() => undefined);

/** Keys of the public reads that a finished duel changes. */
export const staleAfterDuel = (usernames: string[]) => ['board:', 'live', ...usernames.map((u) => `profile:${u.toLowerCase()}:`)];
