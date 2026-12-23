import { Redis } from 'ioredis';
import type { Logger } from './logger';

/** BullMQ needs `maxRetriesPerRequest: null`; request paths want to fail fast when Redis is away. */
export function createRedis(url: string, log: Logger, kind: 'queue' | 'request' = 'request'): Redis {
  const client = new Redis(url, {
    maxRetriesPerRequest: kind === 'queue' ? null : 2,
    enableReadyCheck: true,
    retryStrategy: (n) => Math.min(100 * 2 ** Math.min(n, 6), 5_000),
  });
  let down = false;
  client.on('error', (err) => {
    if (!down) log.error({ err }, 'redis connection lost');
    down = true;
  });
  client.on('ready', () => {
    if (down) log.info('redis connection restored');
    down = false;
  });
  return client;
}
