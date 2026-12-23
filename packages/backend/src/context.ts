import { createRedis, type DuelDeps, type Logger, type Publish } from '@codeduel/server-kit';
import type { Redis } from 'ioredis';
import type { Config } from './config';
import { createDuelDeps } from './jobs/duelClock';
import { createQueues, type Queues } from './jobs/queues';
import { createIo, type IoServer } from './realtime/io';

/** Everything request handlers, sockets and jobs share. One per process (tests build several). */
export interface Ctx {
  config: Config;
  log: Logger;
  redis: Redis;
  io: IoServer;
  publish: Publish;
  queues: Queues;
  duel: DuelDeps;
  /** Set first during shutdown: readiness fails and socket closures stop counting as players leaving. */
  closing: boolean;
  close: () => Promise<void>;
}

export function createContext(config: Config, log: Logger): Ctx {
  const redis = createRedis(config.REDIS_URL, log);
  // A subscriber connection cannot run other commands and must survive any outage.
  const subscriber = createRedis(config.REDIS_URL, log, 'queue');
  const io = createIo(config, redis, subscriber);
  const publish: Publish = (room, event, ...payload) => {
    (io.to(room).emit as (e: string, ...args: unknown[]) => void)(event, ...payload);
  };
  const queues = createQueues(redis);
  // createRedis reports outages once; BullMQ would repeat every failed reconnect.
  for (const queue of Object.values(queues)) queue.on('error', () => undefined);
  return {
    config, log, redis, io, publish, queues,
    duel: createDuelDeps({ redis, publish, queues, log }),
    closing: false,
    async close() {
      await Promise.all(Object.values(queues).map((q) => q.close()));
      await Promise.all([redis.quit(), subscriber.quit()].map((p) => p.catch(() => undefined)));
    },
  };
}
