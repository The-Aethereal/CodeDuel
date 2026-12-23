import type { DomainError } from '@codeduel/server-kit';
import { signupSchema } from '@codeduel/shared';
import type express from 'express';
import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import type { Config } from '../../src/config';
import type { Ctx } from '../../src/context';
import { Api } from '../../src/http/endpoint';
import { clientIp } from '../../src/http/rateLimit';
import { signToken, verifyToken } from '../../src/lib/tokens';
import { attentionScore } from '../../src/modules/integrity';

const config = { JWT_SECRET: 'x'.repeat(40) } as Config;
const user = { id: '6f1f3f0e-8f4b-4c58-9b0e-1d2c3b4a5f60', username: 'ada', role: 'participant' as const };
const codeOf = (fn: () => unknown) => {
  try {
    fn();
  } catch (err) {
    return (err as DomainError).code;
  }
  return null;
};

describe('access tokens', () => {
  const sign = (over: jwt.SignOptions, secret = config.JWT_SECRET) =>
    jwt.sign({ name: 'ada', role: 'admin' }, secret, { algorithm: 'HS256', subject: user.id, issuer: 'codeduel', audience: 'codeduel-api', expiresIn: 60, ...over });

  it('round-trips the user', () => expect(verifyToken(config, signToken(config, user))).toEqual(user));
  it('tells expired from invalid', () => {
    expect(codeOf(() => verifyToken(config, sign({ expiresIn: -5 })))).toBe('TOKEN_EXPIRED');
    expect(codeOf(() => verifyToken(config, 'garbage'))).toBe('UNAUTHENTICATED');
  });
  it('rejects another secret, issuer, audience, algorithm and unsigned tokens', () => {
    const forged = [
      sign({}, 'y'.repeat(40)), sign({ issuer: 'evil' }), sign({ audience: 'codeduel-queues' }), sign({ algorithm: 'HS512' }),
      jwt.sign({ name: 'ada', role: 'admin' }, '', { algorithm: 'none', subject: user.id, issuer: 'codeduel', audience: 'codeduel-api' }),
    ];
    for (const t of forged) expect(codeOf(() => verifyToken(config, t))).toBe('UNAUTHENTICATED');
  });
});

describe('client address', () => {
  const ip = (s: string) => clientIp({ ip: s } as express.Request);
  it('keeps IPv4 and unwraps mapped addresses', () => {
    expect(ip('10.0.0.1')).toBe('10.0.0.1');
    expect(ip('::ffff:10.0.0.1')).toBe('10.0.0.1');
  });
  it('groups IPv6 by /64', () => {
    expect(ip('2001:db8:1:2:aaaa::1')).toBe(ip('2001:db8:1:2:bbbb:1:2:3'));
    expect(ip('2001:db8:1:2::1')).not.toBe(ip('2001:db8:1:3::1'));
    expect(ip('2001:db8::1')).toBe('2001:db8:0:0');
  });
});

describe('attention score', () => {
  it('is zero without signals and for small pastes', () => {
    expect(attentionScore([], null, 60_000)).toBe(0);
    expect(attentionScore([{ kind: 'paste', count: 3, total: 90 }], 0.1, 60_000)).toBe(0);
  });
  it('weighs a pasted solution most and never exceeds 100', () => {
    expect(attentionScore([{ kind: 'paste', count: 1, total: 900 }], 1, 60_000)).toBe(50);
    const everything = [
      { kind: 'paste', count: 9, total: 9_000 }, { kind: 'blur', count: 90, total: 600_000 },
      { kind: 'multi_tab', count: 2, total: 0 }, { kind: 'fullscreen_exit', count: 50, total: 0 },
    ] as const;
    expect(attentionScore([...everything], 1, 60_000)).toBe(100);
  });
});

describe('OpenAPI', () => {
  it('describes parameters, bodies and security from the same declaration', () => {
    const api = new Api({} as Ctx);
    api.add({
      method: 'post', path: '/api/things/:id', auth: 'user', summary: 'Do it', returns: 'Thing', params: z.object({ id: z.uuid() }),
      query: z.object({ page: z.coerce.number().default(1) }), body: signupSchema, handler: () => null,
    });
    const op = api.openapi().paths['/api/things/{id}']!.post as { parameters: object[]; security: object[]; requestBody: { content: Record<string, { schema: { required: string[] } }> } };
    expect(op.parameters).toMatchObject([{ name: 'id', in: 'path', required: true }, { name: 'page', in: 'query', required: false }]);
    expect(op.requestBody.content['application/json']!.schema.required).toEqual(['email', 'username', 'password']);
    expect(op.security).toEqual([{ bearer: [] }]);
  });
});
