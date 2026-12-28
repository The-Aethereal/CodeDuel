import { prisma } from '@codeduel/database';
import { localDate } from '@codeduel/shared';
import type { Ctx } from '../context';

/**
 * One row per player and day on which they opened the site: enough to count who came back, and nothing
 * more. The zone is part of the key, because the same date can be yesterday in one zone and today in another.
 */
export async function noteVisit(ctx: Ctx, userId: string, zone: string): Promise<void> {
  try {
    const first = await ctx.redis.set(`visit:${userId}:${zone}:${localDate(new Date(), zone)}`, 1, 'EX', 2 * 86_400, 'NX');
    if (first) await prisma.activityLog.create({ data: { user_id: userId, event_type: 'visit' } });
  } catch (err) {
    ctx.log.warn({ err }, 'could not note a visit');
  }
}
