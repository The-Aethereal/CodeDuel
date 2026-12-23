// 127.0.0.1 rather than localhost: compose publishes on IPv4 only, and localhost may resolve to ::1 alone.
export const WORKERS = 2;
const DATABASE = process.env.TEST_DATABASE_URL || 'postgresql://codeduel:codeduel@127.0.0.1:5433/codeduel_test';
const REDIS = process.env.TEST_REDIS_URL || 'redis://127.0.0.1:6380/1';

/** The first worker uses the configured database itself, the others a copy with a numbered name. */
export function databaseUrl(worker: number): string {
  const url = new URL(DATABASE);
  if (worker > 1) url.pathname += `_${worker}`;
  url.searchParams.set('connection_limit', '10'); // the default per worker would exhaust Postgres
  return url.href;
}
/** Worker 1 uses the configured index, the others 11 and up, clear of what a developer is likely to use. */
export function redisUrl(worker: number): string {
  const url = new URL(REDIS);
  if (worker > 1) url.pathname = `/${9 + worker}`;
  return url.href;
}
