import { parseEnv } from '@codeduel/server-kit';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(0).max(65_535).default(4000),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  WEB_ORIGIN: z
    .string()
    .default('http://localhost:3000')
    .transform((s) => s.split(',').map((o) => o.trim().replace(/\/$/, '')).filter(Boolean)),
  JWT_SECRET: z.string().min(32, 'must be at least 32 characters'),
  METRICS_TOKEN: z.string().optional(),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  /** Multiplies every rate limit. Load and integration tests raise it; the limiter code still runs. */
  RATE_LIMIT_SCALE: z.coerce.number().positive().default(1),
});

export type Config = z.output<typeof schema> & {
  /**
   * Pub/sub channel prefix of the Socket.IO adapter. Must match the judge's emitter, so it only
   * changes in tests: Redis pub/sub ignores the database index and parallel suites would hear each other.
   */
  socketKey?: string;
};

export const loadConfig = (): Config => parseEnv(schema);
