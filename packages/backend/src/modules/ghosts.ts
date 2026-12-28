import { prisma } from '@codeduel/database';
import { DomainError, hasRecordings, startRun } from '@codeduel/server-kit';
import { difficultyForRating, recordingSettingsSchema, startGhostSchema, type GhostOffer, type RecordingSettings } from '@codeduel/shared';
import type { Ctx } from '../context';
import type { Api } from '../http/endpoint';
import { leaveQueue } from '../jobs/matchmaker';

export function ghostRoutes(api: Api, ctx: Ctx): void {
  api.add({
    method: 'get', path: '/api/ghosts', auth: 'user', summary: 'Whether there is a recording for you to race', returns: 'GhostOffer',
    async handler({ user }): Promise<GhostOffer> {
      const me = await prisma.user.findUnique({ where: { id: user.id }, select: { id: true, rating: true } });
      if (!me) throw new DomainError('UNAUTHENTICATED', 'This account no longer exists', 401);
      const difficulty = difficultyForRating(me.rating);
      return { recording: await hasRecordings(me, difficulty), difficulty };
    },
  });
  api.add({
    method: 'post', path: '/api/ghosts', auth: 'user', summary: 'Race a recording or the clock. Leaves the queue and any lobby',
    returns: 'DuelView', status: 201, body: startGhostSchema, limit: { name: 'duel-create', limit: 20, windowSeconds: 60 },
    async handler({ user, body }) {
      const view = await startRun(user.id, body, ctx.duel);
      await leaveQueue(ctx, user.id);
      return view;
    },
  });
  const path = '/api/users/me/recordings';
  const returns = 'RecordingSettings';
  const select = { ghosts_allowed: true } as const;
  api.add({
    method: 'get', path, auth: 'user', summary: 'Whether others may race your recordings', returns,
    handler: ({ user }): Promise<RecordingSettings> => prisma.user.findUniqueOrThrow({ where: { id: user.id }, select }),
  });
  api.add({
    method: 'patch', path, auth: 'user', summary: 'Let others race your recordings, or stop it', returns, body: recordingSettingsSchema,
    handler: ({ user, body }): Promise<RecordingSettings> => prisma.user.update({ where: { id: user.id }, data: body, select }),
  });
}
