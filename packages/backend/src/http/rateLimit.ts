import { DomainError } from '@codeduel/server-kit';
import type { Request, Response } from 'express';
import type { Ctx } from '../context';
import { consume, timeout } from '../lib/redis';

export interface RateLimit {
  name: string;
  limit: number;
  windowSeconds: number;
}
export const DEFAULT_LIMIT: RateLimit = { name: 'default', limit: 300, windowSeconds: 60 };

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

/** Counts one hit and throws RATE_LIMITED when over. Fails open: Redis trouble must not lock everyone out. */
export async function enforce(ctx: Ctx, res: Response, rule: RateLimit, who: string): Promise<void> {
  const limit = Math.max(1, Math.round(rule.limit * ctx.config.RATE_LIMIT_SCALE));
  let hit;
  try {
    if (ctx.redis.status !== 'ready') throw new Error(`redis is ${ctx.redis.status}`);
    hit = await timeout(consume(ctx.redis, `${rule.name}:${who}`, limit, rule.windowSeconds * 1000), 500, 'rate limiter');
  } catch (err) {
    ctx.log.warn({ err, rule: rule.name }, 'rate limiter unavailable, allowing request');
    return;
  }
  res.set({
    'RateLimit-Limit': String(limit),
    'RateLimit-Remaining': String(hit.remaining),
    'RateLimit-Reset': String(hit.resetSeconds),
  });
  if (hit.ok) return;
  res.set('Retry-After', String(hit.resetSeconds));
  throw new DomainError('RATE_LIMITED', `Too many requests, try again in ${hit.resetSeconds} s`, 429);
}
