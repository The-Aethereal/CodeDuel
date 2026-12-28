import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import type { Redis } from 'ioredis';

const RELEASE = `if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) end return 0`;

/**
 * Runs `fn` while holding a cluster-wide lock. Returns `undefined` without running it when the lock
 * is still taken after `waitMs`. The TTL frees locks of crashed holders, so work that must not
 * overlap even then needs its own guard in the database.
 */
export async function withLock<T>(redis: Redis, key: string, ttlMs: number, fn: () => Promise<T>, waitMs = 0): Promise<T | undefined> {
  const token = randomUUID();
  const deadline = Date.now() + waitMs;
  while ((await redis.set(key, token, 'PX', ttlMs, 'NX')) !== 'OK') {
    if (Date.now() >= deadline) return undefined;
    await sleep(10 + Math.random() * 30);
  }
  try {
    return await fn();
  } finally {
    await redis.eval(RELEASE, 1, key, token).catch(() => undefined);
  }
}

const CONSUME = `
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
return { n, redis.call('PTTL', KEYS[1]) }`;

/** Fixed-window counter. INCR and PEXPIRE share a script so a crash cannot leave a key without a TTL. */
export async function consume(redis: Redis, key: string, limit: number, windowMs: number) {
  const [used, ttl] = (await redis.eval(CONSUME, 1, `rl:${key}`, windowMs)) as [number, number];
  return { ok: used <= limit, remaining: Math.max(0, limit - used), resetSeconds: Math.max(1, Math.ceil(ttl / 1000)) };
}

const GIVE_BACK = `
if tonumber(redis.call('GET', KEYS[1]) or '0') > 0 then return redis.call('DECR', KEYS[1]) end
return 0`;

/** Undoes one `consume`. Does nothing once the window has passed, so no counter without a TTL can appear. */
export const giveBack = (redis: Redis, key: string) => redis.eval(GIVE_BACK, 1, `rl:${key}`);

export function timeout<T>(promise: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: NodeJS.Timeout;
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${what} timed out after ${ms} ms`)), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}
