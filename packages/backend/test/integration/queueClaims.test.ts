import { createLogger, createRedis } from '@codeduel/server-kit';
import type { QueueEntry } from '@codeduel/shared';
import { afterAll, beforeEach, expect, it } from 'vitest';
import { BEATS, claimScanned, enqueue, HEARTBEAT_TIMEOUT_MS, queueKey, removeWaiting } from '../../src/jobs/queueClaims';

// The worker's isolated Redis database, without a background matchmaker.
// Drive the pause between the scan and the claim directly, without sleeps.
const redis = createRedis(process.env.REDIS_URL!, createLogger('test'));
const ranked = queueKey('ranked');
const now = 100_000;
const cutoff = now - HEARTBEAT_TIMEOUT_MS;
async function join(userId: string, beat = now) {
  await enqueue(redis, 'ranked', { userId, joinedAt: 50_000, rating: 1200, rd: 350 }, beat, 'join');
  return JSON.parse((await redis.hget(ranked, userId))!) as QueueEntry;
}

beforeEach(async () => {
  await redis.del(ranked, queueKey('casual'), BEATS);
});
afterAll(async () => {
  await redis.quit();
});

it('a heartbeat during the scan cancels expiry, including at the exact boundary', async () => {
  const a = await join('a', cutoff - 1);
  await redis.zadd(BEATS, 'XX', cutoff, 'a');
  expect(await claimScanned(redis, 'ranked', [a], now)).toBeNull();
  expect(await redis.hget(ranked, 'a')).toBe(JSON.stringify(a));
  expect((await claimScanned(redis, 'ranked', [a], now + 1))?.get('a')).toBe(cutoff);
  expect(await redis.zscore(BEATS, 'a')).toBeNull();
});

it('a rejoin in the same millisecond invalidates a pair without consuming either ticket', async () => {
  const a = await join('a');
  const b = await join('b');
  expect(await removeWaiting(redis, 'b')).toBe(true);
  const fresh = await join('b');
  expect(await claimScanned(redis, 'ranked', [a, b], now)).toBeNull();
  expect(await redis.hlen(ranked)).toBe(2);
  expect(await redis.zcard(BEATS)).toBe(2);
  await redis.zadd(BEATS, 'XX', now + 2, 'a');
  const claimed = await claimScanned(redis, 'ranked', [a, fresh], now + 2);
  expect(claimed?.get('a')).toBe(now + 2);
  expect(await claimScanned(redis, 'ranked', [a, fresh], now + 2)).toBeNull();
  expect(await redis.zcard(BEATS)).toBe(0);
});

it('does not match a player whose heartbeat expired after selection', async () => {
  const a = await join('a');
  const b = await join('b', cutoff);
  expect(await claimScanned(redis, 'ranked', [a, b], now + 1)).toBeNull();
  expect(await redis.hlen(ranked)).toBe(2);
});

it('a failed match cannot overwrite a newer mode or heartbeat', async () => {
  const a = await join('a');
  const b = await join('b');
  await claimScanned(redis, 'ranked', [a, b], now);
  await enqueue(redis, 'casual', a, now + 300, 'join');
  await enqueue(redis, 'ranked', a, now, 'restore');
  expect(await redis.hget(ranked, 'a')).toBeNull();
  expect(await redis.hlen(queueKey('casual'))).toBe(1);
  expect(await redis.zscore(BEATS, 'a')).toBe(String(now + 300));
});

it('a leave during creation prevents only that player from being restored after a failure', async () => {
  const a = await join('a');
  const b = await join('b');
  const pair = await claimScanned(redis, 'ranked', [a, b], now);
  expect(pair?.size).toBe(2);
  await removeWaiting(redis, 'a');
  await enqueue(redis, 'ranked', a, now, 'restore');
  await enqueue(redis, 'ranked', b, now, 'restore');
  expect(await redis.hkeys(ranked)).toEqual(['b']);
  expect(await redis.zscore(BEATS, 'a')).toBeNull();
  const restored = JSON.parse((await redis.hget(ranked, 'b'))!);
  expect(restored.joinedAt).toBe(b.joinedAt);
  expect(restored).not.toEqual(b);
  await removeWaiting(redis, 'b');
  await enqueue(redis, 'ranked', b, now, 'restore');
  expect(await redis.hlen(ranked)).toBe(0);
});
