import { randomUUID } from 'node:crypto';
import { prisma, type Prisma, type User } from '@codeduel/database';
import { DomainError } from '@codeduel/server-kit';
import {
  changePasswordSchema, loginSchema, rooms, signupSchema, updateMeSchema, type AuthSession, type SessionUser,
} from '@codeduel/shared';
import bcrypt from 'bcryptjs';
import { parseCookie } from 'cookie';
import type { CookieOptions, Request, Response } from 'express';
import type { Ctx } from '../context';
import { assertTrustedOrigin } from '../http/auth';
import type { Api } from '../http/endpoint';
import { FieldError } from '../http/errors';
import { clientIp, enforce } from '../http/rateLimit';
import { ACCESS_TTL_SECONDS, hashToken, newOpaqueToken, signToken } from '../lib/tokens';

const BCRYPT_COST = 11;
const REFRESH_COOKIE = 'cd_refresh';
const REFRESH_TTL_MS = 30 * 86_400_000;
/** Two tabs waking up together both present the same token; within this window that is not theft. */
const REUSE_GRACE_MS = 10_000;

/** Compared against when the account does not exist, so response time does not reveal which ones do. */
const dummyHash = bcrypt.hash(newOpaqueToken(), BCRYPT_COST);

const sessionSelect = { id: true, username: true, email: true, role: true, rating: true, rating_deviation: true } as const;
export const toSessionUser = (u: Pick<User, keyof typeof sessionSelect>): SessionUser => ({
  id: u.id, username: u.username, email: u.email, role: u.role, rating: Math.round(u.rating), rd: Math.round(u.rating_deviation),
});

export const cookieOptions = (ctx: Ctx): CookieOptions => ({
  httpOnly: true, sameSite: 'lax', secure: ctx.config.NODE_ENV === 'production', path: '/api/auth',
});
const refreshCookie = (req: Request) => parseCookie(req.headers.cookie ?? '')[REFRESH_COOKIE];
const unauthenticated = (message: string) => new DomainError('UNAUTHENTICATED', message, 401);

export async function issueRefreshToken(tx: Prisma.TransactionClient, userId: string, familyId: string, req: Request): Promise<string> {
  const token = newOpaqueToken();
  await tx.refreshToken.create({
    data: {
      user_id: userId, family_id: familyId, token_hash: hashToken(token), expires_at: new Date(Date.now() + REFRESH_TTL_MS),
      user_agent: req.headers['user-agent']?.slice(0, 255),
    },
  });
  return token;
}

export function openSession(ctx: Ctx, res: Response, user: Pick<User, keyof typeof sessionSelect>, refreshToken: string): AuthSession {
  res.cookie(REFRESH_COOKIE, refreshToken, { ...cookieOptions(ctx), maxAge: REFRESH_TTL_MS });
  res.set('Cache-Control', 'no-store');
  return { access_token: signToken(ctx.config, user), expires_in: ACCESS_TTL_SECONDS, user: toSessionUser(user) };
}

type Rotation = { ok: true; token: string; user: User } | { ok: false; reason: 'invalid' | 'reused' | 'banned' };

/**
 * Exchanges a refresh token for its successor. Everything about one family happens under one lock:
 * otherwise a revocation could miss a successor that a parallel rotation is just inserting. Outcomes
 * are returned rather than thrown, because throwing would roll the revocation back.
 */
