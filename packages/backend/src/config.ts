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
  /** The release or commit that is running; deploy.sh sets it. Shown by /health. */
  APP_VERSION: z.string().optional(),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  /** Where browsers reach this API, if not under the first WEB_ORIGIN. Providers send people back there. */
  PUBLIC_API_URL: z.string().optional(),
  // Sign-in providers; one without both values is simply not offered.
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GITHUB_CLIENT_ID: z.string().optional(),
  GITHUB_CLIENT_SECRET: z.string().optional(),
  DISCORD_CLIENT_ID: z.string().optional(),
  DISCORD_CLIENT_SECRET: z.string().optional(),
  GITLAB_CLIENT_ID: z.string().optional(),
  GITLAB_CLIENT_SECRET: z.string().optional(),
  /** For password reset: where to send mail (smtp://user:password@host:587) and as whom. Without both it is not offered. */
  SMTP_URL: z.string().optional(),
  MAIL_FROM: z.string().optional(),
  /** Shown to players who need help. */
  CONTACT_EMAIL: z.email().optional(),
  /** Multiplies every rate limit. Load and integration tests raise it; the limiter code still runs. */
  RATE_LIMIT_SCALE: z.coerce.number().positive().default(1),
});

export type Config = z.output<typeof schema> & {
  /**
   * Pub/sub channel prefix of the Socket.IO adapter. Must match the judge's emitter, so it only
   * changes in tests: Redis pub/sub ignores the database index and parallel suites would hear each other.
   */
  socketKey?: string;
  /** Tests only: a stand-in for every provider, at `<base>/<host>/<path>`. Not readable from the environment. */
  oauthTestBase?: string;
};

export const loadConfig = (): Config => parseEnv(schema);
