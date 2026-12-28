import { prisma } from '@codeduel/database';
import { DomainError } from '@codeduel/server-kit';
import type { Request } from 'express';
import type { Ctx } from '../context';
import { ACCESS_TTL_SECONDS, verifyToken, type AuthUser } from '../lib/tokens';

export type AuthLevel = 'public' | 'optional' | 'user' | 'admin';

const banKey = (userId: string) => `banned:${userId}`;
const banned = () => new DomainError('BANNED', 'This account is suspended', 403);

/** Access tokens outlive a ban by up to their TTL; this flag closes that gap without a query per request. */
export async function setBanFlag(ctx: Ctx, userId: string, isBanned: boolean): Promise<void> {
  if (isBanned) await ctx.redis.set(banKey(userId), 1, 'EX', ACCESS_TTL_SECONDS + 60);
  else await ctx.redis.del(banKey(userId));
}

/** Turns a bearer token into a user whose admin role, if claimed, has been confirmed in the database. */
export async function authenticateToken(ctx: Ctx, token: string): Promise<AuthUser> {
  const user = verifyToken(ctx.config, token);
  if (user.role === 'admin') {
    const row = await prisma.user.findUnique({ where: { id: user.id }, select: { role: true, is_banned: true } });
    if (!row) throw new DomainError('UNAUTHENTICATED', 'This account no longer exists', 401);
    if (row.is_banned) throw banned();
    return { ...user, role: row.role };
  }
  const flagged = ctx.redis.status === 'ready' ? await ctx.redis.exists(banKey(user.id)).catch(() => 0) : 0;
  if (flagged) throw banned();
  return user;
}

export async function resolveUser(ctx: Ctx, req: Request, level: AuthLevel): Promise<AuthUser | null> {
  if (level === 'public') return null;
  const token = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
  // A bad token on an optional route is still an error: silently serving the signed-out view would
  // hide from the client that it should refresh.
  const user = token ? await authenticateToken(ctx, token) : null;
  if (level === 'optional') return user;
  if (!user) throw new DomainError('UNAUTHENTICATED', 'Sign in to continue', 401);
  if (level === 'admin' && user.role !== 'admin') throw new DomainError('FORBIDDEN', 'Administrators only', 403);
  return user;
}

/** Who a request on a public route comes from, for counting only. A bad token there is nobody's business. */
export function claimedUserId(ctx: Ctx, req: Request): string | null {
  const token = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
  try {
    return token ? verifyToken(ctx.config, token).id : null;
  } catch {
    return null;
  }
}

/** Browsers always send Origin on cross-site POSTs, so its absence means a non-browser client. */
export function assertTrustedOrigin(ctx: Ctx, req: Request): void {
  const origin = req.headers.origin;
  if (origin && !ctx.config.WEB_ORIGIN.includes(origin)) throw new DomainError('FORBIDDEN', 'Origin not allowed', 403);
}
