import { hostname, tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseEnv } from '@codeduel/server-kit';
import { z } from 'zod';

export const env = parseEnv(
  z.object({
    DATABASE_URL: z.string().min(1),
    REDIS_URL: z.string().min(1),
    /** Submissions judged at once; run requests get the same number of slots of their own. */
    JUDGE_CONCURRENCY: z.coerce.number().int().min(1).max(64).default(2),
    WORKER_METRICS_PORT: z.coerce.number().int().min(0).max(65535).default(9091),
    /** OCI runtime for sandboxes, for example `runsc`. */
    JUDGE_RUNTIME: z.string().optional(),
    JUDGE_IMAGE_PREFIX: z.string().default('codeduel/'),
    JUDGE_IMAGE_TAG: z.string().default('latest'),
    JUDGE_CACHE_DIR: z.string().default(join(tmpdir(), 'codeduel-artifacts')),
    JUDGE_CACHE_MAX_MB: z.coerce.number().int().min(0).default(512),
    HOSTNAME: z.string().default(hostname()),
  }),
);
export type Env = typeof env;
