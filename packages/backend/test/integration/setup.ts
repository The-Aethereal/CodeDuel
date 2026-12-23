import { databaseUrl, redisUrl, WORKERS } from './targets';

// Runs before a test file imports anything, so the shared Prisma client connects to this worker's database.
const worker = ((Number(process.env.VITEST_POOL_ID ?? 1) - 1) % WORKERS) + 1;
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL ??= 'error'; // an unexpected 500 should say why; a few tests provoke errors on purpose
process.env.DATABASE_URL = databaseUrl(worker);
process.env.REDIS_URL = redisUrl(worker);
