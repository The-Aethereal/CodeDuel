import { randomBytes, randomUUID } from 'node:crypto';
import { prisma, type Prisma } from '@codeduel/database';
import { DomainError, leaveLobbies } from '@codeduel/server-kit';
import { DELETED_PREFIX, deleteAccountSchema, forgotPasswordSchema, IN_FLIGHT_STATUSES, resetPasswordSchema, rooms, type SiteInfo } from '@codeduel/shared';
import type { Ctx } from '../context';
import { assertTrustedOrigin, setBanFlag } from '../http/auth';
import type { Api } from '../http/endpoint';
import { FieldError } from '../http/errors';
import { clientIp, enforce } from '../http/rateLimit';
import { leaveQueue } from '../jobs/matchmaker';
import { createMailer } from '../lib/mail';
import { checkPassword, hashPassword } from '../lib/passwords';
import { hashToken, newOpaqueToken } from '../lib/tokens';
import { findUserId, forgetRefreshCookie, issueRefreshToken, openSession, revokeSessions } from './auth';

const RESET_TTL_MINUTES = 30;
/** Holds the user a link belongs to. Only the hash of the token is stored, as with refresh tokens. */
const resetKey = (token: string) => `reset:${hashToken(token)}`;
/** The newest link of a user; asking again makes the earlier one useless. */
const latestKey = (userId: string) => `reset:of:${userId}`;

/**
 * Removes a person and keeps the duels. Their opponents' history, ratings and the season tables hang on
 * the row, so it stays as a nameless placeholder: everything personal and everything they wrote goes.
 */
