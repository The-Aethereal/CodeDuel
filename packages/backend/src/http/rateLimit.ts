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
export const GUEST_LIMIT: RateLimit = { name: 'guest', limit: 3_000, windowSeconds: 60 };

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
  res.set('Retry-After', String(hit.resetSeconds));
  throw new DomainError('RATE_LIMITED', `Too many requests, try again in ${hit.resetSeconds} s`, 429);
}
