import { joinQueueSchema } from '@codeduel/shared';
import type { Ctx } from '../context';
import type { Api } from '../http/endpoint';
import { joinQueue, leaveQueue, queueStatus } from '../jobs/matchmaker';

export function matchmakingRoutes(api: Api, ctx: Ctx): void {
  const path = '/api/matchmaking';
  const returns = 'QueueStatus';
  api.add({ method: 'get', path, auth: 'user', summary: 'Your place in the queue', returns, handler: ({ user }) => queueStatus(ctx, user.id) });
  api.add({
    method: 'post', path, auth: 'user', summary: 'Join a queue; keep your place with `match:heartbeat` at least every 30 s', returns, body: joinQueueSchema,
    limit: { name: 'match', limit: 30, windowSeconds: 60 },
    handler: ({ user, body }) => joinQueue(ctx, user.id, body.mode),
  });
  api.add({
    method: 'delete', path, auth: 'user', summary: 'Leave the queue', returns,
    async handler({ user }) {
      await leaveQueue(ctx, user.id);
      return queueStatus(ctx, user.id);
    },
  });
}
