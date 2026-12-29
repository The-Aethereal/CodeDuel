import { randomUUID } from 'node:crypto';
import compression from 'compression';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import type { Ctx } from './context';
import { Api } from './http/endpoint';
import { errorHandler, notFoundHandler } from './http/errors';
import { httpDuration } from './metrics';
import { accountRoutes } from './modules/account';
import { adminRoutes } from './modules/admin';
import { adminProblemRoutes } from './modules/adminProblems';
import { authRoutes } from './modules/auth';
import { oauthRoutes } from './modules/oauth';
import { duelRoutes } from './modules/duels';
import { ghostRoutes } from './modules/ghosts';
import { leaderboardRoutes } from './modules/leaderboard';
import { matchmakingRoutes } from './modules/matchmaking';
import { opsRoutes } from './modules/ops';
import { problemRoutes } from './modules/problems';
import { queueBoard } from './modules/queueBoard';
import { runRoutes } from './modules/runs';
import { reportRoutes } from './modules/reports';
import { startRoutes } from './modules/start';
import { submissionRoutes } from './modules/submissions';
import { userRoutes } from './modules/users';

export function createApp(ctx: Ctx): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', ctx.config.TRUST_PROXY);
  app.use(
    pinoHttp({
      logger: ctx.log,
      // Accept a caller's id only if it is safe to write to logs and echo in a header.
      genReqId(req, res) {
        const given = req.headers['x-request-id'];
        const id = typeof given === 'string' && /^[\w-]{8,64}$/.test(given) ? given : randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
      },
      autoLogging: { ignore: (req) => /^\/(health|metrics)/.test(req.url ?? '') },
      customLogLevel: (_req, res, err) => (err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info'),
      serializers: {
        req: (r: { id: unknown; method: string; url: string }) => ({ id: r.id, method: r.method, url: r.url }),
        res: (r: { statusCode: number }) => ({ status: r.statusCode }),
      },
    }),
  );
  app.use((req, res, next) => {
    const stop = httpDuration.startTimer({ method: req.method });
    // The route template, never the URL: ids in a label would create unbounded series.
    res.on('finish', () => stop({ route: (res.locals.route as string | undefined) ?? 'other', status: res.statusCode }));
    next();
  });
  // The policy matters for the two HTML tools served below; `upgrade-insecure-requests` would break them on plain-HTTP localhost.
  app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } } }));
  app.use(cors({
    origin: ctx.config.WEB_ORIGIN,
    credentials: true,
    maxAge: 600,
    exposedHeaders: ['X-Request-Id', 'RateLimit-Limit', 'RateLimit-Remaining', 'RateLimit-Reset', 'Retry-After'],
  }));
  app.use(compression());

  app.use(opsRoutes(ctx));
  const api = new Api(ctx);
  for (const register of [
    authRoutes, oauthRoutes, accountRoutes, startRoutes, userRoutes, problemRoutes, adminProblemRoutes, submissionRoutes, runRoutes, duelRoutes, ghostRoutes, matchmakingRoutes, reportRoutes,
    leaderboardRoutes, adminRoutes,
  ]) {
    register(api, ctx);
  }
  app.use(api.router);
  const spec = api.openapi();
  app.get('/api/openapi.json', (_req, res) => void res.json(spec));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(spec, { customSiteTitle: 'CodeDuel API' }));
  app.use('/admin/queues', queueBoard(ctx));
  app.use(notFoundHandler);
  app.use(errorHandler(ctx.log));
  return app;
}
