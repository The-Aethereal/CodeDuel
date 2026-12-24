import { timingSafeEqual } from 'node:crypto';
import { prisma } from '@codeduel/database';
import { registry } from '@codeduel/server-kit';
import { Router } from 'express';
import type { Ctx } from '../context';
import { timeout } from '../lib/redis';

const sameToken = (a: string, b: string) => {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
};

export function opsRoutes(ctx: Ctx): Router {
  const router = Router();
  router.get('/health/live', (_req, res) => void res.json({ status: 'ok' }));
  router.get(['/health', '/health/ready'], async (_req, res) => {
    const probe = (p: Promise<unknown>, what: string) => timeout(p, 2_000, what).then(() => 'ok', () => 'down');
    const [database, redis] = await Promise.all([probe(prisma.$queryRaw`SELECT 1`, 'database'), probe(ctx.redis.ping(), 'redis')]);
    const ready = !ctx.closing && database === 'ok' && redis === 'ok';
    res.status(ready ? 200 : 503).json({
      status: ctx.closing ? 'stopping' : ready ? 'ok' : 'degraded',
      checks: { database, redis },
      version: ctx.config.APP_VERSION,
    });
  });
  router.get('/metrics', async (req, res) => {
    const token = ctx.config.METRICS_TOKEN;
    if (token && !sameToken(req.headers.authorization ?? '', `Bearer ${token}`)) return void res.status(401).end();
    res.type(registry.contentType).send(await registry.metrics());
  });
  return router;
}
