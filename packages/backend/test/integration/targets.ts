export const WORKERS = 4;
const DATABASE = process.env.TEST_DATABASE_URL || 'postgresql://codeduel:codeduel@localhost:5433/codeduel_test';
const REDIS = process.env.TEST_REDIS_URL || 'redis://localhost:6380/1';

/** The first worker uses the configured database itself, the others a copy with a numbered name. */
export function databaseUrl(worker: number): string {
  const url = new URL(DATABASE);
  if (worker > 1) url.pathname += `_${worker}`;
  url.searchParams.set('connection_limit', '10'); // the default times four would exhaust Postgres
  return url.href;
}
/** Worker 1 uses the configured index, the others 11 and up, clear of what a developer is likely to use. */
export function redisUrl(worker: number): string {
  const url = new URL(REDIS);
  if (worker > 1) url.pathname = `/${9 + worker}`;
  return url.href;
}
