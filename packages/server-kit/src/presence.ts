import type { Redis } from 'ioredis';

/** Duel presence lives in Redis: it is shared by all API replicas and worthless after the duel. */
export interface Presence {
  connected: boolean;
  since: number;
}
const key = (roomId: string) => `duel:presence:${roomId}`;
const spectatorKey = (roomId: string) => `duel:spectators:${roomId}`;
const TTL = 6 * 3600;

export async function setPresence(redis: Redis, roomId: string, userId: string, connected: boolean): Promise<void> {
  await redis
    .multi()
    .hset(key(roomId), userId, JSON.stringify({ connected, since: Date.now() }))
    .expire(key(roomId), TTL)
    .exec();
}

export async function getPresence(redis: Redis, roomId: string): Promise<Map<string, Presence>> {
  const raw = await redis.hgetall(key(roomId));
  return new Map(Object.entries(raw).map(([id, v]) => [id, JSON.parse(v) as Presence]));
}

export async function setSpectators(redis: Redis, roomId: string, count: number): Promise<void> {
  await redis.set(spectatorKey(roomId), count, 'EX', TTL);
}

export async function getSpectators(redis: Redis, roomId: string): Promise<number> {
  return Number((await redis.get(spectatorKey(roomId))) ?? 0);
}

const rematchKey = (roomId: string) => `duel:rematch:${roomId}`;
export async function offerRematch(redis: Redis, roomId: string, userId: string): Promise<string[]> {
  await redis.multi().sadd(rematchKey(roomId), userId).expire(rematchKey(roomId), 600).exec();
  return redis.smembers(rematchKey(roomId));
}
export const getRematchOffers = (redis: Redis, roomId: string) => redis.smembers(rematchKey(roomId));
