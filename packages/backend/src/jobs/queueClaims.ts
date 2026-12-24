import { randomUUID } from 'node:crypto';
import type { QueueEntry, QueueMode } from '@codeduel/shared';
import type { Redis } from 'ioredis';

export const HEARTBEAT_TIMEOUT_MS = 30_000;
export const queueKey = (mode: QueueMode) => `match:queue:${mode}`;
export const BEATS = 'match:beats';

// A repeated join keeps the same place and ticket. A new join gets a new
// identity, even if it follows a leave in the same millisecond. Restoring a
// failed pairing must never evict a newer entry from either queue.
const ENQUEUE = `
if ARGV[4] == 'restore' then
  if redis.call('HEXISTS', KEYS[1], ARGV[1]) == 1 or redis.call('HEXISTS', KEYS[2], ARGV[1]) == 1 then return 0 end
else
  redis.call('HDEL', KEYS[2], ARGV[1])
end
redis.call('ZADD', KEYS[3], ARGV[3], ARGV[1])
return redis.call('HSETNX', KEYS[1], ARGV[1], ARGV[2])`;

export async function enqueue(redis: Redis, mode: QueueMode, entry: QueueEntry, beat: number, kind: 'join' | 'restore') {
  const other = mode === 'ranked' ? 'casual' : 'ranked';
  const ticket = JSON.stringify({ ...entry, ticket: randomUUID() });
  await redis.eval(ENQUEUE, 3, queueKey(mode), queueKey(other), BEATS, entry.userId, ticket, beat, kind);
}

// Check *all* tickets and the current heartbeat before mutating either player.
// A single candidate means an expiry, two means a proposed pairing. Return
// the latest timestamps for restoration if the database transaction fails.
const CLAIM = `
local beats = {}
local expiry = #ARGV == 3
for i = 2, #ARGV, 2 do
  if redis.call('HGET', KEYS[1], ARGV[i]) ~= ARGV[i+1] then return nil end
  local beat = redis.call('ZSCORE', KEYS[2], ARGV[i]) or '0'
  if (tonumber(beat) < tonumber(ARGV[1])) ~= expiry then return nil end
  table.insert(beats, beat)
end
for i = 2, #ARGV, 2 do
  redis.call('HDEL', KEYS[1], ARGV[i])
  redis.call('ZREM', KEYS[2], ARGV[i])
end
return beats`;

export async function claimScanned(
  redis: Redis,
  mode: QueueMode,
  entries: [QueueEntry] | [QueueEntry, QueueEntry],
  now = Date.now(),
) {
  const args = entries.flatMap((entry) => [entry.userId, JSON.stringify(entry)]);
  const beats = await redis.eval(CLAIM, 2, queueKey(mode), BEATS, now - HEARTBEAT_TIMEOUT_MS, ...args) as string[] | null;
  return beats && new Map(entries.map((entry, i) => [entry.userId, Number(beats[i])] as const));
}

const LEAVE = `
local removed = redis.call('HDEL', KEYS[1], ARGV[1]) + redis.call('HDEL', KEYS[2], ARGV[1])
redis.call('ZREM', KEYS[3], ARGV[1])
return removed`;

export async function removeWaiting(redis: Redis, userId: string) {
  return (await redis.eval(LEAVE, 3, queueKey('ranked'), queueKey('casual'), BEATS, userId)) !== 0;
}
