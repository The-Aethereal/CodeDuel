import { randomUUID } from 'node:crypto';
import { Prisma, prisma } from '@codeduel/database';
import { DomainError } from '@codeduel/server-kit';
import {
  finishOAuthSchema, oauthCallbackQuery, PROVIDERS, providerParam, startOAuthSchema, usernameSchema,
  type OAuthErrorCode, type PendingSignup, type ProviderId, type SignInMethods,
} from '@codeduel/shared';
import { parseCookie } from 'cookie';
import type { Request, Response } from 'express';
import type { Ctx } from '../context';
import { assertTrustedOrigin } from '../http/auth';
import type { Api } from '../http/endpoint';
import { authorizeUrl, enabledProviders, fetchProfile } from '../lib/oauth';
import { newOpaqueToken } from '../lib/tokens';
import { cookieOptions, createAccount, findUserId, issueRefreshToken, openSession, withinSignupLimit } from './auth';

/** Ties the round trip to one browser, so nobody can be signed in to someone else's account by a link. */
const STATE_COOKIE = 'cd_oauth';
const PENDING_COOKIE = 'cd_oauth_new';
const TTL_SECONDS = 15 * 60;

interface State { provider: ProviderId; verifier: string; next: string; link: string | null }
interface Pending { provider: ProviderId; subject: string; email: string; name: string; next: string }

const stateKey = (id: string) => `oauth:state:${id}`;
const pendingKey = (id: string) => `oauth:new:${id}`;
const cookie = (req: Request, name: string) => parseCookie(req.headers.cookie ?? '')[name];
/** Carries a reason back to the web app. Anything else that goes wrong is reported as `failed`. */
class Refused extends Error {
  constructor(readonly code: OAuthErrorCode) {
    super(code);
  }
}

/** A free name close to the one used elsewhere, for the visitor to accept or change. */
async function suggest(name: string): Promise<string> {
  const base = name.normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 16) || 'player';
  const padded = base.length < 3 ? `${base}_cd` : base;
  for (let i = 0; i < 5; i++) {
    const candidate = i === 0 ? padded : `${padded}${Math.floor(10 + Math.random() * 90 * 10 ** (i > 2 ? 1 : 0))}`;
    if (usernameSchema.safeParse(candidate).success && !(await findUserId('username', candidate))) return candidate;
  }
  return '';
}