async function eraseAccount(tx: Prisma.TransactionClient, id: string): Promise<void> {
  const inFlight = [...IN_FLIGHT_STATUSES];
  // A verdict locks its submission and then the user. Taking them in that order here too avoids a deadlock.
  await tx.$queryRaw`SELECT id FROM "Submission" WHERE user_id = ${id}::uuid AND status::text = ANY(${inFlight}) ORDER BY id FOR UPDATE`;
  // The lock every duel start takes, so nobody is erased out of a duel that is just beginning.
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${id}::uuid FOR UPDATE`;
  if (await tx.duelParticipant.count({ where: { user_id: id, room: { status: { in: ['ONGOING', 'WAITING'] } } } })) {
    throw new DomainError('CONFLICT', 'Finish or resign your duel first', 409);
  }
  const mine = { user_id: id };
  // What is still being judged goes as well, or the judge would write its results onto the erased account.
  await tx.submission.deleteMany({ where: { ...mine, OR: [{ room_id: null }, { status: { in: inFlight } }] } });
  await tx.submissionTestResult.deleteMany({ where: { submission: mine } });
  await tx.submission.updateMany({ where: mine, data: { source_code: '', judge_output: null } });
  await tx.duelSnapshot.deleteMany({ where: mine });
  await tx.integritySignal.deleteMany({ where: mine });
  await tx.report.deleteMany({ where: { OR: [{ reporter_id: id }, { about_id: id }] } });
  await tx.solvedProblem.deleteMany({ where: mine });
  await tx.userAchievement.deleteMany({ where: mine });
  await tx.activityLog.deleteMany({ where: mine });
  await tx.identity.deleteMany({ where: mine });
  await tx.refreshToken.deleteMany({ where: mine });
  await tx.user.update({
    where: { id },
    data: {
      username: DELETED_PREFIX + randomBytes(6).toString('hex'), email: `${id}@deleted.invalid`, password_hash: null, bio: null, avatar_url: null, time_zone: null, start_dismissed_at: null,
      problems_solved_count: 0, deleted_at: new Date(),
      // Closes every door a suspended account is kept from: sign-in, duels, the queue and the leaderboard.
      is_banned: true,
    },
  });
}

export function accountRoutes(api: Api, ctx: Ctx): void {
  const send = createMailer(ctx.config);

  api.add({
    method: 'get', path: '/api/site', auth: 'public', summary: 'What this installation offers', returns: 'SiteInfo',
    handler: (): SiteInfo => ({ password_reset: send !== null, contact_email: ctx.config.CONTACT_EMAIL ?? null }),
  });

  api.add({
    method: 'post', path: '/api/auth/password/forgot', auth: 'public', summary: 'Send a link to set a new password; answers the same whether or not the account exists',
    limit: { name: 'forgot-ip', limit: 100, windowSeconds: 3_600 }, body: forgotPasswordSchema,
    async handler({ body: { email }, req, res }) {
      assertTrustedOrigin(ctx, req);
      if (!send) throw new DomainError('NOT_FOUND', 'Password reset is not set up on this site', 404);
      await enforce(ctx, res, { name: 'forgot', limit: 5, windowSeconds: 3_600 }, hashToken(email));
      // Not awaited: the time a mail server takes would tell which addresses have an account.
      void (async () => {
        const id = await findUserId('email', email);
        const user = id && (await prisma.user.findUnique({ where: { id }, select: { id: true, username: true, email: true, is_banned: true } }));
        if (!user || user.is_banned) return;
        const token = newOpaqueToken();
        const ttl = RESET_TTL_MINUTES * 60;
        await ctx.redis.multi().set(resetKey(token), user.id, 'EX', ttl).set(latestKey(user.id), hashToken(token), 'EX', ttl).exec();
        await send({
          to: user.email,
          subject: 'Set a new CodeDuel password',
          text: [
            `Hello ${user.username},`, '', 'Someone asked for a new password for your CodeDuel account. Set one here:', '',
            // After the #, so that the token stays out of server logs and referrers.
            `${ctx.config.WEB_ORIGIN[0]}/reset#${token}`, '',
            `The link works once, for ${RESET_TTL_MINUTES} minutes. If this was not you, ignore this mail: your password has not changed.`,
          ].join('\n'),
        });
      })().catch((err: { code?: string; responseCode?: number; name?: string }) =>
        // Not the whole error: a mail server's answer repeats the address, which has no place in a log.
        ctx.log.error({ code: err.code ?? err.name, response: err.responseCode }, 'could not send a password reset'));
    },
  });

  api.add({
    method: 'post', path: '/api/auth/password/reset', auth: 'public', summary: 'Set a new password with a link from the mail, end all sessions and sign in',
    returns: 'AuthSession', limit: { name: 'reset', limit: 100, windowSeconds: 900 }, body: resetPasswordSchema,
    async handler({ body: { token, new_password }, req, res }) {
      assertTrustedOrigin(ctx, req);
      const expired = new DomainError('UNAUTHENTICATED', 'This link has expired or was used already. Ask for a new one', 401);
      const id = await ctx.redis.getdel(resetKey(token)); // read and removed in one step: a link works once
      if (!id || (await ctx.redis.get(latestKey(id))) !== hashToken(token)) throw expired;
      await ctx.redis.del(latestKey(id));
      const password_hash = await hashPassword(new_password);
      const { count } = await prisma.user.updateMany({ where: { id, is_banned: false }, data: { password_hash } });
      if (!count) throw expired;
      await revokeSessions(id);
      ctx.io.in(rooms.user(id)).disconnectSockets(true);
      const user = await prisma.user.findUniqueOrThrow({ where: { id } });
      // Sign-up does not check addresses. Whoever took this one first may have connected a sign-in of their own.
      await prisma.identity.deleteMany({ where: { user_id: id, NOT: { label: { equals: user.email, mode: 'insensitive' } } } });
      ctx.log.info({ ip: clientIp(req), user: id }, 'password reset');
      return openSession(ctx, res, user, await issueRefreshToken(prisma, id, randomUUID(), req));
    },
  });

  api.add({
    method: 'delete', path: '/api/users/me', auth: 'user', summary: 'Delete your account and what you wrote',
    limit: { name: 'password', limit: 10, windowSeconds: 900 }, body: deleteAccountSchema,
    async handler({ user, body, req, res }) {
      assertTrustedOrigin(ctx, req);
      if (body.username.toLowerCase() !== user.username.toLowerCase()) throw new FieldError('username', 'That is not your username');
      const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { password_hash: true, role: true } });
      if (row.role === 'admin') throw new DomainError('CONFLICT', 'Hand the administrator role over first', 409);
      if (row.password_hash !== null && !(await checkPassword(body.password ?? '', row.password_hash))) {
        throw new FieldError('password', 'That is not your password', 'INVALID_CREDENTIALS', 403);
      }
      await leaveQueue(ctx, user.id);
      await leaveLobbies(user.id, ctx.duel);
      await prisma.$transaction((tx) => eraseAccount(tx, user.id), { timeout: 30_000 });
      ctx.cache.drop('profile:', 'board:', 'live'); // the name also stands on opponents' pages
      await setBanFlag(ctx, user.id, true); // access tokens that are still valid
      ctx.io.in(rooms.user(user.id)).disconnectSockets(true);
      forgetRefreshCookie(ctx, res);
      ctx.log.info({ user: user.id }, 'account deleted by its owner');
    },
  });
}
