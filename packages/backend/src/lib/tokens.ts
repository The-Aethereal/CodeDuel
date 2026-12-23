import { createHash, randomBytes } from 'node:crypto';
import { DomainError } from '@codeduel/server-kit';
import type { Role } from '@codeduel/shared';
import jwt from 'jsonwebtoken';
import type { Config } from '../config';

export const ACCESS_TTL_SECONDS = 15 * 60;
const ISSUER = 'codeduel';
/** Tokens for different purposes carry different audiences, so one can never stand in for the other. */
type Audience = 'codeduel-api' | 'codeduel-queues';

export interface AuthUser {
  id: string;
  username: string;
  role: Role;
}

export function signToken(config: Config, user: AuthUser, audience: Audience = 'codeduel-api', ttl = ACCESS_TTL_SECONDS): string {
  return jwt.sign({ name: user.username, role: user.role }, config.JWT_SECRET, {
    algorithm: 'HS256', subject: user.id, issuer: ISSUER, audience, expiresIn: ttl,
  });
}

export function verifyToken(config: Config, token: string, audience: Audience = 'codeduel-api'): AuthUser {
  try {
    const c = jwt.verify(token, config.JWT_SECRET, { algorithms: ['HS256'], issuer: ISSUER, audience });
    if (typeof c === 'string' || !c.sub) throw new Error('malformed claims');
    return { id: c.sub, username: String(c.name), role: c.role === 'admin' ? 'admin' : 'participant' };
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) throw new DomainError('TOKEN_EXPIRED', 'Your session has expired', 401);
    throw new DomainError('UNAUTHENTICATED', 'Invalid access token', 401);
  }
}

export const newOpaqueToken = () => randomBytes(32).toString('base64url');
/** Refresh tokens are random, so a fast hash is enough; it only has to keep a leaked table useless. */
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