export function oauthRoutes(api: Api, ctx: Ctx): void {
  const { config, redis } = ctx;
  const enabled = enabledProviders(config);
  const web = (path: string) => `${config.WEB_ORIGIN[0]}${path}`;
  const remember = (res: Response, name: string, value: string) => res.cookie(name, value, { ...cookieOptions(ctx), maxAge: TTL_SECONDS * 1000 });
  const pending = async (req: Request): Promise<[string, Pending]> => {
    const id = cookie(req, PENDING_COOKIE);
    const raw = id && (await redis.get(pendingKey(id)));
    if (!raw) throw new DomainError('UNAUTHENTICATED', 'This took too long. Start again from the sign-in page', 401);
    return [id, JSON.parse(raw) as Pending];
  };

  api.add({
    method: 'get', path: '/api/auth/providers', auth: 'public', summary: 'Sign-in providers this site has set up', returns: 'ProviderId[]',
    handler: () => enabled,
  });

  api.add({
    method: 'post', path: '/api/auth/oauth/:provider/start', auth: 'optional', summary: 'Begin signing in with, or connecting, a provider',
    returns: '{ url: string }', limit: { name: 'oauth', limit: 600, windowSeconds: 300 }, params: providerParam, body: startOAuthSchema,
    async handler({ params: { provider }, body, user, req, res }) {
      assertTrustedOrigin(ctx, req);
      if (!enabled.includes(provider)) throw new DomainError('NOT_FOUND', 'This way of signing in is not set up', 404);
      if (body.link && !user) throw new DomainError('UNAUTHENTICATED', 'Sign in to continue', 401);
      const [id, verifier] = [newOpaqueToken(), newOpaqueToken()];
      const state: State = { provider, verifier, next: body.next, link: body.link ? user!.id : null };
      await redis.set(stateKey(id), JSON.stringify(state), 'EX', TTL_SECONDS);
      remember(res, STATE_COOKIE, id);
      return { url: authorizeUrl(config, provider, id, verifier) };
    },
  });

  api.add({
    method: 'get', path: '/api/auth/oauth/:provider/callback', auth: 'public', summary: 'Where providers send the browser back to; answers with a redirect',
    limit: { name: 'oauth-callback', limit: 600, windowSeconds: 300 }, params: providerParam, query: oauthCallbackQuery,
    async handler({ params: { provider }, query, req, res }) {
      let state: State | null = null;
      const back = async (): Promise<string> => {
        const id = cookie(req, STATE_COOKIE);
        res.clearCookie(STATE_COOKIE, cookieOptions(ctx));
        // Deleted as it is read: each round trip can finish once.
        const raw = id && query.state === id ? await redis.getdel(stateKey(id)) : null;
        state = raw ? (JSON.parse(raw) as State) : null;
        if (!state || state.provider !== provider) throw new Refused('expired');
        if (query.error || !query.code) throw new Refused('cancelled');

        const profile = await fetchProfile(config, provider, query.code, state.verifier);
        const known = await prisma.identity.findUnique({
          where: { provider_subject: { provider, subject: profile.subject } }, include: { user: true },
        });
        if (state.link) {
          // Minutes may have passed at the provider. Nothing is added to an account closed in the meantime.
          if (!(await prisma.user.count({ where: { id: state.link, is_banned: false } }))) throw new Refused('banned');
          if (known && known.user_id !== state.link) throw new Refused('in_use');
          if (!known) {
            const label = profile.email ?? profile.name;
            await prisma.identity.upsert({
              where: { user_id_provider: { user_id: state.link, provider } },
              create: { user_id: state.link, provider, subject: profile.subject, label },
              update: { subject: profile.subject, label },
            });
          }
          return `/settings?connected=${provider}`;
        }
        const done = `/oauth?next=${encodeURIComponent(state.next)}`;
        if (known) {
          if (known.user.is_banned) throw new Refused('banned');
          openSession(ctx, res, known.user, await issueRefreshToken(prisma, known.user_id, randomUUID(), req));
          return done;
        }
        if (!profile.email) throw new Refused('no_email');
        // Our own sign-up does not verify addresses. Joining the accounts here would hand this visitor's
        // sign-in to whoever registered the address first, so the owner has to connect them in settings.
        if (await findUserId('email', profile.email)) throw new Refused('email_taken');
        const next = newOpaqueToken();
        const entry: Pending = { provider, subject: profile.subject, email: profile.email, name: profile.name, next: state.next };
        await redis.set(pendingKey(next), JSON.stringify(entry), 'EX', TTL_SECONDS);
        remember(res, PENDING_COOKIE, next);
        return '/oauth/username';
      };
      const target = await back().catch((err: unknown) => {
        if (!(err instanceof Refused)) req.log.warn({ err, provider }, 'provider sign-in failed');
        const params = new URLSearchParams({ error: err instanceof Refused ? err.code : 'failed', provider });
        if (state?.link) return `/settings?${params}`;
        if (state) params.set('next', state.next);
        return `/login?${params}`;
      });
      res.set('Cache-Control', 'no-store').redirect(303, web(target));
    },
  });

  api.add({
    method: 'get', path: '/api/auth/oauth/pending', auth: 'public', summary: 'The new account that still needs a username', returns: 'PendingSignup',
    async handler({ req }): Promise<PendingSignup> {
      const [, p] = await pending(req);
      return { provider: p.provider, email: p.email, suggested_username: await suggest(p.name), next: p.next };
    },
  });

  api.add({
    method: 'post', path: '/api/auth/oauth/finish', auth: 'public', summary: 'Create the account under the chosen username', returns: 'AuthSession', status: 201,
    limit: { name: 'oauth-finish', limit: 600, windowSeconds: 300 }, body: finishOAuthSchema,
    async handler({ body, req, res }) {
      assertTrustedOrigin(ctx, req);
      const [id, p] = await pending(req);
      const { user, token } = await withinSignupLimit(ctx, req, res, () =>
        prisma.$transaction(async (tx) => {
          const user = await createAccount(tx, { email: p.email, username: body.username, password_hash: null });
          await tx.identity.create({ data: { user_id: user.id, provider: p.provider, subject: p.subject, label: p.email } });
          return { user, token: await issueRefreshToken(tx, user.id, randomUUID(), req) };
        }));
      await redis.del(pendingKey(id));
      res.clearCookie(PENDING_COOKIE, cookieOptions(ctx));
      return openSession(ctx, res, user, token);
    },
  });

  api.add({
    method: 'get', path: '/api/auth/methods', auth: 'user', summary: 'How you can sign in', returns: 'SignInMethods',
    async handler({ user }): Promise<SignInMethods> {
      const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { password_hash: true, identities: true } });
      return {
        has_password: row.password_hash !== null,
        providers: PROVIDERS.flatMap(({ id }) => {
          const mine = row.identities.find((i) => i.provider === id);
          return mine || enabled.includes(id) ? [{ id, connected_as: mine?.label ?? null }] : [];
        }),
      };
    },
  });

  api.add({
    method: 'delete', path: '/api/auth/oauth/:provider', auth: 'user', summary: 'Disconnect a provider', params: providerParam,
    async handler({ user, params: { provider }, req }) {
      assertTrustedOrigin(ctx, req);
      await prisma.$transaction(async (tx) => {
        // Serialised per account, or two tabs could each remove what the other one counts on.
        await tx.$executeRaw(Prisma.sql`SELECT 1 FROM "User" WHERE id = ${user.id}::uuid FOR UPDATE`);
        const row = await tx.user.findUniqueOrThrow({ where: { id: user.id }, select: { password_hash: true, identities: { select: { provider: true } } } });
        if (row.password_hash === null && !row.identities.some((i) => i.provider !== provider && enabled.includes(i.provider as ProviderId))) {
          throw new DomainError('CONFLICT', 'This is your only way to sign in. Set a password first', 409);
        }
        await tx.identity.deleteMany({ where: { user_id: user.id, provider } });
      });
    },
  });
}