async function rotate(token: string, req: Request): Promise<Rotation> {
  const token_hash = hashToken(token);
  return prisma.$transaction(async (tx) => {
    const found = await tx.refreshToken.findUnique({ where: { token_hash }, select: { family_id: true } });
    if (!found) return { ok: false, reason: 'invalid' };
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${found.family_id}, 0))`;
    const row = await tx.refreshToken.findUnique({ where: { token_hash }, include: { user: true } });
    if (!row || row.revoked || row.expires_at < new Date()) return { ok: false, reason: 'invalid' };
    const revokeFamily = () => tx.refreshToken.updateMany({ where: { family_id: row.family_id }, data: { revoked: true } });
    if (row.user.is_banned) {
      await revokeFamily();
      return { ok: false, reason: 'banned' };
    }
    if (row.used_at && Date.now() - row.used_at.getTime() > REUSE_GRACE_MS) {
      await revokeFamily();
      return { ok: false, reason: 'reused' };
    }
    if (!row.used_at) await tx.refreshToken.update({ where: { id: row.id }, data: { used_at: new Date() } });
    return { ok: true, token: await issueRefreshToken(tx, row.user_id, row.family_id, req), user: row.user };
  });
}

/** Case-insensitive lookup. Not Prisma's `mode: insensitive`: that is ILIKE, where the `_` in a username is a wildcard. */
export async function findUserId(field: 'email' | 'username', value: string): Promise<string | undefined> {
  const rows =
    field === 'email'
      ? await prisma.$queryRaw<{ id: string }[]>`SELECT id FROM "User" WHERE lower(email) = lower(${value}) ORDER BY created_at LIMIT 1`
      : await prisma.$queryRaw<{ id: string }[]>`SELECT id FROM "User" WHERE lower(username) = lower(${value}) ORDER BY (username = ${value}) DESC, created_at LIMIT 1`;
  return rows[0]?.id;
}

export async function revokeSessions(userId: string, exceptFamily?: string): Promise<void> {
  await prisma.refreshToken.updateMany({
    where: { user_id: userId, revoked: false, ...(exceptFamily ? { family_id: { not: exceptFamily } } : {}) },
    data: { revoked: true },
  });
}

/** The unique indexes are case-sensitive; these locks make "Ada" and "ada" exclude each other too. */
export async function createAccount(tx: Prisma.TransactionClient, data: { email: string; username: string; password_hash: string | null }): Promise<User> {
  for (const key of [`email:${data.email}`, `username:${data.username.toLowerCase()}`]) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
  }
  const taken = await tx.$queryRaw<{ email: boolean }[]>`
    SELECT lower(email) = ${data.email} AS email FROM "User"
    WHERE lower(email) = ${data.email} OR lower(username) = lower(${data.username}) ORDER BY 1 DESC LIMIT 1`;
  if (taken[0]) {
    throw taken[0].email
      ? new FieldError('email', 'That email is already registered', 'CONFLICT', 409)
      : new FieldError('username', 'That username is taken', 'CONFLICT', 409);
  }
  return tx.user.create({ data });
}

export function authRoutes(api: Api, ctx: Ctx): void {
  api.add({
    method: 'post', path: '/api/auth/signup', auth: 'public', summary: 'Create an account and sign in', returns: 'AuthSession', status: 201,
    limit: { name: 'signup', limit: 10, windowSeconds: 3600 }, body: signupSchema,
    async handler({ body, req, res }) {
      assertTrustedOrigin(ctx, req);
      const password_hash = await bcrypt.hash(body.password, BCRYPT_COST);
      const { user, token } = await prisma.$transaction(async (tx) => {
        const user = await createAccount(tx, { email: body.email, username: body.username, password_hash });
        return { user, token: await issueRefreshToken(tx, user.id, randomUUID(), req) };
      });
      return openSession(ctx, res, user, token);
    },
  });

  api.add({
    method: 'post', path: '/api/auth/login', auth: 'public', summary: 'Sign in with email or username', returns: 'AuthSession',
    limit: { name: 'login-ip', limit: 50, windowSeconds: 300 }, body: loginSchema,
    async handler({ body, req, res }) {
      assertTrustedOrigin(ctx, req);
      const identifier = body.identifier.toLowerCase();
      await enforce(ctx, res, { name: 'login', limit: 10, windowSeconds: 300 }, `${clientIp(req)}:${hashToken(identifier)}`);
      const id = await findUserId(identifier.includes('@') ? 'email' : 'username', identifier);
      const user = id ? await prisma.user.findUnique({ where: { id } }) : null;
      const matches = await bcrypt.compare(body.password, user?.password_hash ?? (await dummyHash));
      if (!user || !matches) throw new DomainError('INVALID_CREDENTIALS', 'Wrong email, username or password', 401);
      if (user.is_banned) throw new DomainError('BANNED', 'This account is suspended', 403);
      return openSession(ctx, res, user, await issueRefreshToken(prisma, user.id, randomUUID(), req));
    },
  });

  api.add({
    method: 'post', path: '/api/auth/refresh', auth: 'public', summary: 'Rotate the refresh cookie and get a new access token',
    returns: 'AuthSession', limit: { name: 'refresh', limit: 60, windowSeconds: 60 },
    async handler({ req, res }) {
      assertTrustedOrigin(ctx, req);
      const token = refreshCookie(req);
      if (!token) throw unauthenticated('You are signed out');
      const result = await rotate(token, req);
      if (result.ok) return openSession(ctx, res, result.user, result.token);
      res.clearCookie(REFRESH_COOKIE, cookieOptions(ctx));
      if (result.reason === 'reused') req.log.warn('refresh token reused, session family revoked');
      if (result.reason === 'banned') throw new DomainError('BANNED', 'This account is suspended', 403);
      throw unauthenticated('Your session has ended, sign in again');
    },
  });

  api.add({
    method: 'post', path: '/api/auth/logout', auth: 'public', summary: 'End this session',
    async handler({ req, res }) {
      assertTrustedOrigin(ctx, req);
      const token = refreshCookie(req);
      const row = token && (await prisma.refreshToken.findUnique({ where: { token_hash: hashToken(token) } }));
      if (row) await prisma.refreshToken.updateMany({ where: { family_id: row.family_id }, data: { revoked: true } });
      res.clearCookie(REFRESH_COOKIE, cookieOptions(ctx));
    },
  });

  api.add({
    method: 'post', path: '/api/auth/logout-all', auth: 'user', summary: 'End every session of this account',
    async handler({ user, req, res }) {
      assertTrustedOrigin(ctx, req);
      await revokeSessions(user.id);
      ctx.io.in(rooms.user(user.id)).disconnectSockets(true);
      res.clearCookie(REFRESH_COOKIE, cookieOptions(ctx));
    },
  });

  api.add({
    method: 'get', path: '/api/auth/me', auth: 'user', summary: 'The signed-in user', returns: 'SessionUser',
    async handler({ user }) {
      const row = await prisma.user.findUnique({ where: { id: user.id }, select: { ...sessionSelect, is_banned: true } });
      if (!row) throw unauthenticated('This account no longer exists');
      if (row.is_banned) throw new DomainError('BANNED', 'This account is suspended', 403);
      return toSessionUser(row);
    },
  });

  api.add({
    method: 'post', path: '/api/auth/password', auth: 'user', summary: 'Change or set the password and end other sessions',
    limit: { name: 'password', limit: 10, windowSeconds: 900 }, body: changePasswordSchema,
    async handler({ user, body, req }) {
      assertTrustedOrigin(ctx, req);
      const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { password_hash: true } });
      // Accounts made through a provider start without one.
      if (row.password_hash !== null && !(await bcrypt.compare(body.current_password ?? '', row.password_hash))) {
        throw new FieldError('current_password', 'That is not your current password', 'INVALID_CREDENTIALS', 403);
      }
      const password_hash = await bcrypt.hash(body.new_password, BCRYPT_COST);
      await prisma.user.update({ where: { id: user.id }, data: { password_hash } });
      const token = refreshCookie(req);
      const current = token && (await prisma.refreshToken.findUnique({ where: { token_hash: hashToken(token) } }));
      await revokeSessions(user.id, current && current.user_id === user.id ? current.family_id : undefined);
    },
  });

  api.add({
    method: 'patch', path: '/api/users/me', auth: 'user', summary: 'Edit your profile', returns: '{ bio: string | null }', body: updateMeSchema,
    async handler({ user, body }) {
      return prisma.user.update({ where: { id: user.id }, data: { bio: body.bio || null }, select: { bio: true } });
    },
  });
}
