import { createBullBoard } from '@bull-board/api';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';
import { ExpressAdapter } from '@bull-board/express';
import { prisma } from '@codeduel/database';
import { DomainError } from '@codeduel/server-kit';
import { parseCookie } from 'cookie';
import { Router, type Response } from 'express';
import type { Ctx } from '../context';
import { signToken, verifyToken, type AuthUser } from '../lib/tokens';

const COOKIE = 'cd_queues';
const PATH = '/admin/queues';
const TTL_SECONDS = 15 * 60;

/** A page navigation cannot carry a bearer token, so the admin UI trades one for a cookie scoped to the board. */
export function grantQueueBoard(ctx: Ctx, res: Response, user: AuthUser): { url: string; expires_in: number } {
  res.cookie(COOKIE, signToken(ctx.config, user, 'codeduel-queues', TTL_SECONDS), {
    httpOnly: true, sameSite: 'lax', secure: ctx.config.NODE_ENV === 'production', path: PATH, maxAge: TTL_SECONDS * 1000,
  });
  return { url: PATH, expires_in: TTL_SECONDS };
}

export function queueBoard(ctx: Ctx): Router {
  const adapter = new ExpressAdapter();
  adapter.setBasePath(PATH);
  createBullBoard({ queues: Object.values(ctx.queues).map((q) => new BullMQAdapter(q)), serverAdapter: adapter });
  const router = Router();
  router.use(async (req, _res, next) => {
    const token = parseCookie(req.headers.cookie ?? '')[COOKIE];
    if (!token) throw new DomainError('UNAUTHENTICATED', 'Open the queue board from the admin page', 401);
    const { id } = verifyToken(ctx.config, token, 'codeduel-queues');
    const admin = await prisma.user.findFirst({ where: { id, role: 'admin', is_banned: false }, select: { id: true } });
    if (!admin) throw new DomainError('FORBIDDEN', 'Administrators only', 403);
    next();
  });
  router.use(adapter.getRouter() as Router);
  return router;
}
