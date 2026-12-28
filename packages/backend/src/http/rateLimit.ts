import { DomainError } from '@codeduel/server-kit';
import type { Request, Response } from 'express';
import type { Ctx } from '../context';
import { consume, giveBack, timeout } from '../lib/redis';

export interface RateLimit {
  name: string;
  limit: number;
  windowSeconds: number;
}
/** Everything one signed-in person does. */
export const DEFAULT_LIMIT: RateLimit = { name: 'default', limit: 300, windowSeconds: 60 };
/**
 * Everything one address does signed out. A college or a hostel shares a few addresses between
 * hundreds of people, so a limit per address is a ceiling on abuse, never an allowance for one person.
 */
const GUEST_READS: RateLimit = { name: 'guest-read', limit: 6_000, windowSeconds: 60 };
/** Apart from reading, so that a room full of open home pages cannot keep anyone from signing in. */
const GUEST_WRITES: RateLimit = { name: 'guest-write', limit: 3_000, windowSeconds: 60 };
export const guestLimit = (method: string) => (method === 'get' ? GUEST_READS : GUEST_WRITES);

/** One IPv6 customer controls a whole /64, so addresses inside it share a bucket. */
export function clientIp(req: Request): string {
  const ip = (req.ip ?? 'unknown').replace(/^::ffff:/, '');
  if (!ip.includes(':')) return ip;
  const [head = '', tail = ''] = ip.split('::');
  const left = head.split(':').filter(Boolean);
  const right = tail.split(':').filter(Boolean);
  const full = ip.includes('::') ? [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right] : left;
  return full.slice(0, 4).join(':');
}

const tooMany = (res: Response, seconds: number) => {
  res.set('Retry-After', String(seconds));
  return new DomainError('RATE_LIMITED', `Too many requests, try again in ${seconds} s`, 429);
};

/** Throws when a limit is used up already, without counting. For outcomes that are only known later. */
export async function refuseWhenSpent(ctx: Ctx, res: Response, rule: RateLimit, who: string): Promise<void> {
  const key = `rl:${rule.name}:${who}`;
  const [used, ttl] = await timeout(Promise.all([ctx.redis.get(key), ctx.redis.pttl(key)]), 500, 'rate limiter').catch(() => [null, 0] as const);
  if (Number(used ?? 0) >= Math.max(1, Math.round(rule.limit * ctx.config.RATE_LIMIT_SCALE))) throw tooMany(res, Math.max(1, Math.ceil(ttl / 1000)));
}

/** Takes one hit of each limit, or of none when one of them refuses. */
export async function enforceAll(ctx: Ctx, res: Response, limits: [rule: RateLimit, who: string][]): Promise<() => Promise<void>> {
  const undo: (() => Promise<void>)[] = [];
  const giveBack = async () => void (await Promise.all(undo.map((one) => one())));
  try {
    for (const [rule, who] of limits) undo.push(await enforce(ctx, res, rule, who));
  } catch (err) {
    await giveBack();
    throw err;
  }
  return giveBack;
}

/**
 * Counts one hit and throws RATE_LIMITED when over. Fails open: Redis trouble must not lock everyone out.
 *
 * Returns a function that gives the hit back, for limits on an outcome such as a failed login. Taking
 * it first and returning it afterwards is exact; checking first and counting later would let parallel
 * requests slip past.
 */
export async function enforce(ctx: Ctx, res: Response, rule: RateLimit, who: string): Promise<() => Promise<void>> {
  const limit = Math.max(1, Math.round(rule.limit * ctx.config.RATE_LIMIT_SCALE));
  const key = `${rule.name}:${who}`;
  let hit;
  try {
    if (ctx.redis.status !== 'ready') throw new Error(`redis is ${ctx.redis.status}`);
    hit = await timeout(consume(ctx.redis, key, limit, rule.windowSeconds * 1000), 500, 'rate limiter');
  } catch (err) {
    ctx.log.warn({ err, rule: rule.name }, 'rate limiter unavailable, allowing request');
    return async () => {};
  }
  res.set({
    'RateLimit-Limit': String(limit),
    'RateLimit-Remaining': String(hit.remaining),
    'RateLimit-Reset': String(hit.resetSeconds),
  });
  if (hit.ok) {
    return async () => {
      await timeout(giveBack(ctx.redis, key), 500, 'rate limiter').catch((err: unknown) => ctx.log.warn({ err, rule: rule.name }, 'could not give a hit back'));
    };
  }
  throw tooMany(res, hit.resetSeconds);
}
