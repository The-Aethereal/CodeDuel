import express, { type Request, type Response, type Router } from 'express';
import { z } from 'zod';
import type { Ctx } from '../context';
import { assertStorable } from '../lib/text';
import type { AuthUser } from '../lib/tokens';
import { claimedUserId, resolveUser, type AuthLevel } from './auth';
import { clientIp, DEFAULT_LIMIT, enforce, guestLimit, type RateLimit } from './rateLimit';

type Schema = z.ZodType | undefined;
type Out<S extends Schema> = S extends z.ZodType ? z.output<S> : undefined;
type UserFor<A extends AuthLevel> = A extends 'user' | 'admin' ? AuthUser : A extends 'optional' ? AuthUser | null : null;

export interface Endpoint<A extends AuthLevel, B extends Schema, Q extends Schema, P extends Schema> {
  method: 'get' | 'post' | 'patch' | 'delete';
  path: `/${string}`;
  auth: A;
  summary: string;
  /** Name of the response type in @codeduel/shared, for the API docs. */
  returns?: string;
  /** Success status; handlers that return nothing always answer 204. */
  status?: number;
  limit?: RateLimit;
  body?: B;
  query?: Q;
  params?: P;
  maxBody?: string;
  /** Prefixes of cached public reads that are out of date once this has run. */
  drops?: string[];
  handler: (call: { user: UserFor<A>; body: Out<B>; query: Out<Q>; params: Out<P>; req: Request; res: Response }) => unknown;
}

const jsonSchema = (s: z.ZodType) => {
  const { $schema: _, ...rest } = z.toJSONSchema(s, { io: 'input', unrepresentable: 'any' }) as Record<string, unknown>;
  return rest;
};

/** Registers each endpoint once, as an Express route and as an OpenAPI operation. */
export class Api {
  readonly router: Router = express.Router();
  readonly paths: Record<string, Record<string, unknown>> = {};

  constructor(private readonly ctx: Ctx) {}

  add<A extends AuthLevel, B extends Schema = undefined, Q extends Schema = undefined, P extends Schema = undefined>(e: Endpoint<A, B, Q, P>): void {
    this.document(e as unknown as Endpoint<AuthLevel, Schema, Schema, Schema>);
    const parseJson = express.json({ limit: e.maxBody ?? '1mb' });
    this.router[e.method](e.path, async (req, res) => {
      res.locals.route = e.path;
      const user = await resolveUser(this.ctx, req, e.auth);
      const known = user?.id ?? claimedUserId(this.ctx, req);
      await enforce(this.ctx, res, known ? DEFAULT_LIMIT : guestLimit(e.method), known ?? clientIp(req));
      // Limits of a public route guard against attackers, who have accounts too: always per address.
      if (e.limit) await enforce(this.ctx, res, e.limit, user?.id ?? clientIp(req));
      // Validated before the body is read, and the body only after auth, so strangers cannot make
      // the server buffer megabytes.
      const params = e.params?.parse(req.params);
      const query = e.query?.parse(req.query);
      if (e.body) await new Promise<void>((ok, fail) => parseJson(req, res, (err?: unknown) => (err ? fail(err) : ok())));
      const body = e.body?.parse(req.body ?? {});
      assertStorable([params, query, body]);
      const result = await e.handler({
        user: user as UserFor<A>, body: body as Out<B>, query: query as Out<Q>, params: params as Out<P>, req, res,
      });
      if (e.drops) this.ctx.cache.drop(...e.drops);
      if (res.headersSent) return; // the handler answered with a redirect
      if (result === undefined) res.status(204).end();
      else res.status(e.status ?? 200).json(result);
    });
  }

  private document(e: Endpoint<AuthLevel, Schema, Schema, Schema>) {
    const path = e.path.replace(/:(\w+)/g, '{$1}');
    const parameters = ([['path', e.params], ['query', e.query]] as const).flatMap(([where, schema]) => {
      if (!schema) return [];
      const s = jsonSchema(schema) as { properties?: Record<string, unknown>; required?: string[] };
      return Object.entries(s.properties ?? {}).map(([name, prop]) => ({
        name, in: where, required: where === 'path' || (s.required?.includes(name) ?? false), schema: prop,
      }));
    });
    const error = { $ref: '#/components/responses/Error' };
    (this.paths[path] ??= {})[e.method] = {
      tags: [path.split('/').slice(2, path.startsWith('/api/admin') ? 4 : 3).join(' ')],
      summary: e.summary,
      ...(parameters.length ? { parameters } : {}),
      ...(e.body ? { requestBody: { required: true, content: { 'application/json': { schema: jsonSchema(e.body) } } } } : {}),
      ...(e.auth === 'public' ? {} : { security: e.auth === 'optional' ? [{}, { bearer: [] }] : [{ bearer: [] }] }),
      responses: {
        [e.returns ? (e.status ?? 200) : 204]: { description: e.returns ?? 'Done' },
        ...(e.body || e.query || e.params ? { 400: error } : {}),
        ...(e.auth === 'public' ? {} : { 401: error }),
        ...(e.auth === 'admin' ? { 403: error } : {}),
        429: error,
      },
    };
  }

  openapi() {
    const str = { type: 'string' };
    const detail = { type: 'object', required: ['path', 'message'], properties: { path: str, message: str } };
    return {
      openapi: '3.1.0',
      info: { title: 'CodeDuel API', version: '2.1.0', description: 'Response types are defined in packages/shared/src/api.ts.' },
      paths: this.paths,
      components: {
        securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
        responses: { Error: { description: 'ApiErrorBody', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } } },
        schemas: {
          Error: {
            type: 'object',
            required: ['error'],
            properties: {
              error: {
                type: 'object',
                required: ['code', 'message'],
                properties: { code: str, message: str, request_id: str, details: { type: 'array', items: detail } },
              },
            },
          },
        },
      },
    };
  }
}
